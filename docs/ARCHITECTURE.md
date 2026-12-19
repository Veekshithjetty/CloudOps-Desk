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

Indexes — `incidents`: `incidentId` (unique), `{status,createdAt}`, `{severity,createdAt}`, `{environment,createdAt}`, `{assignedTo,status}`, `{priorityScore,createdAt}`, `{severityRank,createdAt}`, `{createdAt}`, `{resolvedAt}` (sparse). `activities`: `{incident,createdAt}`. `users`: `email` (unique).

## Deletion semantics
Deleting an incident removes its activities. Deleting a *user* is not exposed by the API; if a user document were removed, references are tolerated (the UI shows "Deleted user"/"Unassigned") and the auth middleware rejects that user's tokens.

Incident document saves use optimistic concurrency, so updates, assignment and status changes only apply to the version they read; stale writes return `409 CONCURRENT_MODIFICATION`. Deletion also matches the version it read, preventing a concurrent update from being silently deleted. Incident changes and activity-history writes remain separate operations to support standalone MongoDB: an activity-write failure can leave a committed incident change without its corresponding history, and a failure during activity cleanup can leave history for a deleted incident.

## Design decisions
* **Status changes have their own endpoint** so transition and resolution rules live in one place and every change produces an activity record.
* **Deterministic priority** stored as an indexed number → sortable in the database, explainable in the UI. No ML/LLM.
* **JWT in `localStorage`** (Bearer header). Simple and CORS-friendly, but readable by any XSS; mitigated by React escaping, no `dangerouslySetInnerHTML`, Helmet CSP on the API and short-lived tokens (8 h). An httpOnly-cookie + CSRF design is listed under limitations.
* **User looked up on every request** so role changes/deleted accounts take effect immediately; the role claim inside the token is never trusted.
