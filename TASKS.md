# TASKS

Legend: [x] done · [ ] pending (needs the developer)

## Phase 1 — Initialisation
- [x] Repo inspection, monorepo structure, root scripts
- [x] PROJECT_SPEC, CLAUDE, TASKS, PROGRESS, TEST_PLAN, CODE0_USAGE
## Phase 2 — Backend foundation
- [x] Express app, env config, MongoDB connection
- [x] Schemas (User, Incident, Activity, Counter) with validation + indexes
- [x] Auth (register/login/me/profile/password), JWT, RBAC
- [x] zod validation, central error handler, Helmet, CORS, rate limits, operator sanitising
## Phase 3 — Core backend
- [x] Incident CRUD, assignment, status transitions, resolution validation
- [x] Activity history, search/filter/sort/pagination, priority scoring
- [x] Dashboard aggregation, seed script
## Phase 4 — Frontend
- [x] Layouts, routing, auth pages, dashboard + charts
- [x] Incident list/create/details/edit, My incidents, Account, 404
- [x] Toasts, confirm dialogs, loading/error/empty states, responsive layout
## Phase 5/6 — Integration, tests, quality
- [x] 72 server tests, 37 client tests, 20-step browser E2E
- [x] Lint clean, production build, dependency audit review
## Phase 7 — Documentation
- [x] README, API docs, Postman collection, architecture, screenshots (real), test plan
## Pending — developer actions
- [ ] Complete the five **Code0** activities in `CODE0_USAGE.md` (genuine extension use + evidence)
- [ ] Re-run `npm test`, `npm run e2e` locally and compare with README results
- [ ] (Optional) verify against MongoDB Atlas with your own cluster
- [ ] Review the code so you can explain it (auth flow, status rules, aggregation, hooks)
- [ ] Decide when to make the repository public / submit
