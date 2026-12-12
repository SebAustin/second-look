import type { LineItem, ReferenceData } from "../types";
import type { Proposal } from "./proposal";

/**
 * A charge at this many times the Medicare rate, or more, is raised as Negotiable.
 * This is a judgment call with no published standard behind it. Lower values flag most of a typical hospital Bill.
 */
export const PRICE_OUTLIER_THRESHOLD = 5;

const formatUsd = (cents: number): string => `$${(cents / 100).toFixed(2)}`;

/** Rounds down, so a charge just under the threshold is never shown as reaching it. */
export const formatMultiple = (multiple: number): string => `${(Math.floor(multiple * 10) / 10).toFixed(1)}×`;

const rateFor = (lineItem: LineItem, referenceData: ReferenceData): number | undefined => {
  const rateCents = referenceData.medicareRatesCents[lineItem.code];
  return rateCents !== undefined && rateCents > 0 && lineItem.units > 0 ? rateCents : undefined;
};

/** How many times the Medicare rate this Line Item charges per unit, when a rate exists. */
export function medicareMultiple(lineItem: LineItem, referenceData: ReferenceData): number | undefined {
  const rateCents = rateFor(lineItem, referenceData);
  return rateCents === undefined ? undefined : lineItem.amountCents / lineItem.units / rateCents;
}

/** Price Outlier Check: a lawful charge far above the Medicare rate. */
export function checkPriceOutliers(lineItems: readonly LineItem[], referenceData: ReferenceData): Proposal[] {
  return lineItems.flatMap((lineItem) => {
    const rateCents = rateFor(lineItem, referenceData);
    if (rateCents === undefined) return [];

    const medicareTotalCents = rateCents * lineItem.units;
    // Compared in whole cents so the threshold never depends on a rounded division.
    if (lineItem.amountCents < PRICE_OUTLIER_THRESHOLD * medicareTotalCents) return [];

    const proposal: Proposal = {
      check: "price-outlier",
      kind: "negotiable",
      lineItemIds: [lineItem.id],
      claims: [{ lineItemId: lineItem.id, cents: lineItem.amountCents - medicareTotalCents }],
      evidence: {
        source: "reference-data",
        snapshotDate: referenceData.snapshotDate,
        summary:
          `Code ${lineItem.code} is charged at ${formatUsd(lineItem.amountCents / lineItem.units)} per unit, ` +
          `${formatMultiple(lineItem.amountCents / medicareTotalCents)} the national Medicare rate of ${formatUsd(rateCents)}.`,
      },
    };
    return [proposal];
  });
}
