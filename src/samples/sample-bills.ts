import type { LineItem, ReferenceData } from "@/audit/types";

/** A Bill as shown in the ledger. Everything here is synthetic. */
export type SampleBill = Readonly<{
  id: string;
  name: string;
  provider: string;
  patient: string;
  accountNumber: string;
  billDate: string;
  lineItems: readonly LineItem[];
}>;

const VISIT_DATE = "2026-11-03";

const lineItem = (
  id: string,
  code: string,
  label: string,
  amountCents: number,
  units = 1,
  modifiers: readonly string[] = [],
): LineItem => ({ id, code, label, amountCents, units, modifiers, serviceDate: VISIT_DATE });

const EMERGENCY_VISIT: readonly LineItem[] = [
  // Modifier 25 marks the visit as separate from the procedures done the same day, which Medicare's
  // coding pairs accept as a reason to bill both. Without it the visit and the injection would be a Finding.
  lineItem("l1", "99284", "Emergency department visit", 52_000, 1, ["25"]),
  lineItem("l2", "71046", "Chest imaging", 41_200),
  lineItem("l3", "85025", "Blood cell test", 9_800),
  lineItem("l4", "80053", "Blood chemistry test", 21_400),
  lineItem("l5", "96374", "Medication given by vein", 16_500),
  lineItem("l6", "J1885", "Anti-inflammatory injection", 6_400, 2),
];

const HOSPITAL = {
  provider: "Lakeshore Emergency Physicians (sample)",
  patient: "Jordan Avery (sample patient)",
  billDate: "2026-11-21",
} as const;

export const SAMPLE_BILLS: readonly SampleBill[] = [
  {
    ...HOSPITAL,
    id: "everything",
    name: "Emergency visit, one of each Finding",
    accountNumber: "SAMPLE-0043",
    lineItems: [
      ...EMERGENCY_VISIT.slice(0, 3),
      lineItem("l3b", "85025", "Blood cell test", 9_800),
      EMERGENCY_VISIT[3],
      lineItem("l4b", "82947", "Blood sugar test", 4_800),
      EMERGENCY_VISIT[4],
      lineItem("l6", "J1885", "Anti-inflammatory injection", 38_400, 12),
    ],
  },
  {
    ...HOSPITAL,
    id: "duplicate",
    name: "Emergency visit, one line billed twice",
    accountNumber: "SAMPLE-0042",
    lineItems: [EMERGENCY_VISIT[0], EMERGENCY_VISIT[2], lineItem("l3b", "85025", "Blood cell test", 9_800), ...EMERGENCY_VISIT.slice(3)],
  },
  {
    ...HOSPITAL,
    id: "clean",
    name: "Emergency visit, nothing to contest",
    accountNumber: "SAMPLE-0041",
    lineItems: [EMERGENCY_VISIT[0], ...EMERGENCY_VISIT.slice(2)],
  },
];

export const DEFAULT_SAMPLE_BILL = SAMPLE_BILLS[0];

/**
 * Illustrative values so the sample Bills exercise every Check, including an
 * invented code pair. These are NOT
 * Medicare data: the real snapshot is built by the fetch script and is never
 * committed (ADR 0002).
 */
export const ILLUSTRATIVE_REFERENCE_DATA: ReferenceData = {
  snapshotDate: "2026-10-01",
  unitLimits: { J1885: { maxUnits: 4, basis: "date" } },
  codingPairs: [{ columnOne: "80053", columnTwo: "82947", effectiveDate: "2020-01-01", modifierIndicator: 0 }],
  // Lab and drug codes have no physician fee schedule rate, so they carry none here either.
  medicareRatesCents: { "99284": 12_000, "71046": 3_400, "96374": 3_800 },
};
