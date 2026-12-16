import { Injectable } from '@nestjs/common';
import {
  CredentialsUseCase,
  type VerifiedApiKeyContext,
} from './application/use-cases/credentials.use-case';

/** Public facade for Public Reporting API (API key verification). */
@Injectable()
export class McpFacade {
  constructor(private readonly creds: CredentialsUseCase) {}

  verifyIntegrationApiKey(rawKey: string): Promise<VerifiedApiKeyContext> {
    return this.creds.verifyIntegrationApiKey(rawKey);
  }
}
