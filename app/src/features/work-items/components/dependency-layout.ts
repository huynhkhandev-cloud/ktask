import type { WorkItemLinkType } from '@ktask/contracts'

export const NODE = { width: 220, height: 68, gapX: 110, gapY: 20, pad: 24 }

export interface GraphLink {
  id: string
  linkType: WorkItemLinkType
  sourceId: string
  targetId: string
}

export interface GraphEdge {
  id: string
  from: string
  to: string
  blocking: boolean
  linkType: WorkItemLinkType
}

/** "A is blocked by B" is drawn as "B blocks A", so arrows always mean the same. */
export function toEdges(links: readonly GraphLink[]): GraphEdge[] {
  return links.map(({ id, linkType, sourceId, targetId }) => {
    const reversed = linkType === 'IsBlockedBy'
    return {
      id,
      linkType: reversed ? 'Blocks' : linkType,
      blocking: reversed || linkType === 'Blocks',
      from: reversed ? targetId : sourceId,
      to: reversed ? sourceId : targetId,
    }
  })
}

const FREE_COLUMNS = 4
const stepX = NODE.width + NODE.gapX
const stepY = NODE.height + NODE.gapY

/**
 * Linked items form columns by longest chain (the pass limit keeps a cycle from
 * running forever); items without a link wait in a grid underneath.
 */
export function layoutGraph(edges: readonly GraphEdge[], allIds: readonly string[]) {
  const linked = [...new Set(edges.flatMap((edge) => [edge.from, edge.to]))]
  const depth = new Map(linked.map((id) => [id, 0]))
  for (let pass = 1; pass < linked.length; pass += 1) {
    let moved = false
    for (const edge of edges) {
      const next = depth.get(edge.from)! + 1
      if (next > depth.get(edge.to)! && next < linked.length) {
        depth.set(edge.to, next)
        moved = true
      }
    }
    if (!moved) break
  }

  const rows = new Map<number, number>()
  const positions = new Map<string, { x: number; y: number }>()
  for (const id of [...linked].sort((a, b) => depth.get(a)! - depth.get(b)!)) {
    const column = depth.get(id)!
    const row = rows.get(column) ?? 0
    rows.set(column, row + 1)
    positions.set(id, { x: NODE.pad + column * stepX, y: NODE.pad + row * stepY })
  }

  const top = linked.length > 0 ? NODE.pad + Math.max(...rows.values()) * stepY + NODE.gapY : NODE.pad
  const free = allIds.filter((id) => !depth.has(id))
  free.forEach((id, index) => {
    positions.set(id, {
      x: NODE.pad + (index % FREE_COLUMNS) * stepX,
      y: top + Math.floor(index / FREE_COLUMNS) * stepY,
    })
  })

  const points = [...positions.values()]
  return {
    positions,
    width: Math.max(0, ...points.map((point) => point.x + NODE.width)) + NODE.pad,
    height: Math.max(0, ...points.map((point) => point.y + NODE.height)) + NODE.pad,
  }
}

/** The node under a point of the canvas, if any. */
export function nodeAt(positions: ReadonlyMap<string, { x: number; y: number }>, x: number, y: number) {
  for (const [id, point] of positions) {
    if (x >= point.x && x <= point.x + NODE.width && y >= point.y && y <= point.y + NODE.height) return id
  }
  return null
}

export function edgePath(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const y1 = from.y + NODE.height / 2
  const y2 = to.y + NODE.height / 2
  // A link that points backwards (a cycle) leaves and enters from the facing sides.
  const forward = to.x > from.x
  const x1 = forward ? from.x + NODE.width : from.x
  const x2 = forward ? to.x : to.x + NODE.width
  const bend = Math.max(40, Math.abs(x2 - x1) / 2) * (forward ? 1 : -1)
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
}
