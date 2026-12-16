import type { AuditAction, AuditEntity } from '@ktask/contracts';

export interface AuditChange {
  readonly field: string;
  readonly oldValue: string | null;
  readonly newValue: string | null;
}

export interface AuditEntry {
  readonly id: string;
  readonly workspaceId: string;
  readonly entityType: AuditEntity;
  readonly entityId: string;
  readonly projectId: string;
  readonly action: AuditAction;
  readonly actorId: string;
  readonly summary: string;
  readonly changes: readonly AuditChange[];
  readonly createdAt: Date;
}
