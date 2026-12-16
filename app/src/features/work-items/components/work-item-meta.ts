import type { AnyWorkItemType, WorkItemPriority } from '@ktask/contracts'
import { BookOpen, Bug, CheckSquare, ListTree, type LucideIcon, Zap } from 'lucide-react'

export const TYPES: Record<AnyWorkItemType, { icon: LucideIcon; color: string }> = {
  Epic: { icon: Zap, color: '#7c3aed' },
  Story: { icon: BookOpen, color: '#059669' },
  Task: { icon: CheckSquare, color: '#2563eb' },
  Bug: { icon: Bug, color: '#dc2626' },
  Subtask: { icon: ListTree, color: '#475569' },
}

export const PRIORITY_COLORS: Record<WorkItemPriority, string> = {
  Critical: '#dc2626',
  High: '#ea580c',
  Medium: '#ca8a04',
  Low: '#64748b',
}

/** A due date is a calendar day: late only once that whole day has passed. */
export function isOverdue(dueDate: string | null): boolean {
  return dueDate !== null && dueDate.slice(0, 10) < new Date().toLocaleDateString('en-CA')
}

export function formatDueDay(dueDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(dueDate))
}
