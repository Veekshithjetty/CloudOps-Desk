# CloudOps Desk — REST API

Base URL (local): `http://localhost:5000/api` (the Vite dev server also proxies `/api`).
All responses are JSON. Authenticated endpoints need `Authorization: Bearer <token>`.
Responses include a server-generated `X-Request-ID` header for support correlation; clients cannot choose this ID.

## Response envelope

```jsonc
// success
{ "success": true, "data": <payload>, "meta": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } } // meta only on lists
// failure
{ "success": false, "error": { "message": "Validation failed", "code": "VALIDATION_ERROR", "details": [{ "field": "title", "message": "Title must be at least 5 characters" }] } }
```

| Status | Meaning / `error.code` |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_ID`, `INVALID_JSON`, `INVALID_TRANSITION`, `INVALID_OPERATION` |
| 401 | `UNAUTHENTICATED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN` |
| 404 | `INCIDENT_NOT_FOUND`, `ASSIGNEE_NOT_FOUND`, `ROUTE_NOT_FOUND` |
| 409 | `DUPLICATE` (email already registered) |
| 413 | `PAYLOAD_TOO_LARGE` (body limit 50 kB) |
| 429 | `RATE_LIMITED` |
| 503 | `DATABASE_UNAVAILABLE` (recognized MongoDB connectivity failures) |

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | – | Liveness + database connectivity (503 if DB is down) |
| POST | `/auth/register` | – | Create an **engineer** account (role in the body is ignored) |
| POST | `/auth/login` | – | Obtain a JWT |
| GET | `/auth/me` | ✔ | Current user |
| PATCH | `/auth/me` | ✔ | Update own display name |
| PATCH | `/auth/password` | ✔ | Change own password (`currentPassword`, `newPassword`) |
| GET | `/users/engineers` | ✔ | Users who can be assigned incidents (id, name, email, role) |
| GET | `/dashboard/stats` | ✔ | Aggregated analytics |
| GET | `/incidents` | ✔ | List with search / filter / sort / pagination |
| POST | `/incidents` | ✔ | Create incident |
| GET | `/incidents/:id` | ✔ | Incident details |
| PATCH | `/incidents/:id` | admin, reporter, assignee | Edit title/description/service/environment/severity (and resolution notes on resolved incidents) |
| DELETE | `/incidents/:id` | admin | Delete incident **and** its activity history |
| PATCH | `/incidents/:id/status` | admin, reporter, assignee | Change status (transition rules apply) |
| PATCH | `/incidents/:id/assign` | see below | Assign / reassign |
| GET | `/incidents/:id/activity` | ✔ | Chronological (oldest first) activity timeline |

Auth/profile write endpoints (`register`, `login`, `password`) are limited to 20 requests / 15 min / IP (`AUTH_RATE_LIMIT_MAX`); all of `/api` is limited to 600 requests / 15 min / IP.

### Authorisation rules

* **Create**: any signed-in user. Reporter is always the caller. An engineer may only pre-assign to themselves.
* **Update / status**: admin, the reporter, or the assigned engineer. Everyone else gets `403`.
* **Assign**: admin → anyone. Engineer → may claim an *unassigned* incident for themself, or hand over an incident currently assigned to them.
* **Delete**: admin only.

### Status transitions

| From | Allowed to |
| --- | --- |
| Open | In Progress |
| In Progress | Open, Resolved |
| Resolved | Open (reopen – clears `resolvedAt` and `resolutionNotes`) |

Resolving requires `resolutionNotes` (≥ 10 chars) and stamps `resolvedAt`. `status` cannot be changed through `PATCH /incidents/:id`.

### Prioritisation

`priorityScore = severityRank × 100 + (Production ? 50 : 0)` with Low=1, Medium=2, High=3, Critical=4. The Production bonus (50) is smaller than the gap between severities (100), so severity always dominates; Production only ranks higher *within* a severity. `sort=priority` orders by score (highest first), then oldest first.

### List query parameters — `GET /incidents`

| Param | Values |
| --- | --- |
| `q` | text; case-insensitive match on title **or** incident id (`INC-0007`); regex characters are escaped |
| `severity` | `Low` \| `Medium` \| `High` \| `Critical` |
| `status` | `Open` \| `In Progress` \| `Resolved` |
| `environment` | `Development` \| `Staging` \| `Production` |
| `assignee` | user id, `me`, or `unassigned` |
| `sort` | `newest` (default) \| `oldest` \| `updated` \| `priority` \| `severity_desc` \| `severity_asc` |
| `page`, `limit` | default 1 / 10; limit ≤ 100 |

Unknown values (including operator injection such as `status[$ne]=Open`) return `400`.

## Examples

### Register
```bash
curl -s -X POST localhost:5000/api/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Riley Engineer","email":"riley@example.com","password":"Passw0rdOK"}'
```
```json
{ "success": true, "data": { "token": "<jwt>", "user": { "_id": "6b24…", "name": "Riley Engineer", "email": "riley@example.com", "role": "engineer", "createdAt": "…", "updatedAt": "…" } } }
```
Password rules: 8–72 characters, with a lower-case letter, an upper-case letter and a digit.

### Login
```bash
curl -s -X POST localhost:5000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@cloudops.demo","password":"Demo@12345"}'
```
Wrong email *or* password → `401 {"error":{"message":"Invalid email or password","code":"INVALID_CREDENTIALS"}}`.

### Create an incident
```bash
curl -s -X POST localhost:5000/api/incidents -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Checkout API returning 502","description":"Load balancer shows elevated 502s after rollout.","service":"checkout-api","environment":"Production","severity":"Critical"}'
```
```json
{ "success": true, "data": {
  "_id": "6b24…", "incidentId": "INC-0043", "title": "Checkout API returning 502",
  "description": "…", "service": "checkout-api", "environment": "Production", "severity": "Critical",
  "status": "Open", "assignedTo": null, "reporter": { "_id": "…", "name": "Ava Admin", "email": "…", "role": "admin" },
  "resolutionNotes": "", "resolvedAt": null, "severityRank": 4, "priorityScore": 450,
  "createdAt": "…", "updatedAt": "…" } }
```

### Validation error
```json
{ "success": false, "error": { "message": "Validation failed", "code": "VALIDATION_ERROR",
  "details": [ { "field": "title", "message": "Title must be at least 5 characters" } ] } }
```

### Assign / change status
```bash
curl -s -X PATCH localhost:5000/api/incidents/$ID/assign -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"assignedTo":"<userId>"}'
curl -s -X PATCH localhost:5000/api/incidents/$ID/status -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"status":"In Progress"}'
curl -s -X PATCH localhost:5000/api/incidents/$ID/status -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"status":"Resolved","resolutionNotes":"Rolled back deploy v42 and added a canary."}'
```
Illegal move → `400 {"error":{"code":"INVALID_TRANSITION","message":"Cannot move an incident from Open to Resolved. Allowed: In Progress"}}`.

### Activity
`GET /incidents/:id/activity` →
```json
{ "success": true, "data": [
  { "_id": "…", "incident": "6b24…", "type": "created", "details": { "severity": "Critical", "environment": "Production", "service": "checkout-api" }, "user": { "_id": "…", "name": "Ava Admin" }, "createdAt": "…" },
  { "type": "assigned", "details": { "from": null, "to": { "id": "…", "name": "Ravi Kumar" } }, "…": "…" },
  { "type": "severity_changed", "details": { "from": "High", "to": "Critical" }, "…": "…" },
  { "type": "updated", "details": { "changes": { "title": { "from": "old", "to": "new" } } }, "…": "…" },
  { "type": "status_changed", "details": { "from": "Open", "to": "In Progress" }, "…": "…" },
  { "type": "resolved", "details": { "from": "In Progress", "to": "Resolved", "resolutionNotes": "…" }, "…": "…" }
] }
```
Event types: `created`, `updated`, `severity_changed`, `status_changed`, `assigned`, `reassigned`, `resolved`.

### Dashboard — `GET /dashboard/stats`
```json
{ "success": true, "data": {
  "totals": { "total": 42, "open": 9, "inProgress": 11, "resolved": 22, "critical": 8, "openCritical": 4, "assignedToMe": 3 },
  "averageResolution": { "milliseconds": 35640000, "hours": 9.9, "resolvedCount": 22 },
  "bySeverity": [ { "name": "Low", "count": 6 }, "…" ],
  "byStatus": [ { "name": "Open", "count": 9 }, "…" ],
  "byEnvironment": [ { "name": "Development", "count": 5 }, "…" ],
  "trend": [ { "date": "2026-12-04", "created": 2, "resolved": 1 }, "… 14 days …" ],
  "recent": [ "… 5 incidents …" ], "recentlyResolved": [ "… 5 incidents …" ] } }
```
All values are computed from the database on each request (MongoDB aggregation). An empty database returns zeros and `averageResolution.hours = null`.
