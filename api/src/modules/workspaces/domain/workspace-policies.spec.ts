import { seatLimitKindFor } from './seat-accounting.policy';
import { normalizeViewPreferences } from './view-preference.normalizer';
import { canCreateWorkspace } from './workspace-creation.policy';
import { buildWorkspaceSlug } from './workspace-slug.policy';

describe('workspaces domain policies', () => {
  describe('buildWorkspaceSlug', () => {
    it('strips accents, maps Vietnamese đ, and normalizes separators', () => {
      expect(buildWorkspaceSlug('Đội Phát Triển Ktask!')).toBe(
        'doi-phat-trien-ktask',
      );
      expect(buildWorkspaceSlug('  Acme   Corp.__v2  ')).toBe('acme-corp-v2');
      expect(buildWorkspaceSlug('!!!')).toBe('workspace');
    });
  });

  describe('seatLimitKindFor', () => {
    it('counts stakeholders separately from billable seats', () => {
      expect(seatLimitKindFor('WorkspaceStakeholder')).toBe('Stakeholders');
      expect(seatLimitKindFor('WorkspaceMember')).toBe('Seats');
      expect(seatLimitKindFor('WorkspaceAdmin')).toBe('Seats');
      expect(seatLimitKindFor('WorkspaceOwner')).toBe('Seats');
    });
  });

  describe('normalizeViewPreferences', () => {
    it('canonicalizes vocabulary casing and deduplicates lists', () => {
      const normalized = normalizeViewPreferences({
        hideDoneItems: true,
        assignedToMe: false,
        types: ['story', 'STORY', 'bug'],
        priorities: ['high', 'HIGH', 'critical'],
        assigneeIds: ['__unassigned__', '__unassigned__'],
        sprint: '  __active__  ',
        hiddenStatusIds: [
          '11111111-1111-4111-8111-111111111111',
          '11111111-1111-4111-8111-111111111111',
        ],
        defaultTab: 'OVERDUE',
      });

      expect(normalized).toEqual({
        hideDoneItems: true,
        assignedToMe: false,
        types: ['Story', 'Bug'],
        priorities: ['High', 'Critical'],
        assigneeIds: ['__unassigned__'],
        sprint: '__active__',
        hiddenStatusIds: ['11111111-1111-4111-8111-111111111111'],
        defaultTab: 'overdue',
      });
    });
  });

  describe('canCreateWorkspace (F19)', () => {
    it('allows verified users under the limit and blocks unverified or at-limit users', () => {
      expect(
        canCreateWorkspace(
          { isPlatformAdmin: false, emailVerified: true },
          0,
          3,
        ),
      ).toBe('allowed');
      expect(
        canCreateWorkspace(
          { isPlatformAdmin: false, emailVerified: true },
          2,
          3,
        ),
      ).toBe('allowed');
      expect(
        canCreateWorkspace(
          { isPlatformAdmin: false, emailVerified: false },
          0,
          3,
        ),
      ).toBe('emailNotVerified');
      expect(
        canCreateWorkspace(
          { isPlatformAdmin: false, emailVerified: true },
          3,
          3,
        ),
      ).toBe('limitReached');
    });

    it('always allows platform admins regardless of owned count or verification flag', () => {
      expect(
        canCreateWorkspace(
          { isPlatformAdmin: true, emailVerified: false },
          99,
          3,
        ),
      ).toBe('allowed');
    });
  });
});
