# RecallDesk AI

**Support that remembers. Intelligence that improves.**

RecallDesk AI is an intelligent customer support platform built for the Hindsight Hackathon. It combines **Groq** inference, **Hindsight Cloud** persistent customer memory, **FastAPI**, **SQLite**, and a **React + Tailwind CSS** dashboard so support agents and AI assistants remember past customer issues, preferences, and verified outcomes across conversations.

---

## Problem Statement

Most AI customer support chatbots are **stateless** across sessions. Every time a customer opens a new support chat:
- The assistant forgets the customer's environment, preferences, and previous complaints.
- It repeats troubleshooting steps that **already failed** for that customer (such as advising a router restart or cancelling a subscription when those steps previously failed).
- It fails to surface solutions that **already worked** in prior resolved incidents.

---

## Proposed Solution

RecallDesk AI pairs fast LLM support generation (**Groq**) with structured, persistent, per-customer memory (**Hindsight Cloud** via `hindsight-client`) and relational operational tracking (**SQLite + SQLAlchemy**):
- Each registered customer is mapped to an **isolated Hindsight memory bank** (`hindsight_bank_id`).
- Before answering, the assistant recalls relevant historical context and categorizes confirmed **Worked** solutions, confirmed **Failed** solutions, and customer context/issues using domain-agnostic structured metadata.
- Confirmed outcomes (`Worked` / `Failed`) are recorded via explicit customer feedback into both Hindsight Cloud and SQLite so future conversations improve over time without repeating failed advice.

---

## Key Features

- **Overview Dashboard**: Live metrics calculated from SQLite (`total_customers`, `total_conversations`, `resolved_tickets`, `resolution_rate`, `worked_solutions`, `failed_solutions`) and live Hindsight memory counts (displays `Unavailable` if Hindsight cannot be reached).
- **AI Support Chat**: Multi-customer support workspace with SQLite conversation history (reopen previous chats, start new conversations), safe Markdown rendering (`react-markdown` + `remark-gfm`, HTML disabled), Memory **ON/OFF** toggle, failed-message retry handling, and inline **Worked / Failed** feedback buttons.
- **Memory Explorer**: Live inspection of stored Hindsight memory units (`world`, `experience`, `observation`) with search, category filters, timeline/card views, tags, and timestamps.
- **Memory Comparison**: Side-by-side live comparison running **Without Memory** vs. **With Hindsight Memory** concurrently on the exact same Groq model and settings, displaying actual retrieved context summary, per-request response times, expandable output, and a raw **View Retrieved Memories** modal without writing new memories.
- **Customer Profiles**: Full SQLite CRUD (add, edit, search, delete with confirmation), device/preferences tracking, conversation history, ticket history, and confirmed feedback history.
- **Ticket History**: Create, search, filter (`Open`, `Pending`, `Resolved`, and priority levels), update resolution details, and delete tickets with confirmation.
- **System Settings**: Light / Dark / System theme switcher and live connectivity checks for FastAPI `/health`, Groq `/api/groq/status`, and Hindsight Cloud `/api/hindsight/status` without ever exposing secret keys.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React, Recharts, `react-markdown`, `remark-gfm`
- **Backend**: Python 3.13, FastAPI, Uvicorn, Pydantic v2, `python-dotenv`
- **Database**: SQLite with SQLAlchemy 2.x ORM (`PRAGMA foreign_keys=ON`)
- **LLM Inference**: Groq API (`groq` Python SDK, configurable `GROQ_MODEL`, default `openai/gpt-oss-120b`)
- **Persistent AI Memory**: Hindsight Cloud by Vectorize (`hindsight-client` Python SDK)

---

## System Architecture

```mermaid
flowchart TD
    UI["React + Vite + Tailwind UI"] -->|REST JSON| API["FastAPI Backend"]
    API -->|ORM CRUD & Chat History| DB["SQLite Database"]
    API -->|Chat & Comparison Completions| GROQ["Groq API"]
    API -->|Retain, Recall & List Memories| HS["Hindsight Cloud"]
    DB -->|"Customers, Conversations, Messages, Tickets, Feedback, Logs"| API
    HS -->|"Per-Customer Memory Banks"| API
```

---

## How Hindsight Memory Works

1. **Isolated Per-Customer Memory Banks**: Each customer record in SQLite stores a unique `hindsight_bank_id` (existing customers preserve their migrated bank ID; newly created customers receive a UUID-suffixed bank ID so deleted and reused customer IDs never inherit old memories).
2. **Retain (`retain_customer_interaction` & `retain_customer_feedback`)**:
   - During chat with Memory ON, concise customer statements are retained with `confirmation_status: "unconfirmed"` so generic AI boilerplate does not pollute future recalls.
   - When a user confirms **Worked** or **Failed**, `/api/feedback` retains a structured record (`context: confirmed_solution_worked` or `confirmed_solution_failed`, `tags`, and `metadata` with `problem`, `solution`, and `outcome`).
3. **Recall (`recall_customer_memories`) & Untrusted Fencing**:
   - Retrieved records are grouped by `classify_retrieved_memories()` into **Confirmed Successful Solutions**, **Confirmed Failed Solutions**, and **Customer Context / Past Issues** using structured metadata and tags—with zero domain-specific keyword hardcoding.
   - Memories are passed to Groq inside a fenced `--- BEGIN RETRIEVED CUSTOMER MEMORIES ---` system block marked strictly as untrusted historical reference data.

---

## Memory ON vs OFF Comparison

- **Memory ON (`use_memory: true`)**: Recalls relevant Hindsight records for the registered customer, prioritizes confirmed working fixes, avoids repeating failed steps, and retains new customer context.
- **Memory OFF (`use_memory: false`)**: Completely bypasses Hindsight (neither reads nor writes) and never pulls context from other separate SQLite conversations.
- **Comparison Mode (`POST /api/compare`)**: Runs two concurrent Groq requests using the identical model (`openai/gpt-oss-120b`), temperature (`0.4`), and `max_completion_tokens` (`1024`)—one stateless (`use_memory=False`) and one backed by recalled Hindsight memories—and measures wall-clock latency (`without_memory_time_ms`, `with_memory_time_ms`) without writing new memories.

---

## How Band AI Desktop Was Used for Code Review

Prior to repository preparation, **Band AI Express Reviewer** performed a read-only code review of RecallDesk AI, which surfaced several targeted issues that were fixed and covered by automated regression tests:

1. **Credential Hygiene**: Cleared an exposed API key from `.env.example` so only empty placeholders remain, and expanded `.gitignore` for secrets, SQLite WAL/SHM/journal files, logs, and local metadata.
2. **Customer Memory Isolation**: Enforced case-insensitive customer ID uniqueness (`CUST-100` vs `cust-100`), required customers to exist in SQLite before accessing Hindsight memories, and added unique per-customer `hindsight_bank_id` values with non-destructive SQLite migration so reused IDs never inherit old memories.
3. **Ownership Validation**: Verified that `conversation_id` and `message_id` passed to `/api/feedback` and `/api/tickets` belong to the selected customer and conversation.
4. **Chat Race Condition & Failure Handling**: Fixed the React `useEffect` race condition that overwrote newly sent optimistic messages, guarded async customer switches against stale responses, prevented empty `Conversation` rows from saving when Groq fails, and added inline retry/dismiss UI for failed sends.
5. **Domain-Agnostic Memory Classification & Robustness**: Replaced hardcoded Wi-Fi/router keywords with structured metadata/tag classification, prevented duplicate feedback submissions (`409 Conflict`), eliminated ticket ID collisions via `MAX` + `IntegrityError` retry, corrected unsuccessful retention logs (`status="error"`), and parallelized `/api/compare` Groq calls.

---

## Project Folder Structure

```text
RecallDesk-AI/
├── backend/
│   ├── tests/
│   │   └── test_regression_fixes.py
│   ├── database.py
│   ├── groq_service.py
│   ├── hindsight_service.py
│   ├── main.py
│   ├── models.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   │   ├── ConfirmModal.jsx
│   │   │   │   ├── DemoBadge.jsx
│   │   │   │   ├── MarkdownRenderer.jsx
│   │   │   │   ├── RecallDeskLogo.jsx
│   │   │   │   ├── StatCard.jsx
│   │   │   │   └── StatusBadge.jsx
│   │   │   └── layout/
│   │   │       ├── Sidebar.jsx
│   │   │       └── Topbar.jsx
│   │   ├── data/
│   │   │   └── demoData.js
│   │   ├── pages/
│   │   │   ├── CustomerProfilesPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── MemoryComparisonPage.jsx
│   │   │   ├── MemoryExplorerPage.jsx
│   │   │   ├── SettingsPage.jsx
│   │   │   ├── SupportChatPage.jsx
│   │   │   └── TicketHistoryPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .oxlintrc.json
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── .env.example
├── .gitignore
└── README.md
```

---

## Installation Instructions (Windows)

### Prerequisites
- **Node.js** (tested on `v24.10.0`) and **npm** (`11.6.1`)
- **Python** (tested on `3.13.2`)
- **Groq API Key** and **Hindsight Cloud API Key**

### 1. Backend Setup
From the project root (`RecallDesk-AI`):

```powershell
python -m venv backend\.venv
.\backend\.venv\Scripts\pip.exe install -r backend\requirements.txt
```

### 2. Frontend Setup
From the `frontend` folder:

```powershell
cd frontend
npm install
```

---

## Environment Variable Setup

Copy `.env.example` to `.env` in the project root and populate your credentials (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Variables in `.env`:

| Variable | Description |
| --- | --- |
| `GROQ_API_KEY` | Your Groq API key (kept server-side only) |
| `GROQ_MODEL` | Groq chat model ID (default: `openai/gpt-oss-120b`) |
| `HINDSIGHT_API_KEY` | Your Hindsight Cloud API key (kept server-side only) |
| `HINDSIGHT_BASE_URL` | Hindsight Cloud base URL (e.g. `https://api.hindsight.vectorize.io` or `https://api.hindsight.ai`) |
| `DATABASE_URL` | SQLite URL (default: `sqlite:///./recalldesk.db`) |
| `VITE_API_URL` | Backend base URL for frontend requests (default: `http://localhost:8000`) |

---

## Commands to Run Frontend and Backend

### Start FastAPI Backend
From the project root:

```powershell
.\backend\.venv\Scripts\python.exe -m uvicorn main:app --reload --host 127.0.0.1 --port 8000 --app-dir backend
```

### Start Vite Frontend
From the `frontend` folder:

```powershell
npm run dev
```

Open `http://localhost:5173/` in your browser.

---

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | FastAPI backend availability check |
| `GET` | `/api/groq/status` | Live Groq API connectivity & configured model check |
| `GET` | `/api/hindsight/status` | Live Hindsight Cloud authentication & API version check |
| `GET` | `/api/dashboard` | Real SQLite stats, 7-day analytics, recent interactions, feedback, and Hindsight memory total |
| `GET` | `/api/customers` | List/search registered customers (`?search=`) |
| `POST` | `/api/customers` | Create a customer with case-insensitive ID uniqueness and isolated `hindsight_bank_id` |
| `GET` | `/api/customers/{customer_id}` | Get customer details, conversations, tickets, and feedback history |
| `PUT` | `/api/customers/{customer_id}` | Update customer profile |
| `DELETE` | `/api/customers/{customer_id}` | Delete customer and associated SQLite records |
| `GET` | `/api/conversations` | List saved conversations (`?customer_id=`) |
| `POST` | `/api/conversations` | Create a conversation |
| `GET` | `/api/conversations/{conversation_id}` | Retrieve conversation metadata and ordered messages |
| `DELETE` | `/api/conversations/{conversation_id}` | Delete conversation from SQLite (keeps Hindsight memory intact) |
| `GET` | `/api/memories/{customer_id}` | List stored Hindsight memory units for a customer |
| `POST` | `/api/chat` | Generate Groq reply (with Hindsight recall/retain when `use_memory=true`) and save to SQLite |
| `POST` | `/api/feedback` | Record confirmed `Worked` or `Failed` solution in Hindsight Cloud and SQLite |
| `POST` | `/api/compare` | Run read-only side-by-side Groq comparison (without memory vs. with Hindsight memory) |
| `GET` | `/api/tickets` | List/filter tickets (`?search=`, `?status=`, `?priority=`, `?customer_id=`) |
| `POST` | `/api/tickets` | Create a support ticket |
| `PUT` | `/api/tickets/{ticket_id}` | Update ticket status, priority, and resolution details |
| `DELETE` | `/api/tickets/{ticket_id}` | Delete a support ticket |

---

## Testing Instructions

### Automated Backend Regression Tests
From the project root:

```powershell
.\backend\.venv\Scripts\python.exe -m unittest backend\tests\test_regression_fixes.py -v
```

### Frontend Lint & Production Build
From the `frontend` folder:

```powershell
npm run lint
npm run build
```

---

## Example Scenarios

### 1. Wi-Fi Disconnection (`CUST-WIFI-DEMO-20261217`)
- **Stored Context**: Customer reported a Dell XPS 15 dropping from home 5GHz Wi-Fi.
- **Confirmed Failed**: Restarting the Wi-Fi router and rebooting the laptop.
- **Confirmed Worked**: Changing the router 5GHz Wi-Fi channel from `Auto` to a fixed channel (`Channel 36`).
- **Comparison Result**: On follow-up (`"My laptop is facing the same Wi-Fi disconnection problem again. What solution worked for me last time?"`), **Without Memory** suggests generic steps (update driver, reset network stack), while **With Hindsight Memory** recalls the `Dell XPS 15` context and prioritizes switching the 5GHz band to a fixed channel (`36`, `40`, `44`, or `48`).

### 2. Billing Duplicate Charge (`CUST-BILLING-TEST-77`)
- **Stored Context**: Customer reported a duplicate charge on invoice `INV-8840` after upgrading seats.
- **Confirmed Failed**: Canceling and recreating the subscription from the billing portal.
- **Confirmed Worked**: Issuing prorated credit memo `CM-9910` and enabling a billing idempotency key.
- **Comparison Result**: On follow-up, **With Hindsight Memory** recalls `CM-9910` + the billing idempotency key and explicitly notes that canceling and recreating the subscription did not resolve the issue.

---

## Limitations and Future Improvements

- **Single-User Local Auth**: The hackathon prototype operates without user login/RBAC; adding multi-agent authentication and role permissions is a natural next step.
- **Chunk Splitting on Production Bundle**: Vite builds cleanly (`dist/`), though Recharts + Markdown increase the main JS bundle above 500 kB; route-level dynamic imports can reduce initial bundle size.
- **Automated Frontend E2E Tests**: Backend regressions are covered with `unittest` + `TestClient`, while frontend UI verification currently relies on `oxlint`, `vite build`, and manual/browser testing.

---

## Hackathon Acknowledgements

- **Vectorize / Hindsight Cloud** for persistent agent memory (`retain`, `recall`, and per-bank observations).
- **Groq** for low-latency LLM inference.
- **Band AI Desktop** for read-only architectural and security code review prior to submission.
