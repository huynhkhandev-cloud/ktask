import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export type CredentialKind = 'mcp' | 'key' | 'oat' | 'ort';

const PREFIXES: Record<CredentialKind, string> = {
  mcp: 'ktk_mcp_',
  key: 'ktk_key_',
  oat: 'ktk_oat_',
  ort: 'ktk_ort_',
};

export function generateCredentialToken(kind: CredentialKind): {
  raw: string;
  hash: string;
  prefix: string;
} {
  const secret = randomBytes(24).toString('base64url');
  const raw = `${PREFIXES[kind]}${secret}`;
  const hash = hashToken(raw);
  const prefix = raw.slice(0, PREFIXES[kind].length + 6);
  return { raw, hash, prefix };
}

export function hashToken(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function verifyPkceS256(
  codeVerifier: string,
  codeChallenge: string,
): boolean {
  if (!codeVerifier || !codeChallenge) return false;
  if (codeVerifier.length < 43 || codeVerifier.length > 128) return false;
  const computed = createHash('sha256')
    .update(codeVerifier, 'ascii')
    .digest('base64url');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(codeChallenge, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Exact consent validation messages required by docs/features/15-mcp-oauth-public-api.md.
 */
export function validateOAuthConsentWorkspaces(
  chosenWorkspaceIds: readonly string[],
  defaultWorkspaceId: string | null | undefined,
  memberWorkspaceIds: ReadonlySet<string>,
): { ok: true; workspaceIds: string[]; defaultWorkspaceId: string } | { ok: false; error: string } {
  const unique = Array.from(
    new Set(chosenWorkspaceIds.map((w) => w.trim()).filter(Boolean)),
  );
  if (unique.length === 0) {
    return {
      ok: false,
      error: 'Choose at least one workspace this app may open.',
    };
  }
  for (const wsId of unique) {
    if (!memberWorkspaceIds.has(wsId)) {
      return {
        ok: false,
        error: 'You are not a member of one of the chosen workspaces.',
      };
    }
  }
  if (!defaultWorkspaceId || !unique.includes(defaultWorkspaceId)) {
    return {
      ok: false,
      error: 'The default workspace must be one of the chosen workspaces.',
    };
  }
  return {
    ok: true,
    workspaceIds: unique,
    defaultWorkspaceId,
  };
}

export interface McpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly destructive?: boolean;
  readonly readOnly?: boolean;
  readonly inputSchema: {
    readonly type: 'object';
    readonly properties: Record<string, unknown>;
    readonly required?: readonly string[];
  };
}

const CONFIRM_PROP = {
  confirm: {
    type: 'boolean',
    description:
      'Must be set to true to explicitly confirm this destructive action.',
  },
};

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  // ---- Context (6) ----
  {
    name: 'whoami',
    description: 'Return current authenticated user, active workspace, and allowed workspaces.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'list_workspaces',
    description: 'List workspaces accessible to the current token.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'use_workspace',
    description: 'Switch the active workspace for this MCP OAuth session (within approved workspaces).',
    inputSchema: {
      type: 'object',
      properties: { workspaceId: { type: 'string' } },
      required: ['workspaceId'],
    },
  },
  {
    name: 'list_projects',
    description: 'List accessible projects in the active workspace.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_project_options',
    description: 'Get workflow statuses, labels, and members for a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'list_workspace_members',
    description: 'List active members in the active workspace.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },

  // ---- Tasks (20) ----
  {
    name: 'list_tasks',
    description: 'List work items in a project with optional filters.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        sprintId: { type: 'string' },
        assigneeId: { type: 'string' },
        type: { type: 'string' },
        page: { type: 'number' },
        pageSize: { type: 'number' },
      },
      required: ['projectId'],
    },
  },
  {
    name: 'get_my_tasks',
    description: 'List work items assigned to the authenticated user.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'search_tasks',
    description: 'Search work items by key or text.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { q: { type: 'string' }, limit: { type: 'number' } },
      required: ['q'],
    },
  },
  {
    name: 'get_task',
    description: 'Get work item detail by ID or key.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, key: { type: 'string' } },
    },
  },
  {
    name: 'get_work_item_template',
    description: 'Get work item templates configured for a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, type: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'create_task',
    description: 'Create a new work item in a project.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        type: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        priority: { type: 'string' },
        assigneeId: { type: 'string' },
        parentId: { type: 'string' },
        storyPoints: { type: 'number' },
      },
      required: ['projectId', 'type', 'title'],
    },
  },
  {
    name: 'create_child_tasks',
    description: 'Batch-create child work items under a parent.',
    inputSchema: {
      type: 'object',
      properties: {
        parentId: { type: 'string' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              type: { type: 'string' },
              priority: { type: 'string' },
              description: { type: 'string' },
              assigneeId: { type: 'string' },
              storyPoints: { type: 'number' },
            },
            required: ['title'],
          },
        },
      },
      required: ['parentId', 'items'],
    },
  },
  {
    name: 'update_task',
    description: 'Update work item fields (title, description, statusId, priority, assigneeId, etc.).',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        description: { type: 'string' },
        statusId: { type: 'string' },
        priority: { type: 'string' },
        assigneeId: { type: 'string' },
        storyPoints: { type: 'number' },
      },
      required: ['id'],
    },
  },
  {
    name: 'archive_task',
    description: 'Archive a work item (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, ...CONFIRM_PROP },
      required: ['id', 'confirm'],
    },
  },
  {
    name: 'unarchive_task',
    description: 'Restore an archived work item.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
    },
  },
  {
    name: 'delete_task',
    description: 'Soft-delete a work item (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, ...CONFIRM_PROP },
      required: ['id', 'confirm'],
    },
  },
  {
    name: 'add_task_link',
    description: 'Link two work items.',
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        targetId: { type: 'string' },
        linkType: { type: 'string' },
      },
      required: ['workItemId', 'targetId', 'linkType'],
    },
  },
  {
    name: 'remove_task_link',
    description: 'Remove a work item link (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        linkId: { type: 'string' },
        ...CONFIRM_PROP,
      },
      required: ['workItemId', 'linkId', 'confirm'],
    },
  },
  {
    name: 'set_task_labels',
    description: 'Replace labels assigned to a work item.',
    inputSchema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        labelIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['id', 'labelIds'],
    },
  },
  {
    name: 'add_task_comment',
    description: 'Add a comment to a work item.',
    inputSchema: {
      type: 'object',
      properties: { workItemId: { type: 'string' }, content: { type: 'string' } },
      required: ['workItemId', 'content'],
    },
  },
  {
    name: 'update_task_comment',
    description: 'Edit an existing comment.',
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        commentId: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['workItemId', 'commentId', 'content'],
    },
  },
  {
    name: 'delete_task_comment',
    description: 'Delete a comment (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        commentId: { type: 'string' },
        ...CONFIRM_PROP,
      },
      required: ['workItemId', 'commentId', 'confirm'],
    },
  },
  {
    name: 'log_task_time',
    description: 'Log time spent on a work item.',
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        hours: { type: 'number' },
        description: { type: 'string' },
      },
      required: ['workItemId', 'hours'],
    },
  },
  {
    name: 'update_time_log',
    description: 'Update an existing time log entry.',
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        timeLogId: { type: 'string' },
        hours: { type: 'number' },
        description: { type: 'string' },
      },
      required: ['workItemId', 'timeLogId'],
    },
  },
  {
    name: 'delete_time_log',
    description: 'Delete a time log entry (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: {
        workItemId: { type: 'string' },
        timeLogId: { type: 'string' },
        ...CONFIRM_PROP,
      },
      required: ['workItemId', 'timeLogId', 'confirm'],
    },
  },

  // ---- Bugs (8) ----
  {
    name: 'list_bugs',
    description: 'List Bug work items in a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, page: { type: 'number' }, pageSize: { type: 'number' } },
      required: ['projectId'],
    },
  },
  {
    name: 'get_bug',
    description: 'Get a Bug work item by ID or key.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { id: { type: 'string' }, key: { type: 'string' } } },
  },
  {
    name: 'get_bug_context',
    description: 'Get full Bug context including comments, links, and recent activity.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
  },
  {
    name: 'search_bugs',
    description: 'Search Bug work items by keyword.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { q: { type: 'string' }, limit: { type: 'number' } }, required: ['q'] },
  },
  {
    name: 'get_my_bugs',
    description: 'List Bug work items assigned to the authenticated user.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'add_bug_comment',
    description: 'Add a comment to a Bug work item.',
    inputSchema: {
      type: 'object',
      properties: { workItemId: { type: 'string' }, content: { type: 'string' } },
      required: ['workItemId', 'content'],
    },
  },
  {
    name: 'update_bug_status',
    description: 'Move a Bug work item to a new workflow status.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' }, statusId: { type: 'string' } },
      required: ['id', 'statusId'],
    },
  },
  {
    name: 'log_bug_time',
    description: 'Log time spent investigating/fixing a Bug.',
    inputSchema: {
      type: 'object',
      properties: { workItemId: { type: 'string' }, hours: { type: 'number' }, description: { type: 'string' } },
      required: ['workItemId', 'hours'],
    },
  },

  // ---- Sprints (8) ----
  {
    name: 'list_sprints',
    description: 'List sprints for a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, status: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'get_sprint',
    description: 'Get sprint details.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { sprintId: { type: 'string' } }, required: ['sprintId'] },
  },
  {
    name: 'create_sprint',
    description: 'Create a planned sprint in a Scrum project.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        name: { type: 'string' },
        goal: { type: 'string' },
        startDate: { type: 'string' },
        endDate: { type: 'string' },
      },
      required: ['projectId', 'name'],
    },
  },
  {
    name: 'update_sprint',
    description: 'Update sprint name, goal, or dates.',
    inputSchema: {
      type: 'object',
      properties: {
        sprintId: { type: 'string' },
        name: { type: 'string' },
        goal: { type: 'string' },
        startDate: { type: 'string' },
        endDate: { type: 'string' },
      },
      required: ['sprintId'],
    },
  },
  {
    name: 'start_sprint',
    description: 'Start a planned sprint.',
    inputSchema: { type: 'object', properties: { sprintId: { type: 'string' } }, required: ['sprintId'] },
  },
  {
    name: 'close_sprint',
    description: 'Close an active sprint (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { sprintId: { type: 'string' }, ...CONFIRM_PROP },
      required: ['sprintId', 'confirm'],
    },
  },
  {
    name: 'add_items_to_sprint',
    description: 'Add work items to a sprint.',
    inputSchema: {
      type: 'object',
      properties: {
        sprintId: { type: 'string' },
        workItemIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['sprintId', 'workItemIds'],
    },
  },
  {
    name: 'remove_item_from_sprint',
    description: 'Remove a work item from a sprint (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: {
        sprintId: { type: 'string' },
        workItemId: { type: 'string' },
        ...CONFIRM_PROP,
      },
      required: ['sprintId', 'workItemId', 'confirm'],
    },
  },

  // ---- Testing (13) ----
  {
    name: 'list_test_cases',
    description: 'List test cases for a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, workItemId: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'get_test_case',
    description: 'Get a test case by ID.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, id: { type: 'string' } },
      required: ['projectId', 'id'],
    },
  },
  {
    name: 'create_test_case',
    description: 'Create a test case in a project.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        title: { type: 'string' },
        preconditions: { type: 'string' },
        steps: { type: 'string' },
        expectedResult: { type: 'string' },
        priority: { type: 'string' },
        workItemId: { type: 'string' },
      },
      required: ['projectId', 'title'],
    },
  },
  {
    name: 'update_test_case',
    description: 'Update a test case.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        id: { type: 'string' },
        title: { type: 'string' },
        steps: { type: 'string' },
        expectedResult: { type: 'string' },
        priority: { type: 'string' },
      },
      required: ['projectId', 'id'],
    },
  },
  {
    name: 'delete_test_case',
    description: 'Delete (hide) a test case (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, id: { type: 'string' }, ...CONFIRM_PROP },
      required: ['projectId', 'id', 'confirm'],
    },
  },
  {
    name: 'list_test_runs',
    description: 'List test runs for a project.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { projectId: { type: 'string' } }, required: ['projectId'] },
  },
  {
    name: 'get_test_run',
    description: 'Get a test run by ID.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, id: { type: 'string' } },
      required: ['projectId', 'id'],
    },
  },
  {
    name: 'create_test_run',
    description: 'Create a test run.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        name: { type: 'string' },
        sprintId: { type: 'string' },
        testCaseIds: { type: 'array', items: { type: 'string' } },
      },
      required: ['projectId', 'name'],
    },
  },
  {
    name: 'update_test_run',
    description: 'Update a test run.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        id: { type: 'string' },
        name: { type: 'string' },
        status: { type: 'string' },
      },
      required: ['projectId', 'id'],
    },
  },
  {
    name: 'delete_test_run',
    description: 'Delete a test run (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, id: { type: 'string' }, ...CONFIRM_PROP },
      required: ['projectId', 'id', 'confirm'],
    },
  },
  {
    name: 'list_test_results',
    description: 'List test results in a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        testCaseId: { type: 'string' },
        testRunId: { type: 'string' },
      },
      required: ['projectId'],
    },
  },
  {
    name: 'record_test_result',
    description: 'Record a test execution result.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        testCaseId: { type: 'string' },
        testRunId: { type: 'string' },
        status: { type: 'string' },
        notes: { type: 'string' },
      },
      required: ['projectId', 'testCaseId', 'status'],
    },
  },
  {
    name: 'delete_test_result',
    description: 'Delete a test result (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, id: { type: 'string' }, ...CONFIRM_PROP },
      required: ['projectId', 'id', 'confirm'],
    },
  },

  // ---- Wiki (6) ----
  {
    name: 'list_wiki_pages',
    description: 'List project wiki page hierarchy.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { projectId: { type: 'string' } }, required: ['projectId'] },
  },
  {
    name: 'get_wiki_page',
    description: 'Get a wiki page content by ID.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, pageId: { type: 'string' } },
      required: ['projectId', 'pageId'],
    },
  },
  {
    name: 'create_wiki_page',
    description: 'Create a wiki page.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        title: { type: 'string' },
        content: { type: 'string' },
        parentId: { type: 'string' },
      },
      required: ['projectId', 'title'],
    },
  },
  {
    name: 'update_wiki_page',
    description: 'Update a wiki page title or content.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pageId: { type: 'string' },
        title: { type: 'string' },
        content: { type: 'string' },
      },
      required: ['projectId', 'pageId'],
    },
  },
  {
    name: 'move_wiki_page',
    description: 'Move a wiki page under a new parent and sort order.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        pageId: { type: 'string' },
        newParentId: { type: ['string', 'null'] },
        newSortOrder: { type: 'number' },
      },
      required: ['projectId', 'pageId', 'newSortOrder'],
    },
  },
  {
    name: 'delete_wiki_page',
    description: 'Delete a wiki page and its subtree (requires confirm: true).',
    destructive: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, pageId: { type: 'string' }, ...CONFIRM_PROP },
      required: ['projectId', 'pageId', 'confirm'],
    },
  },

  // ---- Statistics (8) ----
  {
    name: 'get_workspace_stats',
    description: 'Get workspace-level project count and summary metrics.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'get_project_stats',
    description: 'Get project health and delivery statistics.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { projectId: { type: 'string' } }, required: ['projectId'] },
  },
  {
    name: 'get_sprint_stats',
    description: 'Get sprint health, progress, and risk statistics.',
    readOnly: true,
    inputSchema: { type: 'object', properties: { sprintId: { type: 'string' } }, required: ['sprintId'] },
  },
  {
    name: 'get_member_stats',
    description: 'Get performance score for yourself or (if workspace owner) a specific member.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { userId: { type: 'string' }, period: { type: 'string' }, projectId: { type: 'string' } },
    },
  },
  {
    name: 'get_project_member_stats',
    description: 'Get performance stats for a single member inside a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, userId: { type: 'string' }, period: { type: 'string' } },
      required: ['projectId', 'userId'],
    },
  },
  {
    name: 'list_project_member_stats',
    description: 'List member performance stats for a project.',
    readOnly: true,
    inputSchema: {
      type: 'object',
      properties: { projectId: { type: 'string' }, period: { type: 'string' } },
      required: ['projectId'],
    },
  },
  {
    name: 'list_workspace_member_stats',
    description: 'List performance stats across all workspace members (WorkspaceOwner only).',
    readOnly: true,
    inputSchema: { type: 'object', properties: { period: { type: 'string' } } },
  },
  {
    name: 'get_performance_settings',
    description: 'Get workspace performance alert settings.',
    readOnly: true,
    inputSchema: { type: 'object', properties: {} },
  },
];

export const MCP_TOOL_BY_NAME = new Map(MCP_TOOLS.map((t) => [t.name, t]));
