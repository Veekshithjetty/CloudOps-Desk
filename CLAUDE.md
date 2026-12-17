# CLAUDE.md — guidance for AI assistants working in this repo

## Layout
`server/` Express + Mongoose API (CommonJS) · `client/` React + Vite (ESM) · `e2e/` Playwright script · `docs/`.

## Commands
```bash
npm run install:all   # all dependencies
npm run dev           # API :5000 + web :5173
npm run seed          # demo data (destructive for the configured DB)
npm test              # server (needs MongoDB at TEST_MONGODB_URI) + client
npm run lint && npm run build
npm run e2e           # needs running API+client+seed and Playwright
```

## Conventions
* Business rules live in `server/src/services/*`; controllers stay thin; input rules in `validators/` (zod); every error flows to `middleware/errorHandler.js` using `AppError`.
* Responses use `{ success, data, meta? }` / `{ success:false, error:{message,code,details?} }`.
* New write paths that change an incident must also record an `Activity`.
* Never accept `role`, `status`, `reporter`, `incidentId` from clients on generic create/update.
* Frontend: data fetching via `useFetch` + `services/`; forms use `FormField` (labels + aria) and `utils/validation.js`; errors via `getErrorMessage`.
* Prettier (single quotes), ESLint must pass. No new dependencies without need.
* Tests: server tests hit a **real MongoDB** (`TEST_MONGODB_URI`, wiped each test). Mongoose 9 + Jest is incompatible (driver handshake error) → server uses Vitest.
* Never commit `.env`, secrets, or fabricated test/screenshot output. Code0 usage must be recorded by the human only (`CODE0_USAGE.md`).
