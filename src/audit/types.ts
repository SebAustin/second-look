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

/** Dated snapshot of Medicare rule and rate tables. Tables arrive with later Checks. */
export type ReferenceData = Readonly<{
  snapshotDate: string;
}>;
