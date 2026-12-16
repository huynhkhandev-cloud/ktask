export const IDENTITY_EVENTS = {
  userSignedIn: 'identity.user_signed_in.v1',
  emailVerified: 'identity.email_verified.v1',
} as const;

export interface UserSignedInEvent {
  readonly userId: string;
  readonly email: string;
  readonly emailVerified: boolean;
}

export interface EmailVerifiedEvent {
  readonly userId: string;
  readonly email: string;
}
