# 01. Project Structure

Goal: easy to navigate, safe to extend, and able to change a pattern (CQRS, event sourcing, microservices, another database) one module at a time.

## Principles

1. Organise by business module, then by layer inside the module.
2. Dependencies point inward: `presentation -> application -> domain <- infrastructure`.
3. Ports and adapters: application declares interfaces, infrastructure implements them.
4. Modules talk only through public contracts (facade or domain events).
5. Rules are enforced by tooling.

## Repository

```
ktask/
├── api/                 # NestJS
├── app/                 # React SPA
├── packages/contracts/  # zod schemas, enums, error codes, event payloads, permissions
├── infra/               # docker compose, deployment
└── docs/
```

Use npm workspaces. `packages/contracts` is the only code shared between `api/` and `app/` and imports no framework.

## Backend

```
api/src/
├── main.ts              # HTTP entry
├── worker.ts            # job entry, deployable separately
├── app.module.ts        # composition only
├── core/                # plumbing, no business rules
│   ├── config/ logging/ errors/ validation/
│   ├── context/         # request + workspace context
│   ├── database/        # connection, schema plugins, unit of work
│   ├── events/          # event bus port + outbox
│   ├── security/        # guards, decorators, principal
│   └── ports/           # MailSender, FileStorage, LlmClient, Clock, Lock, Queue
├── adapters/            # s3, smtp, redis, llm implementations
├── shared/              # small pure helpers and base types
└── modules/
    identity/ workspaces/ projects/ work-items/ planning/ collaboration/
    notifications/ queries/ wiki/ testing/ analytics/ metrics/
    integrations/ automation/ audit/ ai/ mcp/ public-api/ billing/
```

### Inside a module

```
modules/work-items/
├── domain/              # plain TypeScript, immutable, no decorators
│   ├── work-item.entity.ts
│   ├── work-item-hierarchy.policy.ts
│   └── work-item.events.ts
├── application/
│   ├── ports/work-item.repository.ts
│   ├── use-cases/       # create-work-item.use-case.ts, move-work-item.use-case.ts
│   ├── queries/         # read side, may return view models
│   └── event-handlers/
├── infrastructure/persistence/
│   ├── work-item.schema.ts           # Mongoose, snake_case
│   ├── work-item.mapper.ts           # document <-> entity
│   └── mongo-work-item.repository.ts
├── presentation/
│   ├── http/work-items.controller.ts
│   └── mcp/work-items.tools.ts
├── work-items.facade.ts  # public interface for other modules
├── work-items.module.ts
└── index.ts              # exports facade and events only
```

### Layer rules

| Layer | May import | Must not import |
|-------|-----------|-----------------|
| domain | shared, own domain | NestJS, Mongoose, HTTP |
| application | domain, own ports, core ports, other modules' `index.ts` | Mongoose, controllers |
| infrastructure | application ports, domain | controllers, other modules' internals |
| presentation | application, contracts | repositories, schemas |

Enforce with `dependency-cruiser` in CI.

### Use cases

One class, one `execute(input)`. It authorizes, loads through ports, applies domain rules, saves in a unit of work, publishes events. HTTP controllers and MCP tools call the same use cases.

```ts
export interface WorkItemRepository {
  findById(id: string): Promise<WorkItem | null>;
  save(item: WorkItem): Promise<WorkItem>;
}
export const WORK_ITEM_REPOSITORY = Symbol('WorkItemRepository');
```

Full layering for modules with real rules (identity, projects, work-items, planning, metrics, billing). Simple modules (wiki, labels, preferences) may skip `domain/` but keep the repository port.

## Frontend

```
app/src/
├── app/          # providers, router, layouts, guards, error boundaries
├── pages/        # route components that compose features
├── features/work-items/
│   ├── api/          # requests, query keys, hooks
│   ├── components/
│   ├── model/        # types, pure logic, store
│   └── index.ts      # public surface
├── shared/
│   ├── ui/ lib/ config/
└── styles/
```

Import direction: `app -> pages -> features -> shared`. A feature imports another only through its `index.ts`.

## Changing a pattern later

| Change | What moves | What stays |
|--------|-----------|------------|
| CQRS bus | Use cases become handlers (`@nestjs/cqrs`) | domain, ports, adapters |
| Event sourcing in one module | New repository adapter storing events | use cases, controllers |
| Another database | New persistence adapters | domain, application, API |
| Extract a microservice | Facade gets a remote adapter; events go through a broker via outbox | callers |
| GraphQL or gRPC | New presentation folder | everything else |
| Swap mail, storage, LLM | New adapter | modules |
| Swap router or data library | `app/` or `features/*/api` | components, model |

This stays cheap only if: no cross-module joins in write paths, no Mongoose types outside infrastructure, every integration behind a port, events versioned (`work_item.status_changed.v1`).

## Adding a feature

1. Contract in `packages/contracts`.
2. Domain rules with unit tests.
3. Port and use cases, tested with an in-memory adapter.
4. Mongo adapter and indexes with integration tests.
5. Controller (and MCP tool) with e2e tests.
6. Frontend feature, page, route.
7. Update the feature document.

## Naming

Files `kebab-case` with role suffix. Classes `PascalCase`, functions `camelCase`, components `PascalCase.tsx`, hooks `use-*.ts`. Files under 400 lines typical, 800 maximum.
