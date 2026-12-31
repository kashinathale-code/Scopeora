# Scopeora Render Deployment Guide

This guide configures **Scopeora** on Render using two services from the same GitHub repository:

1. **Backend Web Service** (`backend/` — FastAPI + Uvicorn)
2. **Frontend Static Site** (`frontend/` — React + Vite)

---

## 1. Push Code to GitHub

Before deploying on Render, initialize Git (if not already initialized) and push to a GitHub repository. Make sure `.env` files are never committed (`.gitignore` excludes `.env`, `backend/.env`, `frontend/.env`, `.venv/`, and `node_modules/`).

```powershell
cd c:\Users\Kashinath\Downloads\SCOPEORA
git init
git add .
git status
git commit -m "Complete Scopeora MVP (Phases 1-6)"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 2. Deploy Backend Web Service on Render

Create a new **Web Service** in Render connected to your GitHub repo:

| Setting | Value |
| --- | --- |
| **Name** | `scopeora-api` |
| **Runtime** | Python 3 |
| **Root Directory** | `backend` |
| **Build Command** | `pip install -r requirements.txt` |
| **Start Command** | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| **Health Check Path** | `/health` |

### Backend Environment Variables (Render Dashboard)

| Key | Value | Notes |
| --- | --- | --- |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` | Server-side secret only; set as Secret in Render |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Matches `backend/app/core/config.py` |
| `ENVIRONMENT` | `production` | Reported in `GET /health` |
| `CORS_ORIGINS` | `https://scopeora-web.onrender.com` | Replace with your exact Render frontend URL (no trailing slash) |
| `GEMINI_TIMEOUT_SECONDS` | `25.0` | Optional override |
| `GEMINI_MAX_RETRIES` | `2` | Optional override |
| `MAX_REQUEST_SIZE_BYTES` | `524288` | 512 KB request payload limit |

> Deploy the frontend Static Site (Step 3) to obtain its final `https://...onrender.com` URL, then ensure `CORS_ORIGINS` on the backend Web Service matches that exact frontend origin.

---

## 3. Deploy Frontend Static Site on Render

Create a new **Static Site** in Render connected to the same GitHub repo:

| Setting | Value |
| --- | --- |
| **Name** | `scopeora-web` |
| **Root Directory** | `frontend` |
| **Build Command** | `npm ci && npm run build` |
| **Publish Directory** | `dist` |

### Frontend Environment Variables (Render Dashboard)

| Key | Value | Notes |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://scopeora-api.onrender.com` | Replace with your exact Render backend URL (no trailing slash) |

> Never put `GEMINI_API_KEY` or any API secret in frontend environment variables.

### SPA Fallback Rewrite Rule

React Router uses browser history routes (`/analysis`, `/questions`, `/roadmap`, `/risk`, `/mismatch`, `/brief`).

- [frontend/public/_redirects](file:///c:/Users/Kashinath/Downloads/SCOPEORA/frontend/public/_redirects) is included (`/* /index.html 200`).
- In the Render Static Site **Redirects/Rewrites** tab, verify or add:
  - **Source**: `/*`
  - **Destination**: `/index.html`
  - **Action**: `Rewrite`

---

## 4. Live Deployment Verification Checklist

1. **Backend Health Check**:
   ```bash
   curl https://<your-backend-service>.onrender.com/health
   ```
   Confirm HTTP `200 OK`, `"status": "ok"`, `"gemini_configured": true`, and `"engines"` showing `active`.
2. **Frontend Load & Topbar Status**:
   Open `https://<your-frontend-service>.onrender.com` and verify the Topbar shows **Backend Connected** (no CORS errors in DevTools console).
3. **SPA Refresh Check**:
   Navigate to `/analysis` or `/brief` and refresh the browser tab (`F5`). Verify the page loads cleanly without a `404`.
4. **End-to-End Smoke Test (FreshBite)**:
   Create a project using **Load FreshBite Sample**, run **Analyze Requirements with AI**, verify source quotes, edit/approve a question, confirm **Hours-at-Risk** updates, inspect **Mismatch Map**, generate/edit/copy **Final Project Brief**, update **Deliverables Checklist**, refresh browser to verify Local Storage persistence, and test project deletion.
5. **Security Verification**:
   Inspect browser DevTools **Network** and **Sources** tabs to verify no `GEMINI_API_KEY` appears in client JS bundles or network responses.
