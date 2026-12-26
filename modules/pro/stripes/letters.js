// ============================================================
// stripes/letters.js — the supergraphic alphabet.
//
// Each letter is a few routes for the five lines to follow. The band is 60
// wide, so routes sit 30 in from the letter's edge:
//
//   x: 0 (left stem) … 130 (right stem)     w = where the right side is
//   y: 0 (top) … 115 (middle) … 230 (baseline)
//   -30 / 260 are the outer edges, where a line that stops is cut off
//
// lead: how the lines run in from the left edge of the screen when this is
//       the first letter — [stroke, 'start' | 'end', 'left' | 'foot' | 'up']
//       or 'under' (a separate line running in beneath the letter)
// tail: how they leave when it's the last letter —
//       [stroke, 'start' | 'end', 'down' | 'right'] or 'under'
// Letters join up best where the lines can simply keep going.
// ============================================================
const T = 0, M = 115, B = 230, U = -30, F = 260, W = 130, L = -30, R = 160
const S = 31 // tight corner

const arch = [[0, F], [0, T], [W, T], [W, F]]
const loop = [[65, T], [0, T], [0, B], [W, B], [W, T], [64, T]]

export const LETTERS = {
  A: { s: [[[28, 140], [W - 28, 140]], arch], lead: [1, 'start', 'foot'], tail: [1, 'end', 'down'] },
  B: { s: [[[0, 28], [0, B - 28]], [[28, M], [W, M], [W, B], [L, B]], [[L, T], [W, T], [W, M], [28, M]]], lead: [1, 'end', 'left'], tail: 'under' },
  C: { s: [[[R, T], [0, T], [0, B], [R, B]]], lead: 'under', tail: [0, 'end', 'right'] },
  D: { s: [[[0, 28], [0, B - 28]], [[L, T], [W, T], [W, B], [L, B]]], lead: [1, 'end', 'left'], tail: 'under' },
  E: { s: [[[28, M], [W + 6, M]], [[R, T], [0, T], [0, B], [R, B]]], lead: 'under', tail: [1, 'end', 'right'] },
  F: { s: [[[28, M], [W + 6, M]], [[R, T], [0, T], [0, F]]], lead: [1, 'end', 'foot'], tail: [1, 'end', 'down'] },
  G: { s: [[[R, T], [0, T], [0, B], [W, B], [W, M, S], [62, M]]], lead: 'under', tail: 'under' },
  H: { s: [[[28, M], [W - 28, M]], [[0, F], [0, U]], [[W, U], [W, F]]], lead: [1, 'start', 'foot'], tail: [2, 'end', 'down'] },
  I: { w: 0, s: [[[0, U], [0, F]]], lead: [0, 'start', 'up'], tail: [0, 'end', 'down'] },
  J: { s: [[[W, U], [W, B], [L, B]]], lead: [0, 'end', 'left'], tail: 'under' },
  K: { s: [[[28, M], [W, M], [W, F]], [[W, U], [W, M], [28, M]], [[0, F], [0, U]]], lead: [2, 'start', 'foot'], tail: [0, 'end', 'down'] },
  L: { s: [[[0, U], [0, B], [R, B]]], lead: [0, 'start', 'up'], tail: [0, 'end', 'right'] },
  M: { w: 220, s: [[[110, F], [110, T], [220, T], [220, F]], [[0, F], [0, T], [110, T], [110, F]]], lead: [1, 'start', 'foot'], tail: [0, 'end', 'down'] },
  N: { s: [arch], lead: [0, 'start', 'foot'], tail: [0, 'end', 'down'] },
  O: { s: [loop], lead: 'under', tail: 'under' },
  P: { s: [[[0, F], [0, T], [W, T], [W, 130], [28, 130]]], lead: [0, 'start', 'foot'], tail: [0, 'start', 'down'] },
  Q: { s: [loop, [[78, 158], [W + 26, 262]]], lead: 'under', tail: [1, 'end', 'down'] },
  R: { s: [[[30, M], [W, M], [W, F]], [[0, F], [0, T], [W, T], [W, M], [28, M]]], lead: [1, 'start', 'foot'], tail: [0, 'end', 'down'] },
  S: { s: [[[R, T], [0, T], [0, M], [W, M], [W, B], [L, B]]], lead: [0, 'end', 'left'], tail: 'under' },
  T: { s: [[[65, 28], [65, F]], [[L, T], [R, T]]], lead: [1, 'start', 'left'], tail: [0, 'end', 'down'] },
  U: { s: [[[0, U], [0, B], [W, B], [W, U]]], lead: [0, 'start', 'up'], tail: 'under' },
  V: { w: 150, s: [[[0, U], [75, 355, S], [150, U]]], lead: [0, 'start', 'up'], tail: 'under' },
  W: { w: 220, s: [[[110, U], [110, B], [220, B], [220, U]], [[0, U], [0, B], [110, B], [110, U]]], lead: [1, 'start', 'up'], tail: 'under' },
  X: { w: 150, s: [[[0, F], [150, U]], [[0, U], [150, F]]], lead: [0, 'start', 'foot'], tail: [1, 'end', 'down'] },
  Y: { s: [[[65, 126], [65, F]], [[0, U], [0, M - 15], [W, M - 15], [W, U]]], lead: [1, 'start', 'up'], tail: [0, 'end', 'down'] },
  Z: { s: [[[L, T], [W, T, S], [0, B, S], [R, B]]], lead: [0, 'start', 'left'], tail: [0, 'end', 'right'] },
  0: { w: 110, s: [[[55, T], [0, T], [0, B], [110, B], [110, T], [54, T]]], lead: 'under', tail: 'under' },
  1: { w: 60, s: [[[L, T], [60, T], [60, F]]], lead: [0, 'start', 'left'], tail: [0, 'end', 'down'] },
  2: { s: [[[L, T], [W, T], [W, M], [0, M], [0, B, S], [R, B]]], lead: [0, 'start', 'left'], tail: [0, 'end', 'right'] },
  3: { s: [[[28, M], [W, M], [W, B], [L, B]], [[L, T], [W, T], [W, M], [28, M]]], lead: [0, 'end', 'left'], tail: 'under' },
  4: { s: [[[0, U], [0, 140], [W - 28, 140]], [[W, U], [W, F]]], lead: [0, 'start', 'up'], tail: [1, 'end', 'down'] },
  5: { s: [[[R, T], [0, T, S], [0, M, S], [W, M], [W, B], [L, B]]], lead: [0, 'end', 'left'], tail: 'under' },
  6: { s: [[[R, T], [0, T], [0, B], [W, B], [W, M], [28, M]]], lead: 'under', tail: 'under' },
  7: { s: [[[L, T], [W, T, S], [48, F]]], lead: [0, 'start', 'left'], tail: [0, 'end', 'down'] },
  8: { s: [[[65, M], [0, M], [0, B], [W, B], [W, M], [64, M]], [[65, T], [0, T], [0, M], [W, M], [W, T], [64, T]]], lead: 'under', tail: 'under' },
  9: { s: [[[W - 28, M], [0, M], [0, T], [W, T], [W, F]]], lead: 'under', tail: [0, 'end', 'down'] },
  '-': { w: 80, s: [[[L, M], [110, M]]], lead: [0, 'start', 'left'], tail: [0, 'end', 'right'] },
  '+': { s: [[[65, 20], [65, 210]], [[L, M], [R, M]]], lead: [1, 'start', 'left'], tail: [1, 'end', 'right'] },
  '.': { w: 0, s: [[[0, 200], [0, F]]], lead: 'under', tail: [0, 'end', 'down'] },
  '!': { w: 0, s: [[[0, U], [0, 172]], [[0, 200], [0, F]]], lead: [0, 'start', 'up'], tail: [1, 'end', 'down'] },
  "'": { w: 0, s: [[[0, U], [0, 52]]], lead: 'under', tail: 'under' },
}

export const BAND = 60, RADIUS = 50
const GAP = 22, SPACE = 110, LINE = 290 + 44
const FAR = 6000 // past any edge of the screen
const OUT = 95   // from the last letter's right side to where the lines turn down

const clean = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").toUpperCase()

const extend = (pts, end, add) => (end === 'start' ? [...add.reverse(), ...pts.slice(1)] : [...pts.slice(0, -1), ...add])

// Lay a title out into routes. Returns
//   { routes: [{ points, order }], width, height, tailX, unknown }
// with x measured from the first letter's outer left edge.
export function layout(text, { lead = true, tail = true } = {}) {
  const unknown = new Set()
  const rows = clean(text).split('\n').map((row) => {
    let x = 30
    const out = []
    for (const c of row.trim()) {
      if (c === ' ') { x += SPACE; continue }
      const g = LETTERS[c]
      if (!g) { unknown.add(c); continue }
      out.push({ g, x, w: g.w ?? W })
      x += (g.w ?? W) + 60 + GAP
    }
    return { out, width: Math.max(0, x - 30 - GAP) }
  }).filter(r => r.out.length)

  const width = Math.max(1, ...rows.map(r => r.width))
  const routes = []
  let tailX = null, order = 0

  rows.forEach((row, ri) => {
    const dy = 30 + ri * LINE
    const last = ri === rows.length - 1
    // rows line up on the right, over the lines that run down the page
    let dx = width - row.width
    const end = row.out.at(-1)
    row.out.forEach((it) => {
      const { g, w } = it
      const strokes = g.s.map(s => s.map(p => [...p]))
      const under = []
      if (lead && last && it === row.out[0]) {
        if (g.lead === 'under') under.push([[-FAR, B], [it.g === LETTERS[9] ? w : w / 2, B]])
        else {
          const [i, e, how] = g.lead
          const p = strokes[i][e === 'start' ? 0 : strokes[i].length - 1]
          strokes[i] = extend(strokes[i], e, how === 'left' ? [[-FAR, p[1]]] : how === 'up' ? [p, [p[0], -FAR]] : [[p[0], B], [-FAR, B]])
        }
      }
      if (tail && last && it === end) {
        const col = w + OUT
        if (g.tail === 'under') { under.push([[w / 2, B], [col, B], [col, FAR]]); tailX = it.x + dx + col }
        else {
          const [i, e, how] = g.tail
          const p = strokes[i][e === 'start' ? 0 : strokes[i].length - 1]
          strokes[i] = extend(strokes[i], e, how === 'down' ? [[p[0], p[1]], [p[0], FAR]] : [[col, p[1]], [col, FAR]])
          tailX = it.x + dx + (how === 'down' ? p[0] : col)
        }
      }
      for (const s of [...under, ...strokes]) routes.push({ order, points: s.map(([x, y, r]) => [x + it.x + dx, y + dy, r]) })
      order++
    })
  })
  // the lines need room on the right when they leave past the last letter
  const right = tailX === null ? width : Math.max(width, tailX + BAND / 2)
  return { routes, width: right, height: rows.length * LINE - 44, tailX, unknown: [...unknown] }
}
