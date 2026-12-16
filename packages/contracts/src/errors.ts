import { z } from 'zod';

export const ERROR_CODES = {
  workspaceAccessDenied: 'workspace_access_denied',
  workspaceEmailNotVerified: 'workspace_email_not_verified',
  workspaceLimitReached: 'workspace_limit_reached',
  quotaExceeded: 'quota_exceeded',
  featureNotInPlan: 'feature_not_in_plan',
  accountLocked: 'account_locked',
  emailUnverified: 'email_unverified',
  providerAlreadyLinked: 'provider_already_linked',
  emailAlreadyUsed: 'email_already_used',
  oauthLinkRequired: 'oauth_link_required',
  oauthUsernameRequired: 'oauth_username_required',
} as const;

export const fieldErrorSchema = z.object({ field: z.string(), message: z.string() });
export const errorBodySchema = z.object({
  error: z.string(),
  code: z.string().optional(),
  errors: z.array(fieldErrorSchema).optional(),
});

export type FieldError = z.infer<typeof fieldErrorSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;
