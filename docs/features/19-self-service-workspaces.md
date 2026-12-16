# F19. Self-service workspace creation

Status: implemented.

## Goal

Any account with a verified email can create a workspace, becomes its owner and starts
on the Free plan. Today only platform admins can create one.

## Rules

| Account | Can create |
|---|---|
| Google (or GitHub) sign-up | Yes, immediately: the provider's verified email already sets `emailVerifiedAt` |
| Username/password, email verified | Yes |
| Username/password, email not verified | No; the UI asks them to verify and offers to resend |
| Platform admin | Yes, no verification or limit (unchanged) |

- A user who is not a platform admin may own at most **3** workspaces
  (`MAX_OWNED_WORKSPACES`, default 3). Count memberships with role `WorkspaceOwner`.
- Self-service workspaces start on **Free**. They get **no** Business trial; otherwise each
  new workspace would grant another 14 days. Admin-created workspaces keep the trial.
- Platform administration (plans, payments) is unchanged.
- No GitHub-specific rule is needed: it shares the verified-email path with Google.

## What exists already

- `Principal.emailVerified` (`api/src/core/security/principal.ts`).
- `canCreateWorkspace` in `GET /api/identity/me`; the switcher and picker already show the
  create button from it.
- OAuth sign-up stores `emailVerifiedAt` (`oauth-flow.use-case.ts`).
- Without a subscription, entitlements fall back to the Free plan (`billing.use-case.ts`).

## Changes

### 1. Policy (one place, used by both endpoints)

In the workspaces domain, a pure function:

```
canCreateWorkspace(principal, ownedCount, limit)
  -> 'allowed' | 'emailNotVerified' | 'limitReached'
```

### 2. API

- `workspaces.use-case.ts` `create`: replace the platform-admin check with the policy.
  Return 403 with a distinct message for each refusal:
  "Verify your email to create a workspace." and
  "You have reached the limit of {n} workspaces."
- `get-current-user.use-case.ts`: `canCreateWorkspace` comes from the same policy.
- `env.ts` and `api/.env.example`: add `MAX_OWNED_WORKSPACES`.
- Add the two error messages to the translated error codes (vi and en).

### 3. Billing

- Add `grantTrial: boolean` to `WorkspaceCreatedEvent`; it is true when the creator is a
  platform admin.
- `onWorkspaceCreated`: when false, create no trial subscription.
- Check that the billing page renders correctly for a workspace with no subscription.
  If it does not, create an explicit Free subscription instead.

### 4. App

- Workspace picker with no workspace:
  - verified: show the create button (already driven by `canCreateWorkspace`);
  - not verified: explain why and offer "Resend verification email".
- At the limit, hide the create button and show the reason.

### 5. Docs and tests

- Update `02-workspaces-members.md` (rule for `POST /workspaces` and its messages).
- Replace the e2e case "allows only verified platform admins to create workspaces"
  (`api/test/workspaces.e2e-spec.ts`) with: verified user succeeds; unverified gets 403;
  fourth workspace gets 403; admin has no limit; self-service workspace has no trial;
  data stays isolated between workspaces.

## Order

1. Policy and API, with tests.
2. Billing flag.
3. App screens and translations.
4. Deploy (`../deployment.md`). No data migration.

## Risks

- Two simultaneous requests could both pass the count and exceed the limit by one.
  Acceptable; use the existing distributed lock if it matters.
- Existing unverified accounts need working mail to verify. An unverified password
  account cannot switch to Google sign-in with the same email; it has to verify first.
- Free workspaces use storage on a small VM: confirm the Free plan's limits before release.

## Out of scope

Deleting workspaces, transferring ownership, changing plan limits.
