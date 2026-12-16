/* Mongoose hooks receive `this` and must mutate the query or document in place. */
import type { Schema } from 'mongoose';
import { getRequestContext } from '../context/request-context';

const READS = ['find', 'findOne', 'countDocuments', 'distinct'] as const;
const WRITES = [
  'deleteMany',
  'deleteOne',
  'findOneAndDelete',
  'findOneAndReplace',
  'findOneAndUpdate',
  'replaceOne',
  'updateMany',
  'updateOne',
] as const;
const REPLACEMENTS = ['findOneAndReplace', 'replaceOne'];
const FORBIDDEN_STAGES =
  /"\$(lookup|graphLookup|unionWith|out|merge|geoNear|search|searchMeta|vectorSearch)":/;
const MATCH_NOTHING = { $in: [] as string[] };

function writeScope(): string | null {
  const { bypass, workspaceId } = getRequestContext();
  if (bypass) return null;
  if (!workspaceId) throw new Error('Cannot write without a workspace.');
  return workspaceId;
}

function assertOwned(owner: unknown): void {
  const workspaceId = writeScope();
  if (workspaceId !== null && owner !== workspaceId) {
    throw new Error('This document belongs to another workspace.');
  }
}

function assertKeepsWorkspace(update: unknown): void {
  if (Array.isArray(update)) {
    throw new Error(
      'Pipeline updates may change workspace_id and are not allowed.',
    );
  }
  const entries = Object.entries((update ?? {}) as Record<string, unknown>);
  const touched = entries.some(([key, value]) =>
    key.startsWith('$')
      ? Object.keys(value as object).includes('workspace_id')
      : key === 'workspace_id',
  );
  if (touched) throw new Error('workspace_id cannot be changed.');
}

/**
 * Keeps every query, insert and aggregation inside the workspace of the current
 * request. With no workspace, reads return nothing and writes fail.
 */
export function workspacePlugin(schema: Schema): void {
  schema.add({ workspace_id: { type: String, required: true } });

  schema.pre([...READS], function () {
    const { bypass, workspaceId } = getRequestContext();
    if (bypass) return;
    this.setQuery({
      $and: [this.getQuery(), { workspace_id: workspaceId ?? MATCH_NOTHING }],
    });
  });

  schema.pre([...WRITES], { document: false, query: true }, function () {
    const workspaceId = writeScope();
    if (workspaceId === null) return;
    const operation = (this as unknown as { op: string }).op;
    if (REPLACEMENTS.includes(operation)) {
      const replacement = this.getUpdate() as Record<string, unknown>;
      this.setUpdate({ ...replacement, workspace_id: workspaceId });
    } else {
      assertKeepsWorkspace(this.getUpdate());
    }
    this.setQuery({ $and: [this.getQuery(), { workspace_id: workspaceId }] });
  });

  schema.pre('validate', function () {
    const { bypass, workspaceId } = getRequestContext();
    if (!this.isNew || bypass) return;
    if (!workspaceId) throw new Error('Cannot write without a workspace.');
    if (!this.get('workspace_id')) this.set('workspace_id', workspaceId);
  });

  schema.pre('save', function () {
    assertOwned(this.get('workspace_id'));
  });

  schema.pre(
    ['deleteOne', 'updateOne'],
    { document: true, query: false },
    function () {
      assertOwned(this.get('workspace_id'));
    },
  );

  schema.pre('insertMany', function (_documents: unknown) {
    const workspaceId = writeScope();
    if (workspaceId === null) return;
    const documents = [_documents].flat() as Array<Record<string, unknown>>;
    for (const document of documents) {
      if (document.workspace_id && document.workspace_id !== workspaceId) {
        throw new Error('This document belongs to another workspace.');
      }
      document.workspace_id = workspaceId;
    }
  });

  schema.pre('bulkWrite', function () {
    if (!getRequestContext().bypass) {
      throw new Error('bulkWrite cannot be scoped to a workspace.');
    }
  });

  schema.pre('estimatedDocumentCount', function () {
    if (!getRequestContext().bypass) {
      throw new Error(
        'estimatedDocumentCount cannot be scoped to a workspace.',
      );
    }
  });

  schema.pre('aggregate', function () {
    const { bypass, workspaceId } = getRequestContext();
    if (bypass) return;
    if (FORBIDDEN_STAGES.test(JSON.stringify(this.pipeline()))) {
      throw new Error('That stage is not allowed in a workspace aggregation.');
    }
    this.pipeline().unshift({
      $match: { workspace_id: workspaceId ?? MATCH_NOTHING },
    });
  });
}
