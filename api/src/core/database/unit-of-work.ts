import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { ClientSession, Connection } from 'mongoose';

const sessionStorage = new AsyncLocalStorage<ClientSession>();

/** Returns the active MongoDB transaction session, if inside `UnitOfWork.withTransaction`. */
export function getActiveSession(): ClientSession | undefined {
  return sessionStorage.getStore();
}

/**
 * MongoDB multi-document transaction coordinator (requires replica set).
 * Propagates the active ClientSession through AsyncLocalStorage so repositories
 * automatically participate without coupling use cases to Mongoose.
 */
@Injectable()
export class UnitOfWork {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async withTransaction<T>(fn: () => Promise<T>): Promise<T> {
    // Reuse outer transaction if nested
    if (sessionStorage.getStore()) {
      return fn();
    }
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await sessionStorage.run(session, fn);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
}
