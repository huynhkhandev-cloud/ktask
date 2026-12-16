import { Injectable } from '@nestjs/common';
import { AuthenticationStorage } from '@nestjs/authentication';
import { MongoEmailTokenStore } from '../persistence/mongo-email-token.store';
import { MongoOidcStateStore } from '../persistence/mongo-oidc-state.store';
import { MongoSessionStore } from '../persistence/mongo-session.store';

@Injectable()
export class AuthStorageRegistrar {
  constructor(
    storage: AuthenticationStorage,
    sessions: MongoSessionStore,
    emailTokens: MongoEmailTokenStore,
    oidcStates: MongoOidcStateStore,
  ) {
    storage.registerSource({
      sessions,
      emailTokens,
      oidcStates,
    });
  }
}
