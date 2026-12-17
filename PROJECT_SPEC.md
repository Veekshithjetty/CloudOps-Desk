# PROJECT_SPEC — CloudOps Desk

Condensed specification the implementation follows (source: assessment brief).

**Goal:** MERN incident-management platform (not an infrastructure monitor).
**Stack:** React + Vite + Tailwind + Recharts; Node/Express + Mongoose; MongoDB (local/Atlas); JWT + bcrypt; Vitest/Supertest/RTL/Playwright.

## Domain
* Environments: Development, Staging, Production. Severities: Low, Medium, High, Critical. Statuses: Open, In Progress, Resolved.
* Roles: `admin`, `engineer` (public registration → engineer only).
* Transitions: Open→In Progress; In Progress→Open|Resolved; Resolved→Open. Resolving requires notes (≥10 chars).
* Priority: `severityRank*100 + (Production?50:0)`.
* Activity types: created, updated, severity_changed, status_changed, assigned, reassigned, resolved.

## Modules
1 Auth/authz · 2 Incident CRUD · 3 Assignment · 4 Dashboard analytics · 5 Search/filter/sort/pagination · 6 Activity history · 7 Prioritisation · 8 UX.

## Pages
Login, Register, Dashboard, All incidents, Create incident, Incident details, Edit incident, My incidents, Account, Not found.

## Non-functional
Security (hashing, JWT expiry, Helmet, CORS, rate limit, validation, NoSQL-operator protection, RBAC), tests for every module, accurate documentation, no committed secrets, honest reporting (no fabricated results; Code0 usage is performed separately by the developer).

Full requirement text lives in the original brief; the API contract is in `docs/API.md`.
