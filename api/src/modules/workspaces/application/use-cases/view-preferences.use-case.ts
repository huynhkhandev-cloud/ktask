import { Inject, Injectable } from '@nestjs/common';
import type {
  SaveViewPreferenceInput,
  ViewPreferenceEntryDto,
} from '@ktask/contracts';
import { uuidv7 } from 'uuidv7';
import { getWorkspaceId } from '../../../../core/context/request-context';
import { ForbiddenError } from '../../../../core/errors/app-error';
import { normalizeViewPreferences } from '../../domain/view-preference.normalizer';
import {
  VIEW_PREFERENCE_REPOSITORY,
  type ViewPreferenceRepository,
} from '../ports/view-preference.repository';

@Injectable()
export class ViewPreferencesUseCase {
  constructor(
    @Inject(VIEW_PREFERENCE_REPOSITORY)
    private readonly preferences: ViewPreferenceRepository,
  ) {}

  async list(userId: string): Promise<ViewPreferenceEntryDto[]> {
    if (!getWorkspaceId()) return [];
    const rows = await this.preferences.listForUser(userId);
    return rows.map((row) => ({
      projectId: row.projectId,
      preferences: row.filters,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async save(
    userId: string,
    input: SaveViewPreferenceInput,
  ): Promise<ViewPreferenceEntryDto> {
    if (!getWorkspaceId()) {
      throw new ForbiddenError('No active workspace selected.');
    }
    const normalized = normalizeViewPreferences(input.preferences);
    const saved = await this.preferences.upsert({
      id: uuidv7(),
      userId,
      projectId: input.projectId ?? null,
      filters: normalized,
      updatedAt: new Date(),
    });
    return {
      projectId: saved.projectId,
      preferences: saved.filters,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async reset(userId: string, projectId: string | undefined): Promise<void> {
    if (!getWorkspaceId()) {
      throw new ForbiddenError('No active workspace selected.');
    }
    await this.preferences.deleteForScope(userId, projectId ?? null);
  }
}
