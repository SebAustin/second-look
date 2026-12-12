import { z } from "zod";
import type { CodingPair, LineItem, ReferenceData } from "@/audit/types";

/**
 * Turns the snapshot file written by scripts/build-reference-data.mts into Reference Data.
 * Any table the snapshot lacks falls back to the illustrative one, and the provenance says so.
 */

const ILLUSTRATIVE = "illustrative demo values, not Medicare data";

export const Snapshot = z.object({
  builtAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sources: z.object({ rates: z.string().nullable(), unitLimits: z.string().nullable(), codingPairs: z.string().nullable() }),
  medicareRatesCents: z.record(z.string(), z.number().int().positive()).nullable(),
  unitLimits: z.record(z.string(), z.object({ maxUnits: z.number().int().positive(), basis: z.enum(["line", "date"]) })).nullable(),
});

export type Snapshot = z.infer<typeof Snapshot>;

/** Where each table came from, in words the patient can read. */
export type Provenance = Readonly<{ rates: string; unitLimits: string; codingPairs: string; isAllIllustrative: boolean }>;

export type LoadedReferenceData = Readonly<{
  /** Reference Data narrowed to the coding pairs that could apply to these Line Items. */
  forLineItems: (lineItems: readonly Pick<LineItem, "code">[]) => ReferenceData;
  provenance: Provenance;
}>;

/** Parses one grouped line's entries ("two,effective,deletion,indicator;...") for a column-one code. */
const parsePairs = (columnOne: string, entries: string): CodingPair[] =>
  entries.split(";").flatMap((entry) => {
    const [columnTwo, effectiveDate, deletionDate, indicator] = entry.split(",");
    if (!columnTwo || !effectiveDate) return [];
    return [
      {
        columnOne,
        columnTwo,
        effectiveDate,
        ...(deletionDate ? { deletionDate } : {}),
        modifierIndicator: indicator === "0" ? 0 : indicator === "1" ? 1 : 9,
      } satisfies CodingPair,
    ];
  });

/** One string per column-one code: the full table has millions of pairs, and a Bill needs only a few codes' worth. */
const indexPairsText = (pairsText: string): ReadonlyMap<string, string> =>
  new Map(
    pairsText.split("\n").flatMap((line) => {
      const tab = line.indexOf("\t");
      return tab > 0 ? [[line.slice(0, tab), line.slice(tab + 1)] as const] : [];
    }),
  );

const indexIllustrative = (pairs: readonly CodingPair[]): ReadonlyMap<string, readonly CodingPair[]> =>
  pairs.reduce((index, pair) => index.set(pair.columnOne, [...(index.get(pair.columnOne) ?? []), pair]), new Map<string, readonly CodingPair[]>());

const cms = (file: string) => `CMS file ${file}`;

/**
 * @param pairsText the grouped coding-pair file written beside the snapshot, when it exists
 */
export function loadReferenceData(snapshot: Snapshot | undefined, pairsText: string | undefined, illustrative: ReferenceData): LoadedReferenceData {
  const realPairs = pairsText === undefined ? undefined : indexPairsText(pairsText);
  const illustrativePairs = indexIllustrative(illustrative.codingPairs);
  const pairsLedBy = (code: string): readonly CodingPair[] =>
    realPairs ? parsePairs(code, realPairs.get(code) ?? "") : (illustrativePairs.get(code) ?? []);

  const base = {
    snapshotDate: snapshot?.builtAt ?? illustrative.snapshotDate,
    medicareRatesCents: snapshot?.medicareRatesCents ?? illustrative.medicareRatesCents,
    unitLimits: snapshot?.unitLimits ?? illustrative.unitLimits,
  };
  const hasRealPairs = realPairs !== undefined && Boolean(snapshot?.sources.codingPairs);

  return {
    forLineItems: (lineItems) => ({
      ...base,
      codingPairs: [...new Set(lineItems.map((lineItem) => lineItem.code))].flatMap(pairsLedBy),
    }),
    provenance: {
      rates: snapshot?.medicareRatesCents && snapshot.sources.rates ? cms(snapshot.sources.rates) : ILLUSTRATIVE,
      unitLimits: snapshot?.unitLimits && snapshot.sources.unitLimits ? cms(snapshot.sources.unitLimits) : ILLUSTRATIVE,
      codingPairs: hasRealPairs && snapshot?.sources.codingPairs ? `CMS files ${snapshot.sources.codingPairs}` : ILLUSTRATIVE,
      isAllIllustrative: !snapshot?.medicareRatesCents && !snapshot?.unitLimits && !hasRealPairs,
    },
  };
}
