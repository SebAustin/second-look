import { checkDuplicates } from "./checks/duplicate";
import { checkPriceOutliers } from "./checks/price-outlier";
import type { Proposal } from "./checks/proposal";
import { checkQuantityAnomalies } from "./checks/quantity-anomaly";
import { checkUnbundling } from "./checks/unbundling";
import type { Finding, LineItem, ReferenceData } from "./types";

export { PRICE_OUTLIER_THRESHOLD, formatMultiple, medicareMultiple } from "./checks/price-outlier";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Raised when Line Items reach the audit in a shape the Checks cannot judge safely. */
export class InvalidLineItemsError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`Cannot audit these Line Items: ${problems.join("; ")}`);
    this.name = "InvalidLineItemsError";
  }
}

const problemsWith = (lineItem: LineItem): string[] => [
  ...(ISO_DATE.test(lineItem.serviceDate) ? [] : [`line ${lineItem.id} has a service date that is not YYYY-MM-DD`]),
  ...(Number.isFinite(lineItem.units) && lineItem.units > 0 ? [] : [`line ${lineItem.id} has units that are not a positive number`]),
  ...(Number.isInteger(lineItem.amountCents) ? [] : [`line ${lineItem.id} has an amount that is not whole cents`]),
];

const assertAuditable = (lineItems: readonly LineItem[]): void => {
  const problems = lineItems.flatMap(problemsWith);
  if (problems.length > 0) throw new InvalidLineItemsError(problems);
};

/**
 * Turns proposals into Findings, granting each claim only what is still unclaimed on its
 * Line Item. Earlier proposals win, so the amounts in question never exceed what was billed.
 */
const reconcile = (proposals: readonly Proposal[], lineItems: readonly LineItem[]): Finding[] => {
  const billed = new Map(lineItems.map((lineItem) => [lineItem.id, lineItem.amountCents]));

  return proposals.reduce<{ findings: Finding[]; unclaimed: ReadonlyMap<string, number> }>(
    ({ findings, unclaimed }, { claims, ...finding }) => {
      const granted = claims.reduce<{ total: number; left: ReadonlyMap<string, number> }>(
        ({ total, left }, claim) => {
          const cents = Math.max(0, Math.min(claim.cents, left.get(claim.lineItemId) ?? 0));
          return { total: total + cents, left: new Map(left).set(claim.lineItemId, (left.get(claim.lineItemId) ?? 0) - cents) };
        },
        { total: 0, left: unclaimed },
      );
      return { findings: [...findings, { ...finding, amountInQuestionCents: granted.total }], unclaimed: granted.left };
    },
    { findings: [], unclaimed: billed },
  ).findings;
};

/**
 * Runs every Check over the confirmed Line Items.
 * Pure (ADR 0001): it uses no network, model or clock. Errors are listed before Negotiable Findings.
 */
export function auditLineItems(lineItems: readonly LineItem[], referenceData: ReferenceData): Finding[] {
  assertAuditable(lineItems);

  // Credits and zero lines are not services, so no Check judges them.
  const charges = lineItems.filter((lineItem) => lineItem.amountCents > 0);
  const duplicates = checkDuplicates(charges);

  // A repeat already contested as a duplicate must not also inflate unit counts or prices.
  const repeatIds = new Set(duplicates.flatMap((proposal) => proposal.claims.map((claim) => claim.lineItemId)));
  const owed = charges.filter((lineItem) => !repeatIds.has(lineItem.id));

  return reconcile(
    [
      ...duplicates,
      ...checkUnbundling(charges, referenceData),
      ...checkQuantityAnomalies(owed, referenceData),
      ...checkPriceOutliers(owed, referenceData),
    ],
    lineItems,
  );
}
