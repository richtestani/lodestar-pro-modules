// ============================================================
// vector/floor.js — the grid floor for lightGrid: its perspective, the
// wireframe city on the horizon, and the lights that run along the grid.
// No DOM in here; LightGridModule.vue draws what this works out.
// ============================================================

// The drawing: W wide, SKY above the horizon (y = 0), GROUND below it.
export const W = 1440, SKY = 150, GROUND = 430
const CELL = 185 // width of one square at the front edge
const f = (n) => +n.toFixed(1)

// Floor position → drawing. x: squares from the middle; z: distance, 1 is
// the front edge.
export const project = (x, z) => [W / 2 + (x * CELL) / z, GROUND / z]
export const scaleAt = (z) => CELL / z

export function gridPath() {
  let d = ''
  for (let x = -28; x <= 28; x++) {
    const [nx, ny] = project(x, 1), [fx, fy] = project(x, 48)
    d += `M${f(nx)} ${f(ny)}L${f(fx)} ${f(fy)}`
  }
  for (let z = 1; z < 48; z += z < 8 ? 0.5 : z < 16 ? 1.5 : 6) d += `M0 ${f(GROUND / z)}H${W}`
  return d
}

// ── the city: glass domes and thin towers, drawn as wireframe ──
function dome(cx, r, squash = 0.66) {
  const h = r * squash
  let d = `M${f(cx - r)} 0A${f(r)} ${f(h)} 0 0 1 ${f(cx + r)} 0`
  for (const k of [0.38, 0.72]) d += `M${f(cx - r * k)} 0A${f(r * k)} ${f(h)} 0 0 1 ${f(cx + r * k)} 0` // ribs
  d += `M${cx} 0V${f(-h)}`
  for (const k of [0.36, 0.68]) { // rings
    const w = r * Math.sqrt(1 - k * k)
    d += `M${f(cx - w)} ${f(-h * k)}Q${cx} ${f(-h * k + r * 0.07)} ${f(cx + w)} ${f(-h * k)}`
  }
  return d
}
// a leaning slab, cut at an angle; lean -1 or 1
function slab(cx, h, w, lean = 1) {
  const at = (x, y) => `${f(cx + lean * x)} ${f(-y)}`
  let d = `M${at(-w, 0)}L${at(w * 0.5, h)}L${at(w * 1.5, h * 0.9)}L${at(w, 0)}`
  for (const k of [0.25, 0.5, 0.75]) d += `M${at(-w + w * 1.5 * k, h * k)}L${at(w + w * 0.5 * k, h * 0.9 * k)}`
  return d
}
// a raised track on slim posts
function track(x1, x2, y) {
  let d = `M${x1} ${-y}H${x2}M${x1} ${-y - 5}H${x2}`
  for (let x = x1 + 20; x < x2; x += 36) d += `M${x} ${-y}V0`
  return d
}
export function cityPath() {
  return dome(118, 108) + dome(330, 56) + slab(232, 122, 17) + slab(270, 80, 12) + track(386, 492, 15) + dome(516, 24) +
    dome(1296, 122) + dome(1096, 46) + slab(1168, 104, 15, -1) + slab(1436, 136, 18, -1) + track(950, 1050, 15) + dome(926, 24)
}

// ── lights: each runs along the grid, turns at crossings and leaves a
// low wall of light behind it ────────────────────────────────
const STEP = 0.5            // one square, front to back
const EDGE = { x: 8, near: 1.05, far: 7 }
const LENGTH = 9            // how much wall trails behind, in squares

export function makeRunner(lane, i) {
  const side = i % 2 ? 1 : -1
  const x = side * (3 + i), z = 1.5 + (i % 3) * STEP * 2
  return { lane, speed: 1.5 + i * 0.16, x, z, dir: [-side, 0], left: 1, trail: [[x, z]] }
}

const inside = (x, z) => Math.abs(x) <= EDGE.x && z >= EDGE.near && z <= EDGE.far
function turn(r) {
  const [dx, dz] = r.dir
  const ways = [[dx, dz, 3], [dz, dx, 1], [-dz, -dx, 1]]
    .filter(([a, b]) => inside(r.x + a, r.z + b * STEP))
  if (!ways.length) { r.dir = [-dx, -dz]; return }
  let pick = Math.random() * ways.reduce((s, w) => s + w[2], 0)
  const way = ways.find(w => (pick -= w[2]) <= 0) || ways[0]
  r.dir = [way[0], way[1]]
}

export function advance(r, seconds) {
  let go = r.speed * seconds
  while (go > 0) {
    const s = Math.min(go, r.left)
    r.x += r.dir[0] * s; r.z += r.dir[1] * s * STEP
    r.left -= s; go -= s
    if (r.left < 1e-6) {
      r.x = Math.round(r.x); r.z = Math.round(r.z / STEP) * STEP
      r.trail.push([r.x, r.z]); r.left = 1
      if (r.trail.length > LENGTH + 1) r.trail.shift()
      turn(r)
    }
  }
}

// ctx is already scaled so that one unit is one unit of the drawing
export function drawRunner(ctx, r, color) {
  const pts = [...r.trail, [r.x, r.z]]
  const n = pts.length - 1
  ctx.strokeStyle = ctx.fillStyle = color
  for (let i = 0; i < n; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1]
    const near = Math.max(1, az), nearB = Math.max(1, bz)
    const [x1, y1] = project(ax, near), [x2, y2] = project(bx, nearB)
    const h1 = scaleAt(near) * 0.15, h2 = scaleAt(nearB) * 0.15
    const fade = ((i + 1) / n) ** 0.9
    ctx.globalAlpha = 0.34 * fade
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1, y1 - h1); ctx.lineTo(x2, y2 - h2); ctx.lineTo(x2, y2); ctx.fill()
    ctx.globalAlpha = 0.95 * fade
    ctx.lineWidth = Math.max(1, scaleAt((near + nearB) / 2) * 0.024)
    ctx.beginPath(); ctx.moveTo(x1, y1 - h1); ctx.lineTo(x2, y2 - h2); ctx.stroke()
  }
  const z = Math.max(1, r.z), [hx, hy] = project(r.x, z), s = scaleAt(z)
  const glow = ctx.createRadialGradient(hx, hy - s * 0.08, 0, hx, hy - s * 0.08, s * 0.42)
  glow.addColorStop(0, '#fff'); glow.addColorStop(0.12, color); glow.addColorStop(1, 'transparent')
  ctx.globalAlpha = 0.85; ctx.fillStyle = glow
  ctx.fillRect(hx - s / 2, hy - s / 2, s, s)
  ctx.globalAlpha = 1
}
