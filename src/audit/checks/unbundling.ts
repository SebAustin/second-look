import type { CodingPair, Finding, LineItem, ReferenceData } from "../types";

/**
 * Modifiers that can justify billing both codes of an overridable pair.
 * Written from memory of Medicare's correct-coding policy; verify against the
 * current NCCI manual before relying on it beyond the demo.
 */
export const OVERRIDE_MODIFIERS: ReadonlySet<string> = new Set([
  "24", "25", "27", "57", "58", "59", "78", "79", "91",
  "XE", "XS", "XP", "XU",
  "LT", "RT", "LC", "LD", "LM", "RC", "RI",
  "E1", "E2", "E3", "E4",
  "FA", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9",
  "TA", "T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9",
]);

const NEVER_OVERRIDABLE = 0;
const OVERRIDABLE = 1;

/** ISO dates compare correctly as strings. */
const isActiveOn = (pair: CodingPair, serviceDate: string): boolean =>
  pair.effectiveDate <= serviceDate && (pair.deletionDate === undefined || serviceDate <= pair.deletionDate);

const carriesOverride = (lineItems: readonly LineItem[]): boolean =>
  lineItems.some((lineItem) => lineItem.modifiers.some((modifier) => OVERRIDE_MODIFIERS.has(modifier)));

const applies = (pair: CodingPair, involved: readonly LineItem[]): boolean => {
  if (pair.modifierIndicator === NEVER_OVERRIDABLE) return true;
  if (pair.modifierIndicator === OVERRIDABLE) return !carriesOverride(involved);
  return false;
};

const toFinding = (pair: CodingPair, wholes: readonly LineItem[], parts: readonly LineItem[], snapshotDate: string): Finding => ({
  check: "unbundling",
  kind: "error",
  lineItemIds: [...wholes, ...parts].map((lineItem) => lineItem.id),
  // The component is what should not have been billed separately.
  amountInQuestionCents: parts.reduce((total, lineItem) => total + lineItem.amountCents, 0),
  evidence: {
    source: "reference-data",
    snapshotDate,
    summary:
      `Medicare's correct-coding edits treat code ${pair.columnTwo} as part of code ${pair.columnOne} ` +
      `(in force since ${pair.effectiveDate}). Both are billed for ${wholes[0].serviceDate}.`,
  },
});

/** Unbundling Check: a component billed beside the service that already includes it. */
export function checkUnbundling(lineItems: readonly LineItem[], referenceData: ReferenceData): Finding[] {
  const serviceDates = [...new Set(lineItems.map((lineItem) => lineItem.serviceDate))];

  return serviceDates.flatMap((serviceDate) => {
    const onDate = lineItems.filter((lineItem) => lineItem.serviceDate === serviceDate);
    return referenceData.codingPairs
      .filter((pair) => isActiveOn(pair, serviceDate))
      .flatMap((pair) => {
        const wholes = onDate.filter((lineItem) => lineItem.code === pair.columnOne);
        const parts = onDate.filter((lineItem) => lineItem.code === pair.columnTwo);
        const isBilledTogether = wholes.length > 0 && parts.length > 0;
        return isBilledTogether && applies(pair, [...wholes, ...parts])
          ? [toFinding(pair, wholes, parts, referenceData.snapshotDate)]
          : [];
      });
  });
}
