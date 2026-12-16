import type {
  QueryChartType,
  QueryDefinition,
  QueryScope,
} from '@ktask/contracts';

export interface SavedQuery {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly scope: QueryScope;
  readonly ownerId: string;
  readonly definition: QueryDefinition;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface DashboardWidget {
  readonly id: string;
  readonly workspaceId: string;
  readonly savedQueryId: string;
  readonly projectId: string | null;
  readonly title: string;
  readonly scope: QueryScope;
  readonly ownerId: string;
  readonly chartType: QueryChartType;
  readonly order: number;
  readonly createdAt: Date;
}

export interface ReportPanel {
  readonly id: string;
  readonly savedQueryId: string;
  readonly title: string;
  readonly chartType: QueryChartType;
  readonly width: 'half' | 'full';
}

export interface Report {
  readonly id: string;
  readonly workspaceId: string;
  readonly projectId: string | null;
  readonly name: string;
  readonly description: string | null;
  readonly ownerId: string;
  readonly panels: readonly ReportPanel[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
}
