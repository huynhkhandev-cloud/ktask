import { useQuery } from '@tanstack/react-query'
import { type LucideIcon, Search } from 'lucide-react'
import { type KeyboardEvent, useDeferredValue, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getActiveWorkspaceId } from '../../../shared/lib/workspace-storage'
import { workItemKeys, workItemsApi } from '../../work-items'
import { ResultRow } from './result-row'

const LIMIT = 12

export interface SearchPage {
  path: string
  label: string
  icon: LucideIcon
}

export function QuickSearch({ pages, onOpen }: { pages: SearchPage[]; onOpen: (path: string) => void }) {
  const { t } = useTranslation('search')
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const query = useDeferredValue(text.trim())
  const workspaceId = getActiveWorkspaceId()

  const found = useQuery({
    queryKey: [...workItemKeys.all(workspaceId), 'search', query],
    queryFn: () => workItemsApi.search(query, LIMIT),
    enabled: Boolean(workspaceId) && query.length > 0,
    staleTime: 30_000,
  })

  const matchedPages = pages.filter((page) => page.label.toLowerCase().includes(query.toLowerCase()))
  const items = query ? (found.data ?? []) : []
  const paths = [
    ...items.map((item) => `/projects/${item.projectId}/work-items/${item.id}`),
    ...matchedPages.map((page) => page.path),
  ]
  const current = Math.min(active, Math.max(paths.length - 1, 0))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') setActive(Math.min(current + 1, paths.length - 1))
    else if (event.key === 'ArrowUp') setActive(Math.max(current - 1, 0))
    else if (event.key === 'Enter' && paths[current]) onOpen(paths[current])
    else return
    event.preventDefault()
  }

  return (
    <div className="grid gap-3">
      <label className="flex items-center gap-3 rounded-2xl border border-line px-4 focus-within:border-accent">
        <Search className="size-5 shrink-0 text-accent" aria-hidden="true" />
        <input
          autoFocus
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
          placeholder={t('quick.placeholder')}
          aria-label={t('quick.placeholder')}
          className="h-12 w-full bg-transparent text-sm font-medium outline-none"
        />
      </label>

      <div className="max-h-[46dvh] min-h-40 overflow-y-auto">
        {items.length > 0 && (
          <section>
            <p className="px-3 py-1.5 text-xs font-bold text-text-muted">{t('quick.items')}</p>
            {items.map((item, index) => (
              <ResultRow
                key={item.id}
                tag={item.key}
                title={item.title}
                meta={item.assigneeName ?? undefined}
                active={current === index}
                onHover={() => setActive(index)}
                onPick={() => onOpen(paths[index])}
              />
            ))}
          </section>
        )}
        {matchedPages.length > 0 && (
          <section>
            <p className="px-3 py-1.5 text-xs font-bold text-text-muted">{t('quick.pages')}</p>
            {matchedPages.map((page, index) => (
              <ResultRow
                key={page.path}
                icon={page.icon}
                title={page.label}
                active={current === items.length + index}
                onHover={() => setActive(items.length + index)}
                onPick={() => onOpen(page.path)}
              />
            ))}
          </section>
        )}
        {paths.length === 0 && !found.isFetching && (
          <p className="py-10 text-center text-sm text-text-muted">{t('quick.empty')}</p>
        )}
      </div>
      <p className="text-center text-xs text-text-muted">{t('quick.hint')}</p>
    </div>
  )
}
