import type { LineItem } from "@/audit/types";
import type { BillReading } from "@/bill-reader/schema";

/** A Line Item while the patient is still correcting it: every field is editable text. */
export type LineItemDraft = Readonly<{
  id: string;
  code: string;
  modifiers: string;
  serviceDate: string;
  units: string;
  amount: string;
  label: string;
}>;

export const draftsFromReading = (reading: BillReading): LineItemDraft[] =>
  reading.lineItems.map((lineItem, index) => ({
    id: `line-${index + 1}`,
    code: lineItem.code,
    modifiers: lineItem.modifiers.join(" "),
    serviceDate: lineItem.serviceDate,
    units: String(lineItem.units),
    amount: (lineItem.amountCents / 100).toFixed(2),
    label: lineItem.label,
  }));

export const emptyDraft = (id: string): LineItemDraft => ({
  id,
  code: "",
  modifiers: "",
  serviceDate: "",
  units: "1",
  amount: "",
  label: "",
});

/** Converts drafts for submission. The server validates them again before any Check runs. */
export const lineItemsFromDrafts = (drafts: readonly LineItemDraft[]): LineItem[] =>
  drafts.map((draft) => ({
    id: draft.id,
    code: draft.code.trim().toUpperCase(),
    modifiers: draft.modifiers.split(/[\s,]+/).filter(Boolean).map((modifier) => modifier.toUpperCase()),
    serviceDate: draft.serviceDate.trim(),
    units: Number(draft.units),
    amountCents: Math.round(Number(draft.amount.replace(/[$,\s]/g, "")) * 100),
    label: draft.label.trim(),
  }));
