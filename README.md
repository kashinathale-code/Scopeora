# Scopeora

**Ask What Is Expensive to Get Wrong.**

Scopeora is an AI-powered project requirement clarification platform for freelancers and developers. Before writing code, Scopeora analyzes raw client messages, classifies confirmed, unclear, and missing requirements with verbatim source-quote verification, generates editable clarification questions, calculates deterministic rework risk and Hours-at-Risk, maps developer assumption mismatches, and compiles a grounded 10-section final project brief and deliverables checklist.

---

## Architecture & Core Capabilities

- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide React, Axios, React Router
- **Backend**: Python 3.13, FastAPI, Pydantic v2, Uvicorn, HTTPX
- **AI Provider**: Google Gemini API via backend-only [gemini_adapter.py](file:///c:/Users/Kashinath/Downloads/SCOPEORA/backend/app/services/gemini_adapter.py)
- **Deterministic Engines** (Pure Python, no LLM):
  - [evidence_validator.py](file:///c:/Users/Kashinath/Downloads/SCOPEORA/backend/app/engines/evidence_validator.py) — Verbatim quotation verification & question coverage audit
  - [risk_engine.py](file:///c:/Users/Kashinath/Downloads/SCOPEORA/backend/app/engines/risk_engine.py) — `expected_rework_hours`, priority bands, descending ranking, Hours-at-Risk
  - [mismatch_engine.py](file:///c:/Users/Kashinath/Downloads/SCOPEORA/backend/app/engines/mismatch_engine.py) & [mismatch.js](file:///c:/Users/Kashinath/Downloads/SCOPEORA/frontend/src/utils/mismatch.js) — Assumption vs. answer comparison
  - [brief_engine.py](file:///c:/Users/Kashinath/Downloads/SCOPEORA/backend/app/engines/brief_engine.py) — Grounded 10-section final brief assembly
- **Storage**: Browser Local Storage (`scopeora_projects_v1` — no database, no login)

### Official API Endpoints

- `GET /health`
- `POST /api/v1/analyze`
- `POST /api/v1/risk/recalculate`
- `POST /api/v1/brief/generate`

### Application Routes

1. `/` — Overview Dashboard
2. `/projects/new` — Create New Project (includes **Load FreshBite Sample**)
3. `/analysis` — Requirements Analysis
4. `/questions` — Clarification Questions
5. `/roadmap` — Clarification Roadmap
6. `/risk` — Risk Analysis Dashboard
7. `/mismatch` — Mismatch Map
8. `/brief` — Final Project Brief & Deliverables Checklist

---

## Local Installation & Setup

### 1. Backend (FastAPI)

**Windows (PowerShell):**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Add your server-side `GEMINI_API_KEY` inside `backend/.env` (never place it in `frontend/`).

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
```

---

## Running Locally

**Terminal 1 — Backend (`http://127.0.0.1:8000`):**

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend (`http://localhost:5173`):**

```powershell
cd frontend
npm run dev
```

---

## Running Tests & Production Build

**Backend (`pytest`):**

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

**Frontend Unit Tests & Production Build:**

```powershell
cd frontend
npm test
npm run build
```

For Render production deployment instructions, see [DEPLOYMENT.md](file:///c:/Users/Kashinath/Downloads/SCOPEORA/DEPLOYMENT.md).
