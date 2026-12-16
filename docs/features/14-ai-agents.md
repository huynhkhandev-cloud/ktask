# F14. AI Assists and Agents

## Text assists (`/api/ai`)

`POST summarize-sprint, summarize-work-item, enhance-description, generate-ac, generate-standup`. AiAssist permission on the referenced project; counts against `AiRequestsPerMonth`.

## Agents (`/api/agents`, event stream, AG-UI protocol)

| Agent | Reads | Proposes |
|-------|-------|----------|
| Work item draft | statuses, sprints, members, labels, parents by title | a new item |
| Epic breakdown | epic and children | stories (title, acceptance criteria, priority, points 1,2,3,5,8,13) |
| Sprint planner (AiPlanning) | sprint, capacity, backlog candidates | items with reasons |
| Delivery risk | active sprints and items | risks (area, severity, description, suggestion, keys) |
| Query builder | field list | a saved query definition |

## Rules

- Agents **propose, never write**. The user confirms and the normal API performs the change.
- Every tool takes ids and re-checks authorization with the caller's identity; one agent instance serves many users, so no per-request state.
- Treat item text as untrusted input (prompt injection). Limit steps, tokens and time; log usage without content.

## Backend

`LlmClient` port; adapter per provider; prompts versioned in code; tools call application use cases.

## Frontend

AI buttons in editor, backlog, board, queries; streaming panel with proposal list, per-row accept, cancel. Quota errors show an upgrade prompt.

## Tests

Fake LLM: tool authorization, no writes, quota, cancellation.
