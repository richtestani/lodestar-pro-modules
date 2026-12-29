// ============================================================
// The poster art, as SVG markup. Flat inks only: every fill is a class from
// inks.css, so a theme recolors a whole scene by changing a few tokens.
//   k-paper  k-ink (black)  k-hot  k-hot2 (its shade)  k-sun  k-glass  k-skin
//   k-far (distant things, one tint off the ground)  k-far2 (their shade)
// ============================================================
const n = (v) => +v.toFixed(1)
const P = (cls, d, extra = '') => `<path class="${cls}" d="${d}"${extra}/>`
const poly = (pts) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z'

/** The same scatter on every load. */
export function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
}

/** Dry brush: flecks that thin out as they get further from the start edge.
    at(u, v) gives a point; u runs along the edge, v away from it, 0 to 1. */
export function brush(at, count, size, seed = 3) {
  const r = random(seed)
  let d = ''
  for (let i = 0; i < count; i++) {
    const v = r() ** 1.9, [x, y] = at(r(), v), s = size * (0.35 + r()) * (1.15 - v)
    d += `M${n(x)} ${n(y)}l${n(s * (0.6 + r()))} ${n(-s * 0.5 * r())} ${n(s * 0.35)} ${n(s * (0.4 + 0.4 * r()))} ${n(-s * (0.7 + r() * 0.5))} ${n(s * 0.35 * r())}Z`
  }
  return d
}

/** A road seen in perspective, from a few [x, y, half width] stops. */
export function road(stops, per = 14) {
  const out = []
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  for (let i = 0; i < stops.length - 1; i++) {
    const p = [stops[Math.max(0, i - 1)], stops[i], stops[i + 1], stops[Math.min(stops.length - 1, i + 2)]]
    for (let k = 0; k < per; k++) out.push([0, 1, 2].map((c) => cr(p[0][c], p[1][c], p[2][c], p[3][c], k / per)))
  }
  out.push(stops.at(-1))
  // edges sit square to the road, flattened because we look down it
  const edge = (side) => out.map(([x, y, w], i) => {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = (b[1] - a[1]) * 1.0, l = Math.hypot(dx, dy) || 1
    return [x + side * (-dy / l) * w, y + side * (dx / l) * w * 0.42, w]
  })
  return { mid: out, l: edge(-1), r: edge(1) }
}
const deckOf = (e, k) => e.map(([x, y, w]) => [x, y + w * k + 2])

const person = (x, y, h) => `M${n(x - h * 0.13)} ${n(y)}L${n(x - h * 0.17)} ${n(y - h * 0.7)}Q${n(x)} ${n(y - h * 0.86)} ${n(x + h * 0.17)} ${n(y - h * 0.7)}L${n(x + h * 0.13)} ${n(y)}L${n(x + h * 0.02)} ${n(y)}L${n(x)} ${n(y - h * 0.32)}L${n(x - h * 0.04)} ${n(y)}ZM${n(x - h * 0.1)} ${n(y - h * 0.9)}a${n(h * 0.1)} ${n(h * 0.11)} 0 1 0 ${n(h * 0.2)} 0a${n(h * 0.1)} ${n(h * 0.11)} 0 1 0 ${n(-h * 0.2)} 0Z`
export const crowd = (spots, h) => spots.map(([x, y, k = 1]) => person(x, y, h * k)).join('')

/** The bubble car, coming at you and leaning into the turn. About 600 wide,
    centered on 0 0. It floats, so its shadow is drawn apart. */
export const carShadow = () =>
  P('k-ink', 'M-262 150C-190 118 -40 150 90 142C220 134 330 60 372 84C408 108 330 178 214 218C90 260 -90 262 -190 236C-272 214 -318 176 -262 150Z')
  + P('k-ink', brush((u, v) => [-250 + u * 560, 232 + 26 * Math.sin(u * 3) - u * 70 + v * 52], 90, 17, 11))

export function car() {
  const slash = 'k-paper'
  return [
    // fins, behind everything
    P('k-hot2', 'M196 -92C250 -150 318 -196 396 -214C372 -160 352 -96 330 -28L246 -10Z'),
    P('k-hot', 'M196 -92C250 -150 318 -196 396 -214C350 -166 314 -112 282 -44Z'),
    P('k-hot2', 'M52 -120C84 -178 132 -224 196 -250C188 -204 182 -160 180 -112Z'),
    P(slash, 'M214 -98C262 -146 316 -182 372 -201C326 -168 286 -132 250 -84Z'),
    // body
    P('k-hot', 'M-290 34C-300 -26 -232 -84 -128 -112C-10 -144 176 -138 266 -86C346 -40 346 22 286 66C214 118 84 172 -40 184C-164 194 -274 138 -290 34Z'),
    // its dark side
    P('k-hot2', 'M322 -36C352 8 330 38 286 66C214 118 84 172 -40 184C-88 188 -134 182 -172 166C-60 168 60 128 158 72C232 30 290 -4 322 -36Z'),
    P('k-ink', 'M330 -8C332 24 312 48 286 66C214 118 84 172 -40 184C-74 187 -106 185 -136 178C-20 176 98 138 196 86C262 50 310 22 330 -8Z'),
    P('k-ink', brush((u, v) => [-60 + u * 370 - v * 22, 168 - u * 40 - u * u * 118 - v * 58], 120, 13, 5)),
    // the bubble's tint, then the cockpit
    P('k-glass', 'M-78 -66C-88 -170 -12 -232 78 -230C172 -228 240 -168 222 -78C196 -46 -36 -22 -78 -66Z', ' opacity=".42"'),
    P('k-ink', 'M-66 -92C-34 -128 132 -140 214 -92C240 -70 206 -44 140 -32C54 -16 -56 -26 -74 -54C-82 -68 -78 -80 -66 -92Z'),
    // two people
    P('k-sun', 'M-46 -44C-46 -82 -22 -100 6 -100C36 -100 58 -80 60 -32C24 -22 -20 -26 -46 -44Z'),
    P('k-paper', 'M72 -34C70 -78 92 -98 120 -98C150 -98 170 -80 176 -48C146 -36 108 -30 72 -34Z'),
    P('k-skin', 'M-20 -132C-20 -154 -8 -164 8 -164C26 -164 36 -152 34 -132C32 -112 22 -100 8 -100C-8 -100 -18 -112 -20 -132Z'),
    P('k-skin', 'M96 -130C96 -152 108 -162 124 -162C142 -162 152 -150 150 -130C148 -110 138 -98 124 -98C108 -98 98 -110 96 -130Z'),
    P('k-ink', 'M-22 -134C-32 -170 -6 -186 18 -178C42 -172 46 -148 36 -126C32 -140 26 -150 12 -152C0 -152 -14 -148 -22 -134ZM-18 -134L4 -132L12 -134L32 -134L30 -122L16 -122L10 -128L4 -121L-14 -122Z'),
    P('k-hot2', 'M94 -128C84 -166 106 -182 130 -176C158 -172 166 -142 154 -108C150 -98 160 -94 164 -96C158 -84 146 -84 142 -96C146 -116 144 -140 128 -150C112 -150 100 -142 94 -128Z'),
    P('k-ink', 'M100 -132h16v5h-16zM128 -132h14v5h-14zM110 -112q10 7 20 -1q-9 13 -20 1zM-4 -110q10 7 20 -1q-9 12 -20 1z'),
    // the bubble
    `<path class="k-line" d="M-78 -66C-88 -170 -12 -232 78 -230C172 -228 240 -168 222 -78" stroke-width="7"/>`,
    P(slash, 'M-52 -104C-46 -160 -8 -200 42 -212C6 -186 -20 -152 -28 -102C-34 -92 -50 -92 -52 -104Z'),
    P(slash, 'M184 -160C200 -140 206 -120 204 -98L194 -98C196 -120 192 -140 178 -156Z'),
    // sill in front of them
    P('k-hot', 'M-82 -72C-56 -44 40 -34 128 -50C176 -60 212 -74 228 -94C240 -66 208 -38 140 -26C54 -12 -60 -20 -80 -50Z'),
    // nose: a wide intake with two blades, and the lamps
    `<g transform="translate(-152 100) rotate(19)"><ellipse class="k-ink" rx="112" ry="40"/><path class="k-paper" d="M-104 -3C-80 -36 80 -36 104 -3C74 -22 -74 -22 -104 -3ZM-88 8C-50 -4 50 -4 88 8C50 5 -50 5 -88 8ZM-62 24C-34 15 34 15 62 24C34 22 -34 22 -62 24Z"/></g>`,
    '<g transform="translate(-262 2) rotate(-14)"><ellipse class="k-ink" rx="31" ry="37"/><ellipse class="k-sun" cx="-2" cy="-1" rx="23" ry="29"/><path class="k-paper" d="M-18 -8Q-14 -22 -2 -25L0 -17Q-9 -14 -12 -5Z"/></g>',
    '<g transform="translate(14 118) rotate(-14)"><ellipse class="k-ink" rx="39" ry="44"/><ellipse class="k-sun" cx="-3" cy="-1" rx="29" ry="34"/><path class="k-paper" d="M-23 -10Q-18 -26 -3 -30L-1 -20Q-12 -17 -15 -6Z"/></g>',
    // shine down the hood
    P(slash, 'M-226 -26C-190 -58 -140 -80 -92 -90C-140 -66 -178 -40 -204 -8C-212 -2 -230 -12 -226 -26ZM-190 4C-184 -6 -174 -16 -166 -22L-160 -14C-168 -8 -176 2 -180 10Z'),
    P('k-hot2', 'M-118 40C-70 0 -20 -14 30 -20C-10 0 -50 24 -80 56Z'),
  ].join('')
}

/** A far-off car in one flat ink, nose to the left. */
export const farCar = (cls = 'k-far2') =>
  P(cls, 'M-34 0C-38 -9 -22 -14 -12 -15C-8 -27 14 -27 18 -14L34 -23L31 -4C28 2 -28 5 -34 0Z')

/** The hero scene. 1600 x 900, the car near 1090 600. */
export function highway({ car: showCar = true } = {}) {
  const main = road([[846, 258, 5], [1000, 250, 9], [1230, 272, 17], [1440, 330, 32], [1500, 410, 50], [1370, 490, 78], [1180, 570, 128], [1050, 690, 200], [1040, 900, 300], [1060, 1100, 400]])
  const side = road([[1700, 150, 12], [1460, 178, 11], [1200, 214, 8], [980, 214, 6], [760, 196, 5], [640, 206, 0.6]])
  const under = (e, k) => poly([...e, ...deckOf(e, k).reverse()])
  // a line painted on the road; f is -1 at one edge, 1 at the other
  const stripe = (f) => main.mid.map((m, i) => { const [a, b] = [main.l[i], main.r[i]], t = (f + 1) / 2; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] })
  const r = random(21)
  const stars = Array.from({ length: 46 }, () => { const s = 1.2 + r() ** 3 * 3; return `M${n(r() * 1600)} ${n(r() * 400)}m${n(-s)} 0a${n(s)} ${n(s)} 0 1 0 ${n(2 * s)} 0a${n(s)} ${n(s)} 0 1 0 ${n(-2 * s)} 0Z` }).join('')
  const spark = (x, y, s) => `M${x} ${y - s}Q${x + s * 0.09} ${y - s * 0.09} ${x + s * 0.62} ${y}Q${x + s * 0.09} ${y + s * 0.09} ${x} ${y + s}Q${x - s * 0.09} ${y + s * 0.09} ${x - s * 0.62} ${y}Q${x - s * 0.09} ${y - s * 0.09} ${x} ${y - s}Z`
  // the far city: discs on stalks, needles, a dome
  const stalk = (x, foot, h, w) => `M${x - w * 0.12} ${foot}Q${x - w * 0.03} ${foot - h * 0.5} ${x - w * 0.05} ${foot - h}H${x + w * 0.05}Q${x + w * 0.03} ${foot - h * 0.5} ${x + w * 0.12} ${foot}ZM${x - w} ${foot - h}Q${x - w * 0.4} ${foot - h - w * 0.2} ${x - w * 0.3} ${foot - h - w * 0.32}H${x + w * 0.3}Q${x + w * 0.4} ${foot - h - w * 0.2} ${x + w} ${foot - h}Z`
  const under2 = (x, foot, h, w) => `M${x - w} ${foot - h}H${x + w}Q${x} ${foot - h + w * 0.46} ${x - w} ${foot - h}Z`
  const needle = (x, foot, h) => `M${x - 7} ${foot}L${x} ${foot - h}L${x + 7} ${foot}Z`
  const FOOT = 470
  return [
    P('k-far', stars), P('k-paper', spark(1000, 142, 22) + spark(1530, 250, 27)),
    `<circle class="k-far" cx="1236" cy="292" r="196"/>`,
    // city, on a shore that curves away
    P('k-far', stalk(972, FOOT, 118, 46) + needle(912, FOOT, 290) + needle(1026, FOOT, 200) + needle(796, FOOT, 130)),
    P('k-far2', under2(972, FOOT, 118, 46)),
    P('k-far', 'M790 556C830 500 860 462 960 462S1500 500 1600 470V570C1450 600 1050 556 900 556C850 555 820 553 790 556Z'),
    // the other road
    P('k-far2', 'M1452 176l10 0l8 330h-26zM1206 210l8 0l6 290h-20z'),
    P('k-far2', under(side.r, 1.2)), P('k-paper', poly([...side.l, ...[...side.r].reverse()])),
    `<g class="hw-far"><g transform="translate(1352 188) scale(.8)">${farCar('k-far2')}</g><g transform="translate(1120 210) scale(.6)">${farCar('k-far2')}</g></g>`,
    // the road itself: black underneath, one red line
    P('k-ink', under(main.r, 0.34)), P('k-ink', under(main.l, 0.34)),
    P('k-paper', poly([...main.l, ...[...main.r].reverse()])),
    P('k-hot', poly([...stripe(-0.86), ...stripe(-0.76).reverse()])),
    P('k-far', stalk(850, FOOT, 200, 70)), P('k-far2', under2(850, FOOT, 200, 70)),
    // people on the terrace, small and pale
    P('k-far2', 'M0 806C220 790 520 800 800 900H0Z'),
    P('k-paper', crowd([[90, 846], [128, 852], [150, 846, .6], [246, 838], [282, 842, .94], [360, 850], [395, 846, .62], [418, 852], [520, 846], [552, 850, .9]], 40)),
    showCar ? `<g transform="translate(1085 610)"><g class="hw-shadow">${carShadow()}</g><g class="hw-car">${car()}</g></g>` : '',
  ].join('')
}

/** The same car from the side, nose to the right, standing on 0 0. */
export function sideCar() {
  return [
    P('k-hot2', 'M-92 -44C-116 -66 -132 -82 -140 -104C-112 -98 -84 -84 -62 -62Z'),
    P('k-glass', 'M-44 -58C-36 -104 44 -108 56 -56Z', ' opacity=".6"'),
    P('k-ink', 'M-44 -52C-40 -62 52 -64 58 -52V-42H-44Z'),
    P('k-sun', 'M-16 -50C-16 -64 -8 -70 2 -70S20 -64 22 -50Z'), P('k-skin', 'M-8 -80a10 11 0 1 1 20 0a10 11 0 1 1 -20 0Z'), P('k-ink', 'M-10 -80C-14 -98 14 -98 13 -84L4 -86L-2 -78Z'),
    `<path class="k-line" d="M-44 -56C-36 -106 44 -108 57 -54" stroke-width="3.5"/>`,
    P('k-hot', 'M-138 -100C-108 -88 -86 -72 -62 -58C-20 -44 40 -56 84 -48C116 -42 134 -30 134 -22C132 -10 90 -4 20 -4C-60 -4 -112 -12 -116 -34C-118 -52 -124 -78 -138 -100Z'),
    P('k-ink', 'M134 -22C132 -10 90 -4 20 -4C-60 -4 -112 -12 -116 -34C-70 -20 60 -14 134 -22Z'),
    P('k-ink', brush((u, v) => [-104 + u * 200, -24 + u * 4 - v * 16], 40, 5, 9)),
    P('k-paper', 'M-126 -88C-104 -76 -86 -62 -66 -52C-88 -56 -110 -68 -126 -88ZM40 -46C70 -44 92 -40 106 -32C84 -36 62 -38 40 -40Z'),
    P('k-sun', 'M116 -36a11 9 0 1 1 18 10Z'),
  ].join('')
}
