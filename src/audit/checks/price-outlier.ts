import type { Finding, LineItem, ReferenceData } from "../types";

/**
 * A charge at this many times the Medicare rate, or more, is raised as Negotiable.
 * A judgment call, not a published standard: lower values flag most of a typical hospital Bill.
 */
export const PRICE_OUTLIER_THRESHOLD = 5;

const formatUsd = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** How many times the Medicare rate this Line Item charges per unit, when a rate exists. */
export function medicareMultiple(lineItem: LineItem, referenceData: ReferenceData): number | undefined {
  const rateCents = referenceData.medicareRatesCents[lineItem.code];
  if (rateCents === undefined || rateCents <= 0 || lineItem.units <= 0) return undefined;
  return lineItem.amountCents / lineItem.units / rateCents;
}

/** Price Outlier Check: a lawful charge far above the Medicare rate. */
export function checkPriceOutliers(lineItems: readonly LineItem[], referenceData: ReferenceData): Finding[] {
  return lineItems.flatMap((lineItem) => {
    const multiple = medicareMultiple(lineItem, referenceData);
    if (multiple === undefined || multiple < PRICE_OUTLIER_THRESHOLD) return [];

    const rateCents = referenceData.medicareRatesCents[lineItem.code];
    const finding: Finding = {
      check: "price-outlier",
      kind: "negotiable",
      lineItemIds: [lineItem.id],
      amountInQuestionCents: lineItem.amountCents - rateCents * lineItem.units,
      evidence: {
        source: "reference-data",
        snapshotDate: referenceData.snapshotDate,
        summary:
          `Code ${lineItem.code} is charged at ${formatUsd(lineItem.amountCents / lineItem.units)} per unit, ` +
          `${multiple.toFixed(1)} times the national Medicare rate of ${formatUsd(rateCents)}.`,
      },
    };
    return [finding];
  });
}
