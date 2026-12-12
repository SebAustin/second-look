/** One response shape for every API route. */
export type Envelope<T> = { success: true; data: T; error: null } | { success: false; data: null; error: string };

export const ok = <T>(data: T): Response => Response.json({ success: true, data, error: null } satisfies Envelope<T>);

export const fail = (error: string, status: number): Response =>
  Response.json({ success: false, data: null, error } satisfies Envelope<never>, { status });
