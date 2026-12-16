import {
  ChartColumn,
  CircleCheck,
  CircleHelp,
  CreditCard,
  FolderKanban,
  Gauge,
  Landmark,
  Layers,
  LayoutDashboard,
  LineChart,
  type LucideIcon,
  Settings,
  TrendingUp,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'

export type NavAccess =
  | 'any'
  | 'member'
  | 'memberNotStakeholder'
  | 'admin'
  | 'owner'
  | 'adminOrStakeholder'
  | 'platformAdmin'

export interface NavItem {
  path: string
  labelKey: string
  icon: LucideIcon
  access: NavAccess
}

export interface NavSection {
  labelKey: string
  items: readonly NavItem[]
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    labelKey: 'nav.sections.work',
    items: [
      {
        path: '/dashboard',
        labelKey: 'nav.items.dashboard',
        icon: LayoutDashboard,
        access: 'any',
      },
      {
        path: '/my-tasks',
        labelKey: 'nav.items.myTasks',
        icon: CircleCheck,
        access: 'memberNotStakeholder',
      },
      {
        path: '/my-performance',
        labelKey: 'nav.items.myPerformance',
        icon: TrendingUp,
        access: 'memberNotStakeholder',
      },
      {
        path: '/projects',
        labelKey: 'nav.items.projects',
        icon: FolderKanban,
        access: 'member',
      },
    ],
  },
  {
    labelKey: 'nav.sections.manage',
    items: [
      {
        path: '/teams',
        labelKey: 'nav.items.teams',
        icon: Users,
        access: 'admin',
      },
      {
        path: '/performances',
        labelKey: 'nav.items.performances',
        icon: LineChart,
        access: 'owner',
      },
      {
        path: '/reports',
        labelKey: 'nav.items.reports',
        icon: ChartColumn,
        access: 'adminOrStakeholder',
      },
      {
        path: '/goals',
        labelKey: 'nav.items.goals',
        icon: Gauge,
        access: 'member',
      },
      {
        path: '/billing',
        labelKey: 'nav.items.billing',
        icon: Wallet,
        access: 'admin',
      },
    ],
  },
  {
    labelKey: 'nav.sections.platform',
    items: [
      {
        path: '/platform/users',
        labelKey: 'nav.items.users',
        icon: UserCog,
        access: 'platformAdmin',
      },
      {
        path: '/platform/subscriptions',
        labelKey: 'nav.items.subscriptions',
        icon: CreditCard,
        access: 'platformAdmin',
      },
      {
        path: '/platform/plans',
        labelKey: 'nav.items.plans',
        icon: Layers,
        access: 'platformAdmin',
      },
      {
        path: '/platform/payments',
        labelKey: 'nav.items.payments',
        icon: Landmark,
        access: 'platformAdmin',
      },
    ],
  },
  {
    labelKey: 'nav.sections.support',
    items: [
      {
        path: '/guide',
        labelKey: 'nav.items.guide',
        icon: CircleHelp,
        access: 'any',
      },
      {
        path: '/settings',
        labelKey: 'nav.items.settings',
        icon: Settings,
        access: 'any',
      },
    ],
  },
]

export function hasNavAccess(
  access: NavAccess,
  flags: {
    isMember: boolean
    isAdminOrOwner: boolean
    isWorkspaceOwner: boolean
    isStakeholder: boolean
    isPlatformAdmin: boolean
  },
): boolean {
  switch (access) {
    case 'any':
      return true
    case 'member':
      return flags.isMember
    case 'memberNotStakeholder':
      return flags.isMember && !flags.isStakeholder
    case 'admin':
      return flags.isAdminOrOwner
    case 'owner':
      return flags.isWorkspaceOwner
    case 'adminOrStakeholder':
      return flags.isAdminOrOwner || flags.isStakeholder
    case 'platformAdmin':
      return flags.isPlatformAdmin
  }
}
