import type { WikiPageTreeNodeDto } from '@ktask/contracts'
import { ChevronDown, ChevronRight, FileText, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export function WikiTree({
  nodes,
  activeId,
  canWrite,
  onSelect,
  onAddChild,
}: {
  nodes: readonly WikiPageTreeNodeDto[]
  activeId: string | null
  canWrite: boolean
  onSelect: (id: string) => void
  onAddChild: (parentId: string) => void
}) {
  const { t } = useTranslation('wiki')
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set())

  const toggle = (id: string) =>
    setCollapsed((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const renderNodes = (list: readonly WikiPageTreeNodeDto[], depth: number) =>
    list.map((node) => {
      const isCollapsed = collapsed.has(node.id)
      const isSelected = node.id === activeId
      return (
        <li key={node.id} className="grid gap-0.5">
          <div
            className={`group flex items-center gap-1.5 rounded-xl py-1.5 pr-1.5 text-[13px] transition-colors ${
              isSelected ? 'bg-accent-soft font-bold text-accent' : 'font-medium hover:bg-surface-muted'
            }`}
            style={{ paddingLeft: `${6 + depth * 14}px` }}
          >
            {node.children.length > 0 ? (
              <button
                type="button"
                aria-label={t(isCollapsed ? 'tree.expandAria' : 'tree.collapseAria', { title: node.title })}
                aria-expanded={!isCollapsed}
                onClick={() => toggle(node.id)}
                className="grid size-5 shrink-0 place-items-center text-text-muted"
              >
                {isCollapsed ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
              </button>
            ) : (
              <span className="grid size-5 shrink-0 place-items-center">
                <FileText className="size-3.5 opacity-60" aria-hidden="true" />
              </span>
            )}
            <button type="button" onClick={() => onSelect(node.id)} className="min-w-0 flex-1 truncate text-left">
              {node.title}
            </button>
            {canWrite && (
              <button
                type="button"
                title={t('tree.addChildPage')}
                aria-label={t('tree.addChildPage')}
                onClick={() => onAddChild(node.id)}
                className="grid size-6 shrink-0 place-items-center rounded-full text-text-muted focus:opacity-100 hover:bg-surface hover:text-accent [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
              >
                <Plus className="size-3.5" />
              </button>
            )}
          </div>
          {!isCollapsed && node.children.length > 0 && (
            <ul className="grid gap-0.5">{renderNodes(node.children, depth + 1)}</ul>
          )}
        </li>
      )
    })

  return <ul className="grid gap-0.5">{renderNodes(nodes, 0)}</ul>
}
