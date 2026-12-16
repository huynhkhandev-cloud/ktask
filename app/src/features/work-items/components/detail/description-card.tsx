import type { WorkItemDetailDto } from '@ktask/contracts'
import { AlignLeft, Pencil } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../../shared/ui/button'
import { Textarea } from '../../../../shared/ui/form-controls'
import { MarkdownView } from '../../../../shared/ui/markdown-view'
import { SettingsCard } from '../../../../shared/ui/settings-card'
import { useProjectContext } from '../../../projects'
import { useItemMutations } from './use-item-mutations'

const TAB = 'rounded-full px-3 py-1 text-xs font-bold'

/** Reads as a document; switches to an editor only on request. */
export function DescriptionCard({ item }: { item: WorkItemDetailDto }) {
  const { t } = useTranslation('workItems')
  const { hasPermission } = useProjectContext()
  const { update } = useItemMutations(item)
  const [draft, setDraft] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)
  const editing = draft !== null

  function save(e: FormEvent) {
    e.preventDefault()
    update.mutate({ description: draft?.trim() || null }, { onSuccess: () => setDraft(null) })
  }

  function startEditing() {
    setPreview(false)
    setDraft(item.description ?? '')
  }

  return (
    <SettingsCard
      icon={AlignLeft}
      title={t('fields.description')}
      aside={
        hasPermission('WorkItemWrite') && !editing ? (
          <Button variant="secondary" size="sm" onClick={startEditing}>
            <Pencil className="size-3.5" />
            {t('detail.edit')}
          </Button>
        ) : undefined
      }
    >
      {editing ? (
        <form onSubmit={save} className="grid gap-3">
          <div className="flex w-fit gap-1 rounded-full bg-surface-muted p-1">
            {[false, true].map((isPreview) => (
              <button
                key={String(isPreview)}
                type="button"
                aria-pressed={preview === isPreview}
                onClick={() => setPreview(isPreview)}
                className={`${TAB} ${preview === isPreview ? 'bg-surface text-accent shadow-sm' : 'text-text-muted'}`}
              >
                {t(isPreview ? 'detail.previewTab' : 'detail.writeTab')}
              </button>
            ))}
          </div>
          {preview ? (
            <div className="min-h-40 rounded-xl border border-line p-3.5">
              <MarkdownView content={draft} emptyText={t('detail.noDescription')} />
            </div>
          ) : (
            <Textarea
              id="wi-edit-desc"
              aria-label={t('fields.description')}
              rows={9}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('detail.descriptionPlaceholder')}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDraft(null)}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={update.isPending}>
              {t('detail.saveText')}
            </Button>
          </div>
        </form>
      ) : (
        <MarkdownView content={item.description ?? ''} emptyText={t('detail.noDescription')} />
      )}
    </SettingsCard>
  )
}
