/** How far a live rate may sit from the Reference Data rate and still count as confirming it. */
export const CROSS_CHECK_TOLERANCE = 0.1;

export type CrossCheckVerdict = "confirmed" | "disagreed";

/** A Cross-Check can only confirm or fail to confirm a rate; it never changes a Finding (ADR 0003). */
export function judgeRate(referenceCents: number, liveCents: number): CrossCheckVerdict {
  if (referenceCents <= 0 || liveCents <= 0) return "disagreed";
  return Math.abs(liveCents - referenceCents) <= referenceCents * CROSS_CHECK_TOLERANCE ? "confirmed" : "disagreed";
}

/** Only public https hosts may be called: the address comes from a third-party index. */
export function isSafeEndpoint(candidate: string): boolean {
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  const isIpLiteral = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":");
  const isLocalName = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || !host.includes(".");
  return url.protocol === "https:" && !isIpLiteral && !isLocalName && url.username === "" && url.password === "";
}
