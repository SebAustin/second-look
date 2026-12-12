import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import { judgeRate } from "./judge";
import { FEE_TOOL, resolveRateSource, type RateSource } from "./wellknown";

/** Cross-Checks Medicare rates against a live third-party source found through Wellknown. */

const CALL_TIMEOUT_MS = 8_000;
const MAX_LINES = 25;

export type RateQuery = Readonly<{ id: string; code: string; serviceDate: string; referenceRateCents: number }>;

export type CrossCheck = Readonly<
  | { status: "confirmed" | "disagreed"; source: RateSource; liveRateCents: number; release: string }
  | { status: "unavailable"; source?: RateSource; reason: string }
>;

const FeeAnswers = z.object({
  results: z.array(
    z.object({
      ok: z.boolean(),
      release_id: z.string().nullish(),
      answer: z
        .object({
          result_kind: z.string().nullish(),
          headline: z.object({ amount: z.number().nullish() }).nullish(),
        })
        .nullish(),
    }),
  ),
});

const unavailable = (reason: string, source?: RateSource): CrossCheck => ({ status: "unavailable", reason, source });

const withTimeout = <T,>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([work, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timed out")), ms))]);

async function askSource(source: RateSource, queries: readonly RateQuery[]): Promise<z.infer<typeof FeeAnswers>> {
  const client = new Client({ name: "second-look", version: "0.1.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(source.endpoint)));
    const result = await client.callTool({
      name: FEE_TOOL,
      arguments: { lines: queries.map((query) => ({ code: query.code, date_of_service: query.serviceDate })) },
    });
    if (result.isError) throw new Error("the source reported an error");
    return FeeAnswers.parse(result.structuredContent);
  } finally {
    await client.close().catch(() => undefined);
  }
}

/** One Cross-Check per query id. Never throws: any failure becomes "unavailable". */
export async function crossCheckRates(queries: readonly RateQuery[]): Promise<Record<string, CrossCheck>> {
  const batch = queries.slice(0, MAX_LINES);
  const all = (check: CrossCheck) => Object.fromEntries(batch.map((query) => [query.id, check]));
  if (batch.length === 0) return {};

  const source = await resolveRateSource().catch(() => undefined);
  if (!source) return all(unavailable("No live Medicare-rate source was found in the Wellknown index."));

  try {
    const answers = await withTimeout(askSource(source, batch), CALL_TIMEOUT_MS);
    return Object.fromEntries(
      batch.map((query, index) => {
        const result = answers.results[index];
        const amount = result?.answer?.headline?.amount;
        if (!result?.ok || result.answer?.result_kind !== "figure" || typeof amount !== "number") {
          return [query.id, unavailable("The live source has no national rate for this code and date.", source)];
        }
        const liveRateCents = Math.round(amount * 100);
        return [
          query.id,
          { status: judgeRate(query.referenceRateCents, liveRateCents), source, liveRateCents, release: (result.release_id ?? "").slice(0, 40) },
        ];
      }),
    );
  } catch (error) {
    console.warn("[cross-check] source call failed", error instanceof Error ? error.message : error);
    return all(unavailable("The live source did not answer in time.", source));
  }
}
