import {
  assertSprintsAllowedForProject,
  getRetroColumns,
  isValidRetroColumn,
  KANBAN_SPRINTS_ERROR,
  validateSprintDateRange,
  validateSprintTransition,
} from './planning.policy';

describe('planning domain policies', () => {
  it('blocks sprints on Kanban projects', () => {
    expect(assertSprintsAllowedForProject('Kanban')).toBe(KANBAN_SPRINTS_ERROR);
    expect(assertSprintsAllowedForProject('Scrum')).toBeNull();
    expect(assertSprintsAllowedForProject('Mixed')).toBeNull();
  });

  it('enforces Planning -> Active -> Completed state machine', () => {
    expect(validateSprintTransition('Planning', 'start')).toBeNull();
    expect(validateSprintTransition('Active', 'start')).not.toBeNull();
    expect(validateSprintTransition('Completed', 'start')).not.toBeNull();

    expect(validateSprintTransition('Active', 'close')).toBeNull();
    expect(validateSprintTransition('Planning', 'close')).not.toBeNull();
    expect(validateSprintTransition('Completed', 'close')).not.toBeNull();
  });

  it('validates sprint date ranges', () => {
    const start = new Date('2026-05-01T00:00:00Z');
    const end = new Date('2026-05-14T00:00:00Z');
    expect(validateSprintDateRange(start, end)).toBeNull();
    expect(validateSprintDateRange(start, start)).toBeNull();
    expect(validateSprintDateRange(end, start)).not.toBeNull();
  });

  it('maps retro template columns accurately', () => {
    expect(getRetroColumns('StartStopContinue')).toHaveLength(3);
    expect(getRetroColumns('MadSadGlad')).toHaveLength(3);
    expect(getRetroColumns('FourLs')).toHaveLength(4);
    expect(isValidRetroColumn('FourLs', 'longed_for')).toBe(true);
    expect(isValidRetroColumn('MadSadGlad', 'start')).toBe(false);
  });
});
