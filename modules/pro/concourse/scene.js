// ============================================================
// The pavilion, drawn from a few numbers so it's exactly the same on both
// sides. Everything is measured from the center line, x = 0. y grows downward.
// ============================================================
export const W = 1440, H = 600
export const GROUND = 520 // where the building meets the plaza
export const BEAM = 446   // top of the monorail beam
const TOP = 128, EAVE = 392

const n = (v) => +v.toFixed(1)
const pts = (list) => list.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')

// Half the roof's width at t, 0 at the crown and 1 at the eave. It leaves the
// crown almost straight down and sweeps outward: the whole look of the thing.
const half = (t) => 74 + 404 * t ** 2.35
const yAt = (t) => TOP + (EAVE - TOP) * t
const STEPS = Array.from({ length: 19 }, (_, i) => i / 18)
const deg = Math.PI / 180

// 14 panels between 15 ribs, evenly spaced around the half we can see
const RIBS = 14
const ANGLES = Array.from({ length: RIBS + 1 }, (_, i) => (-90 + (180 / RIBS) * i) * deg)

/** Roof panels: { d, lit } with lit from 0 (edge) to 1 (facing us). */
export const PANELS = ANGLES.slice(1).map((b, i) => {
  const a = ANGLES[i]
  const left = STEPS.map((t) => [half(t) * Math.sin(a), yAt(t) + sag(t, a)])
  const right = STEPS.map((t) => [half(t) * Math.sin(b), yAt(t) + sag(t, b)])
  return { d: `M${pts(left)}L${pts(right.reverse())}Z`, lit: Math.cos((a + b) / 2) }
})
// we look very slightly up at it, so the middle of the eave hangs lower
function sag(t, a) { return 20 * t * t * Math.cos(a) }

/** Ribs stand proud of the roof, thicker toward the ground, then drop as legs. */
export const RIB_PATHS = ANGLES.map((a) => {
  const s = Math.sin(a), wide = (t) => 1.8 + 4.6 * t
  const l = STEPS.map((t) => [half(t) * s - wide(t), yAt(t) + sag(t, a) - 4 * t])
  const r = STEPS.map((t) => [half(t) * s + wide(t), yAt(t) + sag(t, a) - 4 * t])
  const x = half(1) * s, foot = x * 1.085
  return `M${pts(l)}L${n(foot - 5)} ${GROUND}L${n(foot + 5)} ${GROUND}L${pts(r.reverse())}Z`
})

/** Glass under the eave, one bay between each pair of legs. */
export const BAYS = ANGLES.slice(1).map((b, i) => {
  const a = ANGLES[i], xa = half(1) * Math.sin(a), xb = half(1) * Math.sin(b)
  return `M${n(xa)} ${n(EAVE - 6 + sag(1, a))}L${n(xb)} ${n(EAVE - 6 + sag(1, b))}L${n(xb * 1.085)} ${GROUND}L${n(xa * 1.085)} ${GROUND}Z`
})

/** Long low wings: a flat roof on arches, out past the edge of the page. */
export const WING_ARCHES = (() => {
  let d = ''
  const w = 62, gap = 14, top = 462
  for (let x = 540; x < 2600; x += w + gap) {
    for (const s of [1, -1]) d += `M${s * x} ${GROUND}V${top + w / 2}A${w / 2} ${w / 2} 0 0 ${s > 0 ? 1 : 0} ${s * (x + w)} ${top + w / 2}V${GROUND}Z`
  }
  return d
})()

/** The beam's supports: a column that opens out to carry it. */
export const PYLONS = [-2400, -2040, -1680, -1320, -960, -600, -240, 240, 600, 960, 1320, 1680, 2040, 2400]
export const pylon = (x, foot, top = BEAM + 13) =>
  `M${x - 34} ${top}H${x + 34}C${x + 14} ${top + 10} ${x + 9} ${top + 22} ${x + 9} ${top + 44}L${x + 13} ${foot}H${x - 13}L${x - 9} ${top + 44}C${x - 9} ${top + 22} ${x - 14} ${top + 10} ${x - 34} ${top}ZM${x - 26} ${foot - 7}h52v7h-52Z`

/** A tall palm: a leaning trunk and a crown of fronds. */
export function palm(x, top, foot, size = 1) {
  const at = (dx, dy) => `${n(x + dx * size)} ${n(top + dy * size)}`
  const fronds = [[-46, 26, -30, -14], [-52, 2, -28, -24], [-34, -24, -20, -26], [2, -40, -6, -24], [36, -24, 20, -28], [52, 4, 28, -26], [44, 28, 30, -14]]
  const mid = n((top + foot) / 2)
  return {
    trunk: `M${n(x + 6 - 2.5 * size)} ${foot}Q${n(x + 7)} ${mid} ${n(x - 1.6 * size)} ${top}H${n(x + 1.6 * size)}Q${n(x + 11)} ${mid} ${n(x + 6 + 3.5 * size)} ${foot}Z`,
    crown: fronds.map(([ex, ey, cx, cy]) => `M${at(0, 0)}Q${at(cx, cy)} ${at(ex, ey)}Q${at(cx * 0.62, cy * 0.4)} ${at(0, 5)}Z`).join(''),
  }
}

/** Stars for the night sky, scattered the same way on every load. */
export const STARS = (() => {
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  return Array.from({ length: 90 }, () => [n(rnd() * 1440 - 720), n(rnd() * 360), n(0.6 + rnd() ** 3 * 1.7)])
})()
