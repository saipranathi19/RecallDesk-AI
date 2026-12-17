import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BACKEND_DIR.parent
sys.path.insert(0, str(BACKEND_DIR))

from database import Base, get_db  # noqa: E402
from groq_service import GroqServiceError, classify_retrieved_memories  # noqa: E402
from main import app  # noqa: E402
from models import Conversation, Customer, MemoryOperationLog, Message  # noqa: E402


class RecallDeskRegressionTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        Base.metadata.create_all(bind=self.engine)
        self.TestingSessionLocal = sessionmaker(
            autocommit=False, autoflush=False, bind=self.engine
        )

        def override_get_db():
            db = self.TestingSessionLocal()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=self.engine)
        self.engine.dispose()

    def test_security_env_example_and_gitignore(self):
        env_example = (ROOT_DIR / ".env.example").read_text(encoding="utf-8")
        self.assertNotIn("gsk_", env_example)
        self.assertNotIn("hsk_", env_example)

        gitignore = (ROOT_DIR / ".gitignore").read_text(encoding="utf-8")
        for required_entry in (".env", "*.db", ".venv/", "*.log", "frontend/dist/"):
            self.assertIn(required_entry, gitignore)

    def test_customer_memory_isolation_case_insensitive_and_reuse(self):
        # 1. Create customer CUST-ISO-10
        r1 = self.client.post(
            "/api/customers",
            json={"id": "CUST-ISO-10", "name": "Alice Tester"},
        )
        self.assertEqual(r1.status_code, 201)

        # 2. Case-insensitive duplicate rejected
        r_dup = self.client.post(
            "/api/customers",
            json={"id": "cust-iso-10", "name": "Collision Tester"},
        )
        self.assertEqual(r_dup.status_code, 409)

        # 3. Invalid ID and non-existent customer rejected
        r_bad = self.client.get("/api/memories/bad%20id!")
        self.assertEqual(r_bad.status_code, 400)

        r_missing = self.client.get("/api/memories/CUST-DOES-NOT-EXIST")
        self.assertEqual(r_missing.status_code, 404)

        r_chat_missing = self.client.post(
            "/api/chat",
            json={
                "customer_id": "CUST-DOES-NOT-EXIST",
                "conversation_id": "conv-missing-1",
                "message": "Hello",
                "use_memory": False,
            },
        )
        self.assertEqual(r_chat_missing.status_code, 404)

        # 4. Deleted & reused customer ID gets a new hindsight_bank_id
        with self.TestingSessionLocal() as db:
            first_bank = db.get(Customer, "CUST-ISO-10").hindsight_bank_id

        r_del = self.client.delete("/api/customers/CUST-ISO-10")
        self.assertEqual(r_del.status_code, 200)

        r2 = self.client.post(
            "/api/customers",
            json={"id": "CUST-ISO-10", "name": "New Owner Same ID"},
        )
        self.assertEqual(r2.status_code, 201)
        with self.TestingSessionLocal() as db:
            second_bank = db.get(Customer, "CUST-ISO-10").hindsight_bank_id
        self.assertNotEqual(first_bank, second_bank)

    def test_customer_ownership_validation_on_feedback_and_tickets(self):
        self.client.post("/api/customers", json={"id": "CUST-OWN-A", "name": "Owner A"})
        self.client.post("/api/customers", json={"id": "CUST-OWN-B", "name": "Owner B"})

        conv_a = self.client.post(
            "/api/conversations",
            json={"customer_id": "CUST-OWN-A", "title": "Conv A"},
        ).json()
        conv_b = self.client.post(
            "/api/conversations",
            json={"customer_id": "CUST-OWN-B", "title": "Conv B"},
        ).json()

        with self.TestingSessionLocal() as db:
            msg_a = Message(
                conversation_id=conv_a["id"],
                role="assistant",
                content="Suggested billing credit.",
            )
            db.add(msg_a)
            db.commit()
            db.refresh(msg_a)
            msg_a_id = msg_a.id

        # Feedback claiming CUST-OWN-B for CUST-OWN-A's conversation -> 400
        r_fb_bad_conv = self.client.post(
            "/api/feedback",
            json={
                "customer_id": "CUST-OWN-B",
                "conversation_id": conv_a["id"],
                "problem": "Billing charge",
                "solution": "Credit memo",
                "outcome": "Worked",
            },
        )
        self.assertEqual(r_fb_bad_conv.status_code, 400)

        # Feedback claiming conv_b with msg_a_id -> 400
        r_fb_bad_msg = self.client.post(
            "/api/feedback",
            json={
                "customer_id": "CUST-OWN-B",
                "conversation_id": conv_b["id"],
                "message_id": msg_a_id,
                "problem": "Billing charge",
                "solution": "Credit memo",
                "outcome": "Worked",
            },
        )
        self.assertEqual(r_fb_bad_msg.status_code, 400)

        # Ticket claiming CUST-OWN-B with CUST-OWN-A's conversation -> 400
        r_tkt_bad = self.client.post(
            "/api/tickets",
            json={
                "customer_id": "CUST-OWN-B",
                "conversation_id": conv_a["id"],
                "subject": "Mismatched ticket",
                "description": "Should be rejected",
            },
        )
        self.assertEqual(r_tkt_bad.status_code, 400)

    def test_no_empty_conversation_on_groq_failure_and_retention_error_log(self):
        self.client.post("/api/customers", json={"id": "CUST-ERR-1", "name": "Error Test"})

        with patch(
            "main.generate_chat_reply",
            side_effect=GroqServiceError(503, "Simulated Groq outage", "connection_error"),
        ):
            r_fail = self.client.post(
                "/api/chat",
                json={
                    "customer_id": "CUST-ERR-1",
                    "conversation_id": "conv-should-not-persist",
                    "message": "Hello, please help",
                    "use_memory": False,
                },
            )
            self.assertEqual(r_fail.status_code, 503)

        with self.TestingSessionLocal() as db:
            self.assertIsNone(db.get(Conversation, "conv-should-not-persist"))

        # Retention returning success=False must log status='error'
        with (
            patch("main.recall_customer_memories", return_value=[]),
            patch(
                "main.generate_chat_reply",
                return_value={
                    "reply": "Here are 3 steps.",
                    "model": "openai/gpt-oss-120b",
                    "customer_id": "CUST-ERR-1",
                    "conversation_id": "conv-ret-fail",
                    "usage": None,
                    "response_time_ms": 120,
                },
            ),
            patch(
                "main.retain_customer_interaction",
                return_value={"success": False, "bank_id": "b", "items_count": 0},
            ),
        ):
            r_ok = self.client.post(
                "/api/chat",
                json={
                    "customer_id": "CUST-ERR-1",
                    "conversation_id": "conv-ret-fail",
                    "message": "Test retention failure logging",
                    "use_memory": True,
                },
            )
            self.assertEqual(r_ok.status_code, 200)
            body = r_ok.json()
            self.assertFalse(body["memory_stored"])
            self.assertIn("success=False", body["memory_error"])

        with self.TestingSessionLocal() as db:
            retain_log = (
                db.query(MemoryOperationLog)
                .filter(
                    MemoryOperationLog.customer_id == "CUST-ERR-1",
                    MemoryOperationLog.operation == "retain",
                )
                .first()
            )
            self.assertIsNotNone(retain_log)
            self.assertEqual(retain_log.status, "error")

    def test_domain_agnostic_classification_duplicate_feedback_and_ticket_ids(self):
        # Domain-agnostic classification on a billing/refund scenario
        records = [
            {
                "id": "m1",
                "type": "world",
                "context": "confirmed_solution_worked",
                "tags": ["customer_feedback", "outcome:worked"],
                "metadata": {
                    "outcome": "Worked",
                    "problem": "Duplicate invoice charge on annual billing renewal",
                    "solution": "Issued prorated credit memo CM-402 and enabled idempotency keys",
                },
                "text": "Customer experienced Duplicate invoice charge on annual billing renewal.",
            },
            {
                "id": "m2",
                "type": "world",
                "context": "confirmed_solution_worked",
                "tags": ["customer_feedback", "outcome:worked"],
                "metadata": {
                    "outcome": "Worked",
                    "problem": "Duplicate invoice charge on annual billing renewal",
                    "solution": "Issued prorated credit memo CM-402 and enabled idempotency keys",
                },
                "text": "Issued prorated credit memo CM-402 and enabled idempotency keys resolved the issue.",
            },
            {
                "id": "m3",
                "type": "world",
                "context": "confirmed_solution_failed",
                "tags": ["customer_feedback", "outcome:failed"],
                "metadata": {
                    "outcome": "Failed",
                    "problem": "Duplicate invoice charge on annual billing renewal",
                    "solution": "Toggling auto-renew off and back on",
                },
                "text": "Toggling auto-renew off and back on did not resolve the charge.",
            },
        ]
        grouped = classify_retrieved_memories(records)
        self.assertEqual(len(grouped["successful"]), 1)
        self.assertIn("CM-402", grouped["successful"][0]["text"])
        self.assertEqual(len(grouped["failed"]), 1)
        self.assertIn("auto-renew", grouped["failed"][0]["text"])
        self.assertEqual(len(grouped["context"]), 1)
        self.assertIn("Duplicate invoice charge", grouped["context"][0]["text"])

        # Duplicate feedback rejection + monotonic ticket IDs after deletion
        self.client.post("/api/customers", json={"id": "CUST-MISC-1", "name": "Misc Tester"})
        conv = self.client.post(
            "/api/conversations",
            json={"customer_id": "CUST-MISC-1", "title": "Billing"},
        ).json()
        with self.TestingSessionLocal() as db:
            msg = Message(
                conversation_id=conv["id"], role="assistant", content="Credit memo CM-402"
            )
            db.add(msg)
            db.commit()
            db.refresh(msg)
            msg_id = msg.id

        with patch(
            "main.retain_customer_feedback",
            return_value={
                "success": True,
                "bank_id": "b",
                "customer_id": "CUST-MISC-1",
                "outcome": "Worked",
                "items_count": 1,
            },
        ):
            r_fb1 = self.client.post(
                "/api/feedback",
                json={
                    "customer_id": "CUST-MISC-1",
                    "conversation_id": conv["id"],
                    "message_id": msg_id,
                    "problem": "Duplicate invoice",
                    "solution": "Credit memo CM-402",
                    "outcome": "Worked",
                },
            )
            self.assertEqual(r_fb1.status_code, 200)

            r_fb_dup = self.client.post(
                "/api/feedback",
                json={
                    "customer_id": "CUST-MISC-1",
                    "conversation_id": conv["id"],
                    "message_id": msg_id,
                    "problem": "Duplicate invoice",
                    "solution": "Credit memo CM-402",
                    "outcome": "Worked",
                },
            )
            self.assertEqual(r_fb_dup.status_code, 409)

        t1 = self.client.post(
            "/api/tickets",
            json={
                "customer_id": "CUST-MISC-1",
                "subject": "Ticket 1",
                "description": "Desc 1",
            },
        ).json()
        t2 = self.client.post(
            "/api/tickets",
            json={
                "customer_id": "CUST-MISC-1",
                "subject": "Ticket 2",
                "description": "Desc 2",
            },
        ).json()
        self.client.delete(f"/api/tickets/{t1['id']}")
        t3 = self.client.post(
            "/api/tickets",
            json={
                "customer_id": "CUST-MISC-1",
                "subject": "Ticket 3",
                "description": "Desc 3",
            },
        ).json()
        self.assertNotIn(t3["id"], {t1["id"], t2["id"]})


if __name__ == "__main__":
    unittest.main(verbosity=2)
