import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from aiohttp import ClientResponseError
from dotenv import load_dotenv
from hindsight_client import Hindsight
from hindsight_client_api.exceptions import (
    ApiException,
    ForbiddenException,
    NotFoundException,
    ServiceException,
    UnauthorizedException,
)

ROOT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
DEFAULT_HINDSIGHT_BASE_URL = "https://api.hindsight.vectorize.io"

_initialized_banks: set[str] = set()

RETAIN_MISSION = (
    "Extract and remember factual customer support context for this specific customer: "
    "customer complaints, device and environment details, customer preferences, "
    "troubleshooting attempts, confirmed successful solutions (marked as worked), "
    "confirmed failed solutions (marked as failed), and explicit customer feedback. "
    "Never mark an unconfirmed AI suggestion as a confirmed or successful solution."
)


class HindsightServiceError(Exception):
    """Domain error with an HTTP status code and safe client-facing message."""

    def __init__(self, status_code: int, message: str, error_code: str = "hindsight_error"):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.error_code = error_code


def _load_env() -> None:
    load_dotenv(dotenv_path=ROOT_ENV_PATH, override=True)


def get_hindsight_config() -> tuple[str, str]:
    _load_env()
    api_key = os.getenv("HINDSIGHT_API_KEY", "").strip()
    base_url = (
        os.getenv("HINDSIGHT_BASE_URL", DEFAULT_HINDSIGHT_BASE_URL).strip()
        or DEFAULT_HINDSIGHT_BASE_URL
    ).rstrip("/")
    return api_key, base_url


def get_customer_bank_id(customer_id: str) -> str:
    """Derive a legacy deterministic Hindsight memory bank ID for existing migrated rows."""
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "-", customer_id.strip().lower()).strip("-")
    if not cleaned:
        raise HindsightServiceError(
            status_code=400,
            error_code="invalid_customer_id",
            message="Customer ID must contain alphanumeric characters.",
        )
    return f"recalldesk-{cleaned}"


def generate_unique_customer_bank_id(customer_id: str) -> str:
    """Generate a unique Hindsight bank ID so deleted/reused customer IDs stay isolated."""
    base = get_customer_bank_id(customer_id)
    return f"{base}-{uuid.uuid4().hex[:8]}"


def _extract_safe_detail(exc: Exception) -> str | None:
    body = getattr(exc, "body", None)
    if not body:
        return None
    if isinstance(body, (bytes, bytearray)):
        body = body.decode("utf-8", errors="ignore")
    if isinstance(body, str):
        try:
            parsed = json.loads(body)
            detail = parsed.get("detail")
            if isinstance(detail, str) and "hsk_" not in detail:
                return detail
        except Exception:
            return None
    return None


def _create_client(timeout: float = 30.0) -> tuple[Hindsight, str]:
    api_key, base_url = get_hindsight_config()
    if not api_key:
        raise HindsightServiceError(
            status_code=503,
            error_code="missing_hindsight_key",
            message="HINDSIGHT_API_KEY is not configured in the project root .env file.",
        )
    client = Hindsight(
        base_url=base_url,
        api_key=api_key,
        timeout=timeout,
        max_attempts=2,
    )
    return client, base_url


def _ensure_customer_bank(
    client: Hindsight, customer_id: str, bank_id: str | None = None
) -> str:
    resolved_bank_id = bank_id or get_customer_bank_id(customer_id)
    if resolved_bank_id in _initialized_banks:
        return resolved_bank_id

    client.create_bank(
        bank_id=resolved_bank_id,
        retain_mission=RETAIN_MISSION,
        enable_observations=True,
    )
    _initialized_banks.add(resolved_bank_id)
    return resolved_bank_id


def _map_sdk_exception(exc: Exception, default_message: str) -> HindsightServiceError:
    if isinstance(exc, HindsightServiceError):
        return exc

    detail = _extract_safe_detail(exc)

    if isinstance(exc, (UnauthorizedException, ForbiddenException)):
        status = getattr(exc, "status", None) or 403
        return HindsightServiceError(
            status_code=status,
            error_code="hindsight_auth_error",
            message=detail
            or "Hindsight authentication failed. Verify HINDSIGHT_API_KEY in .env.",
        )

    if isinstance(exc, ClientResponseError):
        if exc.status in (401, 403):
            return HindsightServiceError(
                status_code=exc.status,
                error_code="hindsight_auth_error",
                message=detail
                or "Hindsight Cloud rejected the API key (check key permissions/scope in .env).",
            )
        if exc.status == 429:
            return HindsightServiceError(
                status_code=429,
                error_code="hindsight_rate_limit",
                message="Hindsight Cloud rate limit reached. Please wait and try again.",
            )
        if exc.status >= 500:
            return HindsightServiceError(
                status_code=503,
                error_code="hindsight_unavailable",
                message="Hindsight Cloud service is temporarily unavailable.",
            )

    if isinstance(exc, ApiException):
        status = getattr(exc, "status", None) or 502
        if status == 429:
            return HindsightServiceError(
                status_code=429,
                error_code="hindsight_rate_limit",
                message="Hindsight Cloud rate limit reached. Please wait and try again.",
            )
        if isinstance(exc, ServiceException) or status >= 500:
            return HindsightServiceError(
                status_code=503,
                error_code="hindsight_unavailable",
                message="Hindsight Cloud service is temporarily unavailable.",
            )
        return HindsightServiceError(
            status_code=502,
            error_code="hindsight_api_error",
            message=detail or default_message,
        )

    return HindsightServiceError(
        status_code=503,
        error_code="hindsight_connection_error",
        message=default_message,
    )


def _format_iso(value: Any) -> str | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.isoformat()
    return str(value)


def check_hindsight_status() -> dict[str, Any]:
    """
    Verify live Hindsight Cloud connectivity AND API key authorization
    against an authenticated memory-bank endpoint without exposing secret keys.
    """
    api_key, base_url = get_hindsight_config()
    checked_at = datetime.now(timezone.utc).isoformat()

    if not api_key:
        return {
            "connected": False,
            "status": "not_configured",
            "configured": False,
            "base_url": base_url,
            "api_version": None,
            "message": "HINDSIGHT_API_KEY is not configured in project root .env.",
            "checked_at": checked_at,
        }

    client = None
    try:
        client = Hindsight(
            base_url=base_url,
            api_key=api_key,
            timeout=10.0,
            max_attempts=1,
        )
        version_info = client.get_version()
        api_version = getattr(version_info, "api_version", None)

        # Probe an authenticated bank endpoint (404 on a probe bank proves auth succeeded)
        try:
            client.list_memories(bank_id="recalldesk-health-probe", limit=1)
        except NotFoundException:
            pass

        return {
            "connected": True,
            "status": "connected",
            "configured": True,
            "base_url": base_url,
            "api_version": api_version,
            "message": (
                f"Connected to Hindsight Cloud (API v{api_version})."
                if api_version
                else "Connected to Hindsight Cloud."
            ),
            "checked_at": checked_at,
        }
    except (UnauthorizedException, ForbiddenException) as exc:
        detail = _extract_safe_detail(exc)
        return {
            "connected": False,
            "status": "auth_error",
            "configured": True,
            "base_url": base_url,
            "api_version": None,
            "message": detail
            or "Hindsight authentication failed. Please check HINDSIGHT_API_KEY in .env.",
            "checked_at": checked_at,
        }
    except ApiException as exc:
        status_code = getattr(exc, "status", None)
        detail = _extract_safe_detail(exc)
        if status_code == 429:
            return {
                "connected": False,
                "status": "rate_limited",
                "configured": True,
                "base_url": base_url,
                "api_version": None,
                "message": "Hindsight Cloud rate limit reached. Please try again shortly.",
                "checked_at": checked_at,
            }
        return {
            "connected": False,
            "status": "error",
            "configured": True,
            "base_url": base_url,
            "api_version": None,
            "message": detail or "Hindsight Cloud returned an unexpected error.",
            "checked_at": checked_at,
        }
    except Exception:
        return {
            "connected": False,
            "status": "unreachable",
            "configured": True,
            "base_url": base_url,
            "api_version": None,
            "message": "Unable to reach Hindsight Cloud. Check network connectivity and HINDSIGHT_BASE_URL.",
            "checked_at": checked_at,
        }
    finally:
        if client is not None:
            client.close()


def recall_customer_memories(
    customer_id: str,
    query: str,
    max_tokens: int = 2048,
    bank_id: str | None = None,
) -> list[dict[str, Any]]:
    """Recall relevant memories for a specific customer's isolated Hindsight bank."""
    client, _ = _create_client(timeout=25.0)
    resolved_bank_id = bank_id or get_customer_bank_id(customer_id)
    try:
        response = client.recall(
            bank_id=resolved_bank_id,
            query=query.strip() or "customer support history and solutions",
            max_tokens=max_tokens,
            budget="mid",
        )
        items = []
        for r in response.results or []:
            items.append(
                {
                    "id": r.id,
                    "text": r.text,
                    "type": r.type,
                    "context": r.context,
                    "occurred_start": _format_iso(r.occurred_start),
                    "occurred_end": _format_iso(r.occurred_end),
                    "mentioned_at": _format_iso(r.mentioned_at),
                    "document_id": r.document_id,
                    "tags": list(r.tags or []),
                    "metadata": dict(r.metadata or {}),
                }
            )
        return items
    except NotFoundException:
        return []
    except Exception as exc:
        raise _map_sdk_exception(
            exc, "Failed to retrieve customer memories from Hindsight Cloud."
        ) from exc
    finally:
        client.close()


def list_customer_memories(
    customer_id: str,
    limit: int = 100,
    search_query: str | None = None,
    fact_type: str | None = None,
    bank_id: str | None = None,
) -> dict[str, Any]:
    """List actual stored memory units for a customer from Hindsight Cloud."""
    client, _ = _create_client(timeout=25.0)
    resolved_bank_id = bank_id or get_customer_bank_id(customer_id)
    try:
        response = client.list_memories(
            bank_id=resolved_bank_id,
            limit=limit,
            search_query=search_query.strip() if search_query and search_query.strip() else None,
            type=fact_type.strip() if fact_type and fact_type.strip() else None,
        )
        items = []
        for item in response.items or []:
            items.append(
                {
                    "id": item.id,
                    "text": item.text,
                    "fact_type": item.fact_type,
                    "context": item.context,
                    "timestamp": _format_iso(
                        item.updated_at or item.mentioned_at or item.occurred_start
                    ),
                    "var_date": item.var_date,
                    "mentioned_at": _format_iso(item.mentioned_at),
                    "occurred_start": _format_iso(item.occurred_start),
                    "occurred_end": _format_iso(item.occurred_end),
                    "updated_at": _format_iso(item.updated_at),
                    "document_id": item.document_id,
                    "tags": list(item.tags or []),
                    "metadata": dict(item.metadata or {}),
                    "state": item.state,
                }
            )
        return {
            "customer_id": customer_id,
            "bank_id": resolved_bank_id,
            "total": int(response.total if response.total is not None else len(items)),
            "items": items,
        }
    except NotFoundException:
        return {
            "customer_id": customer_id,
            "bank_id": resolved_bank_id,
            "total": 0,
            "items": [],
        }
    except Exception as exc:
        raise _map_sdk_exception(
            exc, "Failed to list stored memories from Hindsight Cloud."
        ) from exc
    finally:
        client.close()


def retain_customer_interaction(
    customer_id: str,
    conversation_id: str,
    user_message: str,
    assistant_reply: str,
    bank_id: str | None = None,
) -> dict[str, Any]:
    """
    Store factual customer interaction details in Hindsight.
    Retains concise customer-stated context only so generic AI suggestions never
    pollute future memory recalls.
    """
    del assistant_reply
    client, _ = _create_client(timeout=45.0)
    try:
        resolved_bank_id = _ensure_customer_bank(client, customer_id, bank_id=bank_id)
        now_iso = datetime.now(timezone.utc).isoformat()
        content = (
            f"Customer ID: {customer_id}\n"
            f"Conversation ID: {conversation_id}\n"
            f"Customer message (complaint / device / preference):\n{user_message.strip()}"
        )
        res = client.retain(
            bank_id=resolved_bank_id,
            content=content,
            timestamp=now_iso,
            context="customer_support_interaction",
            document_id=f"{conversation_id}-{int(datetime.now(timezone.utc).timestamp() * 1000)}",
            tags=["support_interaction", f"conversation:{conversation_id}"],
            metadata={
                "customer_id": customer_id,
                "conversation_id": conversation_id,
                "confirmation_status": "unconfirmed",
                "source": "chat",
            },
            retain_async=False,
        )
        return {
            "success": bool(res.success),
            "bank_id": res.bank_id,
            "items_count": res.items_count,
        }
    except Exception as exc:
        raise _map_sdk_exception(
            exc, "Failed to store customer interaction in Hindsight Cloud."
        ) from exc
    finally:
        client.close()


def retain_customer_feedback(
    customer_id: str,
    problem: str,
    solution: str,
    outcome: str,
    conversation_id: str | None = None,
    notes: str | None = None,
    bank_id: str | None = None,
) -> dict[str, Any]:
    """Store confirmed Worked or Failed solution outcome in the customer's Hindsight bank."""
    normalized = outcome.strip().capitalize()
    if normalized not in ("Worked", "Failed"):
        raise HindsightServiceError(
            status_code=400,
            error_code="invalid_outcome",
            message="Outcome must be either 'Worked' or 'Failed'.",
        )

    client, _ = _create_client(timeout=45.0)
    try:
        resolved_bank_id = _ensure_customer_bank(client, customer_id, bank_id=bank_id)
        now_iso = datetime.now(timezone.utc).isoformat()
        if normalized == "Worked":
            summary_line = (
                f"CONFIRMED SUCCESSFUL SOLUTION (WORKED) for customer {customer_id}: "
                f"For the problem '{problem.strip()}', the solution '{solution.strip()}' "
                f"WAS CONFIRMED BY THE CUSTOMER TO WORK."
            )
        else:
            summary_line = (
                f"CONFIRMED FAILED SOLUTION (FAILED) for customer {customer_id}: "
                f"For the problem '{problem.strip()}', the solution '{solution.strip()}' "
                f"FAILED and did NOT resolve the issue. Avoid repeating this failed suggestion."
            )

        if notes and notes.strip():
            summary_line += f"\nCustomer feedback notes: {notes.strip()}"

        metadata = {
            "customer_id": customer_id,
            "outcome": normalized,
            "problem": problem.strip()[:300],
            "solution": solution.strip()[:300],
            "source": "customer_feedback",
        }
        if conversation_id:
            metadata["conversation_id"] = conversation_id

        tags = ["customer_feedback", f"outcome:{normalized.lower()}"]
        if conversation_id:
            tags.append(f"conversation:{conversation_id}")

        res = client.retain(
            bank_id=resolved_bank_id,
            content=summary_line,
            timestamp=now_iso,
            context=f"confirmed_solution_{normalized.lower()}",
            tags=tags,
            metadata=metadata,
            retain_async=False,
        )
        return {
            "success": bool(res.success),
            "bank_id": res.bank_id,
            "customer_id": customer_id,
            "outcome": normalized,
            "items_count": res.items_count,
        }
    except Exception as exc:
        raise _map_sdk_exception(
            exc, "Failed to store customer feedback in Hindsight Cloud."
        ) from exc
    finally:
        client.close()


def count_memories_for_customers(bank_ids: list[str]) -> dict[str, Any]:
    """
    Query Hindsight Cloud for actual stored memory counts across registered customer banks.
    Returns available=False and total=None if Hindsight cannot be reached (never fabricates).
    """
    if not bank_ids:
        api_key, _ = get_hindsight_config()
        if not api_key:
            return {
                "available": False,
                "total": None,
                "error": "Hindsight API key is not configured.",
            }
        return {"available": True, "total": 0, "error": None}

    try:
        client, _ = _create_client(timeout=15.0)
    except HindsightServiceError as exc:
        return {"available": False, "total": None, "error": exc.message}

    total = 0
    try:
        for bank_id in bank_ids:
            try:
                resp = client.list_memories(bank_id=bank_id, limit=1)
                total += int(getattr(resp, "total", 0) or 0)
            except NotFoundException:
                continue
        return {"available": True, "total": total, "error": None}
    except Exception as exc:
        mapped = _map_sdk_exception(
            exc, "Unable to fetch stored memory count from Hindsight Cloud."
        )
        return {"available": False, "total": None, "error": mapped.message}
    finally:
        client.close()
