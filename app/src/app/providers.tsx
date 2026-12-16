import './i18n'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Suspense, useState } from 'react'
import { type DataRouter, RouterProvider } from 'react-router'
import { BrandLoader } from '../shared/ui/brand-loader'
import { Toaster } from '../shared/ui/toaster'
import { TooltipProvider } from '../shared/ui/tooltip'

export function Providers({ router }: { router: DataRouter }) {
  const [queryClient] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {/* Catches screens outside the shell while their text loads. */}
        <Suspense fallback={<BrandLoader />}>
          <RouterProvider router={router} />
        </Suspense>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  )
}
