// Geometry for the landscape: ridgelines, conifers, the larch, the watchtower,
// the bridge, boulders and ferns. Pure functions returning numbers or path data;
// scene.ts decides colours and how they change over time.

export type Pt = [number, number]

const ri = (n: number) => Math.round(n)

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// A ridgeline by midpoint displacement between anchor peaks.
export function fractalRidge(anchors: Pt[], depth: number, rough: number, seed: number): Pt[] {
  const R = rng(seed)
  const out: Pt[] = []
  for (let i = 0; i < anchors.length - 1; i++) {
    let seg: Pt[] = [anchors[i]!, anchors[i + 1]!]
    let amp = Math.abs(anchors[i + 1]![0] - anchors[i]![0]) * rough
    for (let d = 0; d < depth; d++) {
      const next: Pt[] = [seg[0]!]
      for (let k = 0; k < seg.length - 1; k++) {
        const [x0, y0] = seg[k]!
        const [x1, y1] = seg[k + 1]!
        next.push([(x0 + x1) / 2, (y0 + y1) / 2 + (R() - 0.5) * amp], seg[k + 1]!)
      }
      seg = next
      amp *= 0.5
    }
    out.push(...seg.slice(0, -1))
  }
  out.push(anchors[anchors.length - 1]!)
  return out
}

export function yAt(pts: Pt[], x: number) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]!
    const [x1, y1] = pts[i + 1]!
    if (x >= x0 && x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0 || 1)
  }
  return pts[pts.length - 1]![1]
}

export const ridgePath = (pts: Pt[], bottom: number, width: number) => `M0 ${bottom}` + pts.map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${width} ${bottom}Z`

// Rock faces: each peak splits into a face toward the left and a face toward the right,
// divided by a jagged spine running down from the summit, the way a lit mountain reads.
export function rockFaces(pts: Pt[], base: number, seed: number) {
  const R = rng(seed)
  const n = pts.length
  const peaks: number[] = []
  for (let i = 3; i < n - 3; i++) {
    let top = true
    for (let k = Math.max(0, i - 6); k <= Math.min(n - 1, i + 6); k++) if (pts[k]![1] < pts[i]![1]) top = false
    if (top && (peaks.length === 0 || i - peaks[peaks.length - 1]! > 4)) peaks.push(i)
  }
  const lowest = (a: number, b: number) => {
    let m = a
    for (let k = a; k <= b; k++) if (pts[k]![1] > pts[m]![1]) m = k
    return m
  }
  let left = ''
  let right = ''
  let gullies = ''
  peaks.forEach((pi, idx) => {
    const p = pts[pi]!
    const spine: Pt[] = [p]
    // the arête runs down and out diagonally, not straight down
    const drift = (R() < 0.5 ? -1 : 1) * (base - p[1]) * (0.3 + R() * 0.35)
    for (let m = 1; m <= 7; m++) {
      const t = m / 7
      spine.push([p[0] + drift * Math.pow(t, 0.8) + (R() - 0.5) * 16, p[1] + (base - p[1]) * t])
    }
    const down = spine.map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('')
    const up = [...spine].reverse().map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('')
    const rv = lowest(pi, idx + 1 < peaks.length ? peaks[idx + 1]! : n - 1)
    const lv = lowest(idx > 0 ? peaks[idx - 1]! : 0, pi)
    right += `M${ri(p[0])} ${ri(p[1])}` + pts.slice(pi + 1, rv + 1).map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${ri(pts[rv]![0] + (spine[7]![0] - pts[rv]![0]) * 0.45)} ${base}` + up + 'Z'
    left += `M${ri(p[0])} ${ri(p[1])}` + down + `L${ri(pts[lv]![0] + (spine[7]![0] - pts[lv]![0]) * 0.45)} ${base}` + pts.slice(lv, pi).map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + 'Z'
    for (let g = 0; g < 3; g++) {
      const gi = pi + Math.round((R() - 0.5) * 10)
      const q = pts[Math.min(n - 1, Math.max(0, gi))]!
      const L = (base - q[1]) * (0.35 + R() * 0.4)
      const lean = (R() < 0.5 ? -1 : 1) * L * (0.25 + R() * 0.3)
      gullies += `M${ri(q[0])} ${ri(q[1] + 6)}q${ri(lean * 0.4)} ${ri(L * 0.5)} ${ri(lean)} ${ri(L)}`
    }
  })
  return { left, right, gullies }
}

// A fir: a narrow spire with drooping, ragged branch tiers. Returns its outline,
// the half facing left (for light), and strokes along the tops of the branches (for snow).
export function fir(x: number, base: number, h: number, tiers: number, R: () => number) {
  const top = base - h
  const crownH = h * 0.86
  const step = crownH / tiers
  const side = (dir: number) => {
    const pts: Pt[] = []
    const snow: string[] = []
    for (let i = 1; i <= tiers; i++) {
      const t = i / tiers
      const y = top + t * crownH
      const w = h * 0.2 * Math.pow(t, 0.8) * (0.8 + R() * 0.4)
      const tip: Pt = [x + dir * w, y + step * 0.15]
      const notch: Pt = [x + dir * w * (0.3 + R() * 0.2), y + step * 0.55]
      pts.push(tip, notch)
      snow.push(`M${ri(notch[0] + dir * w * 0.05)} ${ri(notch[1] - step * 0.6)}L${ri(tip[0])} ${ri(tip[1] - 1)}`)
    }
    const tw = Math.max(1.5, h * 0.022)
    pts.push([x + dir * tw, base - h * 0.14], [x + dir * tw, base])
    return { pts, snow }
  }
  const r = side(1)
  const l = side(-1)
  const outline = `M${ri(x)} ${ri(top)}` + r.pts.map(([px, py]) => `L${ri(px)} ${ri(py)}`).join('') + [...l.pts].reverse().map(([px, py]) => `L${ri(px)} ${ri(py)}`).join('') + 'Z'
  const leftHalf = `M${ri(x)} ${ri(top)}` + [...l.pts].map(([px, py]) => `L${ri(px)} ${ri(py)}`).join('') + `L${ri(x)} ${ri(base)}Z`
  return { outline, leftHalf, snow: r.snow.join('') + l.snow.join('') }
}

// The larch: a tall trunk with drooping branches, tufts of needles hung along them.
export type Branch = { side: number; y: number; len: number }
export const LARCH_BRANCHES: Branch[] = (() => {
  const out: Branch[] = []
  let side = -1
  for (let y = 250; y <= 720; y += 26) {
    out.push({ side, y, len: Math.round(250 * (1 - ((y - 250) / 470) * 0.72)) })
    side = -side
  }
  return out
})()
export function branchPoint(X: number, B: number, b: Branch, t: number): Pt {
  const p0: Pt = [X, B - b.y]
  const p1: Pt = [X + b.side * b.len * 0.5, B - b.y - b.len * 0.1]
  const p2: Pt = [X + b.side * b.len, B - b.y + b.len * 0.14]
  const u = 1 - t
  return [u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]
}
export function branchPath(X: number, B: number, b: Branch) {
  return `M${X} ${B - b.y}Q${ri(X + b.side * b.len * 0.5)} ${ri(B - b.y - b.len * 0.1)} ${ri(X + b.side * b.len)} ${ri(B - b.y + b.len * 0.14)}`
}

// Round stone watchtower, broken at the top, local space with its foot at 0.
export function tower() {
  let courses = ''
  for (let y = -12; y > -118; y -= 11) courses += `M-30 ${y}Q0 ${y + 5} 30 ${y}`
  let joints = ''
  for (let y = -12, k = 0; y > -118; y -= 11, k++) for (let jx = -24 + (k % 2) * 7; jx < 28; jx += 14) joints += `M${jx} ${y}v-11`
  const body = 'M-30 0L-30 -110L-24 -118L-16 -112L-10 -126L-2 -120L6 -132L12 -116L20 -122L30 -104L30 0Q0 7 -30 0Z'
  return { body, courses, joints }
}

// Arched stone bridge, local space, deck top at y 0, spanning 0..width.
export function bridge(width: number, arches: number) {
  const archW = width / arches
  let d = `M0 0L${width} 0L${width} 34L0 34Z`
  for (let i = 0; i < arches; i++) {
    const x0 = i * archW + archW * 0.16
    const x1 = (i + 1) * archW - archW * 0.16
    d += `M${ri(x0)} 34L${ri(x0)} 20Q${ri((x0 + x1) / 2)} ${ri(4)} ${ri(x1)} 20L${ri(x1)} 34Z`
  }
  let stones = ''
  for (let i = 0; i < arches; i++) {
    const x0 = i * archW + archW * 0.16
    const x1 = (i + 1) * archW - archW * 0.16
    for (let k = 0; k <= 6; k++) {
      const t = k / 6
      const ax = x0 + (x1 - x0) * t
      const ay = 20 - Math.sin(Math.PI * t) * 16
      stones += `M${ri(ax)} ${ri(ay)}l${ri((t - 0.5) * 6)} -5`
    }
  }
  const parapet = `M-4 -7L${width + 4} -7L${width + 4} 0L-4 0Z`
  return { d, stones, parapet }
}

// A faceted boulder, local space, centred on its foot.
export function boulder(r: number, R: () => number) {
  const pts: Pt[] = []
  const n = 8
  for (let i = 0; i < n; i++) {
    const a = Math.PI + (i / (n - 1)) * Math.PI
    const rr = r * (0.75 + R() * 0.35)
    pts.push([Math.cos(a) * rr * 1.25, Math.sin(a) * rr * 0.9])
  }
  const outline = `M${ri(-r * 1.3)} 0` + pts.map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${ri(r * 1.3)} 0Z`
  const peak = pts[3]!
  const lit = `M${ri(-r * 1.3)} 0` + pts.slice(0, 4).map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${ri(peak[0] * 0.3)} ${ri(-r * 0.2)}Z`
  const shade = `M${ri(peak[0])} ${ri(peak[1])}` + pts.slice(4).map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${ri(r * 1.3)} 0L${ri(r * 0.1)} 0Z`
  const cracks = `M${ri(peak[0] * 0.6)} ${ri(peak[1] * 0.6)}l${ri(r * 0.2)} ${ri(r * 0.35)}l${ri(-r * 0.1)} ${ri(r * 0.3)}M${ri(-r * 0.7)} ${ri(-r * 0.3)}l${ri(r * 0.25)} ${ri(r * 0.15)}`
  const cap = `M${ri(-r * 1.1)} ${ri(pts[1]![1] * 0.7)}` + pts.slice(1, 7).map(([x, y]) => `L${ri(x)} ${ri(y - 2)}`).join('') + `Q0 ${ri(-r * 0.35)} ${ri(-r * 1.1)} ${ri(pts[1]![1] * 0.7)}Z`
  return { outline, lit, shade, cracks, cap }
}

// A fern: fronds arching out from a centre, leaflets shrinking toward each tip.
export function fern(x: number, y: number, size: number, R: () => number) {
  let d = ''
  const fronds = 5
  for (let f = 0; f < fronds; f++) {
    const ang = -Math.PI / 2 + (f - (fronds - 1) / 2) * 0.55 + (R() - 0.5) * 0.2
    const len = size * (0.75 + R() * 0.35)
    const ex = x + Math.cos(ang) * len
    const ey = y + Math.sin(ang) * len * 0.75
    const cx = x + Math.cos(ang) * len * 0.5
    const cy = y + Math.sin(ang) * len * 0.75 * 0.5 - len * 0.2
    d += `M${ri(x)} ${ri(y)}Q${ri(cx)} ${ri(cy)} ${ri(ex)} ${ri(ey + len * 0.15)}`
    for (let k = 1; k < 7; k++) {
      const t = k / 7
      const u = 1 - t
      const px = u * u * x + 2 * u * t * cx + t * t * ex
      const py = u * u * y + 2 * u * t * cy + t * t * (ey + len * 0.15)
      const leaf = size * 0.16 * (1 - t * 0.8)
      d += `M${ri(px)} ${ri(py)}l${ri(-leaf * 0.7)} ${ri(leaf * 0.5)}M${ri(px)} ${ri(py)}l${ri(leaf * 0.7)} ${ri(leaf * 0.5)}`
    }
  }
  return d
}

// A larch branch's needles: a soft pad along the branch, ragged strands hanging beneath.
export function branchFoliage(X: number, B: number, b: Branch, R: () => number) {
  const up: Pt[] = []
  const low: Pt[] = []
  const n = 10
  for (let k = 0; k <= n; k++) {
    const t = 0.06 + (0.98 * k) / n
    const [px, py] = branchPoint(X, B, b, Math.min(1.04, t))
    const w = 1 - t * 0.55
    up.push([px, py - (6 + R() * 5) * w])
    const droop = (14 + b.len * 0.09) * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, t * 1.05)))
    low.push([px + b.side * (R() - 0.5) * 8, py + droop * (k % 2 ? 1.05 : 0.55)])
  }
  const [ex, ey] = branchPoint(X, B, b, 1.08)
  return `M${ri(up[0]![0])} ${ri(up[0]![1])}` + up.map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + `L${ri(ex)} ${ri(ey + 4)}` + [...low].reverse().map(([x, y]) => `L${ri(x)} ${ri(y)}`).join('') + 'Z'
}
