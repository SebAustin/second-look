import type { LineItem, ReferenceData, UnitLimit } from "../types";
import type { Claim, Proposal } from "./proposal";

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** A per-line limit judges each Line Item alone; a per-date limit judges a code's whole service date. */
const groupKey = (lineItem: LineItem, limit: UnitLimit): string =>
  limit.basis === "date" ? `${lineItem.code}|${lineItem.serviceDate}` : lineItem.id;

/** Shares the excess across the group in proportion to each line, in whole cents that add up exactly. */
const shareExcess = (group: readonly LineItem[], excessCents: number, totalCents: number): Claim[] => {
  const shares = group.map((lineItem) => Math.floor((excessCents * lineItem.amountCents) / totalCents));
  const remainder = excessCents - sum(shares);
  return group.map((lineItem, index) => ({
    lineItemId: lineItem.id,
    cents: shares[index] + (index === group.length - 1 ? remainder : 0),
  }));
};

const toProposal = (group: readonly LineItem[], limit: UnitLimit, snapshotDate: string): Proposal | undefined => {
  const units = sum(group.map((lineItem) => lineItem.units));
  if (units <= limit.maxUnits) return undefined;

  const [first] = group;
  const totalCents = sum(group.map((lineItem) => lineItem.amountCents));
  // Units over the limit, at the Bill's own average price per unit.
  const excessCents = Math.round((totalCents * (units - limit.maxUnits)) / units);
  const scope = limit.basis === "date" ? "per service date" : "per line";
  return {
    check: "quantity-anomaly",
    kind: "error",
    lineItemIds: group.map((lineItem) => lineItem.id),
    claims: shareExcess(group, excessCents, totalCents),
    evidence: {
      source: "reference-data",
      snapshotDate,
      summary: `Code ${first.code} is billed for ${units} units on ${first.serviceDate}. Medicare's limit is ${limit.maxUnits} ${scope}.`,
    },
  };
};

/** Quantity Anomaly Check: more units than Medicare's published limit for the code. */
export function checkQuantityAnomalies(lineItems: readonly LineItem[], referenceData: ReferenceData): Proposal[] {
  const groups = lineItems.reduce((byKey, lineItem) => {
    const limit = referenceData.unitLimits[lineItem.code];
    if (!limit) return byKey;
    const key = groupKey(lineItem, limit);
    return new Map(byKey).set(key, [...(byKey.get(key) ?? []), lineItem]);
  }, new Map<string, readonly LineItem[]>());

  return [...groups.values()].flatMap((group) => {
    const proposal = toProposal(group, referenceData.unitLimits[group[0].code], referenceData.snapshotDate);
    return proposal ? [proposal] : [];
  });
}
