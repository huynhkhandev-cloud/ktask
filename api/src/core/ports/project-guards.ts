import { Injectable } from '@nestjs/common';

export type StatusUsageChecker = (
  projectId: string,
  statusId: string,
) => Promise<boolean>;

export type ActiveSprintChecker = (projectId: string) => Promise<boolean>;

/**
 * Decoupled guard hooks registered by downstream modules (`WorkItems`, `Planning`)
 * so `Projects` can enforce cross-module invariants without circular dependencies.
 */
@Injectable()
export class ProjectGuardRegistry {
  private statusUsageChecker: StatusUsageChecker | null = null;
  private activeSprintChecker: ActiveSprintChecker | null = null;

  registerStatusUsageChecker(checker: StatusUsageChecker): void {
    this.statusUsageChecker = checker;
  }

  registerActiveSprintChecker(checker: ActiveSprintChecker): void {
    this.activeSprintChecker = checker;
  }

  async hasWorkItemsInStatus(
    projectId: string,
    statusId: string,
  ): Promise<boolean> {
    if (!this.statusUsageChecker) return false;
    return this.statusUsageChecker(projectId, statusId);
  }

  async hasActiveOrPlanningSprints(projectId: string): Promise<boolean> {
    if (!this.activeSprintChecker) return false;
    return this.activeSprintChecker(projectId);
  }
}
