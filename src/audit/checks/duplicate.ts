import type { LineItem } from "../types";
import type { Proposal } from "./proposal";

/** Two Line Items are the same service when code, date and modifier set all match. */
const serviceKey = (lineItem: LineItem): string =>
  [lineItem.code, lineItem.serviceDate, [...lineItem.modifiers].sort().join(",")].join("|");

const groupByService = (lineItems: readonly LineItem[]): Map<string, readonly LineItem[]> =>
  lineItems.reduce(
    (groups, lineItem) => new Map(groups).set(serviceKey(lineItem), [...(groups.get(serviceKey(lineItem)) ?? []), lineItem]),
    new Map<string, readonly LineItem[]>(),
  );

/** The largest line is the one owed, so the result never depends on print order. */
const owedLine = (repeats: readonly LineItem[]): LineItem =>
  repeats.reduce((largest, lineItem) => (lineItem.amountCents > largest.amountCents ? lineItem : largest));

const toProposal = (repeats: readonly LineItem[]): Proposal => {
  const owed = owedLine(repeats);
  const modifierNote = owed.modifiers.length > 0 ? ` with modifiers ${[...owed.modifiers].sort().join(", ")}` : "";
  return {
    check: "duplicate",
    kind: "error",
    lineItemIds: repeats.map((lineItem) => lineItem.id),
    claims: repeats.filter((lineItem) => lineItem !== owed).map((lineItem) => ({ lineItemId: lineItem.id, cents: lineItem.amountCents })),
    evidence: {
      source: "bill",
      summary: `Code ${owed.code}${modifierNote} is billed ${repeats.length} times for ${owed.serviceDate}.`,
    },
  };
};

/** Duplicate Check: the same service billed more than once on one date. */
export function checkDuplicates(lineItems: readonly LineItem[]): Proposal[] {
  return [...groupByService(lineItems).values()].filter((group) => group.length > 1).map(toProposal);
}
