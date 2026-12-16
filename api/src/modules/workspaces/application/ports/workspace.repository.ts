import type { Workspace } from '../../domain/workspace.entity';

export interface CreateWorkspaceRecordInput {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly createdBy: string;
}

export interface WorkspaceRepository {
  findById(id: string): Promise<Workspace | null>;
  findByIds(ids: readonly string[]): Promise<Workspace[]>;
  listAllActive(): Promise<Workspace[]>;
  existsBySlug(slug: string): Promise<boolean>;
  create(input: CreateWorkspaceRecordInput): Promise<Workspace>;
}

export const WORKSPACE_REPOSITORY = Symbol('WorkspaceRepository');
