import { z } from "zod";

/** What the model returns. Kept loose on purpose: the patient corrects it before any Check runs. */
export const BillReading = z.object({
  documentKind: z
    .enum(["itemized-bill", "summary-bill", "explanation-of-benefits", "other"])
    .describe("itemized-bill only if individual services are listed with procedure codes"),
  provider: z.string().describe("Name of the hospital, clinic or practice that issued the document, or empty"),
  accountNumber: z.string().describe("Account or statement number as printed, or empty"),
  billDate: z.string().describe("Statement or bill date as YYYY-MM-DD, or empty if not printed"),
  lineItems: z.array(
    z.object({
      code: z.string().describe("Procedure code exactly as printed (CPT or HCPCS), no description"),
      modifiers: z.array(z.string()).describe("Two-character modifiers printed with the code, else empty"),
      serviceDate: z.string().describe("Date of service as YYYY-MM-DD"),
      units: z.number().describe("Units or quantity; 1 if not printed"),
      amountCents: z.number().describe("Charge for the line in whole cents; negative for credits"),
      label: z.string().describe("Your own plain-language category for the service, at most five words"),
    }),
  ),
});

export type BillReading = z.infer<typeof BillReading>;

/** A Line Item as submitted for audit, after the patient's review. */
export const SubmittedLineItem = z.object({
  id: z.string().min(1).max(40),
  code: z.string().trim().min(1).max(12),
  modifiers: z.array(z.string().trim().min(1).max(4)).max(6),
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  units: z.number().positive().finite(),
  amountCents: z.number().int(),
  label: z.string().max(80),
});

export const SubmittedLineItems = z.array(SubmittedLineItem).min(1).max(200);
