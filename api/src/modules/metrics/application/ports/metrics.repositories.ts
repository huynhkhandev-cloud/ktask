import type {
  MetricDirection,
  MetricScope,
  MetricSpec,
} from '@ktask/contracts';
import type {
  KeyResultRecord,
  KpiRecord,
  MetricDefinition,
  ObjectiveRecord,
} from '../../domain/metrics.entity';

export const METRIC_DEF_REPOSITORY = Symbol('MetricDefRepository');
export const KPI_REPOSITORY = Symbol('KpiRepository');
export const OBJECTIVE_REPOSITORY = Symbol('ObjectiveRepository');

export interface MetricDefRepository {
  listCustom(): Promise<MetricDefinition[]>;
  findCustomById(id: string): Promise<MetricDefinition | null>;
  create(input: {
    id: string;
    key: string;
    name: string;
    description: string | null;
    direction: MetricDirection;
    scope: MetricScope | null;
    scopeId: string | null;
    isPublicApiEnabled: boolean;
    spec: MetricSpec;
  }): Promise<MetricDefinition>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      direction: MetricDirection;
      isPublicApiEnabled: boolean;
      spec: MetricSpec;
    }>,
  ): Promise<MetricDefinition | null>;
  softDelete(id: string): Promise<boolean>;
}

export interface KpiRepository {
  list(scope?: MetricScope, scopeId?: string | null): Promise<KpiRecord[]>;
  findById(id: string): Promise<KpiRecord | null>;
  existsUsingMetric(metricDefinitionId: string): Promise<boolean>;
  create(input: {
    id: string;
    name: string;
    description: string | null;
    metricDefinitionId: string;
    scope: MetricScope;
    scopeId: string | null;
    targetValue: number;
    warningValue: number;
    direction: MetricDirection;
    reviewPeriod: 'week' | 'month' | 'quarter';
    actorId: string;
  }): Promise<KpiRecord>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      targetValue: number;
      warningValue: number;
      direction: MetricDirection;
      reviewPeriod: 'week' | 'month' | 'quarter';
    }>,
  ): Promise<KpiRecord | null>;
  softDelete(id: string): Promise<boolean>;
}

export interface ObjectiveRepository {
  list(
    scope?: MetricScope,
    scopeId?: string | null,
  ): Promise<ObjectiveRecord[]>;
  findById(id: string): Promise<ObjectiveRecord | null>;
  findByKeyResultId(keyResultId: string): Promise<ObjectiveRecord | null>;
  existsUsingMetric(metricDefinitionId: string): Promise<boolean>;
  create(input: {
    id: string;
    title: string;
    description: string | null;
    scope: MetricScope;
    scopeId: string | null;
    startDate: Date;
    endDate: Date;
    actorId: string;
  }): Promise<ObjectiveRecord>;
  update(
    id: string,
    patch: Partial<{
      title: string;
      description: string | null;
      startDate: Date;
      endDate: Date;
    }>,
  ): Promise<ObjectiveRecord | null>;
  softDelete(id: string): Promise<boolean>;
  addKeyResult(
    objectiveId: string,
    kr: KeyResultRecord,
  ): Promise<ObjectiveRecord | null>;
  updateKeyResult(
    keyResultId: string,
    patch: Partial<{
      title: string;
      metricDefinitionId: string;
      startValue: number;
      targetValue: number;
      weight: number;
    }>,
  ): Promise<ObjectiveRecord | null>;
  removeKeyResult(keyResultId: string): Promise<ObjectiveRecord | null>;
}
