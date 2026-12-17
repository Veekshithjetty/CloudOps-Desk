# CODE0_USAGE — pending Code0 activities

> **Status: NOT STARTED.** The assessment requires genuine use of the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0).
> **Code0 has not been used on this repository yet.** All code so far was written by Claude Code (see README → *AI development experience*).
> Every field below is intentionally blank: the developer fills them in **only with real Code0 prompts, suggestions and results**, and attaches real evidence (screenshots saved under `docs/code0/`). Do not paste invented output.

## How to work through an activity
1. `git switch -c code0/<activity-name>` (keep each activity as its own commit/branch for clean evidence).
2. Open the listed files in VS Code and use Code0 on them. Paste your **actual** prompt and Code0's **actual** answer below.
3. Review every suggestion yourself; apply only what you understand. Record what you verified independently.
4. Run the test command; paste the **real** output summary.
5. Commit (`git commit -m "Code0: <what changed>"`) and note the commit id.

---

## Activity 1. Backend API review and improvement

**Status:** ☐ Pending

**Where Code0 can genuinely help:** Review the authorization and list-query logic for correctness, edge cases and maintainability.

**Candidate files:** `server/src/services/incidentService.js` (`assertCanModify`, `assertCanAssign`, `update`, `changeStatus`, `list`), `server/src/routes/index.js`

**Questions worth asking Code0:**
* Is the engineer assignment policy (claim-if-unassigned / hand-over-if-assignee) consistent across create and assign?
* Could `update` + `activities.record` leave inconsistent state on failure (no transaction)? Suggest a safe improvement.
* Is the escaped-regex search acceptable, or should a text index be used?

Suggested starter prompt (edit before use): *Review incidentService.js for authorization gaps and race conditions; propose minimal changes with tests.*

| Field | Entry |
| --- | --- |
| Development objective | _(fill in)_ |
| Actual Code0 prompt | _(paste the exact prompt you used)_ |
| Code0 suggestion | _(paste or summarise the actual response)_ |
| Files modified | _(list)_ |
| Independently verified changes | _(what you checked/understood and how)_ |
| Test command | `cd server && npm test` |
| Actual test result | _(paste real output summary)_ |
| Final outcome | _(accepted / modified / rejected, and why)_ |
| Screenshot / evidence reference | _(e.g. `docs/code0/activity-1.png`, commit id)_ |

---

## Activity 2. MongoDB schema validation and improvement

**Status:** ☐ Pending

**Where Code0 can genuinely help:** Review schemas and indexes against the real query patterns; check validation completeness.

**Candidate files:** `server/src/models/Incident.js`, `User.js`, `Activity.js`, `server/src/services/dashboardService.js`

**Questions worth asking Code0:**
* Run `explain()` for the list queries (status+sort, assignee, priority) and check each uses an index.
* Are there missing validators (e.g. `resolvedAt` required when status is Resolved; `assignedTo` existence)?
* Is the `{ severityRank, priorityScore }` derived-field approach robust when documents are written outside Mongoose (the seed script inserts via the raw collection)?

Suggested starter prompt: *Check Incident.js indexes and validators against incidentService.list queries; propose schema/index changes.*

| Field | Entry |
| --- | --- |
| Development objective | _(fill in)_ |
| Actual Code0 prompt | _(paste the exact prompt you used)_ |
| Code0 suggestion | _(paste or summarise the actual response)_ |
| Files modified | _(list)_ |
| Independently verified changes | _(what you checked/understood and how)_ |
| Test command | `cd server && npm test && npm run seed` |
| Actual test result | _(paste real output summary)_ |
| Final outcome | _(accepted / modified / rejected, and why)_ |
| Screenshot / evidence reference | _(e.g. `docs/code0/activity-2.png`, commit id)_ |

---

## Activity 3. React component refactoring or improvement

**Status:** ☐ Pending

**Where Code0 can genuinely help:** Reduce the size/complexity of the largest components without changing behaviour.

**Candidate files:** `client/src/pages/IncidentDetails.jsx` (permission logic + status/assign/delete handlers + dialogs), `client/src/pages/IncidentList.jsx` (URL-state handling)

**Questions worth asking Code0:**
* Extract the permission logic (`canModify`, `canAssign`) into a hook/util shared with the server's rules.
* Split `IncidentDetails` into smaller components (header actions, assignment card, resolve dialog).
* Review accessibility (focus management in `ConfirmDialog`, labels).

Suggested starter prompt: *Refactor IncidentDetails.jsx into smaller components and a usePermissions hook; keep behaviour identical.*

| Field | Entry |
| --- | --- |
| Development objective | _(fill in)_ |
| Actual Code0 prompt | _(paste the exact prompt you used)_ |
| Code0 suggestion | _(paste or summarise the actual response)_ |
| Files modified | _(list)_ |
| Independently verified changes | _(what you checked/understood and how)_ |
| Test command | `cd client && npm test && npm run lint && npm run build && npm run e2e (from repo root, with the stack running)` |
| Actual test result | _(paste real output summary)_ |
| Final outcome | _(accepted / modified / rejected, and why)_ |
| Screenshot / evidence reference | _(e.g. `docs/code0/activity-3.png`, commit id)_ |

---

## Activity 4. Error handling and debugging

**Status:** ☐ Pending

**Where Code0 can genuinely help:** Find and fix gaps in how errors are surfaced and recovered from.

**Candidate files:** `server/src/middleware/errorHandler.js`, `client/src/services/api.js`, `client/src/context/AuthContext.jsx`, `client/src/hooks/useFetch.js`

**Questions worth asking Code0:**
* On startup, if `/auth/me` fails with a *network* error the user lands on the login page while the token stays stored — is that the desired behaviour?
* Does the 401 interceptor ever log out on login/registration failures or race with in-flight requests?
* Are there unhandled promise rejections or error cases (e.g. 5xx from the activity request on the details page) without good messages?

Suggested starter prompt: *Audit error paths in api.js, AuthContext and errorHandler.js; list bugs and fix the safest ones with tests.*

| Field | Entry |
| --- | --- |
| Development objective | _(fill in)_ |
| Actual Code0 prompt | _(paste the exact prompt you used)_ |
| Code0 suggestion | _(paste or summarise the actual response)_ |
| Files modified | _(list)_ |
| Independently verified changes | _(what you checked/understood and how)_ |
| Test command | `npm test && npm run e2e` |
| Actual test result | _(paste real output summary)_ |
| Final outcome | _(accepted / modified / rejected, and why)_ |
| Screenshot / evidence reference | _(e.g. `docs/code0/activity-4.png`, commit id)_ |

---

## Activity 5. Automated test coverage improvement

**Status:** ☐ Pending

**Where Code0 can genuinely help:** Close the known test gaps listed in `TEST_PLAN.md`.

**Candidate files:** Missing client tests: `IncidentDetails`, `Profile`, `CreateIncident`, `EditIncident`, `AppLayout`; server branch coverage (84.5%) — run `cd server && npm run test:coverage` to list uncovered branches

**Questions worth asking Code0:**
* Add RTL tests for the details page (assign, status change, resolve dialog validation, delete confirmation, hidden controls for non-admins).
* Add server tests for uncovered branches reported by the coverage run.
* Test `PATCH /auth/password` edge cases and rate-limit on password change.

Suggested starter prompt: *Write React Testing Library tests for IncidentDetails.jsx covering permissions, resolve dialog and delete confirmation.*

| Field | Entry |
| --- | --- |
| Development objective | _(fill in)_ |
| Actual Code0 prompt | _(paste the exact prompt you used)_ |
| Code0 suggestion | _(paste or summarise the actual response)_ |
| Files modified | _(list)_ |
| Independently verified changes | _(what you checked/understood and how)_ |
| Test command | `npm test (server and client) and compare coverage before/after` |
| Actual test result | _(paste real output summary)_ |
| Final outcome | _(accepted / modified / rejected, and why)_ |
| Screenshot / evidence reference | _(e.g. `docs/code0/activity-5.png`, commit id)_ |

