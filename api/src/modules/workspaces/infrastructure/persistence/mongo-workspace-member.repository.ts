import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { WorkspaceRole } from '@ktask/contracts';
import type { Model } from 'mongoose';
import type {
  UpsertWorkspaceMemberInput,
  WorkspaceMemberRepository,
} from '../../application/ports/workspace-member.repository';
import type { WorkspaceMember } from '../../domain/workspace.entity';
import {
  WORKSPACE_MEMBER_MODEL_NAME,
  type WorkspaceMemberDocument,
} from './workspace-member.schema';

function toMember(doc: WorkspaceMemberDocument): WorkspaceMember {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    userId: doc.user_id,
    role: doc.role,
    joinedAt: doc.joined_at,
    isActive: doc.is_active,
  };
}

@Injectable()
export class MongoWorkspaceMemberRepository
  implements WorkspaceMemberRepository
{
  constructor(
    @InjectModel(WORKSPACE_MEMBER_MODEL_NAME)
    private readonly model: Model<WorkspaceMemberDocument>,
  ) {}

  async listActiveByUserId(userId: string): Promise<WorkspaceMember[]> {
    const docs = await this.model
      .find({ user_id: userId, is_active: true })
      .sort({ joined_at: 1 })
      .lean<WorkspaceMemberDocument[]>()
      .exec();
    return docs.map(toMember);
  }

  async listActiveByUserIds(
    userIds: readonly string[],
  ): Promise<WorkspaceMember[]> {
    if (userIds.length === 0) return [];
    const docs = await this.model
      .find({ user_id: { $in: [...userIds] }, is_active: true })
      .sort({ joined_at: 1 })
      .lean<WorkspaceMemberDocument[]>()
      .exec();
    return docs.map(toMember);
  }

  async listByWorkspaceId(
    workspaceId: string,
    options?: { activeOnly?: boolean },
  ): Promise<WorkspaceMember[]> {
    const filter: Record<string, unknown> = { workspace_id: workspaceId };
    if (options?.activeOnly !== false) {
      filter.is_active = true;
    }
    const docs = await this.model
      .find(filter)
      .sort({ joined_at: 1 })
      .lean<WorkspaceMemberDocument[]>()
      .exec();
    return docs.map(toMember);
  }

  async findByIdInWorkspace(
    workspaceId: string,
    memberId: string,
  ): Promise<WorkspaceMember | null> {
    const doc = await this.model
      .findOne({ _id: memberId, workspace_id: workspaceId })
      .lean<WorkspaceMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async findByWorkspaceAndUser(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceMember | null> {
    const doc = await this.model
      .findOne({ workspace_id: workspaceId, user_id: userId })
      .lean<WorkspaceMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async create(input: UpsertWorkspaceMemberInput): Promise<WorkspaceMember> {
    const created = await this.model.create({
      _id: input.id,
      workspace_id: input.workspaceId,
      user_id: input.userId,
      role: input.role,
      joined_at: input.joinedAt,
      is_active: true,
    });
    return toMember(created.toObject());
  }

  async reactivate(
    workspaceId: string,
    userId: string,
    role: WorkspaceRole,
  ): Promise<WorkspaceMember | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { workspace_id: workspaceId, user_id: userId },
        { $set: { is_active: true, role } },
        { returnDocument: 'after' },
      )
      .lean<WorkspaceMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async updateRole(
    workspaceId: string,
    memberId: string,
    role: WorkspaceRole,
  ): Promise<WorkspaceMember | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: memberId, workspace_id: workspaceId, is_active: true },
        { $set: { role } },
        { returnDocument: 'after' },
      )
      .lean<WorkspaceMemberDocument>()
      .exec();
    return doc ? toMember(doc) : null;
  }

  async deactivate(workspaceId: string, memberId: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: memberId, workspace_id: workspaceId, is_active: true },
        { $set: { is_active: false } },
      )
      .exec();
    return res.modifiedCount > 0;
  }
}
