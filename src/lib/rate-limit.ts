/**
 * Fixed-window request limiter, per client address and per bucket.
 * In memory: enough to protect model and sandbox credits on a single-instance demo.
 */
const WINDOW_MS = 10 * 60 * 1000;

const requestTimes = new Map<string, readonly number[]>();

const clientAddress = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

export function isRateLimited(request: Request, bucket: string, maxPerWindow: number, now = Date.now()): boolean {
  const key = `${bucket}:${clientAddress(request)}`;
  const recent = (requestTimes.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  requestTimes.set(key, [...recent, now]);
  return recent.length >= maxPerWindow;
}
