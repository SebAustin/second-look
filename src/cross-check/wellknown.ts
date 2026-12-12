import { z } from "zod";
import { isSafeEndpoint } from "./judge";

/**
 * Finds a live Medicare-rate source in the Wellknown index at audit time.
 * Everything the index returns is third-party text: it is validated and never trusted (ADR 0003).
 */

const WELLKNOWN_API = "https://wellknown.network/api/v1";
const QUERY = "Medicare physician fee schedule rate by procedure code";
const REQUEST_TIMEOUT_MS = 5_000;
const MAX_CANDIDATES = 8;
const CACHE_MS = 10 * 60 * 1000;

/** The one tool contract we know how to call. A source qualifies only if it exposes it. */
export const FEE_TOOL = "medicare_get_physician_fee";

export type RateSource = Readonly<{
  name: string;
  /** The source's page in the Wellknown index. */
  indexUrl: string;
  endpoint: string;
  /** Status the index observed by probing the source, such as "live". */
  observedStatus: string;
}>;

const SearchResults = z.object({
  results: z.array(z.object({ id: z.string(), name: z.string().optional(), status: z.string().optional() })),
});

const AgentRecord = z.object({
  url: z.string().optional(),
  declared: z.object({
    name: z.string().optional(),
    endpoints: z.array(z.object({ url: z.string(), type: z.string().optional(), auth: z.unknown().optional() })).optional(),
  }),
  observed: z.object({ status: z.string() }).optional(),
});

const ToolList = z.object({ current: z.object({ tools: z.array(z.object({ name: z.string() })) }).nullable() });

const headers = (): HeadersInit =>
  process.env.WELLKNOWN_API_KEY ? { authorization: `Bearer ${process.env.WELLKNOWN_API_KEY}` } : {};

async function getJson<T>(path: string, schema: z.ZodType<T>): Promise<T | undefined> {
  try {
    const response = await fetch(`${WELLKNOWN_API}${path}`, { headers: headers(), signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!response.ok) return undefined;
    const parsed = schema.safeParse(await response.json());
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

async function qualify(id: string): Promise<RateSource | undefined> {
  const [record, tools] = await Promise.all([
    getJson(`/agents/${encodeURIComponent(id)}`, AgentRecord),
    getJson(`/agents/${encodeURIComponent(id)}/tools`, ToolList),
  ]);
  if (!record || !tools?.current?.tools.some((tool) => tool.name === FEE_TOOL)) return undefined;
  if (record.observed?.status !== "live") return undefined;

  const endpoint = record.declared.endpoints?.find((candidate) => candidate.type === "mcp_streamable_http" && !candidate.auth);
  if (!endpoint || !isSafeEndpoint(endpoint.url)) return undefined;

  return {
    name: (record.declared.name ?? "Unnamed source").slice(0, 80),
    indexUrl: record.url && isSafeEndpoint(record.url) ? record.url : "https://wellknown.network",
    endpoint: endpoint.url,
    observedStatus: record.observed.status,
  };
}

let cached: { source: RateSource | undefined; at: number } | undefined;

/** The first live, unauthenticated source in the index that exposes the fee tool, or undefined when there is none. */
export async function resolveRateSource(now = Date.now()): Promise<RateSource | undefined> {
  if (cached && now - cached.at < CACHE_MS) return cached.source;

  const search = await getJson(
    `/search?q=${encodeURIComponent(QUERY)}&protocol=mcp&status=live&limit=${MAX_CANDIDATES}`,
    SearchResults,
  );
  let source: RateSource | undefined;
  for (const candidate of search?.results ?? []) {
    source = await qualify(candidate.id);
    if (source) break;
  }
  // A miss is cached too, so a missing source costs one lookup per window, not one per audit.
  cached = { source, at: now };
  return source;
}
