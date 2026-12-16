# 00. Architecture

## System

```
Browser (app/, React SPA)
   |  /api/*  (JSON)   /socket.io (realtime)   /api/agents/* (event stream)
Reverse proxy (one origin)
   |
api/ (NestJS modular monolith) -- MongoDB (replica set)
   |-- Redis (queues, socket adapter, locks, rate limits)
   |-- S3-compatible storage
   |-- SMTP/Postmark, LLM provider, Google/GitHub OAuth, GitLab/Jenkins, SePay
AI clients -> /mcp            Integrators -> /api/public/v1
```

## Stack

| Concern | Backend | Frontend |
|---------|---------|----------|
| Core | NestJS 12, TypeScript strict | React 19 + React Compiler, Vite 8 |
| Data | `@nestjs/mongoose` | TanStack Query v5 |
| Validation | Zod via `StandardSchemaValidationPipe` | Zod + react-hook-form |
| Auth | `@nestjs/authentication`, `@nestjs/authorization` | Cookie session |
| Realtime | `@nestjs/websockets` (Socket.IO) | `socket.io-client` |
| Jobs | `@nestjs/bullmq`, `@nestjs/schedule`, `@nestjs/locks` | - |
| Events | `@nestjs/event-emitter`, `@nestjs/outbox` | - |
| UI | - | Tailwind v4, Radix, lucide, dnd-kit, recharts |
| Other | config, throttler, swagger, mcp, storage packages | React Router, Zustand, react-markdown |
| Tests | Jest, Supertest | Vitest, Testing Library, Playwright |

Check each package's current documentation before use. The `@nestjs/authentication` stores are in memory by default and need MongoDB implementations.

## Request pipeline

1. Request id and structured logging.
2. Security headers, CORS (only for MCP, OAuth, public API), body limits.
3. Rate limit.
4. **Authentication**: session cookie, personal MCP token, OAuth access token, or integration API key. Each yields `Principal { userId?, kind, workspaceIds?, scopes }`.
5. **Workspace resolution** -> request context.
6. **Authorization** guard (workspace role, project permission).
7. **Plan gate** (feature, quota).
8. Validation pipe -> controller -> use case.
9. Exception filter -> error envelope.

## Workspace resolution

Order: workspace bound to the credential -> OAuth grant's allowed workspaces (header, then session choice, then grant default) -> `X-Workspace-Id` header (or socket auth `workspaceId`) validated against memberships -> user's `last_workspace_id` -> first membership.

- Foreign workspace -> `403 { "code": "workspace_access_denied" }`.
- `/api/identity/me` and workspace creation tolerate a stale header so the client can recover.
- **No workspace means no data**: reads return nothing, writes fail.

## Errors

```json
{ "error": "Human readable message", "code": "optional_code", "errors": [{ "field": "name", "message": "..." }] }
```

| Case | Status |
|------|--------|
| Validation | 400 (`error: "Validation failed"`) |
| Not signed in | 401 |
| Forbidden | 403 |
| Missing or not visible | 404 |
| Business rule conflict, stale version | 409 |
| Quota reached | 409 `quota_exceeded` (`limit, used, max`) |
| Feature not in plan | 403 `feature_not_in_plan` (`feature, requiredFamily`) |

Never leak stack traces or driver errors.

## Domain events

A use case saves, then publishes a domain event. Notifications, automation, audit, webhooks and realtime subscribe. Side effects that must not be lost (email, webhooks) go through an outbox and a queue.

## Background jobs

| Job | Schedule | Purpose |
|-----|----------|---------|
| Auto-archive | hourly | Archive items Done for `WORK_ITEM_AUTO_ARCHIVE_DAYS` (3; 0 = off) |
| Webhook retry | every minute | Up to 5 attempts, backoff `min(60, 2^attempt)` minutes |
| Overdue digest | daily 02:00 UTC | One email per person across projects |
| Performance monitor | daily 02:00 UTC | Snapshots, KPI and overload alerts |
| Subscription lifecycle | hourly | Reminders, renewals, grace, expiry (F16) |
| Payment reconciliation | 15 min | Fetch missed SePay transactions (F17) |

Every job runs on one instance only (lock) and iterates workspace by workspace with the context set.

## Concurrency

- Counters (item numbers): `findOneAndUpdate` with `$inc`.
- Plans and subscriptions: `version` field; stale write -> 409.
- Multi-document invariants: transactions (replica set required).

## Configuration

Environment variables validated at startup. Groups: `MONGO_URI`, `REDIS_URL`, `APP_BASE_URL`, `SESSION_*`, `GOOGLE_*`, `GITHUB_*`, `S3_*`, `MAIL_*`, `LLM_*`, `PLATFORM_ADMIN_EMAILS`, `OAUTH_*`, `ATTACHMENT_MAX_MB` (100), `BILLING_*`, `SEPAY_*`. Commit only `.env.example`.

## Security baseline

Hashed passwords and tokens; `HttpOnly` cookies plus CSRF protection; rate limits on sign-in, reset, token and webhook routes; reject input keys starting with `$`; sanitised markdown; SSRF protection on outbound webhook URLs; short-lived signed download URLs; audit of membership and permission changes.

## Local environment

Docker Compose: MongoDB (single-node replica set), Redis, MinIO, mail catcher. Run instructions go in `docs/development.md`.
