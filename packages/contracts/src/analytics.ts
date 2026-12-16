import { z } from 'zod';

export const PERFORMANCE_PERIODS = ['week', 'month', 'quarter'] as const;
export type PerformancePeriod = (typeof PERFORMANCE_PERIODS)[number];

export const LOAD_LEVELS = [
  'idle',
  'balanced',
  'atCapacity',
  'overloaded',
] as const;
export type LoadLevel = (typeof LOAD_LEVELS)[number];

export const PERFORMANCE_STAGES = ['low', 'medium', 'high'] as const;
export type PerformanceStage = (typeof PERFORMANCE_STAGES)[number];

export const updatePerformanceSettingsSchema = z.object({
  timezone: z.string().trim().min(1).max(100).default('Asia/Ho_Chi_Minh'),
  onTimeWeight: z.number().min(0).max(100).default(30),
  qualityWeight: z.number().min(0).max(100).default(30),
  outputWeight: z.number().min(0).max(100).default(25),
  overdueControlWeight: z.number().min(0).max(100).default(15),
  wipCapPerMember: z.number().int().min(1).max(100).default(3),
});
export type UpdatePerformanceSettingsInput = z.infer<
  typeof updatePerformanceSettingsSchema
>;

export const updateProjectTargetsSchema = z.object({
  wipPerMemberTarget: z.number().min(1).max(100).nullable().optional(),
  throughputPerWeekTarget: z.number().min(0).max(10_000).nullable().optional(),
  cycleTimeDaysTarget: z.number().min(0).max(365).nullable().optional(),
});
export type UpdateProjectTargetsInput = z.infer<
  typeof updateProjectTargetsSchema
>;

export interface ProjectHealthDto {
  projectId: string;
  score: number;
  openCount: number;
  overdueCount: number;
  blockedCount: number;
  agingCount: number;
  doneCount: number;
}

export interface SprintBurndownPointDto {
  date: string;
  idealRemaining: number;
  actualRemaining: number;
}

export interface SprintHealthDto {
  sprintId: string;
  sprintName: string;
  score: number;
  totalItems: number;
  doneItems: number;
  blockedItems: number;
  totalPoints: number;
  completedPoints: number;
  elapsedRatio: number;
  completionRatio: number;
  burndown: SprintBurndownPointDto[];
}

export interface VelocitySprintDto {
  sprintId: string;
  sprintName: string;
  plannedPoints: number;
  completedPoints: number;
  endDate: string;
}

export interface BreakdownEntryDto {
  key: string;
  label: string;
  count: number;
  points: number;
}

export interface ProjectBreakdownDto {
  byStatus: BreakdownEntryDto[];
  byPriority: BreakdownEntryDto[];
  byType: BreakdownEntryDto[];
}

export interface FlowMetricsDto {
  avgCycleTimeDays: number | null;
  avgLeadTimeDays: number | null;
  flowEfficiencyPercent: number | null;
  throughputPerWeek: number;
  sampleSize: number;
}

export interface CfdPointDto {
  date: string;
  todo: number;
  inProgress: number;
  done: number;
}

export interface MemberWorkloadDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  openCount: number;
  inProgressCount: number;
  blockedCount: number;
  overdueCount: number;
  storyPoints: number;
  estimatedHours: number;
  wipCap: number;
  loadLevel: LoadLevel;
}

export interface SprintCapacityMemberDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  capacityHours: number;
  allocatedHours: number;
  allocatedPoints: number;
  utilizationPercent: number;
}

export interface PerformanceComponentDto {
  key: 'onTime' | 'quality' | 'output' | 'overdueControl';
  label: string;
  value: number | null;
  weight: number;
  explanation: string;
}

export interface MemberPerformanceScoreDto {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  period: PerformancePeriod;
  periodStart: string;
  periodEnd: string;
  timezone: string;
  score: number | null;
  stage: PerformanceStage | null;
  completedItems: number;
  completedPoints: number;
  reopenPenalty: number;
  openItems: number;
  overdueOpenItems: number;
  components: PerformanceComponentDto[];
}

export interface PerformanceSettingsDto {
  timezone: string;
  onTimeWeight: number;
  qualityWeight: number;
  outputWeight: number;
  overdueControlWeight: number;
  wipCapPerMember: number;
}

export interface ProjectTargetsDto {
  projectId: string;
  wipPerMemberTarget: number | null;
  throughputPerWeekTarget: number | null;
  cycleTimeDaysTarget: number | null;
}

export interface PerformanceTrendPointDto {
  periodStart: string;
  label: string;
  completedItems: number;
  completedPoints: number;
  avgCycleTimeDays: number | null;
  onTimeRate: number | null;
}

export interface MemberActivityEntryDto {
  id: string;
  workItemId: string;
  workItemKey: string;
  workItemTitle: string;
  action: string;
  timestamp: string;
}
