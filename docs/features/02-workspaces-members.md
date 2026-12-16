# F02. Workspaces and Members

## Scope

Workspaces, membership and roles, email invitations, profile and avatar, view preferences.

## Data

`workspaces`, `workspace_members`, `workspace_invitations`, `view_preferences`, `users.last_workspace_id`.

## API (`/api/identity`)

| Method | Path | Rule |
|--------|------|------|
| GET | /me | Profile, `isPlatformAdmin`, workspaces with roles, `currentWorkspaceId` |
| PUT | /me/last-workspace | `{workspaceId}`, must be a member |
| POST | /me/avatar | image upload |
| POST | /workspaces | verified user (up to `MAX_OWNED_WORKSPACES`, default 3) or platform admin (unlimited); name 2-200 |
| GET | /users | search, page, pageSize, excludeMembers |
| GET | /users/:userId | profile visible within the workspace |
| GET / POST | /members | list; add `{userId, role}` |
| PATCH | /members/:id/role | `{role}` |
| DELETE | /members/:id | deactivate |
| GET / POST | /invitations | list; `{email, displayName?, role}` |
| DELETE | /invitations/:id | revoke |
| GET / PUT / DELETE | /me/view-preferences | per project (`projectId`) or global |

Intentionally dropped: the legacy `POST /sync` (copied the user from an external directory). Accounts are created by registration (F01).

## Rules

- Messages: "Verify your email to create a workspace." (`workspace_email_not_verified`), "You have reached the limit of {n} workspaces." (`workspace_limit_reached`), "Workspace name must be 2 to 200 characters."
- Slug generated from the name, unique. Creator becomes `WorkspaceOwner`. Self-service workspaces start on the Free plan (no Business trial); platform-admin-created workspaces start with the 14-day Business trial (F16, F19).
- Member management needs admin or owner. The owner's role cannot be changed here; the owner and yourself cannot be removed.
- Seat accounting: `WorkspaceStakeholder` counts against the stakeholder limit, all others against seats; a role change that moves between kinds checks the quota.
- Invitations default to `WorkspaceStakeholder`, one per email per workspace, email max 320, name max 200. Token link expires (7 days). Accepting through the link needs the secret token and a matching account email; the email does not have to be verified. If the invitation mail cannot be delivered, the invitation is still saved and the admin gets the link to share. Searching users must not expose accounts outside the workspace to non-admins; adding by user id is limited to users already known to the workspace, otherwise invite by email.
- Preferences: lists limited in size; types, priorities, assignee ids or the unassigned token, hidden status ids, sprint token, default My Tasks tab. Messages such as "Unknown work item type.", "Unknown priority.".
- Removing a member also removes project memberships and sessions' access to that workspace.

## Backend

`modules/workspaces`: use cases per row above, `WorkspaceMembershipFacade` (used by authorization and context), invitation mail through `MailSender`.

## Frontend

Workspace picker (several memberships with none remembered, or no workspace yet — offering create for verified users and resend-verification for unverified users), switcher in header (shows create or limit/verification reason), create dialog. **Teams** page: member table (avatar, name, email, role selector, joined, remove), pending invitations with invite dialog and revoke. **User profile** page. Settings -> Profile: name, avatar.

## Tests

Isolation between workspaces; stale header handling; owner protections; quota on role change; invitation reuse and expiry.
