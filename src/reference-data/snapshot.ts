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
  /** Compact rows: [columnOne, columnTwo, effectiveDate, deletionDate or "", modifierIndicator]. */
  codingPairs: z.array(z.tuple([z.string(), z.string(), z.string(), z.string(), z.string()])).nullable(),
});

export type Snapshot = z.infer<typeof Snapshot>;

/** Where each table came from, in words the patient can read. */
export type Provenance = Readonly<{ rates: string; unitLimits: string; codingPairs: string; isAllIllustrative: boolean }>;

export type LoadedReferenceData = Readonly<{
  /** Reference Data narrowed to the coding pairs that could apply to these Line Items. */
  forLineItems: (lineItems: readonly Pick<LineItem, "code">[]) => ReferenceData;
  provenance: Provenance;
}>;

type PairRow = NonNullable<Snapshot["codingPairs"]>[number];

const toPair = ([columnOne, columnTwo, effectiveDate, deletionDate, indicator]: PairRow): CodingPair => ({
  columnOne,
  columnTwo,
  effectiveDate,
  ...(deletionDate ? { deletionDate } : {}),
  modifierIndicator: indicator === "0" ? 0 : indicator === "1" ? 1 : 9,
});

const indexByColumnOne = (pairs: readonly CodingPair[]): ReadonlyMap<string, readonly CodingPair[]> =>
  pairs.reduce((index, pair) => {
    const existing = index.get(pair.columnOne);
    if (existing) existing.push(pair);
    else index.set(pair.columnOne, [pair]);
    return index;
  }, new Map<string, CodingPair[]>());

const cms = (file: string) => `CMS file ${file}`;

export function loadReferenceData(snapshot: Snapshot | undefined, illustrative: ReferenceData): LoadedReferenceData {
  const pairs = snapshot?.codingPairs ? snapshot.codingPairs.map(toPair) : illustrative.codingPairs;
  const pairsByColumnOne = indexByColumnOne(pairs);
  const base = {
    snapshotDate: snapshot?.builtAt ?? illustrative.snapshotDate,
    medicareRatesCents: snapshot?.medicareRatesCents ?? illustrative.medicareRatesCents,
    unitLimits: snapshot?.unitLimits ?? illustrative.unitLimits,
  };

  return {
    // The full pair table has millions of rows; a Bill only needs the pairs led by its own codes.
    forLineItems: (lineItems) => ({
      ...base,
      codingPairs: [...new Set(lineItems.map((lineItem) => lineItem.code))].flatMap((code) => pairsByColumnOne.get(code) ?? []),
    }),
    provenance: {
      rates: snapshot?.medicareRatesCents && snapshot.sources.rates ? cms(snapshot.sources.rates) : ILLUSTRATIVE,
      unitLimits: snapshot?.unitLimits && snapshot.sources.unitLimits ? cms(snapshot.sources.unitLimits) : ILLUSTRATIVE,
      codingPairs: snapshot?.codingPairs && snapshot.sources.codingPairs ? cms(snapshot.sources.codingPairs) : ILLUSTRATIVE,
      isAllIllustrative: !snapshot?.medicareRatesCents && !snapshot?.unitLimits && !snapshot?.codingPairs,
    },
  };
}
