export type Reading = {
  session: number | null
  weekly: number | null
  sessionResetsAt?: string | null
  weeklyResetsAt?: string | null
  // Where the scene stood before the last change, so the backdrop can animate from it.
  from?: { session: number; weekly: number } | null
}
export type MovieMode = 'session' | 'weekly' | 'both'
export type Movie = { mode: MovieMode; seconds: number; session: number; weekly: number; startedAt: number }
export type Preview = { session: number; weekly: number; movie?: Movie } | null

declare module 'claude-code' {
  interface PluginState {
    'usage-landscape': {
      live: Reading
      preview: Preview
    }
  }
}
