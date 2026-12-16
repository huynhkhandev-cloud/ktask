import type { ViewPreferencesDto } from '@ktask/contracts';
import type { ViewPreference } from '../../domain/workspace.entity';

export interface ViewPreferenceRepository {
  /** Tenant-scoped by current workspace context. */
  listForUser(userId: string): Promise<ViewPreference[]>;
  /** Tenant-scoped by current workspace context. */
  upsert(input: {
    id: string;
    userId: string;
    projectId: string | null;
    filters: ViewPreferencesDto;
    updatedAt: Date;
  }): Promise<ViewPreference>;
  /** Tenant-scoped by current workspace context. */
  deleteForScope(userId: string, projectId: string | null): Promise<void>;
}

export const VIEW_PREFERENCE_REPOSITORY = Symbol('ViewPreferenceRepository');
