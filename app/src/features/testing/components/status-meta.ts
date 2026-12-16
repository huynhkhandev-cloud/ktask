import { TEST_RESULT_STATUSES } from '@ktask/contracts'
import { Ban, Check, CircleDashed, type LucideIcon, SkipForward, X } from 'lucide-react'

/** Cases and runs can also be waiting for their first result. */
export const CASE_STATUSES = [...new Set<string>([...TEST_RESULT_STATUSES, 'NotRun'])]

/** Colour always comes with an icon and a label. Blocked is amber, never red. */
export const STATUS_META: Record<string, { color: string; icon: LucideIcon }> = {
  Passed: { color: '#15803d', icon: Check },
  Failed: { color: '#dc2626', icon: X },
  Blocked: { color: '#b45309', icon: Ban },
  Skipped: { color: '#64748b', icon: SkipForward },
  NotRun: { color: '#94a3b8', icon: CircleDashed },
}
