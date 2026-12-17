import json
import re
import uuid
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database import get_db, init_db
from groq_service import (
    GroqServiceError,
    check_groq_status,
    classify_retrieved_memories,
    generate_chat_reply,
    generate_comparison_reply,
)
from hindsight_service import (
    HindsightServiceError,
    check_hindsight_status,
    count_memories_for_customers,
    generate_unique_customer_bank_id,
    list_customer_memories,
    recall_customer_memories,
    retain_customer_feedback,
    retain_customer_interaction,
)
from models import (
    Conversation,
    Customer,
    MemoryOperationLog,
    Message,
    SolutionFeedback,
    SupportTicket,
)

ROOT_ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
load_dotenv(dotenv_path=ROOT_ENV_PATH, override=False)

CUSTOMER_ID_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{1,62}$")
EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="RecallDesk AI API",
    description="Intelligent customer support agent powered by Groq, Hindsight Cloud, and SQLite.",
    version="0.4.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Pydantic Schemas
# ---------------------------------------------------------------------------


class CustomerCreateRequest(BaseModel):
    id: str = Field(..., min_length=2, max_length=64)
    name: str = Field(..., min_length=1, max_length=120)
    email: str | None = Field(default=None, max_length=200)
    company: str | None = Field(default=None, max_length=160)
    plan: str | None = Field(default=None, max_length=80)
    region: str | None = Field(default=None, max_length=80)
    device_info: str | None = Field(default=None, max_length=500)
    preferences: list[str] = Field(default_factory=list)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("id")
    @classmethod
    def validate_id(cls, value: str) -> str:
        cleaned = value.strip()
        if not CUSTOMER_ID_PATTERN.match(cleaned):
            raise ValueError(
                "Customer ID must be 2-63 characters using only letters, numbers, '-' or '_'."
            )
        return cleaned

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Customer name cannot be empty.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not EMAIL_PATTERN.match(cleaned):
            raise ValueError("Please provide a valid email address.")
        return cleaned


class CustomerUpdateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str | None = Field(default=None, max_length=200)
    company: str | None = Field(default=None, max_length=160)
    plan: str | None = Field(default=None, max_length=80)
    region: str | None = Field(default=None, max_length=80)
    device_info: str | None = Field(default=None, max_length=500)
    preferences: list[str] = Field(default_factory=list)
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Customer name cannot be empty.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not EMAIL_PATTERN.match(cleaned):
            raise ValueError("Please provide a valid email address.")
        return cleaned


class ConversationCreateRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    title: str | None = Field(default=None, max_length=200)
    use_memory: bool = True


class ChatRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: str = Field(..., min_length=1, max_length=128)
    use_memory: bool = True


class ChatResponse(BaseModel):
    reply: str
    model: str
    customer_id: str
    conversation_id: str
    user_message_id: int | None = None
    assistant_message_id: int | None = None
    use_memory: bool
    memory_used: bool
    memories_recalled: list[dict] = Field(default_factory=list)
    memory_stored: bool = False
    memory_error: str | None = None
    usage: dict | None = None


class TicketCreateRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    conversation_id: str | None = Field(default=None, max_length=128)
    subject: str = Field(..., min_length=1, max_length=255)
    description: str = Field(..., min_length=1, max_length=4000)
    status: Literal["Open", "Pending", "Resolved"] = "Open"
    priority: Literal["Low", "Medium", "High", "Urgent"] = "Medium"
    channel: str = Field(default="Support Chat", min_length=1, max_length=50)
    resolution_details: str | None = Field(default=None, max_length=4000)


class TicketUpdateRequest(BaseModel):
    subject: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = Field(default=None, min_length=1, max_length=4000)
    status: Literal["Open", "Pending", "Resolved"] | None = None
    priority: Literal["Low", "Medium", "High", "Urgent"] | None = None
    resolution_details: str | None = Field(default=None, max_length=4000)


class FeedbackRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    problem: str = Field(..., min_length=1, max_length=2000)
    solution: str = Field(..., min_length=1, max_length=4000)
    outcome: Literal["Worked", "Failed"]
    conversation_id: str | None = Field(default=None, max_length=128)
    message_id: int | None = None
    notes: str | None = Field(default=None, max_length=1000)


class CompareRequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=64)
    question: str = Field(..., min_length=1, max_length=4000)


# ---------------------------------------------------------------------------
# Serialization & DB Helpers
# ---------------------------------------------------------------------------


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _iso(dt: datetime | None) -> str | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def _parse_preferences(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(x).strip() for x in parsed if str(x).strip()]
    except Exception:
        pass
    return []


def _clean_preferences(items: list[str]) -> list[str]:
    seen = set()
    cleaned = []
    for item in items:
        s = str(item).strip()
        if s and s not in seen:
            seen.add(s)
            cleaned.append(s)
    return cleaned


def _serialize_customer(cust: Customer) -> dict:
    tickets = cust.tickets or []
    conversations = cust.conversations or []
    resolved_count = sum(1 for t in tickets if t.status == "Resolved")
    return {
        "id": cust.id,
        "name": cust.name,
        "email": cust.email,
        "company": cust.company,
        "plan": cust.plan,
        "region": cust.region,
        "device_info": cust.device_info,
        "preferences": _parse_preferences(cust.preferences_json),
        "notes": cust.notes,
        "created_at": _iso(cust.created_at),
        "updated_at": _iso(cust.updated_at),
        "conversations_count": len(conversations),
        "tickets_count": len(tickets),
        "resolved_tickets_count": resolved_count,
    }


def _serialize_message(
    msg: Message, feedback_map: dict[int, str] | None = None
) -> dict:
    recalled = []
    if msg.recalled_memories_json:
        try:
            parsed = json.loads(msg.recalled_memories_json)
            if isinstance(parsed, list):
                recalled = parsed
        except Exception:
            recalled = []

    return {
        "id": msg.id,
        "conversation_id": msg.conversation_id,
        "role": msg.role,
        "content": msg.content,
        "model": msg.model,
        "used_memory": msg.used_memory,
        "recalled_memories": recalled,
        "memory_stored": msg.memory_stored,
        "feedback": (feedback_map or {}).get(msg.id),
        "created_at": _iso(msg.created_at),
    }


def _serialize_conversation(conv: Conversation, include_messages: bool = False) -> dict:
    msgs = conv.messages or []
    last_msg = msgs[-1] if msgs else None
    data = {
        "id": conv.id,
        "customer_id": conv.customer_id,
        "customer_name": conv.customer.name if conv.customer else conv.customer_id,
        "title": conv.title,
        "use_memory": conv.use_memory,
        "message_count": len(msgs),
        "last_message_preview": (last_msg.content[:140] if last_msg else None),
        "created_at": _iso(conv.created_at),
        "updated_at": _iso(conv.updated_at),
    }
    if include_messages:
        fb_rows = conv.feedback_entries or []
        fb_map = {fb.message_id: fb.outcome for fb in fb_rows if fb.message_id is not None}
        data["messages"] = [_serialize_message(m, fb_map) for m in msgs]
    return data


def _serialize_ticket(ticket: SupportTicket) -> dict:
    return {
        "id": ticket.id,
        "customer_id": ticket.customer_id,
        "customer_name": ticket.customer.name if ticket.customer else ticket.customer_id,
        "customer_company": ticket.customer.company if ticket.customer else None,
        "conversation_id": ticket.conversation_id,
        "subject": ticket.subject,
        "description": ticket.description,
        "status": ticket.status,
        "priority": ticket.priority,
        "channel": ticket.channel,
        "resolution_details": ticket.resolution_details,
        "resolved_at": _iso(ticket.resolved_at),
        "created_at": _iso(ticket.created_at),
        "updated_at": _iso(ticket.updated_at),
    }


def _serialize_feedback(fb: SolutionFeedback) -> dict:
    return {
        "id": fb.id,
        "customer_id": fb.customer_id,
        "customer_name": fb.customer.name if fb.customer else fb.customer_id,
        "conversation_id": fb.conversation_id,
        "message_id": fb.message_id,
        "problem": fb.problem,
        "solution": fb.solution,
        "outcome": fb.outcome,
        "notes": fb.notes,
        "stored_in_hindsight": fb.stored_in_hindsight,
        "created_at": _iso(fb.created_at),
    }


def _serialize_memory_log(log: MemoryOperationLog) -> dict:
    return {
        "id": log.id,
        "customer_id": log.customer_id,
        "operation": log.operation,
        "status": log.status,
        "memory_count": log.memory_count,
        "details": log.details,
        "created_at": _iso(log.created_at),
    }


def _validate_customer_id(customer_id: str) -> str:
    cleaned = customer_id.strip()
    if not CUSTOMER_ID_PATTERN.match(cleaned):
        raise HTTPException(
            status_code=400,
            detail={
                "error": "invalid_customer_id",
                "message": "Customer ID must be 2-63 characters using only letters, numbers, '-' or '_'.",
            },
        )
    return cleaned


def _get_customer_ci(db: Session, customer_id: str) -> Customer | None:
    cleaned = _validate_customer_id(customer_id)
    return (
        db.query(Customer)
        .filter(func.lower(Customer.id) == cleaned.lower())
        .first()
    )


def _require_customer_ci(db: Session, customer_id: str) -> Customer:
    customer = _get_customer_ci(db, customer_id)
    if customer is None:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "customer_not_found",
                "message": f"Customer '{customer_id.strip()}' does not exist.",
            },
        )
    return customer


def _log_memory_op(
    db: Session,
    customer_id: str | None,
    operation: str,
    status: str,
    memory_count: int = 0,
    details: str | None = None,
) -> None:
    db.add(
        MemoryOperationLog(
            customer_id=customer_id,
            operation=operation,
            status=status,
            memory_count=memory_count,
            details=details,
        )
    )


def _generate_ticket_id(db: Session) -> str:
    ids = [row[0] for row in db.query(SupportTicket.id).all()]
    max_num = 1000
    for tid in ids:
        if isinstance(tid, str) and tid.startswith("TKT-"):
            suffix = tid[4:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    candidate = max_num + 1
    while db.get(SupportTicket, f"TKT-{candidate}") is not None:
        candidate += 1
    return f"TKT-{candidate}"


# ---------------------------------------------------------------------------
# Health & Service Status Endpoints
# ---------------------------------------------------------------------------


@app.get("/health")
def health_check():
    """Return service health status."""
    return {"status": "ok", "service": "recalldesk-ai-backend"}


@app.get("/api/groq/status")
def groq_status():
    """Return live Groq API configuration and connectivity status without exposing keys."""
    return check_groq_status()


@app.get("/api/hindsight/status")
def hindsight_status():
    """Return live Hindsight Cloud configuration and connectivity status without exposing keys."""
    return check_hindsight_status()


# ---------------------------------------------------------------------------
# Customer Management Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/customers")
def list_customers(
    search: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
):
    query = db.query(Customer)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Customer.id.ilike(term),
                Customer.name.ilike(term),
                Customer.email.ilike(term),
                Customer.company.ilike(term),
            )
        )
    customers = query.order_by(Customer.updated_at.desc()).all()
    return {
        "total": len(customers),
        "items": [_serialize_customer(c) for c in customers],
    }


@app.post("/api/customers", status_code=201)
def create_customer(payload: CustomerCreateRequest, db: Session = Depends(get_db)):
    existing = _get_customer_ci(db, payload.id)
    if existing is not None:
        raise HTTPException(
            status_code=409,
            detail={
                "error": "duplicate_customer_id",
                "message": f"A customer with ID '{payload.id}' already exists (case-insensitive match with '{existing.id}').",
            },
        )

    customer = Customer(
        id=payload.id,
        hindsight_bank_id=generate_unique_customer_bank_id(payload.id),
        name=payload.name,
        email=payload.email,
        company=payload.company.strip() if payload.company else None,
        plan=payload.plan.strip() if payload.plan else None,
        region=payload.region.strip() if payload.region else None,
        device_info=payload.device_info.strip() if payload.device_info else None,
        preferences_json=json.dumps(_clean_preferences(payload.preferences)),
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return _serialize_customer(customer)


@app.get("/api/customers/{customer_id}")
def get_customer_detail(customer_id: str, db: Session = Depends(get_db)):
    customer = _require_customer_ci(db, customer_id)

    return {
        "customer": _serialize_customer(customer),
        "conversations": [
            _serialize_conversation(c, include_messages=False)
            for c in customer.conversations
        ],
        "tickets": [_serialize_ticket(t) for t in customer.tickets],
        "feedback_history": [
            _serialize_feedback(fb) for fb in customer.feedback_entries
        ],
    }


@app.put("/api/customers/{customer_id}")
def update_customer(
    customer_id: str,
    payload: CustomerUpdateRequest,
    db: Session = Depends(get_db),
):
    customer = _require_customer_ci(db, customer_id)

    customer.name = payload.name
    customer.email = payload.email
    customer.company = payload.company.strip() if payload.company else None
    customer.plan = payload.plan.strip() if payload.plan else None
    customer.region = payload.region.strip() if payload.region else None
    customer.device_info = payload.device_info.strip() if payload.device_info else None
    customer.preferences_json = json.dumps(_clean_preferences(payload.preferences))
    customer.notes = payload.notes.strip() if payload.notes else None
    customer.updated_at = _utc_now()

    db.commit()
    db.refresh(customer)
    return _serialize_customer(customer)


@app.delete("/api/customers/{customer_id}")
def delete_customer(customer_id: str, db: Session = Depends(get_db)):
    customer = _require_customer_ci(db, customer_id)
    deleted_id = customer.id
    db.delete(customer)
    db.commit()
    return {"deleted": True, "customer_id": deleted_id}


# ---------------------------------------------------------------------------
# Conversation & Chat History Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/conversations")
def list_conversations(
    customer_id: str | None = Query(default=None, max_length=64),
    db: Session = Depends(get_db),
):
    query = db.query(Conversation)
    if customer_id and customer_id.strip():
        customer = _require_customer_ci(db, customer_id)
        query = query.filter(Conversation.customer_id == customer.id)
    conversations = query.order_by(Conversation.updated_at.desc()).all()
    return {
        "total": len(conversations),
        "items": [_serialize_conversation(c, include_messages=False) for c in conversations],
    }


@app.post("/api/conversations", status_code=201)
def create_conversation(
    payload: ConversationCreateRequest, db: Session = Depends(get_db)
):
    customer = _require_customer_ci(db, payload.customer_id)
    conv_id = f"conv-{customer.id.lower()}-{uuid.uuid4().hex[:8]}"
    conv = Conversation(
        id=conv_id,
        customer_id=customer.id,
        title=(payload.title or "New Conversation").strip()[:200],
        use_memory=payload.use_memory,
    )
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return _serialize_conversation(conv, include_messages=True)


@app.get("/api/conversations/{conversation_id}")
def get_conversation_detail(conversation_id: str, db: Session = Depends(get_db)):
    conv = db.get(Conversation, conversation_id.strip())
    if conv is None:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "conversation_not_found",
                "message": "Conversation not found.",
            },
        )
    return _serialize_conversation(conv, include_messages=True)


@app.delete("/api/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, db: Session = Depends(get_db)):
    conv = db.get(Conversation, conversation_id.strip())
    if conv is None:
        raise HTTPException(
            status_code=404,
            detail={
                "error": "conversation_not_found",
                "message": "Conversation not found.",
            },
        )
    db.delete(conv)
    db.commit()
    return {"deleted": True, "conversation_id": conversation_id}


# ---------------------------------------------------------------------------
# Chat, Memories, Feedback & Comparison Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/memories/{customer_id}")
def get_customer_memories(
    customer_id: str,
    limit: int = Query(default=100, ge=1, le=500),
    search_query: str | None = Query(default=None, max_length=300),
    fact_type: str | None = Query(default=None, max_length=64),
    db: Session = Depends(get_db),
):
    """Fetch actual stored Hindsight memory units for a specific registered customer."""
    customer = _require_customer_ci(db, customer_id)
    try:
        res = list_customer_memories(
            customer_id=customer.id,
            limit=limit,
            search_query=search_query,
            fact_type=fact_type,
            bank_id=customer.hindsight_bank_id,
        )
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="list",
            status="success",
            memory_count=int(res.get("total") or len(res.get("items", []))),
        )
        db.commit()
        return res
    except HindsightServiceError as exc:
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="list",
            status="error",
            memory_count=0,
            details=exc.message,
        )
        db.commit()
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error": exc.error_code, "message": exc.message},
        ) from exc


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(payload: ChatRequest, db: Session = Depends(get_db)):
    """
    Generate a customer support reply via Groq, persist messages in SQLite,
    and when use_memory is True, recall and retain long-term memories in Hindsight.
    Never saves empty conversations if Groq fails.
    """
    customer = _require_customer_ci(db, payload.customer_id)
    conv_id = payload.conversation_id.strip()
    existing_conv = db.get(Conversation, conv_id)

    if existing_conv is not None and existing_conv.customer_id != customer.id:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "conversation_customer_mismatch",
                "message": "This conversation belongs to a different customer.",
            },
        )

    existing_turns = (
        [{"role": m.role, "content": m.content} for m in (existing_conv.messages or [])]
        if existing_conv is not None
        else []
    )

    recalled_memories: list[dict] = []
    memory_used = False
    memory_stored = False
    memory_error: str | None = None

    if payload.use_memory:
        try:
            recalled_memories = recall_customer_memories(
                customer_id=customer.id,
                query=payload.message,
                bank_id=customer.hindsight_bank_id,
            )
            memory_used = True
            _log_memory_op(
                db,
                customer_id=customer.id,
                operation="recall",
                status="success",
                memory_count=len(recalled_memories),
            )
        except HindsightServiceError as exc:
            memory_error = f"Memory retrieval failed: {exc.message}"
            recalled_memories = []
            memory_used = False
            _log_memory_op(
                db,
                customer_id=customer.id,
                operation="recall",
                status="error",
                memory_count=0,
                details=exc.message,
            )

    try:
        groq_result = generate_chat_reply(
            customer_id=customer.id,
            conversation_id=conv_id,
            user_message=payload.message,
            memory_enabled=memory_used,
            retrieved_memories=recalled_memories if memory_used else None,
            conversation_history=existing_turns,
        )
    except GroqServiceError as exc:
        # Commit only recall log if any; never create an empty Conversation row on Groq failure
        db.commit()
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error": exc.error_code, "message": exc.message},
        ) from exc

    if payload.use_memory:
        try:
            retain_result = retain_customer_interaction(
                customer_id=customer.id,
                conversation_id=conv_id,
                user_message=payload.message,
                assistant_reply=groq_result["reply"],
                bank_id=customer.hindsight_bank_id,
            )
            memory_stored = bool(retain_result.get("success"))
            if memory_stored:
                _log_memory_op(
                    db,
                    customer_id=customer.id,
                    operation="retain",
                    status="success",
                    memory_count=int(retain_result.get("items_count") or 1),
                )
            else:
                retain_fail = "Hindsight retain returned success=False."
                memory_error = (
                    f"{memory_error} | {retain_fail}" if memory_error else retain_fail
                )
                _log_memory_op(
                    db,
                    customer_id=customer.id,
                    operation="retain",
                    status="error",
                    memory_count=0,
                    details=retain_fail,
                )
        except HindsightServiceError as exc:
            retain_msg = f"Memory storage failed: {exc.message}"
            memory_error = f"{memory_error} | {retain_msg}" if memory_error else retain_msg
            _log_memory_op(
                db,
                customer_id=customer.id,
                operation="retain",
                status="error",
                memory_count=0,
                details=exc.message,
            )

    conv = existing_conv
    if conv is None:
        conv = Conversation(
            id=conv_id,
            customer_id=customer.id,
            title=payload.message.strip()[:80] or "New Conversation",
            use_memory=payload.use_memory,
        )
        db.add(conv)
        db.flush()
    else:
        conv.use_memory = payload.use_memory
        if conv.title == "New Conversation":
            conv.title = payload.message.strip()[:80] or "New Conversation"

    user_msg_row = Message(
        conversation_id=conv.id,
        role="user",
        content=payload.message.strip(),
        used_memory=False,
        memory_stored=False,
    )
    assistant_msg_row = Message(
        conversation_id=conv.id,
        role="assistant",
        content=groq_result["reply"],
        model=groq_result["model"],
        used_memory=memory_used,
        recalled_memories_json=json.dumps(recalled_memories)
        if recalled_memories
        else None,
        memory_stored=memory_stored,
    )
    conv.updated_at = _utc_now()
    db.add(user_msg_row)
    db.add(assistant_msg_row)
    db.commit()
    db.refresh(user_msg_row)
    db.refresh(assistant_msg_row)

    return {
        "reply": groq_result["reply"],
        "model": groq_result["model"],
        "customer_id": customer.id,
        "conversation_id": conv.id,
        "user_message_id": user_msg_row.id,
        "assistant_message_id": assistant_msg_row.id,
        "use_memory": payload.use_memory,
        "memory_used": memory_used,
        "memories_recalled": recalled_memories,
        "memory_stored": memory_stored,
        "memory_error": memory_error,
        "usage": groq_result.get("usage"),
    }


@app.post("/api/feedback")
def feedback_endpoint(payload: FeedbackRequest, db: Session = Depends(get_db)):
    """Store confirmed Worked or Failed solution outcome in Hindsight Cloud and SQLite."""
    customer = _require_customer_ci(db, payload.customer_id)

    conv_id = payload.conversation_id.strip() if payload.conversation_id else None
    conv = None
    if conv_id:
        conv = db.get(Conversation, conv_id)
        if conv is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "conversation_not_found",
                    "message": f"Conversation '{conv_id}' does not exist.",
                },
            )
        if conv.customer_id != customer.id:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "conversation_customer_mismatch",
                    "message": "Conversation does not belong to the selected customer.",
                },
            )

    msg_id = payload.message_id
    if msg_id is not None:
        msg = db.get(Message, msg_id)
        if msg is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "message_not_found",
                    "message": f"Message {msg_id} does not exist.",
                },
            )
        if conv is not None and msg.conversation_id != conv.id:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "message_conversation_mismatch",
                    "message": "Message does not belong to the specified conversation.",
                },
            )
        msg_conv = db.get(Conversation, msg.conversation_id)
        if msg_conv is None or msg_conv.customer_id != customer.id:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "message_customer_mismatch",
                    "message": "Message does not belong to the selected customer.",
                },
            )
        if conv_id is None:
            conv_id = msg.conversation_id

        dup_msg_fb = (
            db.query(SolutionFeedback)
            .filter(SolutionFeedback.message_id == msg_id)
            .first()
        )
        if dup_msg_fb is not None:
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "duplicate_feedback",
                    "message": "Feedback has already been recorded for this message.",
                },
            )
    else:
        dup_fb = (
            db.query(SolutionFeedback)
            .filter(
                SolutionFeedback.customer_id == customer.id,
                SolutionFeedback.conversation_id == conv_id,
                SolutionFeedback.problem == payload.problem.strip(),
                SolutionFeedback.solution == payload.solution.strip(),
                SolutionFeedback.outcome == payload.outcome,
            )
            .first()
        )
        if dup_fb is not None:
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "duplicate_feedback",
                    "message": "Identical feedback has already been recorded.",
                },
            )

    try:
        result = retain_customer_feedback(
            customer_id=customer.id,
            problem=payload.problem,
            solution=payload.solution,
            outcome=payload.outcome,
            conversation_id=conv_id,
            notes=payload.notes,
            bank_id=customer.hindsight_bank_id,
        )
    except HindsightServiceError as exc:
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="feedback",
            status="error",
            memory_count=0,
            details=exc.message,
        )
        db.commit()
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error": exc.error_code, "message": exc.message},
        ) from exc

    stored_ok = bool(result.get("success"))
    if not stored_ok:
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="feedback",
            status="error",
            memory_count=0,
            details="Hindsight retain returned success=False.",
        )
        db.commit()
        raise HTTPException(
            status_code=502,
            detail={
                "error": "hindsight_retain_failed",
                "message": "Hindsight did not confirm storing feedback.",
            },
        )

    fb_row = SolutionFeedback(
        customer_id=customer.id,
        conversation_id=conv_id,
        message_id=msg_id,
        problem=payload.problem.strip(),
        solution=payload.solution.strip(),
        outcome=result["outcome"],
        notes=payload.notes.strip() if payload.notes else None,
        stored_in_hindsight=True,
    )
    db.add(fb_row)
    _log_memory_op(
        db,
        customer_id=customer.id,
        operation="feedback",
        status="success",
        memory_count=int(result.get("items_count") or 1),
        details=f"Confirmed outcome: {result['outcome']}",
    )
    db.commit()
    db.refresh(fb_row)

    return {
        **result,
        "feedback_id": fb_row.id,
        "message": f"Recorded outcome '{result['outcome']}' in Hindsight and SQLite.",
    }


@app.post("/api/compare")
def compare_endpoint(payload: CompareRequest, db: Session = Depends(get_db)):
    """
    Generate two real Groq responses concurrently for the same question using
    identical model and settings:
    1) Without Hindsight memory
    2) With Hindsight memory
    Read-only: never writes new memories to Hindsight.
    """
    customer = _require_customer_ci(db, payload.customer_id)
    recalled_memories: list[dict] = []
    memory_error: str | None = None

    try:
        recalled_memories = recall_customer_memories(
            customer_id=customer.id,
            query=payload.question,
            bank_id=customer.hindsight_bank_id,
        )
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="compare_recall",
            status="success",
            memory_count=len(recalled_memories),
        )
    except HindsightServiceError as exc:
        memory_error = f"Memory retrieval failed: {exc.message}"
        recalled_memories = []
        _log_memory_op(
            db,
            customer_id=customer.id,
            operation="compare_recall",
            status="error",
            memory_count=0,
            details=exc.message,
        )

    db.commit()

    try:
        with ThreadPoolExecutor(max_workers=2) as executor:
            fut_without = executor.submit(
                generate_comparison_reply,
                customer.id,
                payload.question,
                False,
                None,
            )
            fut_with = executor.submit(
                generate_comparison_reply,
                customer.id,
                payload.question,
                bool(memory_error is None),
                recalled_memories if memory_error is None else None,
            )
            without_memory = fut_without.result()
            with_memory = fut_with.result()
    except GroqServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail={"error": exc.error_code, "message": exc.message},
        ) from exc

    grouped = classify_retrieved_memories(recalled_memories)
    past_issues = [m["text"] for m in grouped["context"][:5]]

    return {
        "customer_id": customer.id,
        "question": payload.question,
        "model": with_memory["model"],
        "without_memory_reply": without_memory["reply"],
        "with_memory_reply": with_memory["reply"],
        "without_memory_time_ms": without_memory["response_time_ms"],
        "with_memory_time_ms": with_memory["response_time_ms"],
        "memories_recalled": recalled_memories,
        "memory_summary": {
            "past_issues": past_issues,
            "successful_solutions": [m["text"] for m in grouped["successful"][:5]],
            "failed_solutions": [m["text"] for m in grouped["failed"][:5]],
        },
        "memory_error": memory_error,
    }


# ---------------------------------------------------------------------------
# Support Ticket Endpoints
# ---------------------------------------------------------------------------


@app.get("/api/tickets")
def list_tickets(
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, max_length=30),
    priority: str | None = Query(default=None, max_length=30),
    customer_id: str | None = Query(default=None, max_length=64),
    db: Session = Depends(get_db),
):
    query = db.query(SupportTicket).join(Customer)
    if status and status != "All":
        query = query.filter(SupportTicket.status == status)
    if priority and priority != "All":
        query = query.filter(SupportTicket.priority == priority)
    if customer_id and customer_id.strip():
        customer = _require_customer_ci(db, customer_id)
        query = query.filter(SupportTicket.customer_id == customer.id)
    if search and search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                SupportTicket.id.ilike(term),
                SupportTicket.subject.ilike(term),
                SupportTicket.description.ilike(term),
                Customer.name.ilike(term),
                Customer.company.ilike(term),
                Customer.id.ilike(term),
            )
        )

    tickets = query.order_by(SupportTicket.updated_at.desc()).all()
    return {
        "total": len(tickets),
        "items": [_serialize_ticket(t) for t in tickets],
    }


@app.post("/api/tickets", status_code=201)
def create_ticket(payload: TicketCreateRequest, db: Session = Depends(get_db)):
    customer = _require_customer_ci(db, payload.customer_id)

    conv_id = payload.conversation_id.strip() if payload.conversation_id else None
    if conv_id:
        conv = db.get(Conversation, conv_id)
        if conv is None:
            raise HTTPException(
                status_code=404,
                detail={
                    "error": "conversation_not_found",
                    "message": f"Conversation '{conv_id}' does not exist.",
                },
            )
        if conv.customer_id != customer.id:
            raise HTTPException(
                status_code=400,
                detail={
                    "error": "conversation_customer_mismatch",
                    "message": "Conversation does not belong to the selected customer.",
                },
            )

    resolved_at = _utc_now() if payload.status == "Resolved" else None

    last_err = None
    for _ in range(3):
        ticket_id = _generate_ticket_id(db)
        ticket = SupportTicket(
            id=ticket_id,
            customer_id=customer.id,
            conversation_id=conv_id,
            subject=payload.subject.strip(),
            description=payload.description.strip(),
            status=payload.status,
            priority=payload.priority,
            channel=payload.channel.strip(),
            resolution_details=(
                payload.resolution_details.strip()
                if payload.resolution_details
                else None
            ),
            resolved_at=resolved_at,
        )
        db.add(ticket)
        try:
            db.commit()
            db.refresh(ticket)
            return _serialize_ticket(ticket)
        except IntegrityError as exc:
            db.rollback()
            last_err = exc

    raise HTTPException(
        status_code=409,
        detail={
            "error": "ticket_id_collision",
            "message": "Could not allocate a unique ticket ID. Please retry.",
        },
    ) from last_err


@app.put("/api/tickets/{ticket_id}")
def update_ticket(
    ticket_id: str, payload: TicketUpdateRequest, db: Session = Depends(get_db)
):
    ticket = db.get(SupportTicket, ticket_id.strip())
    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail={"error": "ticket_not_found", "message": "Ticket not found."},
        )

    if payload.subject is not None:
        ticket.subject = payload.subject.strip()
    if payload.description is not None:
        ticket.description = payload.description.strip()
    if payload.priority is not None:
        ticket.priority = payload.priority
    if payload.resolution_details is not None:
        ticket.resolution_details = payload.resolution_details.strip() or None
    if payload.status is not None:
        ticket.status = payload.status
        if payload.status == "Resolved" and ticket.resolved_at is None:
            ticket.resolved_at = _utc_now()
        elif payload.status != "Resolved":
            ticket.resolved_at = None

    ticket.updated_at = _utc_now()
    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket)


@app.delete("/api/tickets/{ticket_id}")
def delete_ticket(ticket_id: str, db: Session = Depends(get_db)):
    ticket = db.get(SupportTicket, ticket_id.strip())
    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail={"error": "ticket_not_found", "message": "Ticket not found."},
        )
    db.delete(ticket)
    db.commit()
    return {"deleted": True, "ticket_id": ticket_id}


# ---------------------------------------------------------------------------
# Real Dashboard Endpoint
# ---------------------------------------------------------------------------


@app.get("/api/dashboard")
def get_dashboard(db: Session = Depends(get_db)):
    """Return real metrics calculated from SQLite tables and Hindsight Cloud."""
    total_customers = db.query(func.count(Customer.id)).scalar() or 0
    total_conversations = db.query(func.count(Conversation.id)).scalar() or 0
    total_tickets = db.query(func.count(SupportTicket.id)).scalar() or 0
    resolved_tickets = (
        db.query(func.count(SupportTicket.id))
        .filter(SupportTicket.status == "Resolved")
        .scalar()
        or 0
    )
    open_tickets = (
        db.query(func.count(SupportTicket.id))
        .filter(SupportTicket.status == "Open")
        .scalar()
        or 0
    )
    pending_tickets = (
        db.query(func.count(SupportTicket.id))
        .filter(SupportTicket.status == "Pending")
        .scalar()
        or 0
    )

    resolution_rate = (
        round((resolved_tickets / total_tickets) * 100, 1)
        if total_tickets > 0
        else None
    )

    # Real Hindsight stored memory count across registered customer banks
    bank_ids = [row[0] for row in db.query(Customer.hindsight_bank_id).all() if row[0]]
    hindsight_counts = count_memories_for_customers(bank_ids)

    # Daily analytics over the last 7 UTC days from actual SQLite records
    today = _utc_now().date()
    days = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
    day_buckets = {
        d.isoformat(): {
            "date": d.isoformat(),
            "day": d.strftime("%b %d"),
            "conversations": 0,
            "resolved": 0,
        }
        for d in days
    }

    start_dt = datetime.combine(days[0], datetime.min.time(), tzinfo=timezone.utc)
    recent_convs = (
        db.query(Conversation)
        .filter(Conversation.created_at >= start_dt)
        .all()
    )
    for conv in recent_convs:
        if conv.created_at:
            key = conv.created_at.date().isoformat()
            if key in day_buckets:
                day_buckets[key]["conversations"] += 1

    recent_resolved_tickets = (
        db.query(SupportTicket)
        .filter(
            SupportTicket.status == "Resolved",
            SupportTicket.resolved_at.isnot(None),
            SupportTicket.resolved_at >= start_dt,
        )
        .all()
    )
    for t in recent_resolved_tickets:
        if t.resolved_at:
            key = t.resolved_at.date().isoformat()
            if key in day_buckets:
                day_buckets[key]["resolved"] += 1

    # Recent interactions (latest conversations)
    latest_conversations = (
        db.query(Conversation)
        .order_by(Conversation.updated_at.desc())
        .limit(5)
        .all()
    )

    # Recent solution feedback (Worked / Failed)
    worked_count = (
        db.query(func.count(SolutionFeedback.id))
        .filter(SolutionFeedback.outcome == "Worked")
        .scalar()
        or 0
    )
    failed_count = (
        db.query(func.count(SolutionFeedback.id))
        .filter(SolutionFeedback.outcome == "Failed")
        .scalar()
        or 0
    )
    recent_solutions = (
        db.query(SolutionFeedback)
        .order_by(SolutionFeedback.created_at.desc())
        .limit(6)
        .all()
    )

    recent_logs = (
        db.query(MemoryOperationLog)
        .order_by(MemoryOperationLog.created_at.desc())
        .limit(6)
        .all()
    )

    return {
        "stats": {
            "total_customers": total_customers,
            "total_conversations": total_conversations,
            "total_tickets": total_tickets,
            "resolved_tickets": resolved_tickets,
            "open_tickets": open_tickets,
            "pending_tickets": pending_tickets,
            "resolution_rate": resolution_rate,
            "memories_stored": hindsight_counts["total"],
            "memories_available": hindsight_counts["available"],
            "memories_error": hindsight_counts["error"],
            "worked_solutions": worked_count,
            "failed_solutions": failed_count,
        },
        "daily_analytics": list(day_buckets.values()),
        "recent_interactions": [
            _serialize_conversation(c, include_messages=False)
            for c in latest_conversations
        ],
        "recent_solutions": [_serialize_feedback(fb) for fb in recent_solutions],
        "recent_memory_logs": [_serialize_memory_log(l) for l in recent_logs],
    }
