const WINDOW_SIZE = 50;
const RELATIVE_THRESHOLD = 3;
const ABSOLUTE_FLOOR_MS = 1000;

const windows = new Map<string, number[]>();

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * FR-006/research.md Decision 5: flags a duration as degraded only relative to that
 * route's own rolling median AND an absolute floor, so a route that is merely fast but
 * doubled (5ms -> 15ms) is not flagged. Does not mutate the window — call recordDuration
 * separately so a spike is judged against the baseline that preceded it, not itself.
 */
export function isDegraded(route: string, durationMs: number): boolean {
  const window = windows.get(route);
  if (!window || window.length === 0) return false;
  return durationMs > median(window) * RELATIVE_THRESHOLD && durationMs > ABSOLUTE_FLOOR_MS;
}

/** Adds `durationMs` to `route`'s rolling window (last 50), including degraded ones, so the
 * baseline keeps adapting to the route's actual recent behavior. */
export function recordDuration(route: string, durationMs: number): void {
  const window = windows.get(route) ?? [];
  window.push(durationMs);
  if (window.length > WINDOW_SIZE) window.shift();
  windows.set(route, window);
}
