import type {
  QueryChartType,
  QueryDefinition,
  QueryScope,
} from '@ktask/contracts';
import type {
  DashboardWidget,
  Report,
  ReportPanel,
  SavedQuery,
} from '../../domain/queries.entity';

export const SAVED_QUERY_REPOSITORY = Symbol('SavedQueryRepository');
export const DASHBOARD_WIDGET_REPOSITORY = Symbol('DashboardWidgetRepository');
export const REPORT_REPOSITORY = Symbol('ReportRepository');

export interface SavedQueryRepository {
  listAccessible(actorId: string, projectId?: string | null): Promise<SavedQuery[]>;
  findById(id: string): Promise<SavedQuery | null>;
  create(input: {
    id: string;
    projectId: string | null;
    name: string;
    description: string | null;
    scope: QueryScope;
    ownerId: string;
    definition: QueryDefinition;
  }): Promise<SavedQuery>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      scope: QueryScope;
      definition: QueryDefinition;
    }>,
  ): Promise<SavedQuery | null>;
  softDelete(id: string): Promise<boolean>;
}

export interface DashboardWidgetRepository {
  listForUser(actorId: string, projectId?: string | null): Promise<DashboardWidget[]>;
  findById(id: string): Promise<DashboardWidget | null>;
  create(input: {
    id: string;
    savedQueryId: string;
    projectId: string | null;
    title: string;
    scope: QueryScope;
    ownerId: string;
    chartType: QueryChartType;
    order: number;
  }): Promise<DashboardWidget>;
  delete(id: string): Promise<boolean>;
}

export interface ReportRepository {
  list(projectId?: string | null): Promise<Report[]>;
  findById(id: string): Promise<Report | null>;
  create(input: {
    id: string;
    projectId: string | null;
    name: string;
    description: string | null;
    ownerId: string;
    panels: readonly ReportPanel[];
  }): Promise<Report>;
  update(
    id: string,
    patch: Partial<{
      name: string;
      description: string | null;
      panels: readonly ReportPanel[];
    }>,
  ): Promise<Report | null>;
  softDelete(id: string): Promise<boolean>;
}
