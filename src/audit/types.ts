/** Domain types. Vocabulary follows GLOSSARY.md. Money is integer cents. */

export type LineItem = Readonly<{
  id: string;
  /** Procedure code exactly as printed on the Bill. */
  code: string;
  modifiers: readonly string[];
  /** ISO date, YYYY-MM-DD. */
  serviceDate: string;
  units: number;
  amountCents: number;
  /** Our own plain-language category label. Never a CPT descriptor (ADR 0002). */
  label: string;
}>;

export type CheckName = "duplicate" | "unbundling" | "price-outlier" | "quantity-anomaly";

export type FindingKind = "error" | "negotiable";

export type Evidence = Readonly<{
  /** Where the proof lives: the Bill's own lines, or a Reference Data row. */
  source: "bill" | "reference-data";
  summary: string;
  snapshotDate?: string;
}>;

export type Finding = Readonly<{
  check: CheckName;
  kind: FindingKind;
  lineItemIds: readonly string[];
  amountInQuestionCents: number;
  evidence: Evidence;
}>;

/** Whether a units limit applies to each Line Item or to a whole service date. */
export type UnitLimitBasis = "line" | "date";

export type UnitLimit = Readonly<{ maxUnits: number; basis: UnitLimitBasis }>;

/**
 * A correct-coding pair: columnTwo is a component of columnOne and should not be billed beside it.
 * modifierIndicator: 0 = never overridable, 1 = a modifier may override, 9 = not applicable.
 */
export type CodingPair = Readonly<{
  columnOne: string;
  columnTwo: string;
  effectiveDate: string;
  deletionDate?: string;
  modifierIndicator: 0 | 1 | 9;
}>;

/** Dated snapshot of Medicare rule and rate tables. */
export type ReferenceData = Readonly<{
  snapshotDate: string;
  unitLimits: Readonly<Record<string, UnitLimit>>;
  codingPairs: readonly CodingPair[];
  /** National Medicare rate per unit, in cents. */
  medicareRatesCents: Readonly<Record<string, number>>;
}>;
