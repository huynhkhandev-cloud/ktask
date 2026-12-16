import type {
  MetricDirection,
  MetricScope,
  MetricSpec,
} from '@ktask/contracts';

export interface MetricDefinition {
  readonly id: string;
  readonly workspaceId: string;
  readonly key: string;
  readonly name: string;
  readonly description: string | null;
  readonly direction: MetricDirection;
  readonly scope: MetricScope | null;
  readonly scopeId: string | null;
  readonly isBuiltIn: boolean;
  readonly isPublicApiEnabled: boolean;
  readonly spec: MetricSpec;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface KpiRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly name: string;
  readonly description: string | null;
  readonly metricDefinitionId: string;
  readonly scope: MetricScope;
  readonly scopeId: string | null;
  readonly targetValue: number;
  readonly warningValue: number;
  readonly direction: MetricDirection;
  readonly reviewPeriod: 'week' | 'month' | 'quarter';
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface KeyResultRecord {
  readonly id: string;
  readonly title: string;
  readonly metricDefinitionId: string;
  readonly startValue: number;
  readonly targetValue: number;
  readonly weight: number;
}

export interface ObjectiveRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly title: string;
  readonly description: string | null;
  readonly scope: MetricScope;
  readonly scopeId: string | null;
  readonly startDate: Date;
  readonly endDate: Date;
  readonly keyResults: readonly KeyResultRecord[];
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
