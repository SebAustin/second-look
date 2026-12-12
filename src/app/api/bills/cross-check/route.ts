import { z } from "zod";
import { crossCheckRates } from "@/cross-check/cross-check";
import { fail, ok } from "@/lib/api-envelope";
import { isRateLimited } from "@/lib/rate-limit";
import { getReferenceData } from "@/reference-data/reference-data";

/**
 * Cross-Checks the Medicare rate behind Negotiable Findings against a live source found through Wellknown.
 * Receives only a code and a date per Finding. It cannot change a Finding (ADR 0003).
 */

const MAX_CROSS_CHECKS_PER_WINDOW = 30;

const Body = z
  .array(
    z.object({
      id: z.string().min(1).max(40),
      code: z.string().trim().min(1).max(12),
      serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    }),
  )
  .min(1)
  .max(25);

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(request, "cross-check", MAX_CROSS_CHECKS_PER_WINDOW)) {
    return fail("Too many cross-checks from this address. Please try again in a few minutes.", 429);
  }

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("There was nothing to cross-check.", 400);

  const { medicareRatesCents } = getReferenceData().forLineItems([]);
  const queries = body.data.flatMap((item) => {
    const referenceRateCents = medicareRatesCents[item.code];
    return referenceRateCents === undefined ? [] : [{ ...item, referenceRateCents }];
  });
  return ok(await crossCheckRates(queries));
}
