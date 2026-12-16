export interface Comment {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly authorId: string;
  readonly body: string;
  readonly mentionedUserIds: readonly string[];
  readonly isEdited: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface ActivityLog {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly actorId: string;
  readonly action: string;
  readonly field: string | null;
  readonly oldValue: string | null;
  readonly newValue: string | null;
  readonly createdAt: Date;
}

export interface Attachment {
  readonly id: string;
  readonly workspaceId: string;
  readonly workItemId: string;
  readonly projectId: string;
  readonly fileName: string;
  readonly storageKey: string;
  readonly contentType: string;
  readonly sizeBytes: number;
  readonly uploadedBy: string;
  readonly createdAt: Date;
}
