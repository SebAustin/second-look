import type { Finding, LineItem } from "../types";

/** Two Line Items are the same service when code, date and modifier set all match. */
const serviceKey = (lineItem: LineItem): string =>
  [lineItem.code, lineItem.serviceDate, [...lineItem.modifiers].sort().join(",")].join("|");

const groupByService = (lineItems: readonly LineItem[]): Map<string, readonly LineItem[]> =>
  lineItems.reduce(
    (groups, lineItem) => new Map(groups).set(serviceKey(lineItem), [...(groups.get(serviceKey(lineItem)) ?? []), lineItem]),
    new Map<string, readonly LineItem[]>(),
  );

const toFinding = (repeats: readonly LineItem[]): Finding => {
  const [first, ...extras] = repeats;
  const modifierNote = first.modifiers.length > 0 ? ` with modifiers ${[...first.modifiers].sort().join(", ")}` : "";
  return {
    check: "duplicate",
    kind: "error",
    lineItemIds: repeats.map((lineItem) => lineItem.id),
    // The first line is owed; every repeat is in question.
    amountInQuestionCents: extras.reduce((total, lineItem) => total + lineItem.amountCents, 0),
    evidence: {
      source: "bill",
      summary: `Code ${first.code}${modifierNote} is billed ${repeats.length} times for ${first.serviceDate}.`,
    },
  };
};

/** Duplicate Check: the same service billed more than once on one date. */
export function checkDuplicates(lineItems: readonly LineItem[]): Finding[] {
  return [...groupByService(lineItems).values()].filter((group) => group.length > 1).map(toFinding);
}
