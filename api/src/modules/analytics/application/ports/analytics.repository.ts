import type {
  PerformanceSettingsDto,
  ProjectTargetsDto,
} from '@ktask/contracts';

export const ANALYTICS_STORE_REPOSITORY = Symbol('AnalyticsStoreRepository');

export interface AnalyticsStoreRepository {
  getSettings(): Promise<PerformanceSettingsDto>;
  saveSettings(
    id: string,
    input: PerformanceSettingsDto,
  ): Promise<PerformanceSettingsDto>;
  getProjectTargets(projectId: string): Promise<ProjectTargetsDto>;
  saveProjectTargets(
    id: string,
    projectId: string,
    input: Omit<ProjectTargetsDto, 'projectId'>,
  ): Promise<ProjectTargetsDto>;
  saveSnapshot(input: {
    id: string;
    projectId: string;
    userId: string | null;
    snapshotDate: string;
    healthScore: number;
    openCount: number;
    inProgressCount: number;
    overdueCount: number;
  }): Promise<void>;
  wasAlertSentWithinDays(
    userId: string,
    alertType: string,
    days: number,
  ): Promise<boolean>;
  recordAlertSent(id: string, userId: string, alertType: string): Promise<void>;
}
