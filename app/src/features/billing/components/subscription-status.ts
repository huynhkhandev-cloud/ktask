import type { SubscriptionStatus } from '@ktask/contracts'
import { CircleCheck, CircleOff, Clock, type LucideIcon, Sparkles, TriangleAlert } from 'lucide-react'

export const STATUS_STYLE: Record<SubscriptionStatus, { color: string; icon: LucideIcon }> = {
  Trialing: { color: '#7c3aed', icon: Sparkles },
  Active: { color: '#15915f', icon: CircleCheck },
  PastDue: { color: '#d97706', icon: TriangleAlert },
  Canceled: { color: '#64748b', icon: CircleOff },
  Expired: { color: '#dc2626', icon: Clock },
}
