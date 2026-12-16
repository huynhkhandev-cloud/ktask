export const COLLABORATION_EVENTS = {
  commentChanged: 'collaboration.comment_changed.v1',
  mentionsAdded: 'collaboration.mentions_added.v1',
  activityRecorded: 'collaboration.activity_recorded.v1',
} as const;

export interface CommentChangedEvent {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly workItemId: string;
  readonly commentId: string;
  readonly action: 'created' | 'updated' | 'deleted';
  readonly actorId: string;
}

export interface MentionsAddedEvent {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly workItemId: string;
  readonly workItemKey: string;
  readonly workItemTitle: string;
  readonly commentId: string;
  readonly actorId: string;
  readonly mentionedUserIds: readonly string[];
  readonly excerpt: string;
}

export interface ActivityRecordedEvent {
  readonly workspaceId: string;
  readonly projectId: string;
  readonly workItemId: string;
  readonly actorId: string;
  readonly action: string;
}
