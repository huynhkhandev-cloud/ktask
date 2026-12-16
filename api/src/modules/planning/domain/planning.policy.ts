import type {
  ProjectType,
  RetroColumnDto,
  RetroTemplate,
  SprintStatus,
} from '@ktask/contracts';

export const KANBAN_SPRINTS_ERROR =
  'Sprints are not available for Kanban projects.';
export const COMPLETED_SPRINT_ADD_ERROR =
  "Items can't be added to a completed sprint.";

export function assertSprintsAllowedForProject(projectType: ProjectType): string | null {
  if (projectType === 'Kanban') return KANBAN_SPRINTS_ERROR;
  return null;
}

export function validateSprintTransition(
  current: SprintStatus,
  action: 'start' | 'close',
): string | null {
  if (action === 'start') {
    if (current !== 'Planning') {
      return `Cannot start a sprint in status ${current}.`;
    }
    return null;
  }
  if (current !== 'Active') {
    return `Cannot close a sprint in status ${current}.`;
  }
  return null;
}

export function validateSprintDateRange(start: Date, end: Date): string | null {
  if (end.getTime() < start.getTime()) {
    return 'End date must be on or after start date.';
  }
  return null;
}

const RETRO_TEMPLATE_COLUMNS: Record<RetroTemplate, readonly RetroColumnDto[]> = {
  StartStopContinue: [
    { key: 'start', label: 'Start doing' },
    { key: 'stop', label: 'Stop doing' },
    { key: 'continue', label: 'Continue doing' },
  ],
  MadSadGlad: [
    { key: 'mad', label: 'Mad' },
    { key: 'sad', label: 'Sad' },
    { key: 'glad', label: 'Glad' },
  ],
  FourLs: [
    { key: 'liked', label: 'Liked' },
    { key: 'learned', label: 'Learned' },
    { key: 'lacked', label: 'Lacked' },
    { key: 'longed_for', label: 'Longed for' },
  ],
};

export function getRetroColumns(template: RetroTemplate): RetroColumnDto[] {
  return [...RETRO_TEMPLATE_COLUMNS[template]];
}

export function isValidRetroColumn(
  template: RetroTemplate,
  columnKey: string,
): boolean {
  return RETRO_TEMPLATE_COLUMNS[template].some((col) => col.key === columnKey);
}
