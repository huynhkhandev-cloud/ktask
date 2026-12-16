# F04. Work Items

## Data

`work_items`, `work_item_links`, `time_logs`, `work_item_status_transitions`, `work_item_reopens`, `work_item_templates`, `counters`.

Types `Epic, Story, Task, Bug`. Priority `Critical, High, Medium (default), Low`. Link types `Blocks, IsBlockedBy, RelatesTo, Duplicates, IsDuplicatedBy`. Key = `{PROJECTKEY}-{number}`.

## API (`/api/work-items`)

| Method | Path | Notes |
|--------|------|-------|
| GET | /by-key/:key, /:id | detail |
| GET | /mine | assigned to me |
| GET | /project/:projectId | sprintId, assigneeId, type, parentId, page, pageSize, archived |
| GET | /project/:projectId/backlog, /links, /time-logs | time logs: userId, from, to, paging |
| GET | /search?q&limit | across accessible projects |
| POST | / | create |
| POST | /:id/children/batch | 1-20 children |
| PUT | /:id | full update |
| PATCH | /:id/move | `{statusId, order}` |
| PATCH | /:id/parent, /:id/assignee, /:id/archive, /:id/unarchive | |
| PUT | /:id/labels | replace set |
| POST | /:id/auto-assign | |
| POST / GET | /:id/log-time, /:id/time-logs | |
| PUT / DELETE | /:id/time-logs/:timeLogId | own entries only |
| GET / POST / DELETE | /:id/links[/:linkId] | |
| DELETE | /:id | WorkItemDelete |
| GET / PUT / DELETE | /templates, GET /templates/defaults | per project and type |

Reads need ProjectRead, writes WorkItemWrite.

## Rules

**Hierarchy**: Story -> parent Epic (optional); Task and Bug -> Story (optional); Epic has none. Checks: same project, valid type, not itself, no cycle (max 32 hops). Type cannot change while related items exist.

**Validation**: title 1-500; description <= 50,000; story points 0-200; estimate >= 0; time log > 0 and <= 1000 hours, note <= 2000; template body <= 10,000.

**Numbering**: atomic counter per project; keys are never reused.

**Move**: WIP limit counts non-archived items in the target status (same sprint when the item is in one): "WIP limit of {n} reached for column '{name}'". A status change writes a transition; leaving a Done status writes a reopen record; publishes `work_item.status_changed`.

**Reporter**: `reporter_id` explicit; `reporter_inherits` used only when empty. Effective reporter is resolved on read by walking parents (max 32). Create: root -> creator, child -> inherit. Update changes it only when `reporterId` or `inheritReporter` is sent. Must be a project member: "The selected reporter is not a member of this project."

**Auto-assign**: pick the member with the fewest non-archived InProgress items, tie by user id; notify unless it is the actor.

**Delete / archive**: no delete with children; no archive with unfinished children. Auto-archive job after Done (default 3 days). Log time increases `spent_hours`; edit/delete adjusts it (transaction). Only your own: "You can only change your own time entries."

**History**: field changes recorded for Title, Description, Type, Status, Priority, StoryPoints, Assignee, Sprint, Parent, DueDate, EstimateHours, Reporter.

## Backend

`modules/work-items`: policies `HierarchyPolicy`, `WipLimitPolicy`, `ReporterPolicy`; use cases per route; events `created, updated, assigned, status_changed, deleted`.

## Frontend

- Detail page and modal: title, markdown description with mentions, status, priority, type, assignee, reporter (inherit option), points picker, sprint, parent, due date, estimate/spent, labels, links, children (epic breakdown), time logs, comments, attachments, activity, test cases, external refs, reopen badge.
- Create modal prefilled from the project template.
- **My Tasks**: tabs, grouping, saved default tab.
- **Issues** (bugs) and **Archived** tabs; **Dependencies** view of links.

## Tests

Every hierarchy pair; WIP edge cases; concurrent numbering; reporter inheritance; reopen counting; archive/delete guards.
