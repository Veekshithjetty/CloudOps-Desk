# TEST_PLAN

| Layer | Tool | Location | What is covered |
| --- | --- | --- | --- |
| API integration | Vitest + Supertest + real MongoDB | `server/tests/*.test.js` | see matrix below |
| Frontend unit/component | Vitest + React Testing Library (jsdom) | `client/src/**/*.test.*` | validators/formatters, Login/Register, IncidentForm, Dashboard (loading/data/empty/error), IncidentList (filters, paging, empty, error), ConfirmDialog, ProtectedRoute, ActivityTimeline, badges |
| Browser E2E | Playwright (Chromium) | `e2e/workflow.cjs` | 20 steps over the real stack, incl. full lifecycle and mobile layout |

## Server matrix
| Requirement | Test file |
| --- | --- |
| Register ok / duplicate / invalid / admin-escalation blocked | `auth.test.js` |
| Login ok / bad password / unknown email / operator injection | `auth.test.js` |
| No token, malformed, forged-secret, expired, deleted-user tokens; role claim not trusted | `auth.test.js` |
| Profile update, password change; auth rate-limit → 429 | `auth.test.js` |
| Incident create (id sequence, defaults, ignored client fields, invalid data) | `incidents.test.js` |
| List, get, invalid id (400), not found (404), unknown route | `incidents.test.js` |
| Update (+ activity diffs), no-op, status blocked in PATCH, authorisation | `incidents.test.js` |
| Delete (cascade, admin-only, invalid/missing id) | `incidents.test.js` |
| Assignment/reassignment, engineer rules, "mine" filter, history | `incidents.test.js` |
| Status transitions, resolution notes, reopen, authorisation | `incidents.test.js` |
| Search title/ID, regex literal, filters, combination, pagination, sort, priority order, bad params | `search.test.js` |
| Dashboard: empty DB, counts, severity/status/env distribution, avg resolution (pinned timestamps), trend, assignedToMe | `dashboard.test.js` |
| Complete workflow register→create→assign→progress→resolve→history→dashboard | `workflow.test.js` |
| Health, Helmet headers, CORS, malformed JSON, body limit, sanitiser | `security.test.js` |

## Commands & environment
```bash
docker run -d --name cloudops-mongo -p 27017:27017 mongo:7   # or any MongoDB
npm run test:server    # TEST_MONGODB_URI defaults to mongodb://127.0.0.1:27017/cloudops_desk_test
npm run test:client
npm run e2e            # API+client running, `npm run seed` executed, Playwright installed
```

## Not covered / manual
* Client pages `IncidentDetails`, `Profile`, `CreateIncident`, `EditIncident`, `AppLayout` have no isolated component tests (E2E covers their main paths).
* No load/performance testing, no accessibility audit tooling (labels/ARIA were applied by hand).
* MongoDB Atlas connectivity, cross-browser (Firefox/Safari) and real-device checks not performed.
