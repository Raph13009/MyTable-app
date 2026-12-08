/** Pixel spiderfy / bubble collision helpers for ExploreMap markers. */

import {
  BUBBLE_BASE_HEIGHT,
  BUBBLE_CHAR_WIDTH,
  BUBBLE_MAX_WIDTH,
  BUBBLE_MIN_WIDTH,
  BUBBLE_PADDING_H,
  MIN_BUBBLE_GAP_PX,
} from './exploreMapIds'

export function estimateBubbleSize(displayName: string): { w: number; h: number } {
  const textWidth = displayName.length * BUBBLE_CHAR_WIDTH
  const w = Math.min(BUBBLE_MAX_WIDTH, Math.max(BUBBLE_MIN_WIDTH, BUBBLE_PADDING_H + textWidth))
  return { w, h: BUBBLE_BASE_HEIGHT }
}

export function rectsOverlapWithGap(
  cx1: number, cy1: number, w1: number, h1: number,
  cx2: number, cy2: number, w2: number, h2: number, gap: number
): boolean {
  const half = gap / 2
  const l1 = cx1 - w1 / 2 - half
  const r1 = cx1 + w1 / 2 + half
  const t1 = cy1 - h1 / 2 - half
  const b1 = cy1 + h1 / 2 + half
  const l2 = cx2 - w2 / 2 - half
  const r2 = cx2 + w2 / 2 + half
  const t2 = cy2 - h2 / 2 - half
  const b2 = cy2 + h2 / 2 + half
  return !(r1 < l2 || l1 > r2 || b1 < t2 || t1 > b2)
}

export function computeCollisionFreePositions(
  centerX: number,
  centerY: number,
  items: Array<{ name: string }>,
  formatName: (name: string) => string
): Array<{ px: number; py: number }> {
  if (items.length <= 1) return items.map(() => ({ px: centerX, py: centerY }))
  const placed: Array<{ px: number; py: number; w: number; h: number }> = []
  const R0 = 24
  const dr = 10
  const dtheta = Math.PI / 6
  const maxR = 200
  const withSize = items.map((item, origIndex) => ({
    item,
    origIndex,
    ...estimateBubbleSize(formatName(item.name)),
  }))
  withSize.sort((a, b) => b.w - a.w)
  for (const { w, h } of withSize) {
    let found = false
    for (let r = R0; r <= maxR && !found; r += dr) {
      for (let t = 0; t < 2 * Math.PI && !found; t += dtheta) {
        const px = centerX + r * Math.cos(t)
        const py = centerY + r * Math.sin(t)
        let collides = false
        for (const p of placed) {
          if (rectsOverlapWithGap(px, py, w, h, p.px, p.py, p.w, p.h, MIN_BUBBLE_GAP_PX)) {
            collides = true
            break
          }
        }
        if (!collides) {
          placed.push({ px, py, w, h })
          found = true
        }
      }
    }
    if (!found) {
      const fallbackR = R0 + (placed.length + 1) * 50
      const fallbackT = (2 * Math.PI * placed.length) / Math.max(1, items.length)
      placed.push({
        px: centerX + fallbackR * Math.cos(fallbackT),
        py: centerY + fallbackR * Math.sin(fallbackT),
        w,
        h,
      })
    }
  }
  const indexAtPlace = withSize.map((x) => x.origIndex)
  return placed
    .map((p, i) => ({ ...p, origIndex: indexAtPlace[i] }))
    .sort((a, b) => a.origIndex - b.origIndex)
    .map((p) => ({ px: p.px, py: p.py }))
}

export function groupByPixelProximity<T extends { screenX: number; screenY: number }>(
  items: T[],
  thresholdPx: number
): number[][] {
  const n = items.length
  const parent = items.map((_, i) => i)
  const find = (i: number): number => {
    if (parent[i] !== i) parent[i] = find(parent[i])
    return parent[i]
  }
  const union = (i: number, j: number) => {
    const pi = find(i)
    const pj = find(j)
    if (pi !== pj) parent[pi] = pj
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const dx = items[i].screenX - items[j].screenX
      const dy = items[i].screenY - items[j].screenY
      if (dx * dx + dy * dy <= thresholdPx * thresholdPx) union(i, j)
    }
  }
  const byRoot = new Map<number, number[]>()
  for (let i = 0; i < n; i += 1) {
    const r = find(i)
    const list = byRoot.get(r) ?? []
    list.push(i)
    byRoot.set(r, list)
  }
  return [...byRoot.values()]
}
