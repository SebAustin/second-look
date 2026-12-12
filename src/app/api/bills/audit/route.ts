import { InvalidLineItemsError, auditLineItems, medicareMultiple } from "@/audit/audit";
import type { Finding } from "@/audit/types";
import { SubmittedLineItems } from "@/bill-reader/schema";
import { fail, ok } from "@/lib/api-envelope";
import { isRateLimited } from "@/lib/rate-limit";
import { getReferenceData } from "@/reference-data/reference-data";

/** Runs the four Checks on the Line Items the patient confirmed. The Checks are deterministic and involve no model. */

const MAX_AUDITS_PER_WINDOW = 60;

/** Field names as the review table shows them. */
const FIELD_NAMES: Readonly<Record<string, string>> = {
  code: "code",
  modifiers: "modifiers",
  serviceDate: "date",
  units: "units",
  amountCents: "amount",
  label: "service",
};

export type AuditResult = Readonly<{
  findings: readonly Finding[];
  /** Multiple of the Medicare rate per Line Item id, where a rate exists. */
  multiples: Readonly<Record<string, number>>;
}>;

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(request, "audit", MAX_AUDITS_PER_WINDOW)) {
    return fail("Too many audits from this address. Please try again in a few minutes.", 429);
  }

  const lineItems = SubmittedLineItems.safeParse(await request.json().catch(() => null));
  if (!lineItems.success) {
    const [issue] = lineItems.error.issues;
    const row = typeof issue?.path[0] === "number" ? ` on line ${issue.path[0] + 1}` : "";
    const field = FIELD_NAMES[String(issue?.path[1])] ?? "Line Items";
    return fail(`Please correct the ${field}${row}.${field === "date" ? " Use YYYY-MM-DD." : ""}`, 400);
  }

  try {
    const referenceData = getReferenceData().forLineItems(lineItems.data);
    const multiples = Object.fromEntries(
      lineItems.data.flatMap((lineItem) => {
        const multiple = medicareMultiple(lineItem, referenceData);
        return multiple === undefined ? [] : [[lineItem.id, multiple]];
      }),
    );
    return ok<AuditResult>({ findings: auditLineItems(lineItems.data, referenceData), multiples });
  } catch (error) {
    if (error instanceof InvalidLineItemsError) return fail(error.message, 400);
    console.error("[bills/audit] failure", error);
    return fail("Something went wrong running the Checks.", 500);
  }
}
