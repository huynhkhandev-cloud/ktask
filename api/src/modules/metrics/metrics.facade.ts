import { Injectable } from '@nestjs/common';
import { MetricsUseCase } from './application/use-cases/metrics.use-case';

/** Public facade for Public Reporting API (F15) and MCP. */
@Injectable()
export class MetricsFacade {
  constructor(private readonly metrics: MetricsUseCase) {}

  listPublicMetricsAndEvaluate(options?: {
    projectIds?: readonly string[];
    memberId?: string;
    windowFrom?: Date;
    windowTo?: Date;
  }) {
    return this.metrics.listPublicMetricsAndEvaluate(options);
  }
}
