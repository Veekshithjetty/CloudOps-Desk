# Architecture notes

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA<br/>Vite + Tailwind + Recharts]
  end
  subgraph Server[Node.js / Express API]
    MW[helmet · cors · rate-limit · sanitize · zod validation · JWT auth]
    R[routes] --> C[controllers] --> S[services]
    S --> M[Mongoose models]
  end
  DB[(MongoDB<br/>users · incidents · activities · counters)]
  UI -- "REST/JSON + Bearer JWT" --> MW --> R
  M --> DB
```

## Layering (server)
| Layer | Responsibility |
| --- | --- |
| `routes/` | URL → middleware chain → controller |
| `middleware/` | auth, RBAC, zod validation, ObjectId check, NoSQL-operator sanitising, error handler |
| `validators/` | zod schemas (single source of input rules) |
| `controllers/` | thin HTTP adapters |
| `services/` | business rules: transitions, authorisation to modify/assign, activity recording, list queries, dashboard aggregation |
| `models/` | schemas, indexes, derived `severityRank`/`priorityScore` |

## Data model
```mermaid
erDiagram
  USER ||--o{ INCIDENT : reports
  USER ||--o{ INCIDENT : "assigned to"
  INCIDENT ||--o{ ACTIVITY : has
  USER ||--o{ ACTIVITY : performs
  USER { ObjectId _id string name string email UK string passwordHash string role }
  INCIDENT { ObjectId _id string incidentId UK string title string description string service string environment string severity string status ObjectId assignedTo ObjectId reporter string resolutionNotes date resolvedAt number severityRank number priorityScore }
  ACTIVITY { ObjectId incident ObjectId user string type mixed details date createdAt }
```
`incidentId` (`INC-0001`…) comes from an atomic `$inc` on a `counters` document, so concurrent creates never collide (unique index as backstop).

Indexes — `incidents`: `incidentId` (unique); filter-plus-list-sort indexes `{status,createdAt,_id}`, `{severity,createdAt,_id}`, and `{environment,createdAt,_id}`; `{assignedTo,status}` for "my incidents"; exact sort indexes `{priorityScore:-1,createdAt:1,_id:1}`, `{severityRank:-1,createdAt:-1,_id:-1}`, `{severityRank:1,createdAt:-1,_id:-1}`, `{createdAt:-1,_id:-1}`, and `{updatedAt:-1,_id:-1}`; `{status,resolvedAt:-1,_id:-1}` for recently resolved; `{resolvedAt:-1}` (sparse) for resolution trends. `activities`: `{incident,createdAt,_id}` for the chronological timeline. `users`: `email` (unique). Representative isolated fixtures are profiled with `explain("executionStats")` in `tests/indexes.test.js`; these indexes support the observed sort/filter paths without blocking sorts on the tested shapes. Indexes add write and storage costs; inspect production workload plans before adding indexes for further filter combinations.

Incident validation requires resolved status to have at least 10 characters of resolution notes and a resolution timestamp; non-resolved incidents must have neither. The seed data generator already populates both resolution fields for resolved records and leaves them empty for other statuses. Model validation does not repair legacy data or run for raw collection writes: audit and repair inconsistent records before deploying this invariant, especially before saving a legacy incident. The case-normalized unique email invariant is enforced by lowercasing at input and the unique MongoDB index; the test suite covers case-variant duplicate registration.

Search retains case-insensitive substring semantics and cannot use a normal B-tree index efficiently; it scans the matching incident collection. Dashboard facets also aggregate across the collection. Profile before scaling these workloads; search redesign, pagination changes, and pre-aggregated dashboard data are out of scope.

## Deletion semantics
Deleting an incident removes its activities. Deleting a *user* is not exposed by the API; if a user document were removed, references are tolerated (the UI shows "Deleted user"/"Unassigned") and the auth middleware rejects that user's tokens.

Incident document saves use optimistic concurrency, so updates, assignment and status changes only apply to the version they read; stale writes return `409 CONCURRENT_MODIFICATION`. Deletion also matches the version it read, preventing a concurrent update from being silently deleted. Incident changes and activity-history writes remain separate operations to support standalone MongoDB: an activity-write failure can leave a committed incident change without its corresponding history, and a failure during activity cleanup can leave history for a deleted incident.

## Error handling and diagnostics

The API generates an `X-Request-ID` for each request and includes it in server-side error diagnostics. Known MongoDB connectivity failures return the standard `{ success: false, error: { message, code } }` envelope with HTTP 503 and `DATABASE_UNAVAILABLE`; unrecognized failures remain generic 500 `INTERNAL_ERROR` responses. Error logs contain only the request ID, HTTP method, route template, status, and error classification. They omit raw exception messages/stacks, request bodies, headers, tokens, passwords, and database connection details. Health checks independently report a disconnected database as 503.

The browser binds each authenticated request to the token and session generation used when it was sent. A delayed 401 cannot invalidate a newer session, and asynchronous session restoration ignores superseded login, logout, and retry results. Requests time out after 15 seconds. Mutations are never retried automatically: a timeout can happen after the server committed a write, so users are advised to check the latest state before resubmitting. Without idempotency keys, the client cannot determine the outcome of an interrupted write.

## Design decisions
* **Status changes have their own endpoint** so transition and resolution rules live in one place and every change produces an activity record.
* **Deterministic priority** stored as an indexed number → sortable in the database, explainable in the UI. No ML/LLM.
* **JWT in `localStorage`** (Bearer header). Simple and CORS-friendly, but readable by any XSS; mitigated by React escaping, no `dangerouslySetInnerHTML`, Helmet CSP on the API and short-lived tokens (8 h). An httpOnly-cookie + CSRF design is listed under limitations.
* **User looked up on every request** so role changes/deleted accounts take effect immediately; the role claim inside the token is never trusted.
