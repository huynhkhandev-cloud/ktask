import type { INestApplication } from '@nestjs/common';
import { setupApiDocs } from './api-docs';

describe('setupApiDocs', () => {
  it('publishes nothing in production', () => {
    // No HTTP adapter on this stub: mounting the docs would throw.
    const app = {
      get: () => ({ get: () => 'production' }),
    } as unknown as INestApplication;

    expect(() => setupApiDocs(app)).not.toThrow();
  });
});
