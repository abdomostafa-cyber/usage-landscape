import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit, ThemeMessageRule, ThemeSetArgs, Timer } from 'claude-code'

import type { Movie, MovieMode, Preview, Reading } from '../types'
import { makeColors } from './make-colors.js'
import { buildMovie, buildScene, describeScene } from './scene'
import type { SceneInput } from './scene'

const PLUGIN = 'usage-landscape'
const initialReading: Reading = { session: null, weekly: null, sessionResetsAt: null, weeklyResetsAt: null }
const noPreview: Preview = null
const live = atom({ plugin: 'usage-landscape', key: 'live' } as const, initialReading)
const preview = atom({ plugin: 'usage-landscape', key: 'preview' } as const, noPreview)

// Earthy grays tinted from the landscape: meadow by day, forest night in dark mode.
const { theme, problems } = makeColors({
  label: 'Usage landscape',
  roles: { accent: '#3f7fb5', danger: '#b8452f', success: '#4f8a3a', warning: '#b07a1c', pro: '#7a5a9a' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e9eee4',
        'surface-1': '#f3f6ef',
        'surface-2': '#f9fbf6',
        'text-primary': '#1d2419',
        'text-secondary': '#434d3d',
        'text-muted': '#5a6553',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#141a17',
        'surface-1': '#1b221e',
        'surface-2': '#222a25',
        'surface-3': '#29322c',
        'text-primary': '#eef2ea',
        'text-secondary': '#c9d1c3',
        'text-muted': '#a3ad9c',
      },
    },
  },
})

// Readability at every stage: every message and tool row sits on a solid card
// in the app's own surface color, so the scene never sits directly under words.
const card: ThemeMessageRule = {
  backgroundColor: 'surface-1',
  radius: 12,
  padding: 14,
  shadow: { x: 0, y: 2, blur: 10, color: '#00000033' },
}

const BASE: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'landscape', glass: { blur: 18, opacity: 0.78 } },
}

const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    UserMessage: card,
    AssistantMessage: card,
    ToolUse: { backgroundColor: 'surface-1', radius: 8, paddingX: 10, paddingY: 4 },
  },
}

function pick(limits: readonly SessionRateLimit[]): Reading {
  const find = (kind: string) => limits.find(l => l.kind === kind)
  const s = find('five_hour')
  const w = find('seven_day')
  return {
    session: s?.percentUsed ?? null,
    weekly: w?.percentUsed ?? null,
    sessionResetsAt: s?.resetsAt ?? null,
    weeklyResetsAt: w?.resetsAt ?? null,
  }
}

const clampPct = (n: number) => Math.min(100, Math.max(0, n))

// A window whose reset time has passed is empty again, whatever the last response said.
function current(r: Reading, now: number): { session: number | null; weekly: number | null } {
  const passed = (at: string | null | undefined) => at != null && Date.parse(at) <= now
  return {
    session: r.session === null ? null : passed(r.sessionResetsAt) ? 0 : r.session,
    weekly: r.weekly === null ? null : passed(r.weeklyResetsAt) ? 0 : r.weekly,
  }
}

// A new reading, folded into the old, remembering where the scene stood when it moved.
function advance(old: Reading, reading: Reading, now: number): Reading {
  const next: Reading = {
    session: reading.session ?? old.session,
    weekly: reading.weekly ?? old.weekly,
    sessionResetsAt: reading.sessionResetsAt ?? old.sessionResetsAt ?? null,
    weeklyResetsAt: reading.weeklyResetsAt ?? old.weeklyResetsAt ?? null,
  }
  return withFrom(old, next, now)
}
function withFrom(old: Reading, next: Reading, now: number): Reading {
  const a = current(old, now)
  const b = current(next, now)
  const moved = a.session !== null && a.weekly !== null && (Math.abs((b.session ?? 0) - a.session) >= 0.5 || Math.abs((b.weekly ?? 0) - a.weekly) >= 0.5)
  return { ...next, from: moved ? { session: a.session!, weekly: a.weekly! } : null }
}

const lin = (a: number, b: number, n: number) => Array.from({ length: n }, (_, k) => a + ((b - a) * k) / Math.max(1, n - 1))
// Resample a list of values to n, by position along the list.
function resample(vals: number[], n: number) {
  return Array.from({ length: n }, (_, k) => {
    const p = (k / Math.max(1, n - 1)) * (vals.length - 1)
    const i = Math.floor(p)
    const t = p - i
    return vals[i]! + ((vals[Math.min(vals.length - 1, i + 1)] ?? vals[i]!) - vals[i]!) * t
  })
}
// The moments a change passes through. Time only runs forward: a limit that went back
// down has reset, so the session runs on through night into a new dawn, and the week
// runs on through the dead of winter into a new summer.
function transitionFrames(from: SceneInput, to: SceneInput): { frames: SceneInput[]; span: number } {
  const steps = (d: number) => Math.max(2, Math.ceil(d / 6) + 1)
  const sWrap = to.session < from.session - 0.5
  const wWrap = to.weekly < from.weekly - 0.5
  let S: number[]
  let Wk: number[]
  let span: number
  if (sWrap) {
    S = [...lin(from.session, 100, steps(100 - from.session)), -1, ...lin(0, to.session, steps(to.session))]
    Wk = resample([from.weekly, to.weekly], S.length)
    span = 100 - from.session + to.session
  } else if (wWrap) {
    Wk = [...lin(from.weekly, 100, steps(100 - from.weekly)), ...lin(0, to.weekly, steps(to.weekly))]
    S = resample([from.session, to.session], Wk.length)
    span = 100 - from.weekly + to.weekly
  } else {
    span = Math.max(Math.abs(to.session - from.session), Math.abs(to.weekly - from.weekly))
    const n = Math.min(17, Math.max(3, Math.ceil(span / 4) + 2))
    S = lin(from.session, to.session, n)
    Wk = lin(from.weekly, to.weekly, n)
  }
  if (S.length > 21) {
    // keep the dawn exact when thinning: thin each side of the wrap on its own
    const cut = S.indexOf(-1)
    if (cut > 0) {
      const a = resample(S.slice(0, cut), 10)
      const b = resample(S.slice(cut + 1), 10)
      S = [...a, -1, ...b]
    } else S = resample(S, 21)
    Wk = resample(Wk, S.length)
  }
  return { frames: S.map((session, k) => ({ session, weekly: Wk[k]! })), span }
}

// The change as a short animation: a few seconds, longer for a bigger jump.
function transitionSvg(from: SceneInput, to: SceneInput): string {
  const { frames, span } = transitionFrames(from, to)
  const seconds = Math.round(Math.min(10, 2.5 + span * 0.08) * 10) / 10
  const full = buildMovie(frames, seconds, false)
  return full.length <= 130000 ? full : buildMovie(frames, seconds, true)
}

// ---------- the movie ----------
// One SVG animates the whole movie with SMIL; these are the moments it passes through.
const SAMPLES: Record<MovieMode, number> = { session: 33, weekly: 21, both: 21 }

function movieAt(m: Movie, t: number): SceneInput {
  const p = Math.min(1, Math.max(0, t)) * 100
  if (m.mode === 'session') return { session: p, weekly: m.weekly }
  if (m.mode === 'weekly') return { session: m.session, weekly: p }
  return { session: p, weekly: p }
}

function movieFrames(m: Movie, n = SAMPLES[m.mode]): SceneInput[] {
  return Array.from({ length: n }, (_, k) => movieAt(m, k / (n - 1)))
}

// The engine refuses a scene over 131,072 characters: fewer keyframes until it fits.
function movieSvg(m: Movie): string {
  let n = SAMPLES[m.mode]
  let svg = buildMovie(movieFrames(m, n), m.seconds)
  while (svg.length > 130000 && n > 9) {
    n -= 4
    svg = buildMovie(movieFrames(m, n), m.seconds)
  }
  return svg
}

// Timers live in the module: a reload drops them, and session.start clears a movie left behind.
let resetTimer: Timer | undefined
let movieEnd: Timer | undefined
let movieTicker: Timer | undefined

function scheduleReset($: EngineInterface, r: Reading, now: number) {
  resetTimer?.cancel()
  resetTimer = undefined
  const times = [r.sessionResetsAt, r.weeklyResetsAt]
    .map(t => (t ? Date.parse(t) : NaN))
    .filter(t => Number.isFinite(t) && t > now)
  if (times.length === 0) return
  const wait = Math.min(...times) - now + 1000
  // Redraw once the window resets; the redraw reads the reset time and shows it empty.
  resetTimer = $.clock.after(Math.min(wait, 2 ** 31 - 1), () => {
    const at = Date.now()
    void update($, live, old => withFrom({ ...old, sessionResetsAt: null, weeklyResetsAt: null }, old, at)).then(async () => scheduleReset($, await read($, live), Date.now()))
  })
}

function stopMovieTimers($: EngineInterface) {
  movieEnd?.cancel()
  movieTicker?.cancel()
  movieEnd = undefined
  movieTicker = undefined
  $.ui.status(undefined)
}

function startMovie($: EngineInterface, m: Movie) {
  stopMovieTimers($)
  void update($, preview, () => ({ ...movieAt(m, 1), movie: m }))
  const label = (t: number) => {
    const at = movieAt(m, t)
    const parts = m.mode === 'session' ? `session ${Math.round(at.session)}%` : m.mode === 'weekly' ? `weekly ${Math.round(at.weekly)}%` : `session ${Math.round(at.session)}% · weekly ${Math.round(at.weekly)}%`
    return `Landscape movie (${m.mode}): ${parts}`
  }
  $.ui.status(label(0))
  movieTicker = $.clock.every(1000, () => {
    $.ui.status(label((Date.now() - m.startedAt) / (m.seconds * 1000)))
  })
  // Hold the last frame a moment, then return to live usage.
  movieEnd = $.clock.after(m.seconds * 1000 + 3000, () => {
    stopMovieTimers($)
    void update($, preview, () => null)
    $.ui.toast('Landscape movie finished; back to live usage.')
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // The command first, so a theme failure can't take it down with it.
    try {
      await $.command.register({
        name: 'landscape',
        description: 'Landscape backdrop: readings, a preview, a movie, or back to live',
        argumentHint: '[session% weekly% | movie session|weekly|both [seconds] | live]',
      })
    } catch (error) {
      $.ui.toast(`usage-landscape: /landscape not registered: ${String(error)}`)
    }

    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(`usage-landscape: ${unpainted}`)

    try {
      const set = await $.theme.set(LOOK)
      if (!set.isDrawn) $.ui.toast(`usage-landscape: backdrop not drawn: ${set.reason}`)
    } catch (error) {
      $.ui.toast(`usage-landscape: message style refused, using backdrop alone: ${String(error)}`)
      try {
        await $.theme.set(BASE)
      } catch (again) {
        $.ui.toast(`usage-landscape: theme refused: ${String(again)}`)
      }
    }

    // A movie left over from before a reload has no timers any more.
    const p = await read($, preview)
    if (p?.movie) await update($, preview, () => null)

    try {
      const now = await $.clock.now()
      const usage = await $.session.usage()
      const reading = pick(usage.rateLimits)
      const merged = await update($, live, old => ({ ...advance(old, reading, now), from: null }))
      scheduleReset($, merged, now)
    } catch (error) {
      $.ui.log(String(error))
    }

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      const reading = pick(e.rateLimits)
      const now = await $.clock.now()
      const merged = await update($, live, old => advance(old, reading, now))
      scheduleReset($, merged, now)
    }
    return next(e)
  })

  on('command.run', { command: 'landscape' }, async ($, e) => {
    const words = e.args.trim().toLowerCase().split(/\s+/).filter(Boolean)
    const now = await $.clock.now()
    const r = await read($, live)
    const c = current(r, now)
    const shown = (n: number | null, at: string | null | undefined) =>
      n === null ? 'no reading yet' : `${n}% used${at ? `, resets ${new Date(at).toLocaleString()}` : ''}`
    const readings = `5-hour limit: ${shown(c.session, r.sessionResetsAt)}. 7-day limit: ${shown(c.weekly, r.weeklyResetsAt)}.`
    const usageLine =
      'Usage: /landscape <session%> <weekly%> to preview · /landscape movie session|weekly|both [seconds] to watch the scene change · /landscape live to return.'

    if (words[0] === 'live' || words[0] === 'stop') {
      stopMovieTimers($)
      await update($, preview, () => null)
      return { text: `Back to live usage. ${readings}` }
    }
    if (words[0] === 'movie') {
      const modeWord = words[1] ?? 'both'
      if (modeWord !== 'session' && modeWord !== 'weekly' && modeWord !== 'both') {
        return { text: `Pick what the movie changes: /landscape movie session (the sun only), weekly (the seasons only) or both, then optional seconds.` }
      }
      const asked = Number(words[2] ?? 60)
      const seconds = Number.isFinite(asked) ? Math.round(Math.min(600, Math.max(10, asked))) : 60
      const m: Movie = { mode: modeWord, seconds, session: c.session ?? 25, weekly: c.weekly ?? 10, startedAt: now }
      startMovie($, m)
      const what =
        modeWord === 'session'
          ? `one session from sunrise to night, in your current season (weekly ${Math.round(m.weekly)}%)`
          : modeWord === 'weekly'
            ? `one week from high summer to the dead of winter, with the sun held where it is now (session ${Math.round(m.session)}%)`
            : 'the sun and the seasons together, from a summer sunrise to a dead winter night'
      return { text: `Playing a ${seconds}s movie: ${what}. It plays as one continuous animation; /landscape stop ends it.` }
    }
    if (words.length === 2 && words.every(w => /^\d+(\.\d+)?$/.test(w))) {
      stopMovieTimers($)
      const p = { session: clampPct(Number(words[0])), weekly: clampPct(Number(words[1])) }
      await update($, preview, () => p)
      return { text: `Previewing session ${p.session}%, weekly ${p.weekly}%: ${describeScene(p)}. Run /landscape live to return.` }
    }
    const p = await read($, preview)
    const showing = p ?? { session: c.session ?? 25, weekly: c.weekly ?? 10 }
    return {
      text: `${readings} Showing: ${describeScene(showing)}${p ? (p.movie ? ' (movie)' : ' (preview)') : c.session === null ? ' (no live reading yet)' : ''}.\nReadings arrive with each response in this session.\n${usageLine}`,
    }
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.plugin !== PLUGIN) return next(e)

    const { Svg } = $.ui.resolve(e)
    const p = await read($, preview)
    if (p?.movie) {
      // Read nothing else: a live reading arriving mid-movie must not redraw and restart it.
      return <Svg source={movieSvg(p.movie)} alt={`A movie of the landscape changing (${p.movie.mode})`} isInteractive />
    }
    if (p) return <Svg source={buildScene(p)} alt={describeScene(p)} isInteractive />
    const r = await read($, live)
    const c = current(r, Date.now())
    // No reading yet (API-key login, or before the first response): a calm summer morning.
    const input = { session: c.session ?? 25, weekly: c.weekly ?? 10 }
    if (r.from) return <Svg source={transitionSvg(r.from, input)} alt={describeScene(input)} isInteractive />
    return <Svg source={buildScene(input)} alt={describeScene(input)} isInteractive />
  })
}
