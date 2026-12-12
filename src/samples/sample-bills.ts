import type { LineItem, ReferenceData } from "@/audit/types";

/** A Bill as shown in the ledger. Everything here is synthetic. */
export type SampleBill = Readonly<{
  id: string;
  name: string;
  provider: string;
  patient: string;
  accountNumber: string;
  statementDate: string;
  lineItems: readonly LineItem[];
}>;

const VISIT_DATE = "2026-11-03";

const lineItem = (id: string, code: string, label: string, amountCents: number, units = 1): LineItem => ({
  id,
  code,
  label,
  amountCents,
  units,
  modifiers: [],
  serviceDate: VISIT_DATE,
});

const EMERGENCY_VISIT: readonly LineItem[] = [
  lineItem("l1", "99284", "Emergency department visit", 184_500),
  lineItem("l2", "71046", "Chest imaging", 41_200),
  lineItem("l3", "85025", "Blood cell test", 9_800),
  lineItem("l4", "80053", "Blood chemistry test", 21_400),
  lineItem("l5", "96374", "Medication given by vein", 38_900),
  lineItem("l6", "J1885", "Anti-inflammatory injection", 6_400, 2),
];

const HOSPITAL = {
  provider: "Lakeshore General Hospital (sample)",
  patient: "Jordan Avery (sample patient)",
  statementDate: "2026-11-21",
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
      lineItem("l6", "J1885", "Anti-inflammatory injection", 25_600, 8),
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
export const SAMPLE_REFERENCE_DATA: ReferenceData = {
  snapshotDate: "2026-10-01",
  unitLimits: { J1885: { maxUnits: 4, basis: "date" } },
  codingPairs: [{ columnOne: "80053", columnTwo: "82947", effectiveDate: "2020-01-01", modifierIndicator: 0 }],
  medicareRatesCents: {
    "99284": 40_000,
    "71046": 3_400,
    "85025": 2_500,
    "80053": 6_000,
    "82947": 1_200,
    "96374": 9_000,
    J1885: 1_000,
  },
};
