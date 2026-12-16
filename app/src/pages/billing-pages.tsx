import {
  PlatformPaymentsView,
  PlatformPlansView,
  PlatformSubscriptionsView,
  WorkspaceBillingView,
} from '../features/billing'

export function WorkspaceBillingPage() {
  return <WorkspaceBillingView />
}

export function PlatformSubscriptionsPage() {
  return <PlatformSubscriptionsView />
}

export function PlatformPlansPage() {
  return <PlatformPlansView />
}

export function PlatformPaymentsPage() {
  return <PlatformPaymentsView />
}
