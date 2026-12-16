import { Search, Sparkles, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Dialog } from '../../../shared/ui/dialog'
import { QuickSearch, type SearchPage } from './quick-search'
import { SmartSearch } from './smart-search'

export type { SearchPage }

const TABS = [
  { id: 'quick', Icon: Zap },
  { id: 'smart', Icon: Sparkles },
] as const

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent)

export function CommandSearch({ pages }: { pages: SearchPage[] }) {
  const { t } = useTranslation('search')
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('quick')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.code !== 'KeyK') return
      event.preventDefault()
      setOpen((value) => !value)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const openPath = (path: string) => {
    setOpen(false)
    void navigate(path)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center gap-2.5 rounded-full border border-line bg-surface-muted/50 text-sm xl:justify-start xl:pr-2 xl:pl-3.5 text-sm text-text-muted transition-colors hover:border-accent hover:text-text xl:mr-auto xl:ml-8 xl:w-auto xl:max-w-2xl xl:flex-1"
      >
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span className="hidden flex-1 text-left font-medium xl:inline">{t('trigger')}</span>
        <span className="sr-only xl:hidden">{t('trigger')}</span>
        <kbd aria-hidden="true" className="hidden rounded-full border border-line bg-surface px-2 py-0.5 font-sans text-xs font-bold xl:inline">
          {IS_MAC ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>

      <Dialog open={open} onClose={() => setOpen(false)} title={t('title')} description={t('description')} maxWidth="2xl">
        <div role="tablist" className="mb-4 grid grid-cols-2 gap-1 rounded-full bg-surface-muted p-1">
          {TABS.map(({ id, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-2 rounded-full py-2 text-sm font-bold ${tab === id ? 'bg-surface text-text shadow-sm' : 'text-text-muted'}`}
            >
              <Icon className={`size-4 ${tab === id ? 'text-accent' : ''}`} aria-hidden="true" />
              {t(`tabs.${id}`)}
            </button>
          ))}
        </div>
        {tab === 'quick' ? <QuickSearch pages={pages} onOpen={openPath} /> : <SmartSearch onOpen={openPath} />}
      </Dialog>
    </>
  )
}
