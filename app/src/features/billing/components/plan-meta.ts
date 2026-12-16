import type { PlanDto, PlanFamily } from '@ktask/contracts'
import { Briefcase, Building2, Leaf, type LucideIcon, Users } from 'lucide-react'

export const FAMILY_STYLE: Record<PlanFamily, { color: string; icon: LucideIcon }> = {
  Free: { color: '#15915f', icon: Leaf },
  Team: { color: '#2a78d6', icon: Users },
  Business: { color: '#d63a00', icon: Briefcase },
  Enterprise: { color: '#7c3aed', icon: Building2 },
}

export const LIMIT_KEYS = ['Projects', 'Stakeholders', 'StorageMb', 'AiRequests', 'AuditLogDays']

/** Known limits first, then any extra key a plan carries. */
export function limitKeysOf(plans: readonly Pick<PlanDto, 'entitlements'>[]): string[] {
  const extra = plans.flatMap((p) => [...Object.keys(p.entitlements.limits), ...Object.keys(p.entitlements.perSeat)])
  return [...new Set([...LIMIT_KEYS, ...extra])]
}
