# 03. Authorization

## Levels

| Level | Values | Meaning |
|-------|--------|---------|
| System | `SystemAdmin`, `User` | `SystemAdmin` = platform admin: `system_role` or email in `PLATFORM_ADMIN_EMAILS` |
| Workspace | `WorkspaceOwner`, `WorkspaceAdmin`, `WorkspaceMember`, `WorkspaceStakeholder` | membership of one workspace |
| Project | `ProjectOwner`, `ProjectManager`, `ScrumMaster`, `Developer`, `QAEngineer`, `BusinessAnalyst`, `Viewer`, `Guest`, `Stakeholder` | membership of one project |

Workspace owner or admin is treated as `ProjectOwner` for **every existing project in that workspace**. `WorkspaceStakeholder` is only a label: it grants no project access until added to a project.

Platform admin status never grants data access to another workspace by itself; platform endpoints are the only cross-workspace paths.

## Project role ranks

Guest 0, Viewer 10, Stakeholder 15, Developer = QAEngineer = BusinessAnalyst 30, ScrumMaster 50, ProjectManager 70, ProjectOwner 90.

A permission is allowed when `rank(role) >= rank(minimum role)`. Exception: **Stakeholder has an explicit set** and ignores rank: `ProjectRead`, `CommentWrite`, `AnalyticsSensitiveView`.

## Permission matrix

| Permission | Minimum role |
|-----------|--------------|
| ProjectRead | Viewer |
| CommentWrite, WorkItemWrite, RetroContribute, AiAssist, WikiWrite | Developer |
| SprintManage, BoardManage, AiPlanning, DashboardPinManage, ReportManage | ScrumMaster |
| WorkItemDelete, WorkflowConfig, ProjectSettings, ProjectMembersManage, IntegrationManage, WebhookManage, AutomationManage, AnalyticsSensitive, AnalyticsSensitiveView, AuditRead | ProjectManager |
| ProjectAdmin | ProjectOwner |

## Checks

- Not signed in -> 401. No role -> 403 "You are not a member of this project." Insufficient role -> 403 "Your project role ({role}) is not permitted to perform this action."
- Resource routes without a project id (`/api/sprints/:id`, `/api/work-items/:id`) resolve the owning project first, then check.
- Lists across projects use `filterAccessibleProjectIds(ids, permission)`.
- Evaluating may silently exclude unreachable projects; **listing named things** (KPIs, objectives) must check scope access explicitly.
- Only a ProjectOwner can grant, change or remove the owner role: "Only a project owner can grant the owner role."

## Workspace-level rules

| Action | Required |
|--------|----------|
| Create project | WorkspaceAdmin or Owner |
| Manage members and invitations | WorkspaceAdmin or Owner |
| Email templates and branding | WorkspaceAdmin or Owner |
| View another member's workspace performance | WorkspaceOwner only |
| Define workspace or group measurements | WorkspaceAdmin or Owner |
| Create workspaces | Platform admin |

## Implementation

`packages/contracts` holds the permission enum and role ranks; the API uses `@RequirePermission(Permission.X, { projectFrom: 'param:projectId' })`; the SPA reads `myPermissions` from the project response and hides actions. The server is always the authority.

## Tests

A table-driven test over every (role, permission) pair; an e2e test per module proving a user of workspace A cannot read, list, update or delete data of workspace B.

## Billing

| Action | Owner | Workspace admin | Others |
|--------|-------|-----------------|--------|
| See plan, usage and invoices | yes | yes | no |
| Buy, renew, change, cancel | yes | no | no |

Plan administration and payment review need a platform admin. The SePay webhook has no user: its HMAC signature is the authorization (F17).
