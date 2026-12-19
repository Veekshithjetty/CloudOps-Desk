# CloudOps Desk — Cloud Incident and Service Management Platform

A MERN application for **reporting, prioritising, assigning, tracking, resolving and analysing infrastructure incidents** (database failures, API outages, failed deployments, resource exhaustion…). Built for the Software Developer Intern technical assessment at Frigga Cloud Labs.

> **Scope note:** CloudOps Desk is an *incident-management* tool. It does **not** monitor real cloud resources; incidents are entered by people. All demo data is synthetic.

![Dashboard](docs/screenshots/03-dashboard.png)

## Problem statement
Engineering and DevOps teams face incidents without a central place to prioritise them, assign responsibility, watch progress and measure resolution time. CloudOps Desk gives them one workspace with severity-based prioritisation, ownership, a full audit timeline and live analytics.

## Core features
* **Auth & RBAC** – register/login (bcrypt + JWT), protected routes and APIs, `admin` / `engineer` roles. Public registration can only ever create engineers.
* **Incident CRUD** – unique IDs (`INC-0001`), environment, severity, status, reporter, timestamps, resolution notes, delete with confirmation.
* **Workflow rules** – `Open → In Progress → Resolved` (+ reopen); resolving requires notes.
* **Assignment** – assign/reassign to registered users, "My incidents" view, permission checks.
* **Activity history** – created / updated / severity changed / status changed / assigned / reassigned / resolved, shown as a timeline with actor, time and before→after values.
* **Dashboard** – totals, open/in-progress/resolved/critical, average resolution time, severity/status/environment charts, 14-day trend, recent and recently resolved incidents — all aggregated from MongoDB; empty datasets handled.
* **Search, filter, sort, paginate** – title or ID search; filter by severity/status/environment/assignee; sort by date, severity or **priority**; URL-persisted filters; reset; empty states.
* **Transparent prioritisation** – `score = severity×100 (+50 if Production)`; severity always dominates, Production breaks ties within a severity. No AI/LLM.
* **UX** – loading, error and success states, form validation, confirm dialogs, responsive layout (table ↔ cards, mobile drawer), accessible labels, network-failure messages.

### Reliability improvements
* Optimistic concurrency rejects conflicting incident mutations with HTTP 409; the UI refreshes data and requires explicit review before retrying, preserving edit drafts.
* Schema-level resolution validation and deterministic sorting/indexes improve data consistency.
* Route-keyed fetching prevents stale incident data from being displayed for another incident; session-generation guards protect newer logins from delayed 401 responses.
* Database connectivity errors return safe HTTP 503 responses; request correlation IDs support diagnostics without raw sensitive driver messages.
* Mutation timeouts advise checking the outcome before resubmitting; there are no automatic mutation retries or idempotency keys.

## Technology stack
| Area | Tech |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS 3, React Router, Axios, Recharts, Lucide icons |
| Backend | Node.js 24 (locally verified), Express 4, Mongoose 9, JWT (`jsonwebtoken`), `bcrypt`, `zod` validation, Helmet, CORS, `express-rate-limit` |
| Database | MongoDB (local or Atlas) |
| Testing | Vitest + Supertest (API, real MongoDB), Vitest + React Testing Library (UI), Playwright (browser E2E) |
| Tooling | ESLint, Prettier, npm workspaces-style scripts, Git |

## Architecture
```mermaid
flowchart LR
  UI["React SPA (Vite, Tailwind, Recharts)"] -- "REST/JSON + Bearer JWT" --> API
  subgraph API["Express API"]
    MW["helmet · cors · rate-limit · sanitize · zod · JWT/RBAC"] --> RT[routes] --> CT[controllers] --> SV[services] --> MD[Mongoose models]
  end
  MD --> DB[("MongoDB: users · incidents · activities · counters")]
```
More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Database schema overview
| Collection | Key fields |
| --- | --- |
| `users` | `name`, `email` (unique), `passwordHash` (never returned), `role` (`admin`/`engineer`), timestamps |
| `incidents` | `incidentId` (unique), `title`, `description`, `service`, `environment`, `severity`, `status`, `assignedTo`→User, `reporter`→User, `resolutionNotes`, `resolvedAt`, derived `severityRank`/`priorityScore`, timestamps |
| `activities` | `incident`→Incident, `user`→User, `type`, `details` (before/after), `createdAt` |
| `counters` | atomic sequence for incident IDs |

Indexes cover the list filters/sorts (status, severity, environment, assignee, priority, date) – see the architecture doc.

### User workflows
1. **Engineer**: register → report incident → claim it (assign to self) → *Start work* → *Resolve* with notes → review timeline → see it on the dashboard.
2. **Admin**: assign/reassign anyone, edit/delete incidents, monitor analytics.
3. **Triage**: All incidents → sort by *Priority* → filter by environment/severity.

## Folder structure
```
CloudOps-Desk/
├── client/            React app (src/{components,pages,layouts,hooks,services,context,utils})
├── server/            Express API (src/{config,models,controllers,routes,middleware,services,validators,utils}, tests/, scripts/seed.js)
├── e2e/               Playwright browser workflow + screenshot capture
├── docs/              API.md, ARCHITECTURE.md, Postman collection, screenshots/, code0/
├── CLAUDE.md  PROJECT_SPEC.md  TASKS.md  PROGRESS.md  TEST_PLAN.md  CODE0_USAGE.md
└── package.json       root convenience scripts
```

## Getting started
### Prerequisites
Node.js 24.15+ within the 24.x LTS line (locally verified on 24.24.0), npm ≥ 10, MongoDB 6+ running locally **or** a MongoDB Atlas URI. Quick local MongoDB with Docker: `docker run -d --name cloudops-mongo -p 27017:27017 mongo:7`.

### Install
```bash
git clone https://github.com/Veekshithjetty/CloudOps-Desk.git
cd CloudOps-Desk
npm run install:all
```

### Configure environment
```bash
cp server/.env.example server/.env      # then edit
cp client/.env.example client/.env      # optional in development
```
| Variable (server) | Purpose |
| --- | --- |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/cloudops_desk` or an Atlas `mongodb+srv://…` string |
| `TEST_MONGODB_URI` | database used by `npm test` — **it is wiped by the tests**; use an isolated test database named `test` or ending in `_test` or `-test`. Set this variable in the test process environment if overriding the default; tests skip loading dotenv. Never point it at real data |
| `JWT_SECRET` | ≥ 32 random chars (required in production). `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | default `8h` |
| `CLIENT_ORIGIN` | comma-separated allowed browser origins (CORS) |
| `AUTH_RATE_LIMIT_MAX` | login/register attempts per IP per 15 min (default 20) |

Client: `VITE_API_URL` (only for deployed builds; dev uses the Vite proxy to `localhost:5000`).

### Seed demo data
```bash
npm run seed       # wipes users/incidents/activities, then inserts 5 users + 42 incidents + history (repeatable; refuses to run with NODE_ENV=production)
```

### Run
```bash
npm run dev        # API on :5000 and web app on http://localhost:5173
```
Production-style: `npm run build` (client → `client/dist`), `NODE_ENV=production npm start` for the API.

### Demo accounts (demo-only credentials, created by the seed)
| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@cloudops.demo` | `Demo@12345` |
| Engineer | `ravi@cloudops.demo`, `mei@…`, `lucas@…`, `sara@…` (all `@cloudops.demo`) | `Demo@12345` |

These credentials exist only in seeded local databases. Never seed a shared/production database.

## API documentation
Summary table, authorisation and transition rules, query parameters and request/response examples: **[docs/API.md](docs/API.md)**. Import **[docs/CloudOps-Desk.postman_collection.json](docs/CloudOps-Desk.postman_collection.json)** into Postman (run *Login (admin)* first).

## Testing
```bash
npm test               # server + client suites
npm run test:server    # API tests – needs MongoDB at TEST_MONGODB_URI (default mongodb://127.0.0.1:27017/cloudops_desk_test)
npm run test:client
npm run lint
npm run build
# browser E2E (needs the API + client running and seeded data):
npm i -D playwright && npx playwright install chromium   # one-off
npm run e2e
```
### Initial baseline (2026-12-17, cloud development container)
| Check | Result |
| --- | --- |
| Server tests (Vitest + Supertest, real MongoDB 7) | **72 / 72 passed**, 6 files; coverage 95.4 % statements, 84.5 % branches |
| Client tests (Vitest + RTL) | **37 / 37 passed**, 6 files |
| Browser E2E (Playwright, Chromium, against live API + seeded MongoDB) | **20 / 20 steps passed** |
| ESLint (server, client) | 0 errors, 0 warnings |
| Production build | succeeds — `index.js` 376 kB (120 kB gzip) + lazy `Dashboard` chunk 481 kB (134 kB gzip, Recharts) |
| `npm audit --omit=dev` (server, client) | 0 vulnerabilities |

### Latest independent local verification (2026-12-19)

| Check | Result |
| --- | --- |
| Backend (real local MongoDB 7) | **88/88 passed**, 8 files, 9.70 s |
| Frontend | **59/59 passed**, 10 files, 7.32 s |
| Total | **147/147 passed** (up from 109) |
| ESLint | Both packages passed |
| Production build | Passed; main 382.07 kB, lazy dashboard 480.98 kB |
| Git diff check | Passed |
| Manual smoke checks | 7/7 reported passed: search/filter, timeline, session refresh, admin login, delete control, incident lifecycle and dashboard updates |

Coverage percentages, dependency audit and the 20-step Playwright run above are baseline results, not fresh measurements of the final revision. Frontend tests still emit non-failing Recharts dimension and unmatched-route warnings. IncidentDetails and EditIncident now have regression tests. See [TEST_PLAN.md](TEST_PLAN.md) for the original test plan and [CODE0_USAGE.md](CODE0_USAGE.md) for subsequent regression coverage.

## Screenshots
Baseline screenshots captured by `npm run e2e` from the real running application (`docs/screenshots/`):

| | |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) | ![Incidents](docs/screenshots/04-incidents-list.png) |
| ![Details](docs/screenshots/05-incident-details.png) | ![Validation](docs/screenshots/06-create-incident-validation.png) |
| ![Resolve](docs/screenshots/07-resolve-dialog.png) | ![Mobile](docs/screenshots/12-mobile-incidents.png) |

More: register validation (`02`), My incidents (`08`), profile (`09`), 404 (`10`), mobile menu (`11`).

### Demonstration workflow (≈3 min)
1. `npm run seed && npm run dev`, sign in as `admin@cloudops.demo`.
2. Dashboard → note totals and charts.
3. All incidents → sort **Priority**, filter Production + Critical, search `INC-0007`.
4. **Report incident** → create a Critical Production incident.
5. On the details page: assign → *Start work* → *Resolve* (notes required) → read the timeline.
6. Back on the dashboard, confirm totals and average resolution changed. Delete the incident (confirmation dialog).

## Security considerations
* Passwords hashed with bcrypt (cost 12); hashes are `select:false` and stripped from JSON; login responses don't reveal whether an email exists.
* JWT (HS256, algorithm pinned, 8 h expiry); user re-loaded on every request, so token role claims are never trusted and deleted users lose access immediately.
* Role escalation blocked: registration ignores `role`; update schemas whitelist fields (`status`, `reporter`, `incidentId` can't be mass-assigned).
* Authorisation checks in the service layer (modify = admin/reporter/assignee; assign rules; delete = admin).
* Input validation with zod (types, lengths, enums, ObjectIds); NoSQL operator keys stripped and non-string query values rejected; search text regex-escaped.
* Helmet headers, restricted CORS allow-list, 50 kB body limit, auth rate limiting (verified by test) plus global limiter.
* Centralised error handler → no stack traces or internals in responses; logs contain no bodies/tokens.
* Secrets only via env; `.env` git-ignored; `.env.example` provided; production refuses to start without a strong `JWT_SECRET`.
* Dependencies: the baseline `npm audit --omit=dev` reported no vulnerabilities; a fresh audit is not recorded. Dev-only advisories remain (server: 7 moderate in `eslint`/`nodemon` transitive deps; client: 5 moderate in the `eslint` 8 toolchain). Fixing them requires major upgrades (ESLint 10, nodemon downgrade) which were deliberately **not** applied blindly.

## Known limitations
* Not a monitoring system; no alerting, email or real-time updates (list refreshes on navigation/reload).
* JWT is kept in `localStorage` (XSS-exposed by design); no refresh tokens, token revocation or password reset/e-mail verification.
* No user-management UI (admins are created only by the seed script / database).
* Incident IDs are never reused after deletion; deletion is hard delete (no soft delete/audit of deletions).
* Search uses an escaped case-insensitive regex (fine for thousands of incidents; add a text index/Atlas Search for much larger data).
* Incident mutations and activity writes remain separate operations on standalone MongoDB; failures between them can leave incomplete history or orphan records. Optimistic concurrency protects incident updates, not cross-collection atomicity.
* Resolved-time analytics use `createdAt → resolvedAt`; reopened incidents lose their earlier resolution timing.
* Dashboard chunk is ~480 kB (Recharts); acceptable for an internal tool.
* Verified against MongoDB 7 in Docker and locally on Windows. MongoDB Atlas was **not** tested (no credentials/network in the build environment) — the code only uses standard Mongoose APIs and a URI from the environment.

## AI development experience
**Claude Code (Anthropic) wrote the initial implementation of this repository autonomously from a detailed specification**, including the API, React app, tests, E2E script and documentation, and ran the test/lint/build/browser checks listed above in a cloud container. Notable issues Claude found and fixed while testing: a stale-state bug that made quick consecutive filter changes overwrite each other, a Jest-vs-MongoDB-driver incompatibility (resolved by moving the server tests to Vitest, which also let the project use the patched Mongoose 9 driver), a Mongoose 9 hook API change, and chart animation making screenshots capture half-drawn charts.

The developer (project owner) is expected to review, understand and be able to explain every part of the code; see "Independent understanding" notes in `PROGRESS.md`.

### Code0 usage — four completed activities
After the initial Claude Code implementation, the developer used CodeZero in VS Code for four review-and-implementation activities, inspected changes, ran local verification and committed each activity separately.

| Activity | Improvement | Commit |
| --- | --- | --- |
| Backend API | Optimistic concurrency, conflict responses and deletion race handling | `e2354b7` |
| MongoDB | Resolution validation, deterministic indexes and test database safeguards | `88edfc5` |
| React | Route-safe fetching, explicit conflict recovery, accessibility and auth recovery | `bbd8c1d` |
| Error handling | Session-generation guards, safe database 503 responses, request IDs and timeout guidance | `4181743` |

See [CODE0_USAGE.md](CODE0_USAGE.md) for prompts, findings, decisions and verification, and [evidence index](docs/code0/INDEX.md) for screenshots. ChatGPT assisted with planning, review and documentation. A fifth optional activity was not completed because the daily CodeZero tool limit was reached; it is not counted as completed.

## License
MIT — see [LICENSE](LICENSE).
