import { type PointerEvent, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { edgePath, type GraphEdge, layoutGraph, NODE, nodeAt } from './dependency-layout'
import { TYPES } from './work-item-meta'
import { type AnyWorkItemType, WORK_ITEM_LINK_TYPES, type WorkItemLinkType } from '@ktask/contracts'

export interface GraphNode {
  id: string
  key: string
  title: string
  type?: AnyWorkItemType
}

const BLOCKING = '#dc2626'
const RELATED = '#2a78d6'
/** "Blocked by" is the same arrow drawn from the other end. */
const CHOICES = WORK_ITEM_LINK_TYPES.filter((type) => type !== 'IsBlockedBy')
const CHIP = 'rounded-full border border-line bg-surface px-3 py-1 text-xs font-bold hover:border-accent'

export function NodeCard({ node, projectId }: { node: GraphNode; projectId: string }) {
  const meta = node.type ? TYPES[node.type] : null
  const Icon = meta?.icon
  return (
    <Link
      to={`/projects/${projectId}/work-items/${node.id}`}
      className="flex h-full items-center gap-2.5 rounded-2xl border border-line bg-white px-3 shadow-[0_10px_24px_-18px_rgb(0_0_0/0.5)] transition-colors hover:border-accent dark:bg-[#1b2230]"
    >
      {Icon && (
        <span className="grid size-8 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: meta.color }}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      )}
      <span className="grid min-w-0">
        <span className="text-xs font-bold text-text-muted">{node.key}</span>
        <span className="truncate text-[13px] font-bold">{node.title}</span>
      </span>
    </Link>
  )
}

export function DependencyGraph({
  edges,
  nodes,
  projectId,
  canWrite,
  onConnect,
  onRemove,
}: {
  edges: GraphEdge[]
  nodes: ReadonlyMap<string, GraphNode>
  projectId: string
  canWrite: boolean
  onConnect: (sourceId: string, targetId: string, linkType: WorkItemLinkType) => void
  onRemove: (linkId: string) => void
}) {
  const { t } = useTranslation('workItems')
  const [focus, setFocus] = useState<string | null>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const [source, setSource] = useState<string | null>(null)
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null)
  const [target, setTarget] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const { positions, width, height } = layoutGraph(edges, [...nodes.keys()])
  const picked = edges.find((edge) => edge.id === selected)
  const key = (id: string) => nodes.get(id)?.key ?? ''

  const reset = () => {
    setSource(null)
    setTarget(null)
    setCursor(null)
    setSelected(null)
  }

  const toCanvas = (event: PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  const startDrag = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    reset()
    setSource(id)
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  const drag = (event: PointerEvent) => {
    if (source && event.buttons === 1) setCursor(toCanvas(event))
  }

  // A drop on another node asks for the type; a plain click keeps picking.
  const endDrag = (event: PointerEvent) => {
    if (!source || !cursor) return
    const point = toCanvas(event)
    const over = nodeAt(positions, point.x, point.y)
    setCursor(null)
    if (over && over !== source) setTarget(over)
    else setSource(null)
  }
  const isLit = (edge: GraphEdge) => !focus || edge.from === focus || edge.to === focus
  const isNear = (id: string) =>
    !focus || id === focus || edges.some((edge) => isLit(edge) && (edge.from === id || edge.to === id))

  return (
    <figure className="grid gap-2">
      {source && target ? (
        <div role="group" className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent bg-surface p-2 px-3 text-xs">
          <span className="font-bold">{t('dependencies.choose', { from: key(source), to: key(target) })}</span>
          {CHOICES.map((type) => (
            <button
              key={type}
              type="button"
              className={CHIP}
              onClick={() => {
                onConnect(source, target, type)
                reset()
              }}
            >
              {t(`linkTypes.${type}`, { defaultValue: type })}
            </button>
          ))}
          <button type="button" className="px-2 font-bold text-text-muted" onClick={reset}>
            {t('dependencies.cancel')}
          </button>
        </div>
      ) : picked ? (
        <div role="group" className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent bg-surface p-2 px-3 text-xs">
          <span className="font-bold">
            {key(picked.from)} {t(`linkTypes.${picked.linkType}`, { defaultValue: picked.linkType })} {key(picked.to)}
          </span>
          <button
            type="button"
            className={`${CHIP} text-red-600`}
            onClick={() => {
              onRemove(picked.id)
              reset()
            }}
          >
            {t('dependencies.remove')}
          </button>
          <button type="button" className="px-2 font-bold text-text-muted" onClick={reset}>
            {t('dependencies.cancel')}
          </button>
        </div>
      ) : (
        canWrite && (
          <p className="px-1 text-xs text-text-muted">
            {source ? t('dependencies.pickTarget', { key: key(source) }) : t('dependencies.dragHint')}
          </p>
        )
      )}

      <div
        role="group"
        onKeyDown={(event) => event.key === 'Escape' && reset()}
        aria-label={t('dependencies.graphAria')}
        className="overflow-auto rounded-2xl border border-line bg-surface-muted bg-[radial-gradient(var(--line)_1px,transparent_1px)] bg-size-[20px_20px]"
      >
        <div ref={canvas} className="relative mx-auto min-h-96" style={{ width, height }}>
          <svg width={width} height={height} className="absolute top-0 left-0 overflow-visible" aria-hidden="true">
            <defs>
              {[BLOCKING, RELATED].map((color) => (
                <marker key={color} id={`arrow-${color.slice(1)}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M0 0 L10 5 L0 10 z" fill={color} />
                </marker>
              ))}
            </defs>
            {edges.map((edge) => {
              const color = edge.blocking ? BLOCKING : RELATED
              const d = edgePath(positions.get(edge.from)!, positions.get(edge.to)!)
              return (
                <g key={edge.id}>
                {canWrite && (
                  <path d={d} fill="none" stroke="transparent" strokeWidth={14} className="cursor-pointer" onClick={() => setSelected(edge.id)} />
                )}
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray={edge.blocking ? undefined : '6 5'}
                  markerEnd={`url(#arrow-${color.slice(1)})`}
                  opacity={isLit(edge) ? 1 : 0.15}
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
                </g>
              )
            })}
            {source && cursor && (
              <line
                x1={positions.get(source)!.x + NODE.width}
                y1={positions.get(source)!.y + NODE.height / 2}
                x2={cursor.x}
                y2={cursor.y}
                stroke="#ff4b0b"
                strokeWidth={2}
                strokeDasharray="4 4"
              />
            )}
          </svg>
          {[...positions].map(([id, { x, y }]) => (
            <div
              key={id}
              className={`absolute transition-opacity ${isNear(id) ? '' : 'opacity-30'}`}
              style={{ left: x, top: y, width: NODE.width, height: NODE.height }}
              onMouseEnter={() => setFocus(id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(id)}
              onBlur={() => setFocus(null)}
            >
              <div
                className={`h-full rounded-2xl ${source === id || target === id ? 'ring-2 ring-accent' : ''}`}
                onClickCapture={(event) => {
                  // While picking, a click chooses the node instead of opening it.
                  if (!source || source === id || (event.target as Element).closest('button')) return
                  event.preventDefault()
                  setTarget(id)
                }}
              >
                {nodes.get(id) && <NodeCard node={nodes.get(id)!} projectId={projectId} />}
              </div>
              {canWrite && (
                <button
                  type="button"
                  aria-label={t('dependencies.connectFrom', { key: key(id) })}
                  onPointerDown={(event) => startDrag(event, id)}
                  onPointerMove={drag}
                  onPointerUp={endDrag}
                  onClick={(event) => event.detail === 0 && setSource(id)}
                  className="absolute top-1/2 -right-2.5 grid size-5 -translate-y-1/2 cursor-crosshair touch-none place-items-center rounded-full border-2 border-accent bg-white hover:scale-125 dark:bg-[#1b2230]"
                >
                  <span className="size-1.5 rounded-full bg-accent" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 px-1 text-xs text-text-muted">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-6" style={{ backgroundColor: BLOCKING }} />
          {t('dependencies.legendBlocks')}
        </span>
        <span className="flex items-center gap-2">
          <span className="w-6 border-t-2 border-dashed" style={{ borderColor: RELATED }} />
          {t('dependencies.legendOther')}
        </span>
      </figcaption>

      {/* The same relationships as text, for screen readers. */}
      <ul className="sr-only">
        {edges.map((edge) => (
          <li key={edge.id}>
            <button type="button" disabled={!canWrite} onClick={() => setSelected(edge.id)}>
              {key(edge.from)} {t(`linkTypes.${edge.linkType}`, { defaultValue: edge.linkType })} {key(edge.to)}
            </button>
          </li>
        ))}
      </ul>
    </figure>
  )
}
