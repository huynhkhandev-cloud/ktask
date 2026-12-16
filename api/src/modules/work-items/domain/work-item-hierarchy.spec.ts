import {
  defaultChildTypeFor,
  isReopenTransition,
  isValidParentType,
} from './work-item-hierarchy.policy';

describe('work-item hierarchy and reopen policies', () => {
  it('enforces valid parent-child pairs', () => {
    expect(isValidParentType('Story', 'Epic')).toBe(true);
    expect(isValidParentType('Task', 'Story')).toBe(true);
    expect(isValidParentType('Bug', 'Story')).toBe(true);
    expect(isValidParentType('Epic', 'Epic')).toBe(false);
    expect(isValidParentType('Task', 'Epic')).toBe(false);
    expect(isValidParentType('Story', 'Task')).toBe(false);
    expect(defaultChildTypeFor('Epic')).toBe('Story');
    expect(defaultChildTypeFor('Story')).toBe('Task');
    expect(defaultChildTypeFor('Task')).toBeNull();
  });

  it('detects reopens when leaving Done or Ready for Test', () => {
    expect(
      isReopenTransition(
        { name: 'Done', category: 'Done' },
        { name: 'In Progress', category: 'InProgress' },
      ),
    ).toBe(true);
    expect(
      isReopenTransition(
        { name: 'Done', category: 'Done' },
        { name: 'Closed', category: 'Done' },
      ),
    ).toBe(false);
    expect(
      isReopenTransition(
        { name: 'Ready for Test', category: 'InProgress' },
        { name: 'In Progress', category: 'InProgress' },
      ),
    ).toBe(true);
    expect(
      isReopenTransition(
        { name: 'To Do', category: 'ToDo' },
        { name: 'In Progress', category: 'InProgress' },
      ),
    ).toBe(false);
  });
});
