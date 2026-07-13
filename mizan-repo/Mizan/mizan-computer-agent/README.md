# mizan-computer-agent

English / العربية

Mizan Computer Interaction Agent (Phase 3 prototype)

Purpose
- A separate Python 3.12+ microservice that implements the Computer Interaction Layer for Phase 3.
- Exposes a small HTTP API (FastAPI) to receive execution jobs (AccountingTransaction references), manage job lifecycle, and report status/logs.
- Operates in dry-run mode by default to avoid any destructive actions until integration and approvals are complete.

Goals for this skeleton
- Provide a minimal, backward-compatible integration point with the existing TypeScript backend.
- Implement core component interfaces (Application Manager, Window Manager, Action Engine, Execution Queue, Safety Layer, Activity Logger) as testable abstractions.
- Include tests, documentation, and CI-ready structure.

Quick start (development)

Prerequisites
- Python 3.12+
- Recommended: virtualenv or poetry

Install

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
# or: pip install fastapi uvicorn pydantic pytest httpx
```

Run (dry-run)

```bash
uvicorn mizan_computer_agent.app.main:app --reload --port 8080
```

API endpoints
- POST /execute-job     -> submit job (dry-run by default)
- GET  /jobs/{id}       -> get job status and logs
- POST /jobs/{id}/cancel-> cancel a running job
- GET  /health          -> liveness

Security
- Service expects a JWT or shared secret for authenticated requests; see .env.example

Notes
- This is intentionally a minimal skeleton. No OCR, no Computer Vision, and no direct modification of accounting software is implemented in this commit.
