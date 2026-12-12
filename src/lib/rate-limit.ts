/**
 * Fixed-window request limiter, per client address and per bucket.
 * In memory: enough to protect model and sandbox credits on a single-instance demo.
 */
const WINDOW_MS = 10 * 60 * 1000;

const requestTimes = new Map<string, readonly number[]>();

const clientAddress = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

/** How many times one address's allowance the whole site may use per window, so a crowd cannot drain paid credits. */
const SITE_WIDE_MULTIPLE = 6;

const countAndRecord = (key: string, now: number): number => {
  const recent = (requestTimes.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  requestTimes.set(key, [...recent, now]);
  return recent.length;
};

export function isRateLimited(request: Request, bucket: string, maxPerWindow: number, now = Date.now()): boolean {
  const isAddressOver = countAndRecord(`${bucket}:${clientAddress(request)}`, now) >= maxPerWindow;
  const isSiteOver = countAndRecord(`${bucket}:*`, now) >= maxPerWindow * SITE_WIDE_MULTIPLE;
  return isAddressOver || isSiteOver;
}
