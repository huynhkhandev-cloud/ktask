<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
  <img src="docs/readme/hero-light.svg" width="100%" alt="Ktask by Kworks. Ship the sprint you actually planned. Backlog, board, tests and wiki in one workspace, in Vietnamese or English.">
</picture>

<p align="center">
  <a href="https://tasks.kwork.io.vn"><b>Open Ktask</b></a>
  &nbsp;/&nbsp; <a href="#one-sprint-from-first-estimate-to-done">Tour</a>
  &nbsp;/&nbsp; <a href="#features">Features</a>
  &nbsp;/&nbsp; <a href="#architecture">Architecture</a>
  &nbsp;/&nbsp; <a href="docs/README.md">Docs</a>
  &nbsp;/&nbsp; <a href="https://www.kwork.io.vn/">Kworks</a>
</p>

Ktask is a multi-workspace project and delivery management product for software teams: projects, work items, boards, sprints, wiki, test management, analytics, KPI and OKR, automation, integrations, AI assistance and an MCP server for AI clients.

## One sprint, from first estimate to done

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/workflow-dark.svg">
  <img src="docs/readme/workflow-light.svg" width="100%" alt="Animated tour of Ktask. Plan: the sprint backlog with priorities and story points. Build: the Kanban board. Follow up: the personal dashboard.">
</picture>

| Step | What happens |
|---|---|
| **Plan** | Size the backlog, set a sprint goal and pull in only what the team can carry. |
| **Build** | Drag work across the board. Teammates see every move as it happens. |
| **Follow up** | Everyone starts the day knowing what is theirs and what is next. |

## Features

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/features-dark.svg">
  <img src="docs/readme/features-light.svg" width="100%" alt="Test management, wiki, queries and reports, metrics and goals, automation and webhooks, AI assists.">
</picture>

<details>
<summary><b>The full list</b></summary>

| Area | Includes | Specification |
|---|---|---|
| Sign-in | Username and password, Google, GitHub, sessions | [F01](docs/features/01-authentication.md) |
| Workspaces | Members, invitations, self-service workspaces | [F02](docs/features/02-workspaces-members.md), [F19](docs/features/19-self-service-workspaces.md) |
| Projects and work | Workflows, labels, hierarchy, links, time logs, templates | [F03](docs/features/03-projects.md), [F04](docs/features/04-work-items.md) |
| Agile | Boards, sprints, retrospectives | [F05](docs/features/05-boards-sprints-retros.md) |
| Collaboration | Comments, mentions, attachments, history, realtime notifications | [F06](docs/features/06-collaboration-audit.md), [F07](docs/features/07-notifications-realtime.md) |
| Knowledge and quality | Wiki, test cases and runs | [F09](docs/features/09-wiki.md), [F10](docs/features/10-testing.md) |
| Insight | Queries, reports, health, flow metrics, KPI and OKR | [F08](docs/features/08-queries-reports.md), [F11](docs/features/11-analytics-performance.md), [F12](docs/features/12-metrics-kpi-okr.md) |
| Connect | GitLab, Jenkins, webhooks, automation rules, AI assists | [F13](docs/features/13-integrations-automation.md), [F14](docs/features/14-ai-agents.md) |
| Billing | Plans, limits, invoices, VietQR payments through SePay | [F16](docs/features/16-billing-platform.md), [F17](docs/features/17-payments-sepay.md) |
| Reach | Vietnamese and English UI, prerendered public pages and SEO | [F18](docs/features/18-internationalization.md), [F20](docs/features/20-seo-system.md) |

</details>

## Your agents can work the backlog too

The built-in MCP server at `/mcp` gives coding assistants more than 60 tools, limited by the permissions you grant. Clients connect with OAuth or a personal token. Integrators use the public API under `/api/public/v1`. Details in [F15](docs/features/15-mcp-oauth-public-api.md).

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.svg">
  <img src="docs/readme/architecture-light.svg" width="100%" alt="The web app, AI clients and integrators call the NestJS API, which uses MongoDB, Redis and S3 compatible storage.">
</picture>

| Layer | Stack |
|---|---|
| `app/` | React 19 with React Compiler, Vite 8, TanStack Query, Tailwind 4, Radix, Motion |
| `api/` | NestJS 12 modular monolith, TypeScript, Zod, Socket.IO, BullMQ |
| `packages/contracts/` | Zod schemas and types shared by both sides |
| Data | MongoDB (replica set), Redis, S3 compatible storage |
| `deploy/` | Docker images behind nginx |

Read more: [architecture](docs/00-architecture.md), [project structure](docs/01-project-structure.md), [database](docs/02-database.md).

## Security

- A workspace is the isolation boundary for business data. A request for a workspace you do not belong to is refused.
- Access is checked by workspace role and project permission. See the [authorization matrix](docs/03-authorization.md).
- Request input is validated against shared Zod schemas, and sign-in routes are rate limited.
- Secrets come from environment variables. Never commit `.env` files.

## Getting started

Setup, services, ports and checks are in [docs/development.md](docs/development.md). Deployment is in [docs/deployment.md](docs/deployment.md).

The animations on this page are generated by [`docs/readme/build.py`](docs/readme/build.py).

## License and contact

No license file has been published yet, so all rights are reserved. Ktask is built by [Kworks](https://www.kwork.io.vn/).

<a href="https://tasks.kwork.io.vn">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/manifesto-dark.svg">
    <img src="docs/readme/manifesto-light.svg" width="100%" alt="Work, tests, docs and metrics stop living in four different places. The whole team looks at the same sprint, and everyone knows the next move.">
  </picture>
</a>
