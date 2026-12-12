import type { Finding, LineItem, ReferenceData, UnitLimit } from "../types";

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** A per-line limit judges each Line Item alone; a per-date limit judges a code's whole service date. */
const groupKey = (lineItem: LineItem, limit: UnitLimit): string =>
  limit.basis === "date" ? `${lineItem.code}|${lineItem.serviceDate}` : lineItem.id;

const toFinding = (group: readonly LineItem[], limit: UnitLimit, snapshotDate: string): Finding | undefined => {
  const units = sum(group.map((lineItem) => lineItem.units));
  if (units <= limit.maxUnits) return undefined;

  const [first] = group;
  const amountCents = sum(group.map((lineItem) => lineItem.amountCents));
  const scope = limit.basis === "date" ? "per service date" : "per line";
  return {
    check: "quantity-anomaly",
    kind: "error",
    lineItemIds: group.map((lineItem) => lineItem.id),
    // Units over the limit, at the Bill's own average price per unit.
    amountInQuestionCents: Math.round((amountCents / units) * (units - limit.maxUnits)),
    evidence: {
      source: "reference-data",
      snapshotDate,
      summary: `Code ${first.code} is billed for ${units} units on ${first.serviceDate}. Medicare's limit is ${limit.maxUnits} ${scope}.`,
    },
  };
};

/** Quantity Anomaly Check: more units than Medicare's published limit for the code. */
export function checkQuantityAnomalies(lineItems: readonly LineItem[], referenceData: ReferenceData): Finding[] {
  const groups = lineItems.reduce((byKey, lineItem) => {
    const limit = referenceData.unitLimits[lineItem.code];
    if (!limit) return byKey;
    const key = groupKey(lineItem, limit);
    return new Map(byKey).set(key, [...(byKey.get(key) ?? []), lineItem]);
  }, new Map<string, readonly LineItem[]>());

  return [...groups.values()].flatMap((group) => {
    const finding = toFinding(group, referenceData.unitLimits[group[0].code], referenceData.snapshotDate);
    return finding ? [finding] : [];
  });
}
