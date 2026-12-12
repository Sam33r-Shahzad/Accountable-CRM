# Accountable — AI-Native CRM & ERP

A full-stack business operating system (CRM + Double-Entry Accounting ERP) built iteratively using the **AI-Native Software Development Life Cycle (AI SDLC)**—progressing from a single-file prototype to a 100,000+ line production-grade application with an embedded **AI Copilot**.

---

## Core Features

### 1. CRM & Sales Pipeline
- **Deal Management:** Kanban pipeline tracking deals across stages with drag-and-drop updates.
- **Contacts & Companies:** Full customer directory, activity logs, and global search.
- **Quotes:** Create, track, and link accepted quotes directly to invoices.

### 2. Double-Entry Accounting & ERP
- **Books & General Ledger:** Automated journal entries where debits always equal credits.
- **Invoicing & Billing:** End-to-end accounts receivable, vendor bills, and payment tracking.
- **Financial Reports:** Real-time **Profit & Loss (P&L)**, **Balance Sheet**, **Cash Flow**, and **Aged Balances** dashboards.
- **Multi-User & Auth:** Role-based access powered by Supabase authentication.

### 3. Accountable AI Copilot (Capstone)
- **Natural Language Interface:** Persistent sidebar accessible from any page to query CRM and ERP data in plain English.
- **Transparent Tool Calling:** Displays every backend tool the agent invokes in real time.
- **Human-in-the-Loop Guardrails:**
  - *Read operations:* Executed automatically (e.g., summarizing revenue, checking overdue invoices).
  - *State-changing actions:* Requires explicit user confirmation before executing (e.g., moving a deal stage).
  - *Restricted actions:* Hard-blocked with clear refusal messages (e.g., marking bills as paid).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, TanStack Query & Table, Recharts
- **Backend:** Python 3.12, FastAPI, SQLAlchemy, Alembic, Uvicorn, `uv`
- **Database & Auth:** PostgreSQL / SQLite, Supabase
- **AI & LLM Gateway:** OpenRouter API (`openrouter/free` or `openai/gpt-6-luna`)
- **Quality & Harness:** Pytest, Vitest, Playwright (E2E), Ruff, ESLint, Gitleaks, GitHub Actions CI/CD
