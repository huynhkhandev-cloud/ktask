import { Inject, Injectable } from '@nestjs/common';
import { uuidv7 } from 'uuidv7';
import type {
  CreateWikiPageInput,
  MoveWikiPageInput,
  UpdateWikiPageInput,
  WikiPageDetailDto,
  WikiPageTreeNodeDto,
} from '@ktask/contracts';
import {
  BadRequestError,
  NotFoundError,
} from '../../../../core/errors/app-error';
import { ProjectsFacade } from '../../../projects';
import {
  collectSubtreeIds,
  validateWikiMove,
  type WikiPage,
} from '../../domain/wiki.entity';
import {
  WIKI_REPOSITORY,
  type WikiRepository,
} from '../ports/wiki.repository';

@Injectable()
export class WikiUseCase {
  constructor(
    @Inject(WIKI_REPOSITORY) private readonly repo: WikiRepository,
    private readonly projects: ProjectsFacade,
  ) {}

  async getTree(
    actorId: string,
    projectId: string,
  ): Promise<WikiPageTreeNodeDto[]> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const pages = await this.repo.listByProject(projectId);
    const nodes = new Map<string, WikiPageTreeNodeDto>();
    for (const p of pages) {
      nodes.set(p.id, {
        id: p.id,
        projectId: p.projectId,
        parentId: p.parentId,
        title: p.title,
        sortOrder: p.sortOrder,
        updatedAt: p.updatedAt.toISOString(),
        children: [],
      });
    }
    const roots: WikiPageTreeNodeDto[] = [];
    for (const node of nodes.values()) {
      const parent = node.parentId ? nodes.get(node.parentId) : undefined;
      if (parent) parent.children.push(node);
      else roots.push(node);
    }
    const sortNodes = (list: WikiPageTreeNodeDto[]) => {
      list.sort((a, b) => a.sortOrder - b.sortOrder);
      for (const n of list) sortNodes(n.children);
    };
    sortNodes(roots);
    return roots;
  }

  async getPage(
    actorId: string,
    projectId: string,
    pageId: string,
  ): Promise<WikiPageDetailDto> {
    await this.projects.ensurePermission(projectId, actorId, 'ProjectRead');
    const page = await this.repo.findById(projectId, pageId);
    if (!page) throw new NotFoundError('Wiki page not found.');
    return this.toDetailDto(page);
  }

  async createPage(
    actorId: string,
    projectId: string,
    input: CreateWikiPageInput,
  ): Promise<WikiPageDetailDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WikiWrite');
    const parentId = input.parentId ?? null;
    if (parentId) {
      const parent = await this.repo.findById(projectId, parentId);
      if (!parent) {
        throw new BadRequestError('Parent wiki page not found in this project.');
      }
    }
    const maxOrder = await this.repo.maxSiblingSortOrder(projectId, parentId);
    const created = await this.repo.create({
      id: uuidv7(),
      projectId,
      parentId,
      title: input.title,
      content: input.content,
      sortOrder: maxOrder + 1,
      actorId,
    });
    return this.toDetailDto(created);
  }

  async updatePage(
    actorId: string,
    projectId: string,
    pageId: string,
    input: UpdateWikiPageInput,
  ): Promise<WikiPageDetailDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WikiWrite');
    const updated = await this.repo.update(projectId, pageId, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.content !== undefined ? { content: input.content } : {}),
      actorId,
    });
    if (!updated) throw new NotFoundError('Wiki page not found.');
    return this.toDetailDto(updated);
  }

  async movePage(
    actorId: string,
    projectId: string,
    pageId: string,
    input: MoveWikiPageInput,
  ): Promise<WikiPageDetailDto> {
    await this.projects.ensurePermission(projectId, actorId, 'WikiWrite');
    const pages = await this.repo.listByProject(projectId);
    if (!pages.some((p) => p.id === pageId)) {
      throw new NotFoundError('Wiki page not found.');
    }
    if (input.newParentId && !pages.some((p) => p.id === input.newParentId)) {
      throw new BadRequestError('Target parent page not found in this project.');
    }
    const cycleErr = validateWikiMove(pageId, input.newParentId, pages);
    if (cycleErr) throw new BadRequestError(cycleErr);

    const updated = await this.repo.update(projectId, pageId, {
      parentId: input.newParentId,
      sortOrder: input.newSortOrder,
      actorId,
    });
    if (!updated) throw new NotFoundError('Wiki page not found.');
    return this.toDetailDto(updated);
  }

  async deletePage(
    actorId: string,
    projectId: string,
    pageId: string,
  ): Promise<void> {
    await this.projects.ensurePermission(projectId, actorId, 'WikiWrite');
    const pages = await this.repo.listByProject(projectId);
    if (!pages.some((p) => p.id === pageId)) {
      throw new NotFoundError('Wiki page not found.');
    }
    const subtreeIds = collectSubtreeIds(pageId, pages);
    await this.repo.softDeleteMany(projectId, subtreeIds);
  }

  private toDetailDto(page: WikiPage): WikiPageDetailDto {
    return {
      id: page.id,
      projectId: page.projectId,
      parentId: page.parentId,
      title: page.title,
      content: page.content,
      sortOrder: page.sortOrder,
      createdBy: page.createdBy,
      updatedBy: page.updatedBy,
      createdAt: page.createdAt.toISOString(),
      updatedAt: page.updatedAt.toISOString(),
    };
  }
}
