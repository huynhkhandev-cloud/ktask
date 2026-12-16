import type {
  AutomationAction,
  AutomationCondition,
  AutomationTrigger,
} from '@ktask/contracts';

export const AUTOMATION_REPOSITORY = Symbol('AutomationRepository');

export interface AutomationRuleEntity {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string;
  readonly name: string;
  readonly trigger: AutomationTrigger;
  readonly conditions: readonly AutomationCondition[];
  readonly action: AutomationAction;
  readonly actionConfig: Record<string, unknown>;
  readonly isEnabled: boolean;
  readonly runCount: number;
  readonly lastRunAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface AutomationRepository {
  listByProject(projectId: string): Promise<AutomationRuleEntity[]>;
  listEnabledByProjectAndTrigger(
    projectId: string,
    trigger: AutomationTrigger,
  ): Promise<AutomationRuleEntity[]>;
  findById(id: string): Promise<AutomationRuleEntity | null>;
  create(input: {
    id: string;
    projectId: string;
    name: string;
    trigger: AutomationTrigger;
    conditions: readonly AutomationCondition[];
    action: AutomationAction;
    actionConfig: Record<string, unknown>;
    isEnabled: boolean;
    actorId: string;
  }): Promise<AutomationRuleEntity>;
  update(
    id: string,
    patch: {
      name?: string;
      trigger?: AutomationTrigger;
      conditions?: readonly AutomationCondition[];
      action?: AutomationAction;
      actionConfig?: Record<string, unknown>;
      isEnabled?: boolean;
    },
  ): Promise<AutomationRuleEntity | null>;
  toggle(id: string, isEnabled: boolean): Promise<AutomationRuleEntity | null>;
  recordRun(id: string): Promise<void>;
  delete(id: string): Promise<boolean>;
}
