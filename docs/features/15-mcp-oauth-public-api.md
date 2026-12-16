# F15. MCP Server, OAuth, API Keys, Public API

## Credentials

| Credential | Prefix | Bound to |
|-----------|--------|----------|
| Personal MCP token | `ktk_mcp_` | one user, one workspace |
| Integration API key | `ktk_key_` | one workspace |
| OAuth access token | `ktk_oat_` | user + approved workspaces |

Shown once, stored hashed, optional expiry, last used. `GET/POST/DELETE /api/identity/mcp-tokens` and `/integration-keys` (feature Mcp).

## OAuth 2.1 authorization server

`/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource[/mcp]`, `POST /oauth/register` (optional dynamic registration), `GET /oauth/authorize`, `POST /oauth/token`, `/oauth/revoke`; consent API `GET /api/identity/oauth/requests/:id`, `POST .../decision`; `GET/DELETE /api/identity/oauth/grants`.

PKCE S256 required, exact redirect URI match, single-use short codes, access 60 min, rotating refresh 30 days, reuse revokes the grant. Consent selects workspaces and a default: "Choose at least one workspace this app may open.", "You are not a member of one of the chosen workspaces.", "The default workspace must be one of the chosen workspaces."; the plan must include MCP.

`@nestjs/mcp` is only a resource server, so this server must be built (consider `oidc-provider`).

## MCP tools (`/mcp`)

- Context: whoami, list_workspaces, use_workspace, list_projects, get_project_options, list_workspace_members
- Tasks: list_tasks, get_my_tasks, search_tasks, get_task, get_work_item_template, create_task, create_child_tasks, update_task, archive_task, unarchive_task, delete_task, add_task_link, remove_task_link, set_task_labels, add_task_comment, update_task_comment, delete_task_comment, log_task_time, update_time_log, delete_time_log
- Bugs: list_bugs, get_bug, get_bug_context, search_bugs, get_my_bugs, add_bug_comment, update_bug_status, log_bug_time
- Sprints: list_sprints, get_sprint, create_sprint, update_sprint, start_sprint, close_sprint, add_items_to_sprint, remove_item_from_sprint
- Testing: list/get/create/update/delete test cases and runs, list/record/delete results
- Wiki: list_wiki_pages, get_wiki_page, create_wiki_page, update_wiki_page, move_wiki_page, delete_wiki_page
- Statistics: get_workspace_stats, get_project_stats, get_sprint_stats, get_member_stats, get_project_member_stats, list_project_member_stats, list_workspace_member_stats, get_performance_settings

Tools call the same use cases as HTTP. Destructive tools require explicit confirmation arguments and annotations.

## Public reporting API (`/api/public/v1/performance`, API key)

`GET organizations, projects, projects/:id/members, members`. Page >= 1, bounded pageSize and date window, `from` before `to`. Only metrics with `is_public_api_enabled`.

## Frontend

Settings -> MCP Tokens (create, copy once, setup snippet, connected apps), API Keys; Consent page.

## Tests

PKCE and code replay, refresh rotation, workspace limits of tokens, tool authorization.
