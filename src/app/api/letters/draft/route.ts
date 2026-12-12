import { z } from "zod";
import { draftLetter } from "@/letter/draft-letter";
import { fail, ok } from "@/lib/api-envelope";
import { isRateLimited } from "@/lib/rate-limit";

/** Drafts a Dispute Letter from the Findings the patient chose. It receives Findings, never the Bill. Nothing is sent or stored. */

const MAX_DRAFTS_PER_WINDOW = 10;

const Finding = z.object({
  check: z.enum(["duplicate", "unbundling", "price-outlier", "quantity-anomaly"]),
  kind: z.enum(["error", "negotiable"]),
  lineItemIds: z.array(z.string().max(40)).max(50),
  amountInQuestionCents: z.number().int().nonnegative(),
  evidence: z.object({
    source: z.enum(["bill", "reference-data"]),
    summary: z.string().min(1).max(600),
    snapshotDate: z.string().max(10).optional(),
  }),
});

const Body = z.object({
  provider: z.string().max(200),
  accountNumber: z.string().max(60),
  billDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  findings: z.array(Finding).min(1).max(50),
});

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(request, "letter", MAX_DRAFTS_PER_WINDOW)) {
    return fail("Too many letters drafted from this address. Please try again in a few minutes.", 429);
  }

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("Choose at least one Finding to contest.", 400);

  try {
    return ok(await draftLetter(body.data));
  } catch (error) {
    console.error("[letters/draft] failure", error);
    return fail("Something went wrong drafting the letter.", 500);
  }
}
