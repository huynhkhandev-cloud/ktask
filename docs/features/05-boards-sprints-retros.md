# F05. Boards, Sprints, Retrospectives

## Data

`boards`, `sprints`, `sprint_items`, `sprint_member_capacities`, `retrospectives`.

## API

| Method | Path | Permission |
|--------|------|-----------|
| GET | /api/boards/project/:projectId, /api/boards/:id | read |
| POST | /api/boards | BoardManage |
| GET | /api/sprints/project/:projectId?status, /api/sprints/:id | read |
| POST | /api/sprints?projectId | SprintManage |
| PATCH | /api/sprints/:id | SprintManage |
| POST | /api/sprints/:id/start, /close | SprintManage |
| POST | /api/sprints/:id/items, /items/batch | WorkItemWrite |
| DELETE | /api/sprints/:id/items/:workItemId | WorkItemWrite |
| PUT | /api/sprints/:id/capacity | SprintManage |
| GET | /api/retros/project/:projectId, /api/retros/:id | read |
| POST | /api/retros?projectId, /:id/close | RetroContribute **(verify)** |
| POST / DELETE | /api/retros/:id/items[/:itemId] | RetroContribute |
| POST | /api/retros/:id/items/:itemId/vote | RetroContribute |

## Rules

- No sprints on Kanban: "Sprints are not available for Kanban projects."
- Name 1-200; start and end required on create; end >= start.
- `Planning -> Active` (start date defaults to now) -> `Completed` (end date = now). Starting a non-Planning or closing a non-Active sprint fails.
- An item belongs to one sprint; adding moves it and sets `work_items.sprint_id` in one transaction.
- Batch add: 1-100 ids; other-project ids are reported as skipped; response `{added, alreadyInSprint, skipped}`; completed sprint refused: "Items can't be added to a completed sprint."
- Retro templates `StartStopContinue`, `MadSadGlad`, `FourLs`. Closed retros take no items. Only the author deletes an item. Votes increment; store voter ids if one vote per person is wanted (product decision).
- `Closing` does not move unfinished items automatically; they keep the sprint id.

## Frontend

- **Board**: columns from workflow, drag and drop (optimistic, revert on WIP error), filters (assignee, type, priority, label, sprint), swimlanes and urgent lane for Mixed, presence badge, work item modal.
- **Backlog**: tree with drag into sprints, sprint planner panel (capacity per member vs allocated hours, health, burndown dialog), create/start/close, AI planner (F14).
- **Retrospectives**: list, columns by template, add, vote, close.

## Tests

Sprint state machine; single-sprint invariant; batch results; Kanban guard.
