import { Inject, Injectable } from '@nestjs/common';
import {
  FILE_STORAGE,
  type FileStorage,
} from '../../../../core/ports/file-storage';
import { IdentityFacade } from '../../../identity';
import type { WorkItem } from '../../domain/work-item.entity';
import { MAX_HIERARCHY_HOPS } from '../../domain/work-item-hierarchy.policy';
import {
  WORK_ITEM_REPOSITORY,
  type WorkItemRepository,
} from '../ports/work-items.repositories';

export interface ResolvedReporter {
  readonly effectiveReporterId: string | null;
  readonly effectiveReporterName: string | null;
  readonly effectiveReporterAvatar: string | null;
  readonly reporterInherited: boolean;
  readonly reporterInheritedFromKey: string | null;
}

/**
 * Resolves effective reporter by walking the parent chain (max 32 hops):
 * explicit `reporterId` wins -> `reporterInherits=false` means nobody ->
 * `reporterInherits=true` walks parent chain until explicit or nobody.
 */
@Injectable()
export class ReporterResolverService {
  constructor(
    @Inject(WORK_ITEM_REPOSITORY) private readonly items: WorkItemRepository,
    private readonly identity: IdentityFacade,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
  ) {}

  async resolve(item: WorkItem): Promise<ResolvedReporter> {
    if (item.reporterId) {
      return this.hydrate(item.reporterId, false, null);
    }
    if (!item.reporterInherits || !item.parentId) {
      return this.empty();
    }

    const visited = new Set<string>([item.id]);
    let currentParentId: string | null = item.parentId;
    for (let hop = 0; hop < MAX_HIERARCHY_HOPS && currentParentId; hop += 1) {
      if (visited.has(currentParentId)) break;
      visited.add(currentParentId);
      const parent = await this.items.findById(currentParentId);
      if (!parent) break;
      if (parent.reporterId) {
        return this.hydrate(parent.reporterId, true, parent.key);
      }
      if (!parent.reporterInherits) {
        return this.empty();
      }
      currentParentId = parent.parentId;
    }
    return this.empty();
  }

  private empty(): ResolvedReporter {
    return {
      effectiveReporterId: null,
      effectiveReporterName: null,
      effectiveReporterAvatar: null,
      reporterInherited: false,
      reporterInheritedFromKey: null,
    };
  }

  private async hydrate(
    userId: string,
    inherited: boolean,
    fromKey: string | null,
  ): Promise<ResolvedReporter> {
    const user = await this.identity.findUserById(userId);
    return {
      effectiveReporterId: userId,
      effectiveReporterName: user?.isActive ? user.displayName : null,
      effectiveReporterAvatar: user?.isActive
        ? this.storage.resolveUrl(user.avatarUrl)
        : null,
      reporterInherited: inherited,
      reporterInheritedFromKey: fromKey,
    };
  }
}
