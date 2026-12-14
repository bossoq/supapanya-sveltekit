// A tiny per-instance cache for one async value, with no SvelteKit imports so it can be unit tested.

/**
 * Wraps `load` so callers within `ttlMs` of the last call share one result, including a call that
 * is still in flight. A failed load is dropped at once, so the next caller tries again.
 */
export const cachedLoader = <T>(load: () => Promise<T>, ttlMs: number, now = () => Date.now()) => {
  let entry: { at: number; value: Promise<T> } | undefined
  const get = () => {
    const at = now()
    if (entry && at - entry.at < ttlMs) return entry.value
    const value = load()
    const current = { at, value }
    entry = current
    value.catch(() => {
      if (entry === current) entry = undefined
    })
    return value
  }
  const clear = () => {
    entry = undefined
  }
  return { get, clear }
}
