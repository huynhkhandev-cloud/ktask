import type { PaymentTransactionStatus } from '@ktask/contracts'
import { Ban, CircleCheck, CircleHelp, CirclePlus, Clock, Inbox, type LucideIcon, PieChart } from 'lucide-react'

export const PAYMENT_STYLE: Record<PaymentTransactionStatus, { color: string; icon: LucideIcon }> = {
  Received: { color: '#2a78d6', icon: Inbox },
  Matched: { color: '#15915f', icon: CircleCheck },
  Partial: { color: '#d97706', icon: PieChart },
  Overpaid: { color: '#7c3aed', icon: CirclePlus },
  Late: { color: '#dc2626', icon: Clock },
  Unmatched: { color: '#dc2626', icon: CircleHelp },
  Ignored: { color: '#64748b', icon: Ban },
}

/** The statuses an admin can still assign or ignore. */
export const OPEN_STATUSES: readonly PaymentTransactionStatus[] = ['Unmatched', 'Late', 'Received']
