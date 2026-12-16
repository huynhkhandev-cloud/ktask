import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { WorkspaceRole } from '@ktask/contracts';
import type { Model } from 'mongoose';
import { bypassWorkspaceIsolation } from '../../../../core/context/request-context';
import type {
  CreateWorkspaceInvitationInput,
  WorkspaceInvitationRepository,
} from '../../application/ports/workspace-invitation.repository';
import type { WorkspaceInvitation } from '../../domain/workspace.entity';
import {
  WORKSPACE_INVITATION_MODEL_NAME,
  type WorkspaceInvitationDocument,
} from './workspace-invitation.schema';

function toInvitation(doc: WorkspaceInvitationDocument): WorkspaceInvitation {
  return {
    id: doc._id,
    workspaceId: doc.workspace_id,
    email: doc.email,
    displayName: doc.display_name ?? null,
    role: doc.role,
    tokenHash: doc.token_hash,
    expiresAt: doc.expires_at,
    acceptedAt: doc.accepted_at ?? null,
    createdAt: doc.created_at,
    createdBy: doc.created_by,
  };
}

@Injectable()
export class MongoWorkspaceInvitationRepository
  implements WorkspaceInvitationRepository
{
  constructor(
    @InjectModel(WORKSPACE_INVITATION_MODEL_NAME)
    private readonly model: Model<WorkspaceInvitationDocument>,
  ) {}

  async listPending(now: Date): Promise<WorkspaceInvitation[]> {
    const docs = await this.model
      .find({ accepted_at: null, expires_at: { $gt: now } })
      .sort({ created_at: -1 })
      .lean<WorkspaceInvitationDocument[]>()
      .exec();
    return docs.map(toInvitation);
  }

  async findPendingByEmail(email: string): Promise<WorkspaceInvitation | null> {
    const doc = await this.model
      .findOne({
        email: email.trim().toLowerCase(),
        accepted_at: null,
      })
      .lean<WorkspaceInvitationDocument>()
      .exec();
    return doc ? toInvitation(doc) : null;
  }

  async create(
    input: CreateWorkspaceInvitationInput,
  ): Promise<WorkspaceInvitation> {
    const created = await this.model.create({
      _id: input.id,
      email: input.email.trim().toLowerCase(),
      display_name: input.displayName,
      role: input.role,
      token_hash: input.tokenHash,
      expires_at: input.expiresAt,
      accepted_at: null,
      created_by: input.createdBy,
      updated_by: input.createdBy,
    });
    return toInvitation(created.toObject());
  }

  async refreshPending(
    id: string,
    patch: {
      displayName: string | null;
      role: WorkspaceRole;
      tokenHash: string;
      expiresAt: Date;
      updatedBy: string;
    },
  ): Promise<WorkspaceInvitation | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, accepted_at: null },
        {
          $set: {
            display_name: patch.displayName,
            role: patch.role,
            token_hash: patch.tokenHash,
            expires_at: patch.expiresAt,
            updated_by: patch.updatedBy,
          },
        },
        { returnDocument: 'after' },
      )
      .lean<WorkspaceInvitationDocument>()
      .exec();
    return doc ? toInvitation(doc) : null;
  }

  async softDeleteById(
    id: string,
    actorId: string,
    at: Date,
  ): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, accepted_at: null },
        {
          $set: {
            is_deleted: true,
            deleted_at: at,
            updated_by: actorId,
          },
        },
      )
      .exec();
    return res.modifiedCount > 0;
  }

  findByTokenHashGlobal(tokenHash: string): Promise<WorkspaceInvitation | null> {
    return bypassWorkspaceIsolation(async () => {
      const doc = await this.model
        .findOne({ token_hash: tokenHash })
        .lean<WorkspaceInvitationDocument>()
        .exec();
      return doc ? toInvitation(doc) : null;
    });
  }

  listPendingByEmailGlobal(
    email: string,
    now: Date,
  ): Promise<WorkspaceInvitation[]> {
    return bypassWorkspaceIsolation(async () => {
      const docs = await this.model
        .find({
          email: email.trim().toLowerCase(),
          accepted_at: null,
          expires_at: { $gt: now },
        })
        .lean<WorkspaceInvitationDocument[]>()
        .exec();
      return docs.map(toInvitation);
    });
  }

  markAcceptedGlobal(id: string, acceptedAt: Date): Promise<boolean> {
    return bypassWorkspaceIsolation(async () => {
      const res = await this.model
        .updateOne(
          { _id: id, accepted_at: null },
          { $set: { accepted_at: acceptedAt } },
        )
        .exec();
      return res.modifiedCount > 0;
    });
  }
}
