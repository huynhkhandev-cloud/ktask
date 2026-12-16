# F03. Projects, Groups, Members, Workflows, Labels

## Data

`project_groups`, `projects`, `project_members`, `workflows`, `labels`.

Project types: `Scrum`, `Kanban`, `Mixed`. Status: `Active`, `Archived`, `Completed`. Group status: `Active`, `Archived`. Status categories: `ToDo`, `InProgress`, `Done`.

## API

| Method | Path | Permission / rule |
|--------|------|------------------|
| GET | /api/projects?page&pageSize&status | accessible projects with `myRole`; status `Active|Archived|Completed|All`, omitted excludes archived, unknown -> 400 "Unknown project status '{x}'." |
| GET | /api/projects/:id | ProjectRead; includes workflow config, `myRole`, `myPermissions` |
| POST | /api/projects | workspace admin; quota Projects |
| PUT / DELETE | /api/projects/:id | ProjectSettings / ProjectAdmin |
| POST | /api/projects/:id/icon | ProjectSettings |
| PUT | /api/projects/:id/group | assign or clear group |
| GET / POST | /api/projects/:id/members?q | read / ProjectMembersManage |
| PATCH / DELETE | /api/projects/:id/members/:userId | ProjectMembersManage |
| GET | /api/projects/:id/workflows | ProjectRead |
| POST | .../workflows/:workflowId/statuses | WorkflowConfig |
| PATCH / DELETE | .../workflows/statuses/:statusId | WorkflowConfig |
| PATCH | .../workflows/:workflowId/statuses/reorder | WorkflowConfig |
| PATCH | .../workflows/statuses/:statusId/wip-limit | WorkflowConfig |
| GET / POST / PUT / DELETE | /api/projects/:id/labels[/:labelId] | read / ProjectSettings **(verify)** |
| GET / POST / PUT / DELETE | /api/project-groups[/:id]?includeArchived | workspace admin for writes **(verify)** |

## Rules

- Key: alphanumeric, max 10, upper-cased, unique per workspace **including deleted projects**: "The key '{KEY}' is already taken (it may belong to a deleted project; keys are permanently reserved in this workspace)."
- Name required max 200; description max 2000; end date >= start date; color 6-digit hex.
- Creator becomes `ProjectOwner`. Default workflow "Default": To Do `#6B7280` ToDo, In Progress `#3B82F6` InProgress, In Review `#F59E0B` InProgress, Done `#10B981` Done, Closed `#64748B` Done.
- Settings defaults by type:

| Setting | Scrum | Kanban | Mixed |
|---------|-------|--------|-------|
| storyPoints, velocity, burndown, scopeChangeDuringSprint | on | off | on |
| requireScopeChangeReason | off | off | on |
| cycleTime, leadTime, agingAlerts | off | on | on |
| swimlanes, urgentLane, unplannedWork | off | off | on |

  Plus `sprintDurationDays` 14 and `agingAlertDays` 3.
- Cannot switch to Kanban while sprints are Planning or Active: "Cannot switch to Kanban while sprints are in Planning or Active status. Close them first."
- A status with work items cannot be deleted: "Cannot delete a status that has work items assigned to it."
- Label name max 50; color `#RGB` or `#RRGGBB`. Group code `[A-Za-z0-9-]` max 20, unique; name max 200.
- Adding a member emits `project_member.added`; role change emits `project_member.role_changed`.

## Backend

`modules/projects`: aggregate `Project` (settings, type defaults), `Workflow`; ports for each repository; facade: `getProjectSummary`, `getRole`, `getUserProjectIds`, `getStatuses`, `getStatusIdsByCategory`.

## Frontend

**Projects** page: grouped list or cards, filters (search, status, my role, group) kept in URL, create modal (name, key suggestion, type selector with explanation, group, dates), members modal, groups modal. **Settings** tab: general, icon, workflow editor (reorder by drag, category, WIP limit), labels, members, integrations, templates, audit log, danger zone.

## Tests

Key reservation; type switching guard; default workflow; role filtering of the list; status deletion guard.
