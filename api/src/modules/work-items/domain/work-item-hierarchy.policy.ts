import type {
  AnyWorkItemType,
  WorkflowStatusCategory,
  WorkItemType,
} from '@ktask/contracts';

export const MAX_HIERARCHY_HOPS = 32;

const VALID_PARENT_TYPES: Record<AnyWorkItemType, readonly AnyWorkItemType[]> =
  {
    Epic: [],
    Story: ['Epic'],
    Task: ['Story'],
    Bug: ['Story'],
    Subtask: ['Task'],
  };

const DEFAULT_CHILD_TYPE: Partial<Record<AnyWorkItemType, WorkItemType>> = {
  Epic: 'Story',
  Story: 'Task',
};

export function validParentTypesFor(
  childType: AnyWorkItemType,
): readonly AnyWorkItemType[] {
  return VALID_PARENT_TYPES[childType] ?? [];
}

export function isValidParentType(
  childType: AnyWorkItemType,
  parentType: AnyWorkItemType,
): boolean {
  return validParentTypesFor(childType).includes(parentType);
}

export function defaultChildTypeFor(
  parentType: AnyWorkItemType,
): WorkItemType | null {
  return DEFAULT_CHILD_TYPE[parentType] ?? null;
}

/**
 * A move counts as a reopen when leaving any Done-category status into a non-Done
 * status, or moving from "Ready for Test" back into "To Do" or "In Progress".
 */
export function isReopenTransition(
  from: { name: string; category: WorkflowStatusCategory },
  to: { name: string; category: WorkflowStatusCategory },
): boolean {
  if (from.category === 'Done' && to.category !== 'Done') return true;
  const fromName = from.name.trim().toLowerCase();
  const toName = to.name.trim().toLowerCase();
  return (
    fromName === 'ready for test' &&
    (toName === 'to do' || toName === 'in progress')
  );
}

export const DEFAULT_WORK_ITEM_TEMPLATES: Record<WorkItemType, string> = {
  Epic: '## Objective\n\n## Scope\n\n## Success Criteria\n- [ ] ',
  Story:
    '## User Story\nAs a ..., I want ... so that ...\n\n## Acceptance Criteria\n- [ ] ',
  Task: '## Summary\n\n## Checklist\n- [ ] ',
  Bug: '## Steps to Reproduce\n1. \n\n## Expected Result\n\n## Actual Result\n',
};
