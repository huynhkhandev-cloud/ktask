# Ktask Implementation Documentation

Ktask is a multi-workspace project and delivery management product: projects, work items, boards, sprints, wiki, test management, analytics, KPI/OKR, automation, integrations, AI assistance and an MCP server for AI clients.

These documents describe how to rebuild it as a NestJS backend (`api/`) and a Vite + React single-page app (`app/`) on MongoDB.

## Index

| # | Document | Content |
|---|----------|---------|
| 00 | [Architecture](00-architecture.md) | Stack, request pipeline, cross-cutting concerns |
| 01 | [Project structure](01-project-structure.md) | Folders, layers, dependency rules, changing patterns |
| 02 | [Database](02-database.md) | Naming rules, collections, indexes |
| 03 | [Authorization](03-authorization.md) | Roles and permission matrix |
| 04 | [Frontend foundation](04-frontend-foundation.md) | Routing, state, API client, design tokens |
| F01 | [Authentication](features/01-authentication.md) | Username/password, Google, GitHub, sessions |
| F02 | [Workspaces and members](features/02-workspaces-members.md) | Workspaces, members, invitations, profile |
| F03 | [Projects](features/03-projects.md) | Projects, groups, members, workflows, labels |
| F04 | [Work items](features/04-work-items.md) | Hierarchy, moves, links, time logs, templates |
| F05 | [Boards, sprints, retrospectives](features/05-boards-sprints-retros.md) | Agile ceremonies |
| F06 | [Collaboration and audit](features/06-collaboration-audit.md) | Comments, mentions, attachments, history |
| F07 | [Notifications and realtime](features/07-notifications-realtime.md) | In-app, email, WebSocket, presence |
| F08 | [Queries and reports](features/08-queries-reports.md) | Query builder, widgets, reports, export |
| F09 | [Wiki](features/09-wiki.md) | Page tree |
| F10 | [Testing](features/10-testing.md) | Test cases, runs, results |
| F11 | [Analytics and performance](features/11-analytics-performance.md) | Health, flow metrics, performance score |
| F12 | [Metrics, KPI, OKR](features/12-metrics-kpi-okr.md) | Metric engine |
| F13 | [Integrations and automation](features/13-integrations-automation.md) | GitLab, Jenkins, webhooks, rules |
| F14 | [AI and agents](features/14-ai-agents.md) | Text assists and streaming agents |
| F15 | [MCP, OAuth, public API](features/15-mcp-oauth-public-api.md) | External clients |
| F16 | [Subscriptions and platform admin](features/16-billing-platform.md) | Plans, limits, subscriptions, invoices |
| F17 | [Payments with SePay](features/17-payments-sepay.md) | VietQR transfer, webhook, reconciliation |
| F18 | [Internationalization](features/18-internationalization.md) | Vietnamese and English UI |
| F19 | [Self-service workspaces](features/19-self-service-workspaces.md) | Verified users create workspaces (planned) |
| F20 | [SEO and public pages](features/20-seo-system.md) | Prerendered public pages, sitemap, robots, ad landing pages, blog |
| 90 | [Roadmap](90-roadmap.md) | Delivery phases and acceptance criteria |
| D | [Development](development.md) | Setup, ports, checks |
| A | [Asset prompts](assets/asset-prompts.md) | Prompts for logo, icons, illustrations, marketing images |

## Confirmed decisions

- Backend: NestJS 12. Frontend: Vite + React 19. Database: MongoDB.
- Sign-in is owned by Ktask: username + password, with Google and GitHub account linking. No external directory.
- **Workspaces are kept.** A workspace is the isolation boundary for business data.
- No Azure services.
- Database names use `snake_case` for collections and fields. JSON APIs use `camelCase`.
- Product name is Ktask.
- **Greenfield build.** Empty database, no data migration, no backward compatibility with legacy data, tokens or clients.

## Assumptions to confirm

| Topic | Assumption |
|-------|------------|
| Online meetings and chat-bot notifications | Dropped (they depended on Microsoft services). |
| Billing, AI, MCP, Git integration, automation | Kept, in later phases. |
| File storage | S3-compatible service (MinIO locally). |
| Email | SMTP or Postmark behind one interface. |
| LLM | Provider behind an interface. |
| Email address | Still required per account, besides the username. |

## Fidelity

These documents come from a structural reading of the legacy system: entities, routes, validation rules, error messages and the core handlers. Response shapes and some calculation details were not read line by line. Items marked **(verify)** must be checked against the legacy source before implementation.
