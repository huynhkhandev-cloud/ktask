# 02. Database (MongoDB)

## Naming rules

- Collections: `snake_case`, plural.
- Fields: `snake_case`, including embedded documents.
- Indexes: `idx_<collection>_<fields>`, unique `uq_<collection>_<fields>`.
- API JSON stays `camelCase`; mappers convert. Mongoose documents never leave infrastructure.

## Common fields

`_id` (UUIDv7 string); `workspace_id` (every tenant collection); `created_at, created_by, updated_at, updated_by` (auditable); `is_deleted, deleted_at` (soft delete).

Two schema plugins: **workspace** (filters every query from context, stamps inserts, rejects writes without context) and **soft delete**. Lifting the workspace filter needs an explicit `bypass` call, separate from including deleted rows. Aggregations need the same `$match`; register the aggregate hook and test it. Story points, hours and money use `Decimal128`. Timestamps are UTC. Tenant compound indexes start with `workspace_id`.

## Global collections

| Collection | Fields | Indexes |
|-----------|--------|---------|
| `users` | username, email, email_verified_at, password_hash, display_name, avatar_url, system_role, is_active, last_login_at, last_workspace_id | uq username, uq email |
| `user_identities` | user_id, provider, provider_user_id, email, linked_at | uq (provider, provider_user_id) |
| `sessions` | token_hash, user_id, user_agent, ip, expires_at, last_seen_at | uq token_hash, TTL |
| `auth_tokens` | purpose, token_hash, user_id, payload, expires_at, consumed_at | uq token_hash, TTL |
| `workspaces` | name, slug, is_active, created_at, created_by | uq slug |
| `workspace_members` | workspace_id, user_id, role, joined_at, is_active | uq (workspace_id,user_id), idx user_id |
| `oauth_clients`, `oauth_authorization_codes`, `oauth_grants`, `oauth_tokens` | see F15 | uq hashes |
| `plans` | see F16 | uq code |
| `payment_transactions` | see F17; arrives without a workspace | uq (provider,source,provider_transaction_id); partial uq (account_number,reference_code,amount) |

## Tenant collections

| Collection | Key fields | Main indexes |
|-----------|-----------|--------------|
| `workspace_invitations` | email, display_name, role, token_hash, expires_at, accepted_at | uq (workspace_id,email) |
| `view_preferences` | user_id, project_id, filters | uq (workspace_id,user_id,project_id) |
| `mcp_access_tokens` | user_id, name, token_hash, token_prefix, expires_at, last_used_at | uq token_hash |
| `integration_api_keys` | name, description, key_hash, key_prefix, expires_at, last_used_at | uq key_hash |
| `project_groups` | code, name, description, color, status | uq (workspace_id,code) |
| `projects` | key, name, description, icon_url, color, type, status, owner_id, project_group_id, start_date, end_date, settings, definition_of_done | uq (workspace_id,key), includes deleted |
| `project_members` | project_id, user_id, role, joined_at | uq (project_id,user_id) |
| `workflows` | project_id, name, is_default, statuses[_id,name,color,order,category,wip_limit] | idx project_id |
| `labels` | project_id, name, color | idx project_id |
| `counters` | scope, project_id, value | uq (workspace_id,scope,project_id) |
| `work_items` | project_id, number, key, type, title, description, status_id, priority, story_points, assignee_id, reporter_id, reporter_inherits, sprint_id, parent_id, due_date, estimate_hours, spent_hours, order, is_archived, archived_at, label_ids[] | uq (workspace_id,key), (project_id,status_id,order), assignee_id, sprint_id, parent_id, due_date |
| `work_item_links` | source_id, target_id, link_type | uq (source_id,target_id,link_type), target_id |
| `time_logs` | work_item_id, user_id, hours, description, logged_at | work_item_id, (user_id,logged_at) |
| `work_item_status_transitions` | work_item_id, from_status_id, to_status_id, changed_by_id, changed_at | (work_item_id,changed_at) |
| `work_item_reopens` | work_item_id, project_id, from_status_id, to_status_id, from_status_name, to_status_name, reopened_by_user_id, reopened_at | (project_id,reopened_at) |
| `work_item_templates` | project_id, type, body | uq (project_id,type) |
| `sprints` | project_id, name, goal, start_date, end_date, status | (project_id,status) |
| `sprint_items` | sprint_id, work_item_id, order | uq work_item_id |
| `sprint_member_capacities` | sprint_id, user_id, capacity_hours | uq (sprint_id,user_id) |
| `boards` | project_id, name, type, columns[status_id,name,order,wip_limit] | project_id |
| `retrospectives` | project_id, sprint_id, title, facilitator_id, template, status, closed_at, items[_id,category,content,author_id,votes,linked_work_item_id] | project_id |
| `comments` | work_item_id, author_id, body, is_edited | (work_item_id,created_at) |
| `activity_logs` | work_item_id, actor_id, event_type, field_name, old_value, new_value, occurred_at | (work_item_id,occurred_at) |
| `attachments` | work_item_id, uploaded_by, file_name, storage_key, content_type, size_bytes | work_item_id |
| `audit_entries` | entity_type, entity_id, project_id, action, field_name, old_value, new_value, summary, actor_id, occurred_at | (project_id,occurred_at), (entity_id,occurred_at) |
| `notifications` | user_id, project_id, event_type, title, body, resource_type, resource_id, is_read | (user_id,is_read,created_at) |
| `notification_preferences` | user_id, channel, event_type, enabled | uq (user_id,channel,event_type) |
| `email_templates` | event_type, subject, body_html, cta_label, enabled | uq (workspace_id,event_type) |
| `email_brandings` | product_name, logo_url, primary_color, support_email, company_name | uq workspace_id |
| `saved_queries` | project_id, name, description, definition, scope | project_id |
| `dashboard_widgets` | project_id, saved_query_id, scope, order | project_id |
| `reports` | project_id, name, description, layout, scope | project_id |
| `wiki_pages` | project_id, parent_id, title, content, sort_order | (project_id,parent_id,sort_order) |
| `test_cases` | project_id, number, key, work_item_id, title, description, preconditions, steps[order,action,expected_result], priority, type, automation_status, estimated_minutes, is_archived | uq (workspace_id,key) |
| `test_runs` | project_id, number, key, name, description, sprint_id, environment, status, started_at, completed_at | uq (workspace_id,key) |
| `test_results` | project_id, test_case_id, test_run_id, sprint_id, executed_by_id, result, environment, started_at, completed_at, duration_seconds, comment, bug_work_item_id, execution_sequence | uq (test_case_id,execution_sequence) |
| `metric_definitions` | key, name, description, unit, direction, spec, scope_type, scope_id, is_built_in, is_public_api_enabled | uq (workspace_id,key) |
| `metric_snapshots` | metric_definition_id, scope_type, scope_id, captured_at, value, sample_size, key_result_id | (metric_definition_id,scope_type,scope_id,captured_at) |
| `kpis` | metric_definition_id, name, description, target_value, warning_value, period, scope_type, scope_id, alerts_enabled, is_built_in | scope |
| `objectives` | title, description, scope_type, scope_id, period_start, period_end, owner_id, status, key_results[] | scope |
| `performance_snapshots` | project_id, member_id, captured_at, counters, is_backfilled | uq (project_id,member_id,captured_at) |
| `performance_alerts` | project_id, user_id, alert_type, last_notified_at | uq (project_id,user_id,alert_type) |
| `performance_score_settings` | time_zone_id, low_below, high_above, on_time_weight, quality_weight, output_weight, overdue_weight | uq workspace_id |
| `project_integrations` | project_id, type, base_url, external_project_ref, webhook_secret (encrypted), is_active | project_id |
| `work_item_external_refs` | work_item_id, project_integration_id, ref_type, external_id, external_url, title, build_status, occurred_at | work_item_id |
| `webhook_subscriptions` | project_id, url, secret (encrypted), events[], is_active | project_id |
| `webhook_deliveries` | subscription_id, event_type, payload, status_code, success, attempt_count, next_attempt_at, is_dead_lettered, delivered_at | next_attempt_at |
| `automation_rules` | project_id, name, trigger, conditions, action, action_payload, is_enabled, execution_count, last_executed_at | (project_id,trigger) |
| `subscriptions`, `subscription_events`, `usage_counters` | see F16 | uq workspace_id; uq (workspace_id,metric,period_start) |
| `invoices` | see F16 | uq number, uq payment_code (both global); (workspace_id,status) |

## Indexes and seeding

Declare indexes in schemas, create them in a deployment step, fail startup if a unique index is missing. Seed built-in plans and metrics idempotently (insert if absent, never overwrite operator edits). Schema changes use versioned migration scripts.
