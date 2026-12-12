import { z } from "zod";
import { BillReaderError, readBillText } from "@/bill-reader/read-bill";
import { fail, ok } from "@/lib/api-envelope";
import { isRateLimited } from "@/lib/rate-limit";

/** Reads extracted Bill text into Line Items for the patient to review. Nothing is stored. */

const Body = z.object({ text: z.string().min(1).max(60_000) });
const MAX_READS_PER_WINDOW = 8;

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(request, "read", MAX_READS_PER_WINDOW)) {
    return fail("Too many Bills read from this address. Please try again in a few minutes.", 429);
  }

  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail("There was no Bill text to read.", 400);

  try {
    return ok(await readBillText(body.data.text));
  } catch (error) {
    console.error("[bills/read] reader failure", error);
    return fail(error instanceof BillReaderError ? error.message : "Something went wrong reading the Bill.", 502);
  }
}
