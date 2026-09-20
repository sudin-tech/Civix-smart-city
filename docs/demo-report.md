# CivicOS — Demo Report

## What was built

A full-stack **environmental incident-response platform** that closes the loop from a citizen's report to verified resolution:

- **Citizens** report environmental problems through dynamic, category-specific surveys (Waste, Water & Drainage, Air Pollution, Green Space, Hazards, Road Obstruction, Public Infrastructure) with optional photo evidence and a drop-pin map.
- **A deterministic, explainable priority engine** scores every report (0–100) from the structured answers + photo bonus, and records *why* in labeled reasons shown to admins and teams.
- **SLA automation** sets response deadlines by priority (CRITICAL 4h → LOW 72h) with overdue tracking.
- **An explainable team-recommendation engine** scores municipal teams by category match, ward coverage, availability and workload; admins approve the assignment (no blind auto-dispatch).
- **A centralized status workflow** (REPORTED → ASSIGNED → ACCEPTED → IN_PROGRESS → RESOLVED → VERIFIED) with full audit history, in-app notifications, reassignment requests, and a citizen **verify-or-dispute** gate that reopens the loop on disputes.
- **Admin analytics**: live KPIs, hotspot wards by category, ward/category breakdowns, team performance, and estimated environmental-impact proxies.
- **Environmental snapshot**: live AQI (WAQI) + weather (Open-Meteo) with offline fallbacks, plus broadcast public alerts.
- **Photos** re-score priority on upload (evidence-aware triage).

## Tech

- Backend: FastAPI, SQLAlchemy 2.0 async, PostgreSQL 16, Alembic, JWT + bcrypt.
- Frontend: React 18, TypeScript (strict), Vite, Tailwind, TanStack Query, MapLibre GL, Recharts.
- Testing: **34** backend tests (pytest + real test DB), **9** frontend unit tests (Vitest), **4** browser E2E (Playwright) — including a full cross-role response loop driven through the UI.

## Demo script (≈4 minutes)

1. **Landing** — enter at `/`. Highlight the 6-step response loop + personas + live incident map.
2. **Citizen report** — `/citizen/new`. Pick *Waste & Illegal Dumping*, answer questions (type / size / blocking the road / duration), drop a pin, attach a note. Submit. Show the computed priority score + SLA deadline + explainable reasons.
3. **Operator triage** — log in as `admin@civicos.dev`. Open the incident from the queue; show the *team suggestion* (score by category + ward + workload) and assign it.
4. **Field response** — log in as `team@civicos.dev`. Open the task → **Accept task** → **Start work** → **Mark resolved** with a resolution note.
5. **Citizen verification** — log in as `citizen@civicos.dev`. Open the report → **Review the resolution** → **Confirm it's fixed**. Show the loop closed: status `VERIFIED`, resolution note, and the updated analytics (verified rate rises, response/resolution time recorded).
6. **Analytics** — as admin, show KPIs, hotspots by ward, category breakdown and team workload.

Pro-tip for the demo: plant a couple of reports before presenting (they score instantly and populate the queue/map/analytics).

## What the tests prove

| Area | Proof |
|---|---|
| Auth | register/duplicate/weak-password/login failures/role gates |
| Priority | thresholds, photo boost, per-category scoring, unknown input |
| Reports | validation, invalid options, 403 on others' reports, photo 415/403 |
| Workflow | full loop, transition rules, resolution-note requirement, dispute reopens, only-reporter-verifies |
| Analytics | metrics shape, hotspots, breakdowns, team performance, impact |
| E2E | landing → report → assign → resolve → verify (real browser), plus admin analytics/alerts/team surfaces |

Run everything: `pytest -q` (backend) · `npm run test` (frontend) · `npm run e2e` (browser, servers running).