/**
 * Who sees the full Shoal intro.
 *
 *  - first visit, or last full intro more than 7 days ago -> 'full'
 *  - a visit within those 7 days                          -> 'quick'
 *    (no dimming, no vortex: the school just swims into the band)
 *  - `?intro` in the URL                                  -> always 'full'
 *
 * The timestamp is written when a full intro STARTS (not when it ends), so
 * reloading, resizing or abandoning a half-played intro can never put a
 * visitor in a replay loop. localStorage is wrapped in try/catch: if it is
 * unavailable (private mode, blocked, quota) the site still works — the
 * visitor simply gets the full intro on each fresh page load, never twice
 * within one page load (the engine isn't recreated on resize).
 */
const KEY = 'nero-credit:intro-at';
export const INTRO_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export type IntroMode = 'full' | 'quick';

export function decideIntroMode(now = Date.now()): IntroMode {
  try {
    if (new URLSearchParams(window.location.search).has('intro')) return 'full';
  } catch { /* no window.location: fall through */ }
  try {
    const raw = window.localStorage.getItem(KEY);
    const at = raw === null ? NaN : Number(raw);
    // a timestamp from the "future" (clock changed) is not trusted
    if (Number.isFinite(at) && at <= now + 60_000 && now - at < INTRO_TTL_MS) return 'quick';
  } catch { /* storage unavailable */ }
  return 'full';
}

export function markIntroStarted(now = Date.now()) {
  try {
    window.localStorage.setItem(KEY, String(now));
  } catch { /* storage unavailable: nothing to remember it with */ }
}
