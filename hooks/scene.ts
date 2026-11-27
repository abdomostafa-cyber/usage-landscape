// Builds the landscape SVG.
//   session: percent of the 5-hour limit used (0 = sunrise, 100 = night)
//   weekly:  percent of the 7-day limit used (0 = high summer, 100 = dead of winter)
// buildScene draws one moment. buildMovie draws one SVG whose sun, sky, light,
// season colours and creatures animate smoothly through a list of moments, with
// SMIL, so nothing has to be redrawn while it plays.
// Pure functions, no engine calls, so they can be tested on their own.

import { boulder, branchFoliage, branchPath, branchPoint, bridge, fern, fir, fractalRidge, LARCH_BRANCHES, ridgePath, rockFaces, tower, yAt } from './art'
import type { Pt } from './art'

export type SceneInput = { session: number; weekly: number }

type Phase = 'day' | 'dusk' | 'night'
type Band = 'summer' | 'autumn' | 'early' | 'deep' | 'dead'
type SeasonName = 'high summer' | 'late summer' | 'autumn' | 'early winter' | 'deep winter' | 'dead of winter'

export type SceneFacts = { phase: Phase; season: SeasonName; creatures: string[] }

const W = 1600
const H = 1000
const TREE_X = 1370
const TREE_BASE = 905

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
const ri = (n: number) => Math.round(n)

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgbToHex([r, g, b]: [number, number, number]) {
  const p = (x: number) => Math.round(clamp(x, 0, 255)).toString(16).padStart(2, '0')
  return `#${p(r)}${p(g)}${p(b)}`
}
function mix(a: string, b: string, t: number) {
  const A = hexToRgb(a)
  const B = hexToRgb(b)
  const k = clamp(t)
  return rgbToHex([A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k])
}
function desaturate(hex: string, t: number) {
  const [r, g, b] = hexToRgb(hex)
  const l = 0.3 * r + 0.59 * g + 0.11 * b
  return mix(hex, rgbToHex([l * 0.95, l * 0.98, l * 1.06]), t)
}
function keyframes<T>(stops: [number, T][], v: number, blend: (a: T, b: T, t: number) => T): T {
  let prev = stops[0]!
  if (v <= prev[0]) return prev[1]
  for (const stop of stops) {
    if (v <= stop[0]) return blend(prev[1], stop[1], (v - prev[0]) / (stop[0] - prev[0] || 1))
    prev = stop
  }
  return prev[1]
}
const num = (a: number, b: number, t: number) => a + (b - a) * t
const pair = (a: [string, string], b: [string, string], t: number): [string, string] => [mix(a[0], b[0], t), mix(a[1], b[1], t)]

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// ---------- who is out, by season and time of day ----------

function cast(sessionPct: number, weeklyPct: number) {
  const s = clamp(sessionPct / 100)
  const w = clamp(weeklyPct / 100)
  const phase: Phase = sessionPct < 0 || s >= 0.999 || w >= 0.999 ? 'night' : s >= 0.8 ? 'dusk' : 'day'
  const band: Band = w >= 0.95 ? 'dead' : w >= 0.8 ? 'deep' : w >= 0.6 ? 'early' : w >= 0.3 ? 'autumn' : 'summer'
  const season: SeasonName =
    band === 'dead' ? 'dead of winter' : band === 'deep' ? 'deep winter' : band === 'early' ? 'early winter' : band === 'autumn' ? 'autumn' : w < 0.15 ? 'high summer' : 'late summer'
  const c: string[] = []
  const asleep = phase === 'night'
  if (band === 'summer') {
    c.push(asleep ? 'a doe and fawn asleep in the grass' : phase === 'dusk' ? 'a doe and fawn by the lake' : 'a doe and fawn grazing')
    c.push(asleep ? 'a hare asleep' : 'a hare')
    if (phase === 'day') c.push('a hawk soaring', 'songbirds', 'butterflies')
    if (phase === 'dusk') c.push('fireflies', 'an owl waking')
    if (asleep) c.push('an owl and songbirds asleep')
  } else if (band === 'autumn') {
    c.push(asleep ? 'a bull elk resting' : phase === 'dusk' ? 'a bull elk bellowing' : 'a bull elk')
    c.push(asleep ? 'a fox curled up' : 'a fox')
    if (phase === 'day') c.push('crows')
    if (phase === 'dusk') c.push('an owl waking', 'crows settling')
    if (asleep) c.push('an owl asleep')
  } else if (band === 'early') {
    c.push(asleep ? 'two wolves curled in the snow' : phase === 'dusk' ? 'a wolf howling' : 'two wolves on the prowl')
    c.push(asleep ? 'a white hare asleep' : 'a white hare')
    if (phase === 'day') c.push('ravens')
    if (phase === 'dusk') c.push('an owl waking')
  } else if (band === 'deep') {
    c.push('an elk skeleton')
    if (!asleep) c.push(phase === 'dusk' ? 'a gaunt wolf howling' : 'a gaunt wolf', 'ravens picking at bones')
    else c.push('ravens asleep on the bones')
  } else {
    c.push('an elk skeleton', 'a fallen warrior’s cairn', 'nothing alive')
  }
  return { phase, season, band, creatures: c }
}

export function sceneFacts(input: SceneInput): SceneFacts {
  const { phase, season, creatures } = cast(input.session, input.weekly)
  return { phase, season, creatures }
}

export function describeScene(input: SceneInput): string {
  const f = sceneFacts(input)
  const s = input.session
  const time = f.phase === 'night' ? 'night' : f.phase === 'dusk' ? 'dusk' : s < 12 ? 'sunrise' : s < 40 ? 'morning' : s < 60 ? 'midday' : 'afternoon'
  return `A northern valley at ${time} in ${f.season}: ${f.creatures.join(', ')}`
}

// ---------- everything one moment needs ----------

function derive(input: SceneInput) {
  const s = clamp(input.session / 100)
  const w = clamp(input.weekly / 100)
  const c = cast(input.session, input.weekly)
  const isNight = c.phase === 'night'
  const isDusk = c.phase === 'dusk'
  const isDay = c.phase === 'day'
  const deadWinter = w >= 0.999
  const tod = isNight ? 1 : s
  const turn = smooth(0.25, 0.55, w)
  const leaf = 1 - smooth(0.4, 0.78, w)
  const autumn = smooth(0.28, 0.45, w) * (1 - smooth(0.68, 0.82, w))
  const snow = smooth(0.58, 0.88, w)
  const summer = 1 - smooth(0.2, 0.45, w)
  const cold = smooth(0.45, 1, w)
  const wilt = smooth(0.5, 0.95, w)
  const frozen = smooth(0.62, 0.82, w)
  const seasonal = (sum: string, aut: string, win: string) => mix(mix(sum, aut, turn), win, snow)

  const skyStops: [number, [string, string]][] = [
    [0, ['#3a4a82', '#f3a66e']],
    [0.12, ['#5f9ad6', '#d6e8f2']],
    [0.5, ['#3f86d0', '#bfdcf1']],
    [0.8, ['#5585bf', '#f0cf98']],
    [0.93, ['#3c376a', '#ee7648']],
    [0.985, ['#1a1c42', '#55385c']],
    [1, ['#070c22', '#172042']],
  ]
  let [skyTop, skyBottom] = keyframes(skyStops, tod, pair)
  skyTop = desaturate(skyTop, cold * 0.5)
  skyBottom = desaturate(skyBottom, cold * 0.5)
  if (deadWinter) {
    skyTop = '#03050c'
    skyBottom = '#0d1322'
  }
  const darkness = deadWinter ? 0.74 : keyframes<number>([[0, 0.22], [0.1, 0.04], [0.5, 0], [0.8, 0.06], [0.93, 0.26], [1, 0.62]], tod, num)
  const warm = isNight ? 0 : Math.max(1 - smooth(0, 0.12, s), smooth(0.82, 0.95, s)) * 0.18
  const haze = mix(skyBottom, skyTop, 0.25)
  const predawn = input.session < 0
  const sunX = predawn ? 150 : 150 + s * (W - 300)
  const elev = Math.sin(Math.PI * s)
  const sunY = predawn ? 560 : 500 - elev * 400
  const sunColor = mix('#fff4c2', '#ff8040', 1 - smooth(0.05, 0.4, elev))
  const shadowAlpha = isNight ? 0 : 0.34 * smooth(0.03, 0.25, elev) * (1 - cold * 0.3)
  const shadowLen = Math.min(520, 90 / Math.max(elev, 0.16))
  const midCol = mix(seasonal('#2f4a36', '#4b4430', '#8c9aa8'), haze, 0.3)
  const bark = mix('#5d4330', '#4a3e36', cold)
  return {
    s, w, c, isNight, isDusk, isDay, deadWinter, tod, turn, leaf, autumn, snow, summer, cold, wilt, frozen,
    key: `${c.band}-${c.phase}`,
    grassBack: seasonal('#5c8f3a', '#b59544', '#dfe6ec'),
    grassMid: seasonal('#4a8530', '#a8873a', '#e7edf2'),
    grassFront: seasonal('#3c7426', '#8e6f2c', '#eef3f7'),
    grassDark: seasonal('#25521a', '#5e4a1c', '#c3cfda'),
    bladeA: seasonal('#2f6a1e', '#9a7a2c', '#a99a7c'),
    bladeB: seasonal('#5a9a34', '#c7a24a', '#8d7f66'),
    bladeC: seasonal('#7cb34c', '#d9b65c', '#b8ab90'),
    skyTop, skyBottom, darkness, warm, haze, sunX, sunY, elev, sunColor, shadowAlpha, shadowLen,
    starAlpha: deadWinter ? 1 : smooth(0.9, 1, tod),
    auroraAlpha: isNight || tod > 0.95 ? Math.max(smooth(0.3, 0.7, w), deadWinter ? 1 : 0) : 0,
    cloudTop: mix('#ffffff', '#a4acb6', cold),
    cloudBot: mix(mix('#d9dfe8', sunColor, warm * 3), '#7d8590', cold),
    cloudAlpha: (isNight ? 0.14 : 0.85) * (1 - darkness * 0.5),
    raysAlpha: !isNight && elev < 0.55 && cold < 0.8 ? (1 - smooth(0.2, 0.55, elev)) * (1 - cold) : 0,
    farRock: mix(mix('#6e7686', haze, 0.45), '#1b2236', isNight ? 0.4 : 0),
    snowline: num(345, 600, smooth(0.15, 0.85, w)),
    midCol,
    slopePine: mix(seasonal('#1f3a28', '#28392a', '#30403c'), haze, 0.28),
    lineCol: mix(seasonal('#1e3b28', '#2a3b28', '#36463f'), haze, 0.2),
    cliff: mix(mix(midCol, '#6d7078', 0.55), '#000000', 0.1),
    towerCol: mix(midCol, '#0b0f16', 0.45),
    towerLit: (isNight || isDusk) && !deadWinter && w < 0.9 ? 1 : 0,
    mist: isNight ? 0.12 : (1 - smooth(0.04, 0.22, s)) * 0.55 + smooth(0.85, 1, s) * 0.25,
    bark,
    barkDark: mix(bark, '#000000', 0.35),
    boneAlpha: smooth(0.76, 0.84, w),
    cairnAlpha: smooth(0.9, 0.96, w),
    firFar: mix(seasonal('#2a4636', '#34402f', '#a9b8c4'), haze, 0.42),
    firMid: mix(seasonal('#1e3828', '#243524', '#6d7d78'), haze, 0.18),
    firNear: seasonal('#17301f', '#1b2e1e', '#2a3a34'),
    larchBand: mix(mix('#4a7a30', '#d4702a', turn), '#7a6252', smooth(0.66, 0.8, w)),
    trail: seasonal('#a3906e', '#9a8060', '#e4e9ee'),
    fern: mix(mix('#4e8a36', '#b4622a', turn), '#6b5a42', smooth(0.62, 0.78, w)),
    grade: autumn >= snow ? '#ff5a1f' : '#4f78b0',
    gradeAlpha: Math.max(autumn * 0.09, snow * 0.08),
  }
}
type F = ReturnType<typeof derive>

// ---------- values that may change over the frames ----------

// Numbers in a value, with colours read as their three channels, so two values can be compared.
function nums(v: string): number[] {
  const out: number[] = []
  const re = /#([0-9a-f]{6})|-?\d+(?:\.\d+)?/gi
  for (let m = re.exec(v); m; m = re.exec(v)) {
    if (m[1]) {
      const n = parseInt(m[1], 16)
      out.push((n >> 16) & 255, (n >> 8) & 255, n & 255)
    } else out.push(Number(m[0]))
  }
  return out
}
// Whether every frame between a and b sits on the straight line from a to b, near enough to be dropped.
function straight(vals: string[], a: number, b: number): boolean {
  const A = nums(vals[a]!)
  const B = nums(vals[b]!)
  if (A.length !== B.length || vals[a]!.replace(/[-\d.#a-f]/gi, '') !== vals[b]!.replace(/[-\d.#a-f]/gi, '')) {
    for (let j = a + 1; j < b; j++) if (vals[j] !== vals[a] || vals[j] !== vals[b]) return false
    return true
  }
  const small = A.every((v, k) => Math.abs(v) <= 1.5 && Math.abs(B[k]!) <= 1.5)
  const tol = small ? 0.025 : 3
  for (let j = a + 1; j < b; j++) {
    const M = nums(vals[j]!)
    if (M.length !== A.length) return false
    const t = (j - a) / (b - a)
    for (let k = 0; k < A.length; k++) if (Math.abs(M[k]! - (A[k]! + (B[k]! - A[k]!) * t)) > tol) return false
  }
  return true
}

type Dyn = { a: string; m: string }

class Ctx {
  readonly fs: F[]
  readonly dur: number
  // Lite draws the repeated details more sparsely, to keep a movie under the size limit.
  readonly lite: boolean
  constructor(fs: F[], dur: number, lite = false) {
    this.fs = fs
    this.dur = dur
    this.lite = lite
  }
  get first() {
    return this.fs[0]!
  }
  att(attr: string, fn: (f: F) => string | number): Dyn {
    const vals = this.fs.map(f => String(fn(f)))
    const v0 = vals[0]!
    if (vals.every(v => v === v0)) return { a: ` ${attr}="${v0}"`, m: '' }
    return { a: ` ${attr}="${v0}"`, m: `<animate attributeName="${attr}" ${this.keys(vals)} dur="${this.dur}s" fill="freeze"/>` }
  }
  // Keep a keyframe only where the value changes, with keyTimes saying when.
  keys(vals: string[]) {
    const n = vals.length
    const kept: number[] = [0]
    for (let i = 1; i < n - 1; i++) {
      const a = kept[kept.length - 1]!
      if (!straight(vals, a, i + 1)) kept.push(i)
    }
    kept.push(n - 1)
    if (kept.length === n) return `values="${vals.join(';')}"`
    return `values="${kept.map(i => vals[i]).join(';')}" keyTimes="${kept.map(i => Math.round((i / (n - 1)) * 1000) / 1000).join(';')}"`
  }
  move(fn: (f: F) => [number, number], extra = ''): Dyn {
    const vals = this.fs.map(f => fn(f).map(ri).join(' '))
    const v0 = vals[0]!
    const a = ` transform="translate(${v0})${extra}"`
    if (vals.every(v => v === v0)) return { a, m: '' }
    return { a, m: `<animateTransform attributeName="transform" type="translate" ${this.keys(vals)} dur="${this.dur}s" fill="freeze"/>` }
  }
  el(tag: string, attrs: string, dyns: Dyn[], inner = '') {
    return `<${tag} ${attrs}${dyns.map(d => d.a).join('')}>${dyns.map(d => d.m).join('')}${inner}</${tag}>`
  }
  max(fn: (f: F) => number) {
    return Math.max(...this.fs.map(fn))
  }
  fade(fn: (f: F) => number, inner: string) {
    if (!inner || this.max(fn) <= 0.005) return ''
    return this.el('g', '', [this.att('opacity', f => r2(clamp(fn(f))))], inner)
  }
  fill(fn: (f: F) => string) {
    return this.att('fill', fn)
  }
}

// ---------- creature drawings (local space, facing left, feet at y 0) ----------

function eyeMark(x: number, y: number, open: boolean, r = 1.8) {
  return open ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#0c0806"/>` : `<path d="M${x - 3} ${y} q3 2 6 0" stroke="#0c0806" stroke-width="1.4" fill="none"/>`
}

type DeerOpts = { x: number; y: number; scale: number; flip?: boolean; coat: string; antlers?: 0 | 1 | 2; pose: 'stand' | 'graze' | 'lie' | 'bugle'; delay?: number }

function deer(o: DeerOpts) {
  const dark = mix(o.coat, '#1a0f08', 0.4)
  const light = mix(o.coat, '#f3e6cf', 0.55)
  const sx = o.flip ? -o.scale : o.scale
  const lie = o.pose === 'lie'
  const rot = o.pose === 'graze' ? -74 : o.pose === 'bugle' ? 30 : 0
  const antler = o.antlers
    ? `<g transform="translate(-14 -44) scale(${o.antlers === 2 ? 1.7 : 1}) translate(14 44)" fill="none" stroke="#d8c8a4" stroke-width="${o.antlers === 2 ? 2.4 : 3}" stroke-linecap="round"><path d="M-14 -44 C-14 -58 -8 -68 0 -80 M-12 -54 C-18 -58 -22 -62 -26 -70 M-8 -64 C-4 -70 -2 -74 -4 -82 M-2 -76 C4 -80 8 -84 12 -90 M-10 -46 C-4 -56 4 -60 12 -64 M6 -60 C10 -66 12 -70 12 -76"/></g>`
    : ''
  const headShape = `<path d="M-6 6 C-10 -8 -14 -24 -20 -38 L-8 -44 C-2 -30 6 -14 12 0Z" fill="${o.coat}"/><path d="M-20 -38 C-24 -46 -30 -49 -40 -47 C-47 -46 -49 -41 -45 -37 C-37 -33 -26 -32 -10 -36Z" fill="${o.coat}"/><circle cx="-46" cy="-41" r="2.4" fill="#120b08"/><path d="M-12 -42 C-8 -52 -2 -57 3 -55 C1 -48 -3 -43 -8 -40Z" fill="${dark}"/>`
  const body = `<path d="M-38 -62 C-36 -80 0 -82 30 -78 C48 -76 56 -64 50 -50 C46 -42 36 -42 26 -44 C8 -40 -14 -40 -30 -44 C-40 -46 -42 -54 -38 -62Z" fill="${o.coat}"/><path d="M-28 -46 C-10 -41 10 -41 28 -46 C10 -51 -12 -51 -28 -46Z" fill="${light}" opacity="0.8"/><path d="M-30 -74 C-10 -80 20 -80 40 -74 C20 -77 -6 -77 -30 -74Z" fill="${dark}" opacity="0.35"/><ellipse cx="48" cy="-62" rx="6" ry="9" fill="${light}"/><path d="M52 -70 l7 6 l-5 3z" fill="${dark}"/>`
  if (lie) {
    return `<g transform="translate(${o.x} ${o.y}) scale(${sx} ${o.scale})"><g class="breathe"><path d="M-36 -2 C-46 -4 -50 -2 -46 2 L-20 2Z" fill="${dark}"/><g transform="translate(0 38)">${body}</g><g transform="translate(-30 -26) rotate(-8)">${headShape}${eyeMark(-29, -42, false)}${antler}</g></g></g>`
  }
  const head = `${headShape}<path d="M-4 -8 C-8 -18 -12 -28 -16 -36 L-10 -38 C-6 -28 -2 -18 2 -8Z" fill="${light}" opacity="0.5"/>${eyeMark(-29, -42, true)}${antler}`
  const legs = `<g fill="none" stroke-linecap="round"><path d="M30 -48 C33 -30 35 -15 33 0 M-16 -46 C-15 -30 -18 -14 -16 0" stroke="${dark}" stroke-width="4.5"/><path d="M18 -46 C15 -28 20 -14 18 0 M-28 -46 C-30 -30 -29 -14 -30 0" stroke="${mix(o.coat, '#1a0f08', 0.2)}" stroke-width="5"/></g><g fill="#140c08"><rect x="31" y="-3" width="5" height="3"/><rect x="15" y="-3" width="5" height="3"/><rect x="-33" y="-3" width="5" height="3"/><rect x="-19" y="-3" width="5" height="3"/></g>`
  const cls = o.pose === 'graze' ? 'nod' : o.pose === 'bugle' ? '' : 'look'
  return `<g transform="translate(${o.x} ${o.y}) scale(${sx} ${o.scale})">${legs}${body}<g transform="translate(-30 -66) rotate(${rot})"><g class="${cls}" style="animation-delay:-${o.delay ?? 0}s">${head}</g></g></g>`
}

type WolfOpts = { x: number; y: number; scale: number; flip?: boolean; coat: string; pose: 'stand' | 'trot' | 'howl' | 'sleep' | 'sniff'; fox?: boolean; gaunt?: boolean; delay?: number }

function wolf(o: WolfOpts) {
  const dark = mix(o.coat, '#0b0b0d', 0.45)
  const light = o.fox ? '#f4ece0' : mix(o.coat, '#f2f2ee', 0.55)
  const legC = o.fox ? '#2a1a12' : dark
  const sx = o.flip ? -o.scale : o.scale
  const tailTip = o.fox ? `<circle cx="58" cy="-25" r="5" fill="#f4ece0"/>` : ''
  if (o.pose === 'sleep') {
    return `<g transform="translate(${o.x} ${o.y}) scale(${sx} ${o.scale})"><g class="breathe"><ellipse cx="2" cy="-15" rx="36" ry="16" fill="${o.coat}"/><ellipse cx="6" cy="-24" rx="26" ry="7" fill="${dark}" opacity="0.4"/><path d="M34 -10 C30 6 -18 8 -34 -2 C-20 -2 10 0 30 -14Z" fill="${dark}"/>${o.fox ? '<circle cx="-32" cy="-2" r="5" fill="#f4ece0"/>' : ''}<ellipse cx="-26" cy="-14" rx="14" ry="9" fill="${o.coat}"/><path d="M-20 -20 L-18 -30 L-13 -20Z" fill="${dark}"/><path d="M-38 -12 C-42 -11 -42 -8 -38 -8Z" fill="${light}"/>${eyeMark(-27, -15, false)}</g></g>`
  }
  const belly = o.gaunt
    ? `<path d="M-30 -44 C-20 -56 18 -56 34 -48 C42 -44 42 -34 34 -30 C20 -34 -8 -36 -26 -30 C-35 -32 -37 -40 -30 -44Z" fill="${o.coat}"/><path d="M-10 -40 C-6 -46 -2 -46 2 -40 M2 -40 C6 -46 10 -46 14 -40" stroke="${dark}" stroke-width="1.5" fill="none" opacity="0.7"/>`
    : `<path d="M-30 -44 C-20 -56 18 -56 34 -48 C42 -44 42 -34 34 -30 C18 -27 -10 -27 -26 -30 C-35 -32 -37 -40 -30 -44Z" fill="${o.coat}"/><path d="M-24 -31 C-6 -28 16 -28 32 -31 C16 -34 -6 -34 -24 -31Z" fill="${light}" opacity="0.7"/>`
  const rot = o.pose === 'howl' ? 40 : o.pose === 'sniff' ? -38 : 0
  const legs = `<g fill="none" stroke-linecap="round" stroke="${legC}"><path d="M28 -34 C31 -20 33 -10 30 0 M-14 -34 L-14 0" stroke-width="4.5"/><path d="M18 -34 C15 -20 20 -10 18 0 M-24 -34 L-25 0" stroke-width="5"/></g>`
  const tail = `<path d="M34 -46 C48 -46 58 -36 60 -22 C54 -24 46 -30 36 -36Z" fill="${o.fox ? o.coat : dark}"/>${tailTip}`
  const head = `<path d="M4 6 C0 -4 -4 -12 -10 -16 L-12 -27 L-17 -17 C-24 -16 -30 -12 -40 -8 C-38 -4 -30 -3 -22 -2 C-12 0 -4 6 0 10Z" fill="${o.coat}"/><path d="M-6 -15 L-5 -26 L-1 -14Z" fill="${dark}"/><path d="M-38 -6 C-30 -3 -22 -2 -14 -1 C-20 -6 -30 -8 -38 -6Z" fill="${light}"/><circle cx="-40" cy="-8" r="2.2" fill="#0b0806"/>${eyeMark(-21, -11, true, 1.6)}<path d="M-2 -8 C-8 -2 -6 6 2 8 C2 0 2 -4 -2 -8Z" fill="${light}" opacity="0.8"/>`
  return `<g transform="translate(${o.x} ${o.y}) scale(${sx} ${o.scale})"><g class="${o.pose === 'trot' ? 'trot' : ''}" style="animation-delay:-${o.delay ?? 0}s">${legs}${tail}${belly}<g transform="translate(-28 -42) rotate(${rot})"><g class="${o.pose === 'howl' ? 'howl' : 'look'}">${head}</g></g></g></g>`
}

function hare(x: number, y: number, scale: number, fur: string, pose: 'sit' | 'hop' | 'sleep') {
  const dark = mix(fur, '#1a120c', 0.3)
  const light = mix(fur, '#ffffff', 0.5)
  if (pose === 'sleep') {
    return `<g transform="translate(${x} ${y}) scale(${scale})"><g class="breathe"><ellipse cx="0" cy="-16" rx="30" ry="17" fill="${fur}"/><ellipse cx="-24" cy="-20" rx="13" ry="11" fill="${fur}"/><ellipse cx="-6" cy="-30" rx="20" ry="5" fill="${dark}" transform="rotate(-8 -6 -30)"/>${eyeMark(-28, -21, false)}<circle cx="28" cy="-18" r="6" fill="${light}"/></g></g>`
  }
  return `<g transform="translate(${x} ${y}) scale(${scale})"><g class="${pose === 'hop' ? 'hop' : 'look'}"><path d="M-12 -4 C-18 -2 -24 0 -26 0 L-6 0Z" fill="${dark}"/><ellipse cx="2" cy="-22" rx="26" ry="20" fill="${fur}"/><ellipse cx="18" cy="-12" rx="14" ry="11" fill="${fur}"/><ellipse cx="0" cy="-12" rx="18" ry="8" fill="${light}" opacity="0.5"/><circle cx="-20" cy="-42" r="13" fill="${fur}"/><path d="M-22 -52 C-28 -78 -22 -88 -16 -86 C-12 -78 -14 -64 -16 -52Z" fill="${fur}"/><path d="M-14 -52 C-12 -76 -4 -84 1 -80 C2 -72 -4 -60 -9 -50Z" fill="${dark}"/><path d="M-19 -56 C-22 -72 -20 -80 -18 -80 C-16 -74 -16 -64 -16 -56Z" fill="#d9a89a" opacity="0.6"/>${eyeMark(-25, -44, true, 2.2)}<circle cx="-33" cy="-40" r="1.8" fill="#3a2418"/><circle cx="27" cy="-22" r="6" fill="${light}"/></g></g>`
}

function raven(x: number, y: number, scale: number, flip: boolean, awake: boolean) {
  const sx = flip ? -scale : scale
  return `<g transform="translate(${x} ${y}) scale(${sx} ${scale})"><g class="${awake ? 'peck' : 'breathe'}"><path d="M-12 -8 C-8 -19 8 -21 16 -15 L32 -12 L18 -6 C10 -2 -6 -2 -12 -8Z" fill="#14151a"/><path d="M-4 -14 C4 -18 12 -18 18 -14 C10 -12 2 -11 -4 -14Z" fill="#2b3040"/><circle cx="-12" cy="-16" r="6.5" fill="#14151a"/><path d="M-17 -18 L-28 -15 L-17 -12Z" fill="#23242a"/>${awake ? '<circle cx="-13" cy="-17.5" r="1.3" fill="#d9d4c0"/>' : ''}<path d="M-2 -3 L-3 0 M4 -3 L5 0" stroke="#14151a" stroke-width="1.6"/></g></g>`
}

function flyingBird(x: number, y: number, color: string, scale: number, dur: number, delay: number) {
  return `<g transform="translate(${ri(x)} ${ri(y)}) scale(${scale})"><g class="fly" style="animation-duration:${dur}s;animation-delay:-${delay}s"><g class="flap"><path d="M0 0 C-8 -10 -20 -12 -30 -8 C-20 -6 -10 -2 0 0 C10 -2 20 -6 30 -8 C20 -12 8 -10 0 0Z" fill="${color}"/></g><ellipse cx="0" cy="0" rx="7" ry="3" fill="${color}"/></g></g>`
}

function hawk(cx: number, cy: number) {
  return `<g transform="translate(${cx} ${cy})"><g class="soar"><g transform="scale(0.8)"><path d="M0 0 C-20 -6 -40 -4 -60 6 C-46 4 -30 6 -16 8 L0 10 L16 8 C30 6 46 4 60 6 C40 -4 20 -6 0 0Z" fill="#5a3f28"/><path d="M-6 8 L0 24 L6 8Z" fill="#6b4a2e"/><path d="M-40 2 L-58 6 M40 2 L58 6" stroke="#2a1a10" stroke-width="2"/><circle cx="0" cy="-2" r="4" fill="#e8dcc0"/></g></g></g>`
}

function owl(x: number, y: number, awake: boolean) {
  const eyes = awake
    ? `<g class="blink"><circle cx="-9" cy="-30" r="7.5" fill="#ffc93c"/><circle cx="9" cy="-30" r="7.5" fill="#ffc93c"/><circle cx="-9" cy="-30" r="3.4" fill="#1b1209"/><circle cx="9" cy="-30" r="3.4" fill="#1b1209"/></g>`
    : `<path d="M-15 -30 q6 4 12 0 M3 -30 q6 4 12 0" stroke="#2a1c10" stroke-width="2.4" fill="none"/>`
  return `<g transform="translate(${x} ${y})"><g class="${awake ? 'look' : 'breathe'}"><ellipse cx="0" cy="-20" rx="22" ry="30" fill="#6e5236"/><path d="M-20 -14 C-22 4 -10 10 0 10 C10 10 22 4 20 -14 C14 -4 -14 -4 -20 -14Z" fill="#5a4129"/><ellipse cx="0" cy="-12" rx="13" ry="17" fill="#c7a77d"/><path d="M-6 -16 l2 3 l2 -3 M2 -8 l2 3 l2 -3 M-6 -2 l2 3 l2 -3" stroke="#7a5a3c" stroke-width="1.2" fill="none"/><circle cx="-9" cy="-30" r="10" fill="#e4d1b0"/><circle cx="9" cy="-30" r="10" fill="#e4d1b0"/><path d="M-20 -44 l6 -12 l7 9 M20 -44 l-6 -12 l-7 9" fill="#6e5236"/>${eyes}<path d="M-3 -24 l3 7 l3 -7z" fill="#d9952c"/><path d="M-8 10 l2 4 M8 10 l-2 4" stroke="#d9952c" stroke-width="2"/></g></g>`
}

function skeleton(x: number, y: number, scale: number) {
  const bone = '#d8ccb0'
  const shade = '#a89c80'
  let ribs = ''
  for (let i = 0; i < 9; i++) {
    const rx = 70 + i * 13
    const h = 34 - Math.abs(i - 3) * 3
    ribs += `M${rx} -10 C${rx - 12} ${-h - 8} ${rx + 18} ${-h - 14} ${rx + 16} -8`
  }
  let spine = ''
  for (let i = 0; i < 16; i++) spine += `<ellipse cx="${56 + i * 11}" cy="${r1(-8 - Math.sin(i / 3) * 2)}" rx="5" ry="3.6" fill="${bone}"/>`
  const skull = `<g transform="translate(18 -4) rotate(-14)"><path d="M0 0 C-6 -14 4 -24 20 -24 C32 -24 44 -18 46 -8 C42 -2 32 2 20 0 C12 0 4 4 0 0Z" fill="${bone}"/><ellipse cx="26" cy="-14" rx="5" ry="4" fill="#2b241c"/><path d="M0 -4 L-6 -2 L-2 2Z" fill="${shade}"/><path d="M4 -6 l3 4 M9 -6 l3 4" stroke="${shade}" stroke-width="1.4"/><path d="M34 -22 C40 -44 56 -58 76 -70 M46 -40 C50 -54 48 -66 42 -78 M60 -56 C70 -60 78 -68 82 -84 M28 -22 C24 -46 30 -62 44 -82 M30 -44 C20 -54 12 -58 2 -60" fill="none" stroke="${bone}" stroke-width="4" stroke-linecap="round"/></g>`
  const legs = `<g stroke="${bone}" stroke-width="4" stroke-linecap="round"><path d="M200 -4 L250 -14 M210 2 L262 6 M120 4 L160 10 M100 0 L84 18"/><circle cx="250" cy="-14" r="4" fill="${bone}"/><circle cx="262" cy="6" r="4" fill="${bone}"/></g>`
  return `<g transform="translate(${x} ${y}) scale(${scale})"><ellipse cx="140" cy="0" rx="170" ry="22" fill="#3b2f22" opacity="0.55"/><ellipse cx="120" cy="-2" rx="110" ry="12" fill="#2a2119" opacity="0.4"/>${legs}${spine}<path d="${ribs}" stroke="${bone}" stroke-width="3.6" fill="none" stroke-linecap="round"/>${skull}</g>`
}

function cairn(x: number, y: number) {
  const stone = '#7c7f86'
  return `<g transform="translate(${x} ${y}) scale(1.45)"><ellipse cx="10" cy="2" rx="60" ry="7" fill="#000000" opacity="0.2"/><ellipse cx="0" cy="-12" rx="36" ry="15" fill="${stone}"/><ellipse cx="-8" cy="-6" rx="26" ry="8" fill="#5c5f66"/><ellipse cx="4" cy="-32" rx="26" ry="12" fill="${mix(stone, '#ffffff', 0.08)}"/><ellipse cx="-2" cy="-49" rx="18" ry="9" fill="${stone}"/><ellipse cx="2" cy="-61" rx="11" ry="7" fill="${mix(stone, '#ffffff', 0.12)}"/><g transform="translate(52 0) rotate(6)"><path d="M-3 0 L-3 -86 L0 -94 L3 -86 L3 0Z" fill="#aab3bd"/><path d="M0 -92 L0 0" stroke="#7d8792" stroke-width="1"/><rect x="-13" y="-90" width="26" height="5" rx="2" fill="#3b3631"/><rect x="-2.5" y="-108" width="5" height="18" fill="#4a3324"/><circle cx="0" cy="-110" r="4.5" fill="#3b3631"/><g class="banner"><path d="M2 -104 C14 -100 22 -106 34 -100 C28 -96 30 -90 36 -86 C24 -88 14 -84 2 -92Z" fill="#7a1f1f"/></g></g></g>`
}
const CAIRN_SNOW = `<g transform="scale(1.45)" fill="#eef3f8"><ellipse cx="2" cy="-63" rx="9" ry="3"/><ellipse cx="-2" cy="-53" rx="14" ry="3"/><ellipse cx="4" cy="-38" rx="20" ry="3"/><ellipse cx="0" cy="-20" rx="28" ry="4"/></g>`

const GLYPH = 'M-12 -126 C-24 -106 -4 -88 -16 -66 C-26 -46 -2 -30 -10 -12 M8 -130 L8 -96 M8 -118 L18 -126 M8 -108 L18 -116 M14 -84 L14 -50 M14 -84 L22 -74 L14 -66 M-2 -40 L10 -28 M10 -40 L-2 -28 M18 -30 L18 -10 M18 -20 L26 -26'

function pineD(x: number, base: number, h: number, tiers: number, R: () => number) {
  let d = ''
  let sn = ''
  for (let i = 0; i < tiers; i++) {
    const top = base - h + (i * h) / (tiers + 1) - 2
    const bot = base - h + ((i + 1.7) * h) / (tiers + 1)
    const wdt = h * 0.12 + (i * h * 0.3) / tiers
    const j = (R() - 0.5) * wdt * 0.2
    d += `M${ri(x)} ${ri(top)}L${ri(x + wdt + j)} ${ri(bot)}L${ri(x + wdt * 0.4)} ${ri(bot - 3)}L${ri(x)} ${ri(bot + 1)}L${ri(x - wdt * 0.4)} ${ri(bot - 3)}L${ri(x - wdt - j)} ${ri(bot)}Z`
    sn += `M${ri(x)} ${ri(top)}L${ri(x + wdt * 0.62)} ${ri(top + (bot - top) * 0.58)}L${ri(x)} ${ri(top + (bot - top) * 0.48)}L${ri(x - wdt * 0.62)} ${ri(top + (bot - top) * 0.58)}Z`
  }
  d += `M${ri(x - Math.max(1, h * 0.02))} ${ri(base - h * 0.18)}h${ri(Math.max(2, h * 0.04))}V${base}h${-ri(Math.max(2, h * 0.04))}Z`
  return { d, sn }
}

const STYLE = `<style>
.fly{animation:fly 52s linear infinite}
.flap{animation:flap 1.3s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
.flutter{animation:flutter 9s ease-in-out infinite alternate}
.hop{animation:hop 4s ease-in-out infinite}
.glow{animation:glow 5s ease-in-out infinite}
.tw1{animation:twinkle 7s ease-in-out infinite}
.tw2{animation:twinkle 9s ease-in-out infinite -3s}
.tw3{animation:twinkle 11s ease-in-out infinite -6s}
.fall{animation:fall 28s linear infinite}
.leaffall{animation:fall 38s linear infinite}
.sway{animation:sway 9s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
.wind{animation:wind 7s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}
.blink{animation:blink 6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
.breathe{animation:breathe 5s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.drift{animation:drift 14s ease-in-out infinite alternate}
.nod{animation:nod 7s ease-in-out infinite alternate;transform-origin:0 0}
.look{animation:look 11s ease-in-out infinite;transform-origin:0 0}
.howl{animation:howlk 6s ease-in-out infinite alternate;transform-origin:0 0}
.trot{animation:trot 1.6s ease-in-out infinite}
.peck{animation:peck 5s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.soar{animation:soar 48s ease-in-out infinite}
.aurora{animation:aurora 24s ease-in-out infinite alternate}
.shimmer{animation:shimmer 6s ease-in-out infinite alternate}
.fallwater{animation:water 3s linear infinite}
.rays{animation:rays 10s ease-in-out infinite alternate}
.runeglow{animation:rune 6s ease-in-out infinite}
.banner{animation:banner 5s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:0 50%}
.ember{animation:glow 7s ease-in-out infinite}
@keyframes fly{from{transform:translateX(-1900px)}to{transform:translateX(300px)}}
@keyframes flap{from{transform:scaleY(1)}to{transform:scaleY(-0.5)}}
@keyframes flutter{0%{transform:translate(0,0)}50%{transform:translate(60px,-40px)}100%{transform:translate(120px,10px)}}
@keyframes hop{0%,65%,100%{transform:translateY(0)}78%{transform:translateY(-24px)}}
@keyframes glow{0%,100%{opacity:.15}50%{opacity:.95}}
@keyframes twinkle{0%,100%{opacity:.95}50%{opacity:.45}}
@keyframes fall{from{transform:translateY(-1000px)}to{transform:translateY(0)}}
@keyframes sway{from{transform:rotate(-0.5deg)}to{transform:rotate(0.5deg)}}
@keyframes wind{from{transform:skewX(-3deg)}to{transform:skewX(3deg)}}
@keyframes blink{0%,92%,100%{transform:scaleY(1)}96%{transform:scaleY(0.1)}}
@keyframes breathe{0%,100%{transform:scaleY(1)}50%{transform:scaleY(1.04)}}
@keyframes drift{from{transform:translate(0,0)}to{transform:translate(36px,-20px)}}
@keyframes nod{from{transform:rotate(-4deg)}to{transform:rotate(7deg)}}
@keyframes look{0%,40%,100%{transform:rotate(0deg)}50%,85%{transform:rotate(-8deg)}}
@keyframes howlk{from{transform:rotate(0deg)}to{transform:rotate(8deg)}}
@keyframes trot{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes peck{0%,70%,100%{transform:rotate(0deg)}80%{transform:rotate(-25deg)}}
@keyframes soar{0%,100%{transform:translate(0,0) rotate(0deg)}25%{transform:translate(160px,-30px) rotate(6deg)}50%{transform:translate(300px,10px) rotate(0deg)}75%{transform:translate(140px,40px) rotate(-6deg)}}
@keyframes aurora{from{transform:translateX(-40px) scaleY(1)}to{transform:translateX(40px) scaleY(1.12)}}
@keyframes shimmer{from{opacity:.25}to{opacity:.7}}
@keyframes water{from{stroke-dashoffset:0}to{stroke-dashoffset:-60}}
@keyframes rays{from{opacity:.5}to{opacity:1}}
@keyframes rune{0%,100%{opacity:.35}50%{opacity:1}}
@keyframes banner{from{transform:skewY(-6deg) scaleX(1)}to{transform:skewY(6deg) scaleX(0.9)}}
@media (max-aspect-ratio: 1/1){.tree{transform:translateX(-420px)}.critter{transform:translateX(300px)}}
</style>`

// ---------- the scene ----------

export function buildScene(input: SceneInput): string {
  return render(new Ctx([derive(input)], 1))
}

export function buildMovie(frames: SceneInput[], seconds: number, lite = true): string {
  return render(new Ctx(frames.map(derive), seconds, lite))
}

function render(x: Ctx): string {
  const out: string[] = []
  const push = (s: string) => {
    if (s) out.push(s)
  }
  const R = rng(7)

  const shadow = (sx: number, sy: number, width: number, hgt: number) => {
    if (x.max(f => f.shadowAlpha) <= 0) return ''
    const len = (f: F) => f.shadowLen * hgt
    const dir = (f: F) => (f.sunX < sx ? 1 : -1)
    return x.el('ellipse', `cy="${ri(sy)}" ry="${ri(Math.max(5, width * 0.1))}" fill="#0b1408"`, [
      x.att('cx', f => ri(sx + dir(f) * len(f) * 0.5)),
      x.att('rx', f => ri(width * 0.5 + len(f) * 0.5)),
      x.att('opacity', f => r2(f.shadowAlpha)),
    ])
  }

  push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice">`)
  push(STYLE)
  const stop = (offset: string, color: (f: F) => string, opacity?: (f: F) => number) =>
    x.el('stop', `offset="${offset}"`, [x.att('stop-color', color), ...(opacity ? [x.att('stop-opacity', f => r2(opacity(f)))] : [])])
  push('<defs>')
  push(`<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stop('0', f => f.skyTop)}${stop('0.62', f => f.skyBottom)}</linearGradient>`)
  push(`<radialGradient id="sunglow">${stop('0', f => f.sunColor, () => 0.8)}${stop('0.4', f => f.sunColor, () => 0.25)}${stop('1', f => f.sunColor, () => 0)}</radialGradient>`)
  push(`<radialGradient id="moonglow"><stop offset="0" stop-color="#dfe8ff" stop-opacity="0.4"/><stop offset="1" stop-color="#dfe8ff" stop-opacity="0"/></radialGradient>`)
  push(`<radialGradient id="ffglow"><stop offset="0" stop-color="#f6ff9a" stop-opacity="1"/><stop offset="1" stop-color="#f6ff9a" stop-opacity="0"/></radialGradient>`)
  push(`<radialGradient id="window"><stop offset="0" stop-color="#ffcf6a" stop-opacity="0.9"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>`)
  push(`<radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.45"/></radialGradient>`)
  push(`<linearGradient id="farlit" x1="0" y1="0" x2="1" y2="0">${stop('0', () => '#ffffff', f => (f.sunX < 800 ? 0.16 : 0))}${stop('1', () => '#ffffff', f => (f.sunX < 800 ? 0 : 0.16))}</linearGradient>`)
  push(`<linearGradient id="dark" x1="0" y1="0" x2="0" y2="1">${stop('0', () => '#050818', f => f.darkness * 0.25)}${stop('0.5', () => '#050818', f => f.darkness)}${stop('1', () => '#050818', f => f.darkness)}</linearGradient>`)
  push(`<linearGradient id="lake" x1="0" y1="0" x2="0" y2="1">${stop('0', f => mix(f.skyBottom, '#1d3a4a', 0.35))}${stop('1', f => mix(f.skyTop, '#0f2230', 0.5))}</linearGradient>`)
  push(`<linearGradient id="ice" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfeaf2"/><stop offset="1" stop-color="#a9c0d0"/></linearGradient>`)
  push(`<linearGradient id="aur1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5cff" stop-opacity="0"/><stop offset="0.4" stop-color="#58f0b0" stop-opacity="0.55"/><stop offset="1" stop-color="#2bd38a" stop-opacity="0"/></linearGradient>`)
  push(`<linearGradient id="ray" x1="0" y1="0" x2="1" y2="0">${stop('0', f => f.sunColor, () => 0.22)}${stop('1', f => f.sunColor, () => 0)}</linearGradient>`)
  push(`<linearGradient id="hazeg" gradientUnits="userSpaceOnUse" x1="0" y1="300" x2="0" y2="720">${stop('0', f => f.haze, () => 0)}${stop('1', f => f.haze, () => 0.55)}</linearGradient>`)
  push('</defs>')

  // sky, stars, aurora
  push(`<rect width="${W}" height="${H}" fill="url(#sky)"/>`)
  {
    const sets = ['', '', '']
    for (let i = 0; i < (x.lite ? 30 : 110); i++) sets[i % 3] += `<circle cx="${ri(R() * W)}" cy="${ri(R() * 520)}" r="${r1(0.7 + R() * 1.7)}"/>`
    push(x.fade(f => f.starAlpha, `<g fill="#f3f5ff"><g class="tw1">${sets[0]}</g><g class="tw2">${sets[1]}</g><g class="tw3">${sets[2]}</g></g>`))
  }
  push(
    x.fade(
      f => f.auroraAlpha * 0.9,
      `<g class="aurora"><path d="M-100 80 C200 40 400 200 700 120 S1200 40 1700 140 L1700 360 C1300 260 1000 380 700 300 S200 260 -100 320Z" fill="url(#aur1)"/><path d="M-100 160 C300 120 600 260 900 190 S1400 130 1700 220 L1700 380 C1300 330 1000 420 800 360 S300 340 -100 380Z" fill="url(#aur1)" opacity="0.6"/></g>`,
    ),
  )

  // sun and moon, behind the mountains
  push(
    x.fade(
      f => (f.isNight ? 0 : 1),
      x.el('circle', 'r="230" fill="url(#sunglow)"', [x.att('cx', f => ri(f.sunX)), x.att('cy', f => ri(f.sunY))]) +
        x.el('circle', 'r="48"', [x.att('cx', f => ri(f.sunX)), x.att('cy', f => ri(f.sunY)), x.fill(f => f.sunColor)]),
    ),
  )
  push(x.fade(f => (f.isNight ? 1 : 0), `<circle cx="1150" cy="170" r="150" fill="url(#moonglow)"/><path d="M1150 128 A42 42 0 1 0 1150 212 A32 42 0 1 1 1150 128 Z" fill="#e9edf7"/>`))

  // clouds
  {
    let clouds = ''
    for (const [cx, cy, sc] of [[300, 170, 1.1], [760, 110, 0.85], [1240, 200, 1.25], [1520, 120, 0.7]] as const) {
      const inner =
        x.el('g', '', [x.fill(f => f.cloudBot)], `<ellipse cx="0" cy="4" rx="110" ry="22"/><ellipse cx="0" cy="8" rx="100" ry="12" opacity="0.7"/>`) +
        x.el('g', '', [x.fill(f => f.cloudTop)], `<ellipse cx="-50" cy="-10" rx="52" ry="30"/><ellipse cx="20" cy="-22" rx="60" ry="38"/><ellipse cx="70" cy="-4" rx="42" ry="24"/>`)
      clouds += x.el('g', '', [x.move(f => [cx, cy + f.cold * 50])], `<g transform="scale(${sc})"><g class="drift">${inner}</g></g>`)
    }
    push(x.el('g', '', [x.att('opacity', f => r2(f.cloudAlpha))], clouds))
  }

  // sun rays at dawn and sunset, one set for each direction
  for (const dir of [1, -1]) {
    let rays = ''
    for (const [a, spread] of [[0.1, 60], [0.28, 40], [0.45, 70]] as const) rays += `<path d="M0 0 L1400 ${ri(1400 * a - spread)} L1400 ${ri(1400 * a + spread)}Z" fill="url(#ray)"/>`
    const flip = dir < 0 ? '<g transform="scale(-1 1)">' : '<g>'
    push(x.fade(f => ((f.sunX < 800 ? 1 : -1) === dir ? r2(f.raysAlpha) : 0), x.el('g', '', [x.move(f => [f.sunX, f.sunY])], `${flip}<g class="rays">${rays}</g></g>`)))
  }

  // far peaks, the main range and the forested foothills, each hazier with distance
  const peaksR = fractalRidge([[0, 430], [150, 380], [300, 300], [420, 340], [560, 250], [700, 290], [860, 210], [1000, 270], [1120, 230], [1260, 300], [1400, 260], [1520, 330], [1600, 320]], 3, 0.18, 3)
  const mainR = fractalRidge([[0, 540], [120, 500], [220, 450], [330, 390], [420, 430], [520, 350], [610, 395], [700, 320], [800, 380], [900, 340], [1000, 280], [1100, 350], [1200, 320], [1300, 400], [1400, 450], [1500, 490], [1600, 510]], x.lite ? 3 : 4, 0.2, 11)
  const footR = fractalRidge([[0, 600], [120, 555], [230, 520], [330, 540], [430, 568], [520, 580], [600, 620], [760, 650], [900, 625], [1050, 590], [1180, 560], [1300, 575], [1450, 540], [1600, 560]], 3, 0.1, 23)

  const mountain = (id: string, pts: Pt[], base: number, rock: (f: F) => string, snowline: (f: F) => number, depth: [number, number], seed: number) => {
    const Rm = rng(seed)
    const body = ridgePath(pts, base, W)
    const jitter: number[] = []
    for (let i = 0; i <= W / 25; i++) jitter.push((Rm() - 0.5) * 46)
    // one ragged snow line, drawn once and slid up or down as the season changes
    let snowD = `M0 -700L${W} -700`
    for (let i = W / 25; i >= 0; i--) snowD += `L${i * 25} ${ri(Math.sin(i * 0.9) * 14 + jitter[i]!)}`
    snowD += 'Z'
    void depth
    const faces = rockFaces(pts, base, seed + 1)
    const face = (d: string, facesLeft: boolean) =>
      x.el('path', `d="${d}"`, [
        x.fill(f => ((f.sunX < 800) === facesLeft && !f.isNight ? '#fff4dc' : '#0a1222')),
        x.att('opacity', f => (f.isNight ? (facesLeft ? 0.2 : 0.32) : (f.sunX < 800) === facesLeft ? 0.13 : 0.34)),
      ])
    let inner = x.el('rect', `width="${W}" height="${base}"`, [x.fill(rock)])
    inner += x.el('path', `d="${snowD}"`, [x.move(f => [0, snowline(f)]), x.fill(f => mix('#f4f7fb', f.haze, 0.2)), x.att('opacity', f => (f.isNight ? 0.6 : 0.96))])
    inner += face(faces.left, true) + face(faces.right, false)
    inner += `<path d="${faces.gullies}" stroke="#0a1222" stroke-width="1.8" fill="none" opacity="0.3"/>`
    inner += `<rect width="${W}" height="${base}" fill="url(#farlit)"/>`
    return `<clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`
  }
  push(mountain('peaks', peaksR, 700, f => mix(f.farRock, f.haze, 0.45), f => num(360, 560, smooth(0.1, 0.85, f.w)), [40, 140], 31))
  push(`<rect y="300" width="${W}" height="420" fill="url(#hazeg)"/>`)
  push(mountain('range', mainR, 720, f => f.farRock, f => f.snowline, [70, 220], 41))
  push(x.fade(f => 0.25 + f.mist * 0.5, `<g class="drift"><ellipse cx="420" cy="610" rx="520" ry="34" fill="#ffffff" opacity="0.5"/><ellipse cx="1180" cy="590" rx="460" ry="28" fill="#ffffff" opacity="0.45"/></g>`))

  // foothills under a far fir forest, with larches among them that turn in autumn
  push(x.el('path', `d="${ridgePath(footR, 760, W)}"`, [x.fill(f => f.midCol)]))
  {
    const Rp = rng(51)
    let firs = ''
    let larches = ''
    const n = x.lite ? 22 : 56
    for (let i = 0; i < n; i++) {
      const px = Rp() * W
      const top = yAt(footR, px)
      const by = top + 18 + Rp() * Math.max(10, 745 - top - 18)
      const h = 26 + ((by - 520) / 230) * 40 + Rp() * 18
      const t = fir(px, by, h, 5, Rp)
      if (i % 4 === 0) larches += t.outline
      else firs += t.outline
    }
    // distant firs whiten with the season rather than carrying snow of their own
    push(x.el('path', `d="${firs}"`, [x.fill(f => f.firFar)]))
    push(x.el('path', `d="${larches}"`, [x.fill(f => mix(mix(f.larchBand, f.haze, 0.35), '#c9d3dc', f.snow * 0.6))]))
  }

  // the gorge: a waterfall down the cliff, an arched stone bridge across it
  const fx = 470
  const ft = ri(yAt(footR, fx) + 26)
  // a rocky outcrop that grows out of the hillside, split by the falls
  const outcrop = `M${fx - 130} 718C${fx - 112} 700 ${fx - 96} ${ft + 40} ${fx - 70} ${ft + 18}L${fx - 52} ${ft + 4}L${fx - 36} ${ft + 8}L${fx - 22} ${ft - 6}L${fx - 8} ${ft}L${fx + 10} ${ft - 2}L${fx + 26} ${ft - 10}L${fx + 44} ${ft + 6}L${fx + 66} ${ft + 2}C${fx + 92} ${ft + 30} ${fx + 108} 700 ${fx + 136} 718Z`
  push(x.el('path', `d="${outcrop}"`, [x.fill(f => f.cliff)]))
  push(x.el('path', `d="M${fx - 70} ${ft + 18}L${fx - 52} ${ft + 4}L${fx - 36} ${ft + 8}L${fx - 22} ${ft - 6}L${fx - 8} ${ft}L${fx - 12} 718L${fx - 130} 718C${fx - 112} 700 ${fx - 96} ${ft + 40} ${fx - 70} ${ft + 18}Z"`, [x.fill(f => (f.sunX < 800 && !f.isNight ? '#fff4dc' : '#0a1222')), x.att('opacity', f => (f.sunX < 800 ? 0.12 : 0.3))]))
  push(x.el('path', `d="M${fx + 10} ${ft - 2}L${fx + 26} ${ft - 10}L${fx + 44} ${ft + 6}L${fx + 66} ${ft + 2}C${fx + 92} ${ft + 30} ${fx + 108} 700 ${fx + 136} 718L${fx + 12} 718Z"`, [x.fill(f => (f.sunX >= 800 && !f.isNight ? '#fff4dc' : '#0a1222')), x.att('opacity', f => (f.sunX >= 800 ? 0.12 : 0.3))]))
  push(`<path d="M${fx - 52} ${ft + 6}q-6 30 -20 60M${fx - 90} ${ft + 50}q10 20 4 50M${fx + 44} ${ft + 8}q8 34 22 62M${fx + 84} ${ft + 40}q-6 26 4 54" stroke="#0a1222" stroke-width="2" opacity="0.3" fill="none"/>`)
  push(x.el('path', `d="M${fx - 130} 718C${fx - 120} 708 ${fx - 112} 700 ${fx - 100} 698L${fx - 80} 716ZM${fx + 136} 718C${fx + 124} 706 ${fx + 112} 700 ${fx + 102} 700L${fx + 84} 716Z"`, [x.fill(f => f.firMid)]))
  push(x.fade(f => 1 - smooth(0.4, 0.7, f.snow), `<path d="M${fx - 9} ${ft} L${fx + 11} ${ft} L${fx + 15} 714 L${fx - 13} 714Z" fill="#cfe3ee"/><path class="fallwater" d="M${fx - 5} ${ft} L${fx - 6} 714 M${fx + 3} ${ft} L${fx + 6} 714 M${fx - 1} ${ft} L${fx} 714" stroke="#ffffff" stroke-width="3" stroke-dasharray="14 16" opacity="0.85"/><ellipse class="shimmer" cx="${fx}" cy="716" rx="34" ry="7" fill="#ffffff"/>`))
  push(x.fade(f => smooth(0.4, 0.7, f.snow), `<path d="M${fx - 11} ${ft} L${fx + 13} ${ft} L${fx + 7} 680 L${fx + 3} 714 L${fx - 2} 690 L${fx - 6} 712 L${fx - 13} 670Z" fill="#d6eaf5"/><path d="M${fx - 4} ${ft + 10} L${fx - 2} 700" stroke="#ffffff" stroke-width="2" opacity="0.8"/>`))
  {
    // one stone arch over the top of the falls, from cliff to cliff
    const b = bridge(96, 1)
    const stone = (f: F) => mix('#8e8a83', f.haze, 0.2)
    push(`<g transform="translate(${fx - 48} ${ft - 12})">` + x.el('path', `d="${b.d}" fill-rule="evenodd"`, [x.fill(stone)]) + x.el('path', `d="${b.parapet}"`, [x.fill(f => mix(stone(f), '#000000', 0.12))]) + `<path d="${b.stones}M0 12H14M82 12H96" stroke="#3a3833" stroke-width="1.2" opacity="0.5" fill="none"/>` + x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<path d="M-4 -7Q48 -11 100 -7L100 -4L-4 -4Z" fill="#f2f6fa"/>`) + `</g>`)
  }

  // the round watchtower on the foothill
  {
    const tw = tower()
    const ty = ri(yAt(footR, 230) + 10)
    const stone = (f: F) => mix('#8b877f', f.haze, 0.28)
    push(
      `<g transform="translate(230 ${ty})">` +
        x.el('path', `d="${tw.body}"`, [x.fill(stone)]) +
        x.el('path', `d="M0 0L0 -128L6 -132L12 -116L20 -122L30 -104L30 0Q15 4 0 3Z"`, [x.att('opacity', f => (f.sunX < 800 ? 0.35 : 0.08))], '') .replace('<path ', '<path fill="#05080e" ') +
        x.el('path', `d="M-30 0L-30 -110L-24 -118L-16 -112L-10 -126L-2 -120L0 -128L0 3Q-15 4 -30 0Z"`, [x.att('opacity', f => (f.sunX < 800 ? 0.06 : 0.32))], '').replace('<path ', '<path fill="#05080e" ') +
        `<path d="${tw.courses}" stroke="#2c2a26" stroke-width="1" opacity="0.28" fill="none"/><path d="${tw.joints}" stroke="#2c2a26" stroke-width="0.8" opacity="0.14" fill="none"/><path d="M-5 -78h7v16h-7Z M8 -40h5v12h-5Z" fill="#0b0d12"/>` +
        x.fade(f => f.towerLit, `<circle class="ember" cx="-1" cy="-70" r="20" fill="url(#window)"/><path d="M-5 -78h7v16h-7Z" fill="#ffc35a"/>`) +
        `<path d="M-22 -112L-22 -150" stroke="#3b3631" stroke-width="2"/><g transform="translate(-22 -150)"><g class="banner"><path d="M0 0C10 3 18 -2 30 4C24 8 26 14 31 20C20 17 10 22 0 16Z" fill="#7a1f1f"/></g></g>` +
        x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<path d="M-30 -108L-24 -116L-16 -110L-10 -124L-2 -118L6 -130L12 -114L20 -120L30 -102L30 -98Q0 -112 -30 -104Z" fill="#f2f6fa"/>`) +
        `</g>`,
    )
  }

  // a nearer band of firs along the far shore
  {
    const Rt = rng(41)
    let firs = ''
    let larches = ''
    let snowy = ''
    const n = x.lite ? 9 : 22
    for (let i = 0; i < n; i++) {
      const px = 560 + Rt() * 700
      const h = 52 + Rt() * 60
      const t = fir(px, 744, h, 8, Rt)
      if (i % 3 === 0) larches += t.outline
      else firs += t.outline
      snowy += t.snow
    }
    push(x.el('path', `d="${firs}"`, [x.fill(f => f.firMid)]))
    push(x.el('path', `d="${larches}"`, [x.fill(f => mix(f.larchBand, f.haze, 0.15))]))
    push(x.fade(f => (f.snow > 0.15 ? f.snow * 0.9 : 0), `<path d="${snowy}" stroke="#eef3f8" stroke-width="2" fill="none"/>`))
  }

  // back meadow and the lake
  push(x.el('path', 'd="M0 740 C300 722 600 760 900 748 S1400 722 1600 742 V1000 H0Z"', [x.fill(f => f.grassBack)]))
  {
    const lake = 'M360 724 C500 708 900 704 1180 718 C1150 745 900 758 640 756 C480 754 380 742 360 724Z'
    push(`<path d="${lake}" fill="url(#lake)"/>`)
    push(x.fade(f => f.frozen, `<path d="${lake}" fill="url(#ice)"/>`))
    push(x.fade(f => (f.frozen > 0.5 ? f.frozen * 0.7 : 0), `<path d="M520 730 l40 8 l30 -4 M700 728 l20 14 l44 4 M880 722 l-10 16 l30 10 M1000 728 l36 6" stroke="#ffffff" stroke-width="1.5" fill="none"/>`))
    push(
      x.fade(
        f => (!f.isNight && f.sunX > 380 && f.sunX < 1170 ? 0.5 * (1 - f.frozen) : 0),
        `<g class="shimmer">${x.el('ellipse', 'cy="732" ry="12"', [x.att('cx', f => ri(f.sunX)), x.att('rx', f => ri(18 + 40 * (1 - f.elev))), x.fill(f => f.sunColor)])}</g>`,
      ),
    )
    push(x.fade(f => (f.isNight ? 0.35 * (1 - f.frozen) : 0), `<ellipse class="shimmer" cx="1150" cy="736" rx="10" ry="12" fill="#e9edf7"/>`))
    push(x.fade(f => (1 - f.frozen) * 0.35, `<g stroke="#ffffff" stroke-width="1.5" class="shimmer"><path d="M460 728 h40 M620 742 h60 M820 718 h50 M980 736 h40 M720 730 h30"/></g>`))
    push(x.fade(f => f.mist, `<g class="drift"><ellipse cx="700" cy="722" rx="480" ry="18" fill="#ffffff"/><ellipse cx="980" cy="734" rx="300" ry="12" fill="#ffffff"/></g>`))
  }

  // mid meadow with ground texture
  push(x.el('path', 'd="M0 820 C260 800 520 840 800 830 S1300 800 1600 822 V1000 H0Z"', [x.fill(f => f.grassMid)]))
  {
    const Rg = rng(57)
    let specks = ''
    for (let i = 0; i < (x.lite ? 50 : 120); i++) specks += `M${ri(Rg() * W)} ${ri(760 + Rg() * 230)}h${ri(3 + Rg() * 6)}`
    push(x.el('path', `d="${specks}" stroke-width="2" opacity="0.4"`, [x.att('stroke', f => mix(f.grassMid, '#000000', 0.2))]))
  }

  // a trail down to the water
  push(x.el('path', 'd="M600 1000C660 950 560 905 520 865S470 790 462 748L476 748C492 790 560 850 630 890S880 960 930 1000Z"', [x.fill(f => f.trail)]))
  {
    const Rr = rng(61)
    let pebbles = ''
    for (let i = 0; i < (x.lite ? 14 : 30); i++) {
      const t = Rr()
      const px = 470 + t * t * 260 + (Rr() - 0.5) * 70 * t
      const py = 752 + t * 240
      pebbles += `<ellipse cx="${ri(px)}" cy="${ri(py)}" rx="${r1(1.5 + t * 4)}" ry="${r1(1 + t * 2.4)}"/>`
    }
    push(`<g fill="#5f5648" opacity="0.5">${pebbles}</g>`)
  }

  // tall firs standing behind the larch
  {
    const Rn = rng(77)
    let outline = ''
    let lit = ''
    let snowy = ''
    for (const [px, by, h] of [[945, 818, 190], [1010, 812, 250], [1075, 806, 330], [1140, 815, 270], [1205, 808, 300]] as const) {
      const t = fir(px, by, h, x.lite ? 11 : 15, Rn)
      outline += t.outline
      lit += t.leftHalf
      snowy += t.snow
    }
    push(x.el('path', `d="${outline}"`, [x.fill(f => mix(f.firNear, f.haze, 0.12))]))
    push(x.el('path', `d="${lit}"`, [x.fill(f => (f.sunX < 800 ? '#d8e8b0' : '#000000')), x.att('opacity', f => (f.isNight ? 0 : f.sunX < 800 ? 0.1 : 0.15))]))
    push(x.fade(f => (f.snow > 0.15 ? f.snow : 0), `<path d="${snowy}" stroke="#f1f5f9" stroke-width="2.6" fill="none" stroke-linecap="round"/>`))
  }

  // boulders with moss in summer and snow in winter
  {
    const Rb = rng(19)
    for (const [bx, by, r] of [[150, 872, 34], [985, 892, 24], [1190, 950, 40], [700, 970, 28], [430, 935, 20]] as const) {
      const b = boulder(r, Rb)
      push(
        `<g transform="translate(${bx} ${by})"><path d="${b.outline}" fill="#6c6f75"/><path d="${b.lit}" fill="#a3a6aa" opacity="0.45"/><path d="${b.shade}" fill="#23262c" opacity="0.45"/><path d="${b.cracks}" stroke="#2a2c30" stroke-width="1.5" fill="none" opacity="0.6"/>` +
          x.fade(f => (f.summer > 0.1 ? f.summer * 0.85 : 0), `<path d="${b.cap}" fill="#4c7a2e" transform="translate(0 2) scale(0.9)"/>`) +
          x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<path d="${b.cap}" fill="#f2f6fa"/>`) +
          `</g>`,
      )
    }
  }

  // ferns, rusting in autumn and gone under the snow
  {
    const Rf = rng(29)
    let d = ''
    for (const [px, py, s] of [[95, 962, 64], [255, 978, 52], [860, 988, 56], [1495, 978, 64], [1275, 952, 46]] as const) d += fern(px, py, s, Rf)
    push(x.fade(f => 1 - smooth(0.68, 0.84, f.w), x.el('path', `d="${d}" stroke-width="2.4" fill="none" stroke-linecap="round"`, [x.att('stroke', f => f.fern)])))
  }

  // runestone
  push(shadow(330, 902, 80, 0.9))
  push(
    `<g transform="translate(330 902)"><path d="M-36 0 L-40 -92 C-38 -142 -12 -162 8 -160 C32 -158 42 -132 40 -92 L36 0Z" fill="#7a7e86"/><path d="M8 -160 C32 -158 42 -132 40 -92 L36 0 L14 0 C20 -60 22 -120 8 -160Z" fill="#000000" opacity="0.18"/><path d="M-30 -110 C-26 -130 -14 -146 0 -150" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.12"/><path d="${GLYPH}" stroke="#3e4148" stroke-width="3.5" fill="none" stroke-linecap="round"/>` +
      x.fade(f => f.summer * 0.9, `<g fill="#4f7d32"><ellipse cx="-30" cy="-8" rx="14" ry="7"/><ellipse cx="-34" cy="-40" rx="6" ry="12"/><ellipse cx="30" cy="-6" rx="10" ry="5"/><ellipse cx="-20" cy="-140" rx="8" ry="4"/></g>`) +
      x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<path d="M-38 -96 C-38 -140 -12 -164 8 -162 C30 -160 42 -136 41 -100 C30 -120 10 -150 -38 -96Z" fill="#f2f6fa"/>`) +
      `</g>`,
  )

  // summer flowers
  {
    const Rf = rng(71)
    let lup = ''
    let dots = ''
    for (let i = 0; i < (x.lite ? 14 : 26); i++) {
      const fx = 80 + Rf() * 1100
      const fy = 840 + Rf() * 130
      let spike = ''
      for (let k = 0; k < 5; k++) spike += `<circle cx="${ri(fx)}" cy="${ri(fy - 6 - k * 6)}" r="${r1(3.6 - k * 0.5)}"/>`
      lup += `<path d="M${ri(fx)} ${ri(fy)}v-34" stroke="#3a6b24" stroke-width="2"/><g fill="${['#8a6fd6', '#b58ae6', '#d97bb0'][i % 3]}">${spike}</g>`
    }
    for (let i = 0; i < (x.lite ? 22 : 40); i++) dots += `<circle cx="${ri(60 + Rf() * 1200)}" cy="${ri(830 + Rf() * 150)}" r="3.5" fill="${['#f4d35e', '#ffffff', '#f6a04d'][i % 3]}"/>`
    push(x.fade(f => (f.summer > 0.1 ? f.summer : 0), `<g class="wind">${lup}</g>${dots}`))
  }
  // berry bushes
  for (const [bx, by] of [[110, 930], [560, 905], [1060, 915]] as const) {
    const leafC = (f: F) => mix(mix('#3f7a2c', '#b8442a', f.turn), '#6d5a48', smooth(0.65, 0.85, f.w))
    const foliage =
      x.el('ellipse', 'cx="-14" cy="-30" rx="30" ry="22"', [x.fill(leafC)]) +
      x.el('ellipse', 'cx="14" cy="-34" rx="28" ry="24"', [x.fill(f => mix(leafC(f), '#000000', 0.15))]) +
      x.el('ellipse', 'cx="0" cy="-46" rx="22" ry="18"', [x.fill(f => mix(leafC(f), '#ffffff', 0.1))])
    push(
      `<g transform="translate(${bx} ${by})"><path d="M-30 0 L-10 -40 M0 0 L4 -50 M28 0 L14 -36" stroke="#4a3426" stroke-width="3"/>` +
        x.fade(f => 0.15 + 0.85 * f.leaf, foliage) +
        x.fade(f => (f.summer > 0.2 || f.autumn > 0.2 ? Math.max(f.summer * 0.6, f.autumn) : 0), `<g fill="#b3202a"><circle cx="-18" cy="-30" r="3.5"/><circle cx="6" cy="-38" r="3.5"/><circle cx="20" cy="-26" r="3.5"/><circle cx="-4" cy="-22" r="3.5"/></g>`) +
        x.fade(f => (f.snow > 0.25 ? f.snow : 0), `<ellipse cx="0" cy="-44" rx="30" ry="9" fill="#f2f6fa"/>`) +
        `</g>`,
    )
  }
  // autumn mushrooms
  {
    let m = ''
    for (const [mx, my] of [[1290, 912], [1316, 918], [1440, 914], [1468, 920], [210, 935], [236, 940]] as const) {
      m += `<path d="M${mx - 2} ${my}v-12h4v12Z" fill="#efe6d6"/><path d="M${mx - 11} ${my - 11}C${mx - 10} ${my - 24} ${mx + 10} ${my - 24} ${mx + 11} ${my - 11}Z" fill="#c0281e"/><circle cx="${mx - 4}" cy="${my - 17}" r="1.8" fill="#ffffff"/><circle cx="${mx + 4}" cy="${my - 15}" r="1.6" fill="#ffffff"/>`
    }
    push(x.fade(f => (f.autumn > 0.15 ? f.autumn : 0), m))
  }
  // wilted stalks toward winter
  {
    const Rw = rng(83)
    let st = ''
    let heads = ''
    for (let i = 0; i < (x.lite ? 20 : 34); i++) {
      const sx = 60 + Rw() * 1450
      const sy = 860 + Rw() * 120
      const hgt = 30 + Rw() * 30
      const bend = 10 + Rw() * 14
      st += `M${ri(sx)} ${ri(sy)}C${ri(sx)} ${ri(sy - hgt)} ${ri(sx + bend)} ${ri(sy - hgt - 6)} ${ri(sx + bend + 4)} ${ri(sy - hgt + 12)}M${ri(sx)} ${ri(sy - hgt * 0.4)}q-10 2 -12 10`
      heads += `<circle cx="${ri(sx + bend + 4)}" cy="${ri(sy - hgt + 14)}" r="3.4"/>`
    }
    push(x.fade(f => (f.wilt > 0.05 ? f.wilt : 0), `<path d="${st}" stroke="#6b5a42" stroke-width="2" fill="none"/><g fill="#3d3024">${heads}</g>`))
  }

  // the death of the year: an elk skeleton, then a fallen warrior's cairn
  push(x.fade(f => f.boneAlpha, skeleton(960, 930, 1.35) + x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<g transform="translate(960 930) scale(1.35)"><path d="M-20 4 C40 -14 120 -6 180 -12 C230 -16 280 -4 300 6 Z" fill="#eef3f8"/></g>`)))
  push(x.fade(f => f.cairnAlpha, cairn(560, 945) + x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<g transform="translate(560 945)">${CAIRN_SNOW}</g>`)))

  // creatures: one block per season and time of day, crossfading as they change
  const keys = [...new Set(x.fs.map(f => f.key))]
  const creatures = keys
    .map(key => {
      const [band, phase] = key.split('-') as [Band, Phase]
      return x.fade(f => (f.key === key ? 1 : 0), creatureBlock(band, phase, shadow))
    })
    .join('')
  push(`<g class="critter">${creatures}</g>`)

  // the great larch: green in summer, gold and red in autumn, bare in winter
  {
    const X = TREE_X
    const B = TREE_BASE
    push(`<g class="tree">`)
    push(shadow(X, B + 4, 130, 1.6))
    push(`<g class="sway">`)
    push(x.el('path', `d="M${X - 46} ${B + 6}C${X - 30} ${B - 20} ${X - 24} ${B - 220} ${X - 12} ${B - 500}L${X - 3} ${B - 770}L${X + 3} ${B - 770}L${X + 12} ${B - 500}C${X + 22} ${B - 220} ${X + 32} ${B - 20} ${X + 56} ${B + 6}Z"`, [x.fill(f => f.bark)]))
    push(x.el('path', `d="M${X + 2} ${B + 4}C${X + 8} ${B - 200} ${X + 6} ${B - 480} ${X + 1} ${B - 770}L${X + 3} ${B - 770}L${X + 12} ${B - 500}C${X + 22} ${B - 220} ${X + 32} ${B - 20} ${X + 56} ${B + 6}Z"`, [x.fill(f => f.barkDark), x.att('opacity', f => (f.sunX < X ? 0.6 : 0.15))]))
    push(x.el('path', `d="M${X - 16} ${B - 30}C${X - 20} ${B - 150} ${X - 10} ${B - 260} ${X - 12} ${B - 380}M${X - 2} ${B - 10}C${X + 2} ${B - 120} ${X - 6} ${B - 240} ${X - 2} ${B - 420}M${X + 14} ${B - 40}C${X + 10} ${B - 140} ${X + 16} ${B - 230} ${X + 8} ${B - 330}M${X - 30} ${B - 6}c8 -10 10 -24 8 -40M${X + 40} ${B - 2}c-8 -10 -12 -22 -10 -38"`, [x.att('stroke', f => f.barkDark)]).replace('<path ', '<path stroke-width="3" fill="none" opacity="0.7" '))
    const thick = LARCH_BRANCHES.slice(0, 8).map(b => branchPath(X, B, b)).join('')
    const thin = LARCH_BRANCHES.slice(8).map(b => branchPath(X, B, b)).join('')
    let twigs = ''
    for (const b of LARCH_BRANCHES) {
      for (const t of [0.5, 0.8]) {
        const [px, py] = branchPoint(X, B, b, t)
        twigs += `M${ri(px)} ${ri(py)}l${ri(b.side * 14)} ${ri(14)}M${ri(px)} ${ri(py)}l${ri(b.side * 10)} -10`
      }
    }
    push(x.el('g', 'fill="none" stroke-linecap="round"', [x.att('stroke', f => f.bark)], `<path d="${thick}" stroke-width="9"/><path d="${thin}" stroke-width="5"/><path d="${twigs}" stroke-width="2.4"/>`))
    push(x.fade(f => (f.snow > 0.25 ? smooth(0.25, 0.7, f.snow) : 0), `<g fill="none" stroke="#f4f7fb" stroke-linecap="round" transform="translate(0 -5)"><path d="${thick}" stroke-width="4"/><path d="${thin}" stroke-width="3"/></g>`))

    // needle tufts hung along the branches, grouped by shade and by when they fall
    const Rc = rng(97)
    const greens = ['#55852f', '#3c6a26']
    const autumns = ['#e3a531', '#c9521e']
    const DROPS = [0, 0.3, 0.6]
    const groups = new Map<string, string>()
    // each branch carries a drooping pad of needles; a second, shorter pad gives depth
    for (const b of LARCH_BRANCHES) {
      const k = `${Math.floor(Rc() * 2)}-${Math.floor(Rc() * 3)}`
      groups.set(k, (groups.get(k) ?? '') + branchFoliage(X, B, b, Rc))
      if (!x.lite && b.len > 110) {
        const k2 = `${Math.floor(Rc() * 2)}-${Math.floor(Rc() * 3)}`
        groups.set(k2, (groups.get(k2) ?? '') + branchFoliage(X, B + 10, { ...b, len: b.len * 0.6, y: b.y + 8 }, Rc))
      }
    }
    // the spire at the top
    {
      const k = '0-0'
      groups.set(k, (groups.get(k) ?? '') + `M${X} ${B - 800}L${X + 16} ${B - 730}L${X + 6} ${B - 736}L${X + 24} ${B - 690}L${X} ${B - 700}L${X - 24} ${B - 690}L${X - 6} ${B - 736}L${X - 16} ${B - 730}Z`)
    }
    for (const [k, d] of groups) {
      const [tone, drop] = k.split('-').map(Number) as [number, number]
      const col = (f: F) => mix(mix(greens[tone]!, autumns[tone]!, clamp(f.turn * 1.6 - tone * 0.3)), '#7a4a28', smooth(0.64, 0.78, f.w))
      push(x.fade(f => clamp((f.leaf - DROPS[drop]! * 0.9) * 6), x.el('path', `d="${d}"`, [x.fill(col)])))
    }

    // birds that live in the larch
    const at = (bi: number, t: number) => branchPoint(X, B, LARCH_BRANCHES[bi]!, t).map(ri) as [number, number]
    for (const key of keys) {
      const [band, phase] = key.split('-') as [Band, Phase]
      let birds = ''
      if ((band === 'summer' || band === 'autumn' || band === 'early') && phase !== 'day') {
        const [ox, oy] = at(8, 0.6)
        birds += owl(ox, oy + 4, phase === 'dusk')
      }
      if (phase === 'night' && band === 'summer') {
        for (const t of [0.4, 0.55, 0.7]) {
          const [bx, by] = at(3, t)
          birds += `<g transform="translate(${bx} ${by + 2})"><g class="breathe"><ellipse cx="0" cy="-10" rx="12" ry="9" fill="#8a5a4a"/><circle cx="-8" cy="-15" r="6.5" fill="#a06a58"/><path d="M-12 -16 q3 2 6 0" stroke="#2a1c10" stroke-width="1.5" fill="none"/></g></g>`
        }
      }
      if (phase === 'dusk' && band === 'autumn') {
        const [ax, ay] = at(9, 0.8)
        const [bx, by] = at(7, 0.7)
        birds += raven(ax, ay + 2, 0.8, false, true) + raven(bx, by + 2, 0.75, true, true)
      }
      push(x.fade(f => (f.key === key ? 1 : 0), birds))
    }
    push(`</g>`)
    push(x.fade(f => (f.snow > 0.2 ? f.snow : 0), `<ellipse cx="${X + 6}" cy="${B + 8}" rx="140" ry="18" fill="#f4f7fb"/>`))
    push(`</g>`)
  }

  // a great fir in the left foreground
  {
    const t = fir(70, 1012, 780, x.lite ? 16 : 22, rng(3))
    push(x.el('path', `d="${t.outline}"`, [x.fill(f => mix(f.firNear, '#000000', 0.15))]))
    push(x.el('path', `d="${t.leftHalf}"`, [x.fill(f => (f.sunX < 800 ? '#cfe0a8' : '#000000')), x.att('opacity', f => (f.isNight ? 0 : f.sunX < 800 ? 0.08 : 0.18))]))
    push(x.fade(f => (f.snow > 0.15 ? f.snow : 0), `<path d="${t.snow}" stroke="#f1f5f9" stroke-width="3.5" fill="none" stroke-linecap="round"/>`))
  }

  // things in the air
  {
    let summerDay = hawk(560, 260)
    for (let i = 0; i < 4; i++) summerDay += flyingBird(500 + R() * 900, 170 + R() * 220, '#2b2f3a', 0.45, r1(40 + R() * 20), r1(R() * 40))
    const wings = ['#f6a04d', '#9ad1f5', '#f7e36b']
    for (let i = 0; i < 3; i++) summerDay += `<g transform="translate(${ri(220 + R() * 600)} ${ri(820 + R() * 80)})"><g class="flutter" style="animation-delay:-${r1(R() * 9)}s"><g class="flap"><path d="M0 0 c-10 -12 -16 -2 -10 6 c4 4 8 0 10 -6 c2 6 6 10 10 6 c6 -8 0 -18 -10 -6" fill="${wings[i % 3]}"/></g></g></g>`
    push(x.fade(f => (f.isDay && f.c.band === 'summer' ? 1 : 0), summerDay))
    let corvids = ''
    for (let i = 0; i < 4; i++) corvids += flyingBird(500 + R() * 900, 170 + R() * 220, '#15161b', 0.7, r1(46 + R() * 20), r1(R() * 40))
    push(x.fade(f => (f.isDay && (f.c.band === 'autumn' || f.c.band === 'early' || f.c.band === 'deep') ? 1 : 0), corvids))
  }

  // falling leaves
  {
    let lv = ''
    for (const off of [0, -1000]) {
      for (let i = 0; i < (x.lite ? 10 : 16); i++) {
        const lx = TREE_X - 520 + R() * 760
        const ly = R() * 1000 + off
        lv += `<path d="M${ri(lx)} ${ri(ly)}c6 -8 14 -6 16 0c-4 6 -12 8 -16 0Z" fill="${['#e0902c', '#c2551f', '#f0b545'][i % 3]}" transform="rotate(${ri(R() * 180)} ${ri(lx)} ${ri(ly)})"/>`
      }
    }
    push(x.fade(f => (f.autumn > 0.2 && f.leaf > 0.05 ? f.autumn : 0), `<g class="leaffall">${lv}</g>`))
  }

  // front of the meadow with lush grass
  push(x.el('path', 'd="M0 960 C200 940 500 966 800 958 S1300 940 1600 956 V1000 H0Z"', [x.fill(f => f.grassFront)]))
  {
    const Rb = rng(113)
    const sets = ['', '', '']
    for (let i = 0; i < (x.lite ? 60 : 210); i++) {
      const bx = Rb() * W
      const by = 860 + Rb() * 140
      const hh = (14 + Rb() * 30) * (by > 940 ? 1.5 : 1)
      const lean = (Rb() - 0.5) * 16 + 3
      sets[i % 3] += `M${ri(bx - 3)} ${ri(by)}Q${ri(bx + lean * 0.3)} ${ri(by - hh * 0.6)} ${ri(bx + lean)} ${ri(by - hh)}Q${ri(bx + lean * 0.2 + 2)} ${ri(by - hh * 0.5)} ${ri(bx + 3)} ${ri(by)}Z`
    }
    const blades = x.el('path', `d="${sets[0]}"`, [x.fill(f => f.bladeA)]) + x.el('path', `d="${sets[1]}"`, [x.fill(f => f.bladeB)]) + x.el('path', `d="${sets[2]}"`, [x.fill(f => f.bladeC)])
    push(x.fade(f => 1 - f.snow * 0.6, `<g class="wind">${blades}</g>`))
  }
  push(x.fade(f => (f.snow > 0.1 ? f.snow : 0), `<g fill="#f6f9fc"><path d="M0 1000 V950 C200 930 420 958 640 946 S1100 930 1600 948 V1000Z"/><ellipse cx="300" cy="880" rx="180" ry="14"/><ellipse cx="1500" cy="960" rx="160" ry="12"/></g>`))
  push(x.el('path', 'd="M0 1000 V978 C300 966 700 984 1000 976 S1400 966 1600 974 V1000Z" opacity="0.7"', [x.fill(f => f.grassDark)]))

  // season grading: warm in autumn, cold blue in winter
  push(x.fade(f => f.gradeAlpha, x.el('rect', `width="${W}" height="${H}"`, [x.fill(f => f.grade)])))

  // light: dawn and sunset warmth, then darkness
  push(x.fade(f => f.warm, `<rect width="${W}" height="${H}" fill="#ff9a4a"/>`))
  if (x.max(f => f.darkness) > 0.01) push(`<rect width="${W}" height="${H}" fill="url(#dark)"/>`)

  // things that glow above the darkness
  {
    let ff = ''
    for (let i = 0; i < 16; i++) ff += `<g transform="translate(${ri(80 + R() * 1450)} ${ri(740 + R() * 220)})"><g class="drift" style="animation-delay:-${r1(R() * 12)}s"><circle class="glow" style="animation-delay:-${r1(R() * 5)}s" r="11" fill="url(#ffglow)"/></g></g>`
    push(x.fade(f => (f.isDusk && f.summer > 0.2 ? f.summer : 0), ff))
  }
  push(x.fade(f => (f.isNight || f.isDusk ? 0.8 : 0), `<g transform="translate(330 902)"><path class="runeglow" d="${GLYPH}" stroke="#8fe8ff" stroke-width="2.5" fill="none" stroke-linecap="round"/></g>`))

  // falling snow
  {
    const R2 = rng(99)
    let flakes = ''
    for (const off of [0, -1000]) {
      for (let i = 0; i < (x.lite ? 40 : 100); i++) {
        const fr = r1(1.4 + R2() * 2.6)
        flakes += `M${ri(R2() * W)} ${ri(R2() * 1000 + off)}a${fr} ${fr} 0 1 0 0.1 0Z`
      }
    }
    push(x.fade(f => (f.snow > 0.05 ? 0.5 + 0.4 * f.snow : 0), `<g class="fall"><path d="${flakes}" fill="#ffffff"/></g>`))
  }

  push(`<rect width="${W}" height="${H}" fill="url(#vignette)"/>`)
  push(`</svg>`)
  return out.join('\n')
}

function creatureBlock(band: Band, phase: Phase, shadow: (x: number, y: number, w: number, h: number) => string): string {
  const asleep = phase === 'night'
  const isDusk = phase === 'dusk'
  const isDay = phase === 'day'
  const out: string[] = []
  const add = (s: string) => out.push(s)
  if (band === 'summer') {
    const doe = '#a86f42'
    if (asleep) {
      add(deer({ x: 640, y: 905, scale: 1.05, coat: doe, pose: 'lie' }))
      add(deer({ x: 735, y: 912, scale: 0.7, coat: '#b9814f', pose: 'lie', flip: true }))
      add(hare(210, 948, 0.75, '#9a7556', 'sleep'))
    } else {
      add(shadow(650, 905, 100, 0.6) + deer({ x: 650, y: 905, scale: 1.05, coat: doe, pose: isDusk ? 'stand' : 'graze', delay: 2 }))
      add(shadow(745, 915, 70, 0.4) + deer({ x: 745, y: 915, scale: 0.68, coat: '#b9814f', pose: isDusk ? 'graze' : 'stand', flip: true, delay: 5 }))
      add(hare(210, 948, 0.75, '#9a7556', isDay ? 'hop' : 'sit'))
    }
  } else if (band === 'autumn') {
    const elk = '#7b5536'
    if (asleep) {
      add(deer({ x: 660, y: 910, scale: 1.3, coat: elk, antlers: 2, pose: 'lie' }))
      add(wolf({ x: 1120, y: 930, scale: 0.6, coat: '#c4602a', pose: 'sleep', fox: true }))
    } else {
      add(shadow(660, 910, 130, 0.8) + deer({ x: 660, y: 910, scale: 1.3, coat: elk, antlers: 2, pose: isDusk ? 'bugle' : 'graze', delay: 1 }))
      add(shadow(1120, 930, 60, 0.3) + wolf({ x: 1120, y: 930, scale: 0.6, coat: '#c4602a', pose: isDay ? 'sniff' : 'stand', fox: true, flip: true }))
    }
    add(hare(210, 948, 0.75, '#8d6a4c', asleep ? 'sleep' : 'sit'))
  } else if (band === 'early') {
    const grey = '#8b8d94'
    if (asleep) {
      add(wolf({ x: 1090, y: 925, scale: 1.35, coat: grey, pose: 'sleep' }))
      add(wolf({ x: 1180, y: 935, scale: 1.2, coat: '#a3a29e', pose: 'sleep', flip: true }))
      add(hare(210, 948, 0.75, '#ecebe6', 'sleep'))
    } else if (isDusk) {
      add(wolf({ x: 1090, y: 925, scale: 1.35, coat: grey, pose: 'howl' }))
      add(wolf({ x: 1190, y: 935, scale: 1.2, coat: '#a3a29e', pose: 'stand', flip: true }))
      add(hare(210, 948, 0.75, '#ecebe6', 'sit'))
    } else {
      add(shadow(1060, 925, 90, 0.4) + wolf({ x: 1060, y: 925, scale: 1.35, coat: grey, pose: 'trot', delay: 0.4 }))
      add(shadow(1170, 935, 80, 0.4) + wolf({ x: 1170, y: 935, scale: 1.2, coat: '#a3a29e', pose: 'trot' }))
      add(hare(210, 948, 0.75, '#ecebe6', 'hop'))
    }
  } else if (band === 'deep') {
    if (!asleep) add(shadow(880, 930, 90, 0.4) + wolf({ x: 880, y: 930, scale: 1.3, coat: '#6f7078', pose: isDusk ? 'howl' : 'sniff', gaunt: true, flip: true }))
    add(raven(1108, 900, 1, false, !asleep))
    add(raven(1170, 906, 0.9, true, !asleep))
    add(raven(1046, 918, 0.85, false, !asleep))
  }
  return out.join('')
}
