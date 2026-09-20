# CivicOS

A full-stack **environmental incident-response platform** for municipal operations. Citizens report environmental problems through structured, category-specific survey forms (with optional photo evidence and a drop-pin map). A **deterministic, explainable priority engine** scores and explains every report, an SLA module sets response deadlines, and a team-recommendation engine suggests the best municipal crew. Field teams resolve incidents, and the reporting citizen **verifies (or disputes) the resolution** — closing an accountable, measurable loop.

Built with **FastAPI + PostgreSQL + React (Vite)**, seeded with realistic Kathmandu Valley data, and covered by an automated test suite (pytest + Vitest + Playwright).

```
 Citizen reports ──▶ Priority + SLA ──▶ Assign team ──▶ Team resolves ──▶ Citizen verifies
 (dynamic survey      explainable       (recommended      (notes +           (closes loop or
  + photo + map)      score + due       team, admin       evidence)          reopens via
                      deadline)         approves)                            dispute)
```

---

## Table of contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [The response loop](#the-response-loop)
- [Backend services](#backend-services)
- [Data model](#data-model)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Seeded data & demo accounts](#seeded-data--demo-accounts)
- [API reference](#api-reference)
- [Frontend routes](#frontend-routes)
- [Tests](#tests)
- [Project structure](#project-structure)
- [Security notes](#security-notes)

---

## Features

- **Citizen reporting** — 8 incident categories (Waste & Illegal Dumping, Water & Drainage, Air Pollution, Green Space, Environmental/Public Hazard, Road Obstruction, Public Infrastructure, Other), each with its own dynamic survey form. Question sets are declarative in one place (`backend/app/services/categories.py`) so the frontend form and the backend scoring engine always agree.
- **Explainable priority scoring** — a deterministic 0–100 score derived from structured answers (fixed weights, `priority.py`) plus a photo-evidence bonus. Every point is recorded as a labeled `PriorityReason`, shown to admins and teams.
- **SLA automation** — per-level response deadlines (CRITICAL 4h / HIGH 12h / MEDIUM 24h / LOW 72h), with remaining-time and overdue tracking (`sla.py`), configurable via `settings.sla_hours`.
- **Team recommendation engine** — scores teams on a 100-point scale (category match +40, ward coverage +30, availability +20, low workload +10). It *recommends*; the admin approves the assignment — no blind auto-dispatch.
- **Centralized status workflow** — `REPORTED → ASSIGNED → ACCEPTED → IN_PROGRESS → RESOLVED → VERIFIED` with a strict transition map, full audit history, in-app notifications, rejection/cancellation, reassignment requests, and a citizen **verify-or-dispute** gate that reopens the loop on dispute.
- **Photos re-score priority** — evidence images uploaded as before/after/evidence are validated (content type, size, UUID filenames) and boost the report score on upload (evidence-aware triage).
- **Admin analytics** — live KPIs, hotspot wards by category, ward/category breakdowns, team performance (load, completion, overdue, avg resolution time), and environmental-impact proxies.
- **Environmental snapshot** — live AQI (Open-Meteo Air Quality, with WAQI as an optional secondary when a key is set) + weather (Open-Meteo), fetched in real time with clearly-labeled offline fallbacks, plus authority-issued public alerts.
- **Notifications** — every stakeholder stays in the loop via in-app notifications **and optional email**: citizens are told the moment their report is reviewed and a team is assigned, then again when the reported issue is resolved (with a verify-or-dispute gate); teams get new-assignment alerts; admins get reassignment and verification notices; broadcast alerts reach every active citizen.

## Tech stack

| Layer | Technology | Location |
|---|---|---|
| API | FastAPI (async), SQLAlchemy 2.0, Pydantic v2 | `backend/app` |
| Auth | JWT (PyJWT, HS256) + bcrypt password hashing | `backend/app/core`, `backend/app/api/auth.py` |
| Database | PostgreSQL 16 (`asyncpg`) + Alembic migrations | `backend/alembic` |
| Frontend | React 18, TypeScript (strict), Vite 5, Tailwind CSS 3 | `frontend/src` |
| Data fetching | TanStack Query, Axios-style API client | `frontend/src/services` |
| Maps | MapLibre GL (OpenStreetMap raster tiles) | `frontend/src/pages/*/...Map*.tsx` |
| Charts | Recharts | `frontend/src/pages/admin/AnalyticsPage.tsx` |
| Testing | pytest · Vitest · Playwright | `backend/tests`, `frontend/src`, `frontend/e2e` |

## Architecture

```
                       ┌──────────────────────────────┐
                       │        React frontend        │
                       │  /citizen · /admin · /team   │
                       └──────────────┬───────────────┘
                                      │  /api  /uploads   (Vite dev proxy)
                       ┌──────────────▼───────────────┐
                       │         FastAPI core         │
                       │  routers · auth · uploads    │
                       └──────────────┬───────────────┘
                                      │  async SQLAlchemy
              ┌───────────────────────┴────────────────────────┐
              ▼                                                   ▼
   ┌──────────────────────┐                     ┌───────────────────────┐
   │  PostgreSQL 16        │                     │  External providers    │
   │  reports · teams ·    │                     │  Open-Meteo (AQI +       │
   │  users · alerts ·     │                     │   weather) · WAQI (AQI)  │
   │  snapshots · audit    │                     │  (graceful fallbacks)  │
   └──────────────────────┘                     └───────────────────────┘
```

## The response loop

1. **Citizen reports** — logs in, picks a category, completes the dynamic survey, drops a pin on the map, optionally attaches a photo, and submits.
2. **Priority + SLA** — the priority engine scores the report (structured facts + photo bonus), explains the score in labeled reasons, and the SLA module computes a due timestamp.
3. **Admin assigns** — the operator reviews the queue, sees the explainable **recommended team** for each incident, and approves the assignment.
4. **Team resolves** — the field team accepts the task, marks work started, and resolves with a resolution note (required) + after-evidence photos.
5. **Citizen verifies** — the citizen confirms the fix (`VERIFIED`, loop closed) or disputes it (report reopens for admin review). Status, timestamps and an SLA-compliant metrics trail are recorded throughout.

## Backend services

All business logic lives in `backend/app/services/`:

| Service | File | Responsibility |
|---|---|---|
| Priority engine | `services/priority.py` | Deterministic 0–100 score from structured survey answers + `PHOTO_EVIDENCE_POINTS`; thresholds CRITICAL ≥80, HIGH ≥60, MEDIUM ≥30, LOW <30; every contribution returned as a labeled `PriorityReason`. |
| Category schemas | `services/categories.py` | Declarative question sets + weights; `CATEGORY_MAP` drives both form and engine; categorical priority points per answer are defined here. |
| SLA | `services/sla.py` | `sla_hours_for(level)` → due time via `compute_sla_due_at`; `sla_remaining` / `is_overdue` for the UI and analytics. |
| Team recommendation | `services/team_assignment.py` | 100-point explainable scoring: category match +40, ward coverage +30, available +20, low workload +10. |
| Status workflow | `services/status.py` | `ALLOWED_TRANSITIONS` map, `change_status()` (writes audit history, timestamps, notifications), `create_verification()` (verify/dispute). |
| Analytics | `services/analytics.py` | Dashboard KPIs, categories/wards breakdowns, hotspots, team performance, environmental impact proxies, SLA compliance, resolution rate. |
| External data | `services/external_data.py` | Realtime AQI via Open-Meteo Air Quality (keyless) with WAQI fallback when configured, plus Open-Meteo weather; unavailable sources fall back to clearly-labeled estimates (`is_demo`), cached in `air_quality_snapshots`. |
| Notifications | `services/notifications.py` | In-app notification rows driven by status transitions. |
| Transactional email | `services/emails.py` | Optional SMTP delivery (stdlib `smtplib`); logs to console when `EMAIL_ENABLED=false`. Assignment → citizen, resolution → citizen. |
| Serializers | `services/serializers.py` | Role-aware report serialization, team recommendation payload, loading options. |

## Data model

ORM models in `backend/app/db/models/`:

- **Municipality** — `name`, `code`, `country`, `ward_count`.
- **User** — role (`CITIZEN` / `ADMIN` / `TEAM_MEMBER`), ward, bcrypt hash, team memberships.
- **Team** / **TeamMember** — department, `supported_categories`, `wards`, `capacity`, workload, lead flag.
- **Report** — category + subcategory, JSONB `details`, geo point, `priority_score` / `priority_level` / `priority_reasons` (JSONB), SLA + response/resolution/verified timestamps, `resolution_note`, audit-friendly fields; indexed on status, category, priority, date, geo, team, ward.
- **ReportPhoto** — kind (`BEFORE` / `AFTER` / `EVIDENCE`), opaque filename, content type, size.
- **ReportStatusHistory** — full audit trail of every transition (`old_status`, `new_status`, `changed_by`, `note`, timestamp).
- **ReportVerification** — citizen verdict (`VERIFIED` / `DISPUTED`) + note.
- **EnvironmentalAlert** — severity/category/ward/geo, activation window, author.
- **AirQualitySnapshot** — dated/cached AQI with `is_demo` flag.
- **Notification** — user-scoped in-app messages with routing links.

Database schema is managed by Alembic migrations in `backend/alembic/versions/`.

## Quick start

### Prerequisites

- Python 3.10+ and a virtualenv tool
- Node.js 18+ and npm
- PostgreSQL 16 running locally

### 1. Database

Create the app and test databases:

```sql
CREATE USER civic WITH PASSWORD 'civic_dev_pass';
CREATE DATABASE civicdb OWNER civic;
CREATE DATABASE civicdb_test OWNER civic;
```

### 2. Backend (`http://127.0.0.1:8000`)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Windows; or: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # adjust DATABASE_URL / JWT_SECRET
alembic upgrade head
python -m app.seed --reset      # seed accounts + teams + reports + alerts + AQI snapshot
uvicorn app.main:app --reload
```

- Interactive API docs: <http://127.0.0.1:8000/docs>
- Health check: <http://127.0.0.1:8000/api/health>

### 3. Frontend (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>. The Vite dev server proxies `/api` and `/uploads` to the backend, so no CORS fiddling is needed locally.

For a production build: `npm run build` (runs `tsc -b` typecheck + Vite build), then `npm run preview`.

## Configuration

### Root `.env.example`

Reference-only copy of all settings (create `.env` values in `backend/.env`).

### `backend/.env`

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://civic:civic_dev_pass@localhost:5432/civicdb` | Async Postgres connection (tests use `civicdb_test`). |
| `JWT_SECRET` | `dev-secret-change-me` | HS256 signing key — **change in production**. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `720` | JWT lifetime. |
| `DEMO_MODE` | `true` | Feature-flag demo conveniences. |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | CORS allowlist. |
| `UPLOAD_DIR` | `uploads` | Where evidence photos are stored (served at `/uploads`). |
| `MAX_UPLOAD_MB` | `5` | Max photo size. |
| `WAQI_API_KEY` | *(empty)* | Optional WAQI key used as a secondary AQI source. AQI is live via keyless Open-Meteo Air Quality regardless; when neither is reachable a clearly-labeled estimate is served. |
| `WEATHER_API_URL` | `https://api.open-meteo.com/v1/forecast` | Keyless live weather. |
| `SEED_PASSWORD` | `demo1234` | Password for all seeded accounts. |
| `DEFAULT_LAT` / `DEFAULT_LNG` | `27.7172` / `85.3240` | Kathmandu Valley base coordinates (also seed geo). |
| `EMAIL_ENABLED` | `false` | Send transaction emails over SMTP; when `false`, emails are logged instead. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_STARTTLS` | `smtp.example.com` / `587` / `true` | SMTP server connection. |
| `SMTP_USER` / `SMTP_PASSWORD` | *(empty)* | SMTP auth credentials. |
| `SMTP_FROM` | `CivicOS <no-reply@civicos.local>` | Sender address on outgoing mail. |

### `frontend/.env`

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | *(empty → Vite proxy)* | Backend base URL outside dev. |
| `VITE_MAP_STYLE_URL` | `https://tiles.openfreemap.org/styles/liberty` | MapLibre raster tile style. |

## Seeded data & demo accounts

`python -m app.seed --reset` wipes and reseeds: **Kathmandu** municipality (8 wards), 6 field teams, 16+ reports spread across statuses and priorities (from freshly `REPORTED` to `VERIFIED` with photos, resolution notes and full audit history), 2 public alerts, an AQI snapshot and sample notifications.

All accounts use password **`demo1234`**. The login page auto-fills each persona's credentials.

| Role | Email | Sees |
|---|---|---|
| Citizen | `citizen@civicos.dev` | Dashboard, report a problem, my reports, verify/dispute resolutions |
| Municipal operator | `admin@civicos.dev` | Queue, assignment, teams, analytics, hotspots, alerts |
| Field team | `team@civicos.dev` | Assigned tasks: accept → start → resolve with evidence |
| Waste crew | `waste@civicos.dev` | Waste Collection Team tasks |
| Drainage officer | `water@civicos.dev` | Water & Drainage Team tasks |
| Parks officer | `greenspace@civicos.dev` | Green Space Team tasks |
| Response officer | `emergency@civicos.dev` | Emergency Response Team tasks |

## API reference

All routes are prefixed with `/api` and documented interactively at `/docs`. Primary groups:

| Group | Endpoints |
|---|---|
| **auth** | `POST /auth/register` · `POST /auth/login` · `GET /auth/me` |
| **users** | `GET /users` · `GET /users/{user_id}` · `GET /users/me/notifications/unread-count` · `POST /users/me/notifications/{id}/read` |
| **reports** | `GET /reports/categories` · `POST /reports` · `GET /reports` (filter + paginate) · `GET /reports/{id}` · `GET /reports/{id}/recommendation` · `POST /reports/{id}/photos` · `POST /reports/{id}/assign` · `POST /reports/{id}/status` · `POST /reports/{id}/verify` · `PATCH /reports/{id}/internal-notes` |
| **teams** | `GET /teams` · `GET /teams/my` · `GET /teams/{id}` · `GET /teams/{id}/tasks` |
| **alerts** | `GET /alerts` (public) · `POST /alerts` (admin, broadcasts an ALERT notification to every active citizen) · `PATCH /alerts/{id}` (admin) |
| **dashboard** | `GET /dashboard/metrics` · `recent-reports` · `hotspots` · `team-performance` · `category-breakdown` · `ward-breakdown` · `environmental-impact` · `environmental-snapshot` (public) |
| **environment** | `GET /air-quality` · `GET /weather` |
| **geo** | `GET /geo/ward` (derive nearest ward from coordinates, approximation) |
| **health** | `GET /health` |

Every non-public endpoint is protected by role-based gates (`require_roles`) enforced server-side.

## Frontend routes

| Route | Role | Page |
|---|---|---|
| `/` | public | Landing (response loop, personas, live incident map) |
| `/login` · `/register` | public | Auth |
| `/citizen` | CITIZEN | Citizen dashboard |
| `/citizen/new` | CITIZEN | Report a problem (dynamic survey + map + photo) |
| `/citizen/reports` | CITIZEN | My reports |
| `/citizen/reports/:id` | CITIZEN/ADMIN/TEAM_MEMBER | Role-aware report detail (verify/dispute for citizen) |
| `/admin` | ADMIN | Operator dashboard |
| `/admin/reports` | ADMIN | Incident queue (recommendation + assign) |
| `/admin/map` | ADMIN | Admin incident map |
| `/admin/analytics` | ADMIN | KPIs, charts, hotspots, team performance |
| `/admin/teams` | ADMIN | Team management |
| `/admin/alerts` | ADMIN | Public alert broadcasting |
| `/team` | TEAM_MEMBER | Field team dashboard |
| `/team/tasks/:id` | TEAM_MEMBER | Task detail (accept → start → resolve) |
| `/team/map` | TEAM_MEMBER | Team task map |

Routing is guarded in `frontend/src/app/router.tsx` with `RequireAuth` / `RequireRole` components; role-aware report detail is centralized in `frontend/src/pages/ReportDetailPage.tsx`.

## Tests

```bash
# Backend API + engine tests (run against civicdb_test, configured in pytest.ini)
cd backend
pytest -q

# Frontend unit tests (Vitest)
cd frontend
npm run test          # npm run test:watch for watch mode

# End-to-end Playwright (requires both servers running; reuses the dev Vite server)
npm run e2e
```

Coverage by module:

| Module | Area covered |
|---|---|
| `backend/tests/test_auth.py` | register / duplicate email / weak password / wrong password / token gating / role gates |
| `backend/tests/test_priority.py` | baseline scores, critical thresholds, photo boost + explainability, per-category scoring, unknowns |
| `backend/tests/test_reports.py` | creation + scoring, required answers, invalid answers/categories, ownership privacy, sorting, photo 415/403, filters |
| `backend/tests/test_workflow.py` | full citizen loop, resolution-note requirement, illegal transitions, dispute-reopens loop, only-reporter-verifies, citizen notified + emailed on assignment and resolution |
| `backend/tests/test_analytics.py` | metrics shape, hotspots, breakdowns, team performance, environmental impact |
| `backend/tests/test_geo.py` | ward derivation (nearest-centroid), geo endpoint auth/validation, server-side fallback |
| `backend/tests/test_alerts.py` | authority alerts fan out to citizens as bell notifications; admins/team not notified |
| `frontend/src/utils/format.test.ts` | formatting helpers (dates, durations, SLA, labels) |
| `frontend/e2e/core-loop.spec.ts` | real-browser end-to-end: landing → report → assign → resolve → verify |
| `frontend/e2e/surfaces.spec.ts` | admin analytics / alerts / team surfaces |

The Playwright core-loop spec drives the *entire* flow in a real browser: citizen submits a waste report → priority is scored → admin assigns the recommended team → team accepts/works/resolves with a note → citizen confirms → report shows `VERIFIED`.

Before E2E, reset seed data for determinism:

```bash
cd backend && python -m app.seed --reset
```

Enjoy a demo script in [`docs/demo-report.md`](docs/demo-report.md) (~4 minutes, persona by persona).

## Project structure

```
backend/
  app/
    api/          # Routers: auth, users, reports, teams, alerts, dashboard, air_quality, health
    core/         # Config, enums, auth dependencies, security (JWT/bcrypt)
    db/models/    # SQLAlchemy ORM: municipality, user, team, report, alert, environment
    repositories/ # Query helpers (e.g. report loading)
    schemas/      # Pydantic request/response models
    services/     # priority, sla, team_assignment, status, analytics, external_data, notifications, categories, serializers
    main.py       # FastAPI app, CORS, /uploads mount, error handlers
    seed.py       # Idempotent dev seed (--reset to wipe + reseed)
  alembic/        # Migrations
  tests/          # pytest suite + conftest.py + helpers.py
  uploads/        # Evidence photos (gitignored)
frontend/
  src/
    app/          # Router, auth context, guards, query client
    components/   # Shared + map UI
    features/reports/  # Dynamic report form, assign/status/verify modals
    pages/        # citizen/ · admin/ · team/ · Landing/Login/Register · ReportDetailPage
    services/     # API client + endpoint definitions
    utils/        # Formatting, category/role helpers (unit-tested)
  e2e/            # Playwright specs
  vite.config.ts  # Dev proxy for /api and /uploads
```

## Security notes

- Passwords are bcrypt-hashed; auth uses short-lived JWT access tokens; **every** protected endpoint enforces role gates server-side (`backend/app/core/auth.py`).
- CORS is locked to `FRONTEND_ORIGIN` (plus the dev origin).
- Photo uploads are validated by content type and size, stored under opaque UUID filenames, and served read-only from the `/uploads` static mount.
- Never commit real secrets — `.env` files are gitignored (`backend/.env`, `frontend/.env`). External API keys (e.g. `WAQI_API_KEY`) stay out of the repo.