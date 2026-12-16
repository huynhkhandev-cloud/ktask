import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from './button'
import { Dialog } from './dialog'

interface Pending {
  name: string
  run: () => void
}

/** Returns an "ask first" function and the dialog to render once. */
export function useConfirmDelete(): [(name: string, run: () => void) => void, ReactNode] {
  const { t } = useTranslation('common')
  const [pending, setPending] = useState<Pending | null>(null)
  const close = () => setPending(null)

  const dialog = (
    <Dialog open={pending !== null} onClose={close} title={t('confirmDelete.title', { name: pending?.name ?? '' })}>
      <div className="grid gap-4">
        <p className="text-sm text-text-muted">{t('confirmDelete.body')}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>
            {t('confirmDelete.cancel')}
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              pending?.run()
              close()
            }}
          >
            {t('confirmDelete.confirm')}
          </Button>
        </div>
      </div>
    </Dialog>
  )

  return [(name, run) => setPending({ name, run }), dialog]
}
