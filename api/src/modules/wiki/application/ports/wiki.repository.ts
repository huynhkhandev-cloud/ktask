import type { WikiPage } from '../../domain/wiki.entity';

export const WIKI_REPOSITORY = Symbol('WikiRepository');

export interface WikiRepository {
  listByProject(projectId: string): Promise<WikiPage[]>;
  findById(projectId: string, pageId: string): Promise<WikiPage | null>;
  maxSiblingSortOrder(
    projectId: string,
    parentId: string | null,
  ): Promise<number>;
  create(input: {
    id: string;
    projectId: string;
    parentId: string | null;
    title: string;
    content: string;
    sortOrder: number;
    actorId: string;
  }): Promise<WikiPage>;
  update(
    projectId: string,
    pageId: string,
    patch: Partial<{
      title: string;
      content: string;
      parentId: string | null;
      sortOrder: number;
    }> & { actorId: string },
  ): Promise<WikiPage | null>;
  softDeleteMany(projectId: string, pageIds: readonly string[]): Promise<void>;
}
