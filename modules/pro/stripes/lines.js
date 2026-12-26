// ============================================================
// stripes/lines.js — five parallel lines along one route.
// Shared by supergraphic (the lines spell a word) and ribbon (the lines
// run around sections).
// ============================================================
import { reactive } from 'vue'

export const LANES = 5

// Where the lines run down the page, as fractions of the page width, and
// whether they're moving. supergraphic sets x and w so a ribbon further
// down continues from the title's last letter; without one on the page,
// ribbons use these defaults. `pausers` counts mounted pause buttons.
export const DEFAULT_TRACK = { x: 1315 / 1440, w: 60 / 1440 }
export const track = reactive({ ...DEFAULT_TRACK, paused: false, titles: 0 })

const f = (n) => +n.toFixed(2)

// points: [[x, y], [x, y, radius], …] — the middle of the band
// width:  of the whole band; radius: of the middle line at corners
// Returns LANES path strings that stay parallel through every bend.
export function lanes(points, width, radius) {
  const dirs = points.slice(1).map((p, i) => {
    const x = p[0] - points[i][0], y = p[1] - points[i][1], l = Math.hypot(x, y) || 1
    return [x / l, y / l]
  })
  const w = width / LANES
  return Array.from({ length: LANES }, (_, k) => {
    const o = (k - (LANES - 1) / 2) * w
    let d = ''
    points.forEach((p, i) => {
      const a = dirs[i - 1], b = dirs[i]
      if (!a || !b) {
        const v = a || b
        d += `${i ? 'L' : 'M'}${f(p[0] - v[1] * o)} ${f(p[1] + v[0] * o)}`
        return
      }
      const cross = a[0] * b[1] - a[1] * b[0]
      const dot = a[0] * b[0] + a[1] * b[1]
      if (Math.abs(cross) < 1e-4) return // straight on
      // the corner of this line: where its two offset edges meet
      const m = o / (1 + dot)
      const x = p[0] - (a[1] + b[1]) * m, y = p[1] + (a[0] + b[0]) * m
      const r = Math.max(0.5, (p[2] ?? radius) + (cross > 0 ? -o : o))
      const t = r * Math.abs(cross) / (1 + dot) // how far the bend reaches along each edge
      d += `L${f(x - a[0] * t)} ${f(y - a[1] * t)}A${f(r)} ${f(r)} 0 0 ${cross > 0 ? 1 : 0} ${f(x + b[0] * t)} ${f(y + b[1] * t)}`
    })
    return d
  })
}
