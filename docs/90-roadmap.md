# 90. Roadmap

| Phase | Content | Done when |
|-------|---------|-----------|
| 0 Foundation | monorepo, contracts package, core, Docker Compose, CI, dependency rules, design tokens, shell | CI runs lint, types, tests, boundaries |
| 1 Identity | F01, F02 | register, link Google/GitHub, switch workspace, isolation tests pass |
| 2 Projects and items | F03, F04 | create project and manage items end to end |
| 3 Agile | F05, F06, F07 | board with realtime, sprints, comments, notifications |
| 4 Knowledge | F08, F09, F10 | queries, wiki, testing |
| 5 Insight | F11, F12 | metrics match golden tests |
| 6 Integrations | F13, F15 | webhooks signed, MCP client connects by OAuth |
| 7 AI and billing | F14, F16, F17 | quotas enforced; a SePay test-mode payment activates a plan |

F18 (languages) is independent of the phases above; do it before more screens are added.

Billing gates are needed earlier as an interface: from phase 1 use an `Entitlements` port with an allow-all adapter, replaced in phase 7.

## Definition of done per feature

Contract, use-case unit tests, integration tests on MongoDB, e2e for isolation and permissions, frontend states, accessibility check, document updated, 80% coverage.
