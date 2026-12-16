import { Injectable } from '@nestjs/common';
import { IntegrationsUseCase } from './application/use-cases/integrations.use-case';

/** Public facade for Automation (SendWebhook action) and tests. */
@Injectable()
export class IntegrationsFacade {
  constructor(private readonly useCase: IntegrationsUseCase) {}

  sendAdHocWebhook(
    targetUrl: string,
    eventName: string,
    payload: unknown,
    secret?: string,
  ) {
    return this.useCase.sendAdHocWebhook(targetUrl, eventName, payload, secret);
  }

  dispatchProjectEvent(
    workspaceId: string,
    projectId: string,
    eventName: string,
    payload: unknown,
  ): Promise<void> {
    return this.useCase.dispatchProjectEvent(
      workspaceId,
      projectId,
      eventName,
      payload,
    );
  }

  retryDueDeliveries(): Promise<number> {
    return this.useCase.retryDueDeliveries();
  }
}
