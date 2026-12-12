import { describe, expect, test } from "vitest";
import { PRICE_OUTLIER_THRESHOLD, auditLineItems, medicareMultiple } from "./audit";
import type { LineItem, ReferenceData } from "./types";

const EMPTY_REFERENCE_DATA: ReferenceData = {
  snapshotDate: "2026-10-01",
  unitLimits: {},
  codingPairs: [],
  medicareRatesCents: {},
};
const REFERENCE_DATA = EMPTY_REFERENCE_DATA;

const withReferenceData = (overrides: Partial<ReferenceData>): ReferenceData => ({ ...EMPTY_REFERENCE_DATA, ...overrides });

// Invented codes: tests never depend on licensed data (ADR 0002).
const line = (overrides: Partial<LineItem> & Pick<LineItem, "id">): LineItem => ({
  code: "T0001",
  modifiers: [],
  serviceDate: "2026-11-03",
  units: 1,
  amountCents: 12_000,
  label: "test service",
  ...overrides,
});

describe("Duplicate Check", () => {
  test("raises one Error Finding when the same code, date and modifiers appear on two Line Items", () => {
    const findings = auditLineItems([line({ id: "a" }), line({ id: "b" })], REFERENCE_DATA);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      check: "duplicate",
      kind: "error",
      lineItemIds: ["a", "b"],
      amountInQuestionCents: 12_000,
    });
    expect(findings[0].evidence.source).toBe("bill");
  });

  test("raises no Finding when the same code and date carry different modifiers", () => {
    const findings = auditLineItems(
      [line({ id: "left", modifiers: ["LT"] }), line({ id: "right", modifiers: ["RT"] })],
      REFERENCE_DATA,
    );

    expect(findings).toEqual([]);
  });

  test("treats modifiers as the same set regardless of the order they were printed in", () => {
    const findings = auditLineItems(
      [line({ id: "a", modifiers: ["26", "LT"] }), line({ id: "b", modifiers: ["LT", "26"] })],
      REFERENCE_DATA,
    );

    expect(findings).toHaveLength(1);
  });

  test("raises no Finding when the same code is billed on different dates", () => {
    const findings = auditLineItems(
      [line({ id: "a" }), line({ id: "b", serviceDate: "2026-11-04" })],
      REFERENCE_DATA,
    );

    expect(findings).toEqual([]);
  });

  test("raises one Finding covering every repeat when a line appears three times", () => {
    const findings = auditLineItems([line({ id: "a" }), line({ id: "b" }), line({ id: "c" })], REFERENCE_DATA);

    expect(findings).toHaveLength(1);
    expect(findings[0].lineItemIds).toEqual(["a", "b", "c"]);
    // The first line is owed; the two repeats are in question.
    expect(findings[0].amountInQuestionCents).toBe(24_000);
  });

  test("raises a separate Finding for each duplicated service", () => {
    const findings = auditLineItems(
      [line({ id: "a" }), line({ id: "b" }), line({ id: "c", code: "T0002" }), line({ id: "d", code: "T0002" })],
      REFERENCE_DATA,
    );

    expect(findings.map((finding) => finding.lineItemIds)).toEqual([["a", "b"], ["c", "d"]]);
  });

  test("names the code and date in the Evidence so the patient can repeat the argument", () => {
    const [finding] = auditLineItems([line({ id: "a" }), line({ id: "b" })], REFERENCE_DATA);

    expect(finding.evidence.summary).toContain("T0001");
    expect(finding.evidence.summary).toContain("2026-11-03");
  });

  test("returns no Findings for an empty Bill", () => {
    expect(auditLineItems([], REFERENCE_DATA)).toEqual([]);
  });

  test("does not mutate the Line Items it is given", () => {
    const lineItems = Object.freeze([Object.freeze(line({ id: "a" })), Object.freeze(line({ id: "b" }))]);

    expect(() => auditLineItems(lineItems, REFERENCE_DATA)).not.toThrow();
  });
});

describe("Quantity Anomaly Check", () => {
  const limits = withReferenceData({
    unitLimits: { T0001: { maxUnits: 2, basis: "line" }, T0002: { maxUnits: 3, basis: "date" } },
  });

  test("raises an Error Finding when one Line Item carries more units than the limit", () => {
    const findings = auditLineItems([line({ id: "a", units: 5, amountCents: 50_000 })], limits);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: "quantity-anomaly", kind: "error", lineItemIds: ["a"] });
    // 3 units over the limit at 10,000 cents each.
    expect(findings[0].amountInQuestionCents).toBe(30_000);
    expect(findings[0].evidence).toMatchObject({ source: "reference-data", snapshotDate: "2026-10-01" });
    expect(findings[0].evidence.summary).toContain("2");
  });

  test("raises no Finding when units equal the limit", () => {
    expect(auditLineItems([line({ id: "a", units: 2 })], limits)).toEqual([]);
  });

  test("raises no Finding for a code with no published limit", () => {
    expect(auditLineItems([line({ id: "a", code: "T0099", units: 40 })], limits)).toEqual([]);
  });

  test("adds up units across Line Items when the limit applies to the whole service date", () => {
    const findings = auditLineItems(
      [
        line({ id: "a", code: "T0002", units: 2, amountCents: 20_000, modifiers: ["LT"] }),
        line({ id: "b", code: "T0002", units: 2, amountCents: 20_000, modifiers: ["RT"] }),
      ],
      limits,
    );

    expect(findings).toHaveLength(1);
    expect(findings[0].lineItemIds).toEqual(["a", "b"]);
    // 4 units billed, 3 allowed: 1 unit in question at 10,000 cents.
    expect(findings[0].amountInQuestionCents).toBe(10_000);
  });

  test("does not add up units across different dates for a per-date limit", () => {
    const findings = auditLineItems(
      [line({ id: "a", code: "T0002", units: 2 }), line({ id: "b", code: "T0002", units: 2, serviceDate: "2026-11-04" })],
      limits,
    );

    expect(findings).toEqual([]);
  });

  test("does not add up units across Line Items for a per-line limit", () => {
    const findings = auditLineItems(
      [line({ id: "a", units: 2, modifiers: ["LT"] }), line({ id: "b", units: 2, modifiers: ["RT"] })],
      limits,
    );

    expect(findings).toEqual([]);
  });
});

describe("Unbundling Check", () => {
  const pair = (overrides: Partial<ReferenceData["codingPairs"][number]> = {}) =>
    withReferenceData({
      codingPairs: [
        { columnOne: "T0010", columnTwo: "T0011", effectiveDate: "2020-01-01", modifierIndicator: 0, ...overrides },
      ],
    });
  const whole = (overrides: Partial<LineItem> = {}) => line({ id: "whole", code: "T0010", amountCents: 80_000, ...overrides });
  const part = (overrides: Partial<LineItem> = {}) => line({ id: "part", code: "T0011", amountCents: 15_000, ...overrides });

  test("raises an Error Finding when a component is billed beside the service that includes it", () => {
    const findings = auditLineItems([whole(), part()], pair());

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      check: "unbundling",
      kind: "error",
      lineItemIds: ["whole", "part"],
      // Only the component is in question.
      amountInQuestionCents: 15_000,
    });
    expect(findings[0].evidence.source).toBe("reference-data");
    expect(findings[0].evidence.summary).toContain("T0010");
    expect(findings[0].evidence.summary).toContain("T0011");
  });

  test("finds the pair whichever order the Line Items are printed in", () => {
    expect(auditLineItems([part(), whole()], pair())).toHaveLength(1);
  });

  test("raises no Finding when the two codes are billed on different dates", () => {
    expect(auditLineItems([whole(), part({ serviceDate: "2026-11-04" })], pair())).toEqual([]);
  });

  test("raises no Finding when the pair was deleted before the service date", () => {
    expect(auditLineItems([whole(), part()], pair({ deletionDate: "2026-06-30" }))).toEqual([]);
  });

  test("still raises a Finding on the last day a pair was in force", () => {
    expect(auditLineItems([whole(), part()], pair({ deletionDate: "2026-11-03" }))).toHaveLength(1);
  });

  test("raises no Finding when the pair took effect after the service date", () => {
    expect(auditLineItems([whole(), part()], pair({ effectiveDate: "2027-01-01" }))).toEqual([]);
  });

  test("raises no Finding for an overridable pair when the Bill carries an overriding modifier", () => {
    const findings = auditLineItems([whole(), part({ modifiers: ["59"] })], pair({ modifierIndicator: 1 }));

    expect(findings).toEqual([]);
  });

  test("raises a Finding for an overridable pair when no overriding modifier is present", () => {
    const findings = auditLineItems([whole(), part({ modifiers: ["TC"] })], pair({ modifierIndicator: 1 }));

    expect(findings).toHaveLength(1);
  });

  test("raises a Finding for a never-overridable pair even with a modifier", () => {
    const findings = auditLineItems([whole(), part({ modifiers: ["59"] })], pair({ modifierIndicator: 0 }));

    expect(findings).toHaveLength(1);
  });

  test("raises no Finding for a pair marked not applicable", () => {
    expect(auditLineItems([whole(), part()], pair({ modifierIndicator: 9 }))).toEqual([]);
  });
});

describe("Price Outlier Check", () => {
  const rates = withReferenceData({ medicareRatesCents: { T0001: 10_000 } });

  test("raises a Negotiable Finding when the charge is exactly the threshold multiple of the Medicare rate", () => {
    const findings = auditLineItems([line({ id: "a", amountCents: 10_000 * PRICE_OUTLIER_THRESHOLD })], rates);

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: "price-outlier", kind: "negotiable", lineItemIds: ["a"] });
    // The amount above the Medicare rate.
    expect(findings[0].amountInQuestionCents).toBe(10_000 * (PRICE_OUTLIER_THRESHOLD - 1));
    expect(findings[0].evidence).toMatchObject({ source: "reference-data", snapshotDate: "2026-10-01" });
  });

  test("raises no Finding just below the threshold", () => {
    const findings = auditLineItems([line({ id: "a", amountCents: 10_000 * PRICE_OUTLIER_THRESHOLD - 1 })], rates);

    expect(findings).toEqual([]);
  });

  test("compares the charge per unit, not the line total", () => {
    // 4 units at 12,000 cents each is 1.2 times the rate, however large the total.
    expect(auditLineItems([line({ id: "a", units: 4, amountCents: 48_000 })], rates)).toEqual([]);
  });

  test("raises no Finding for a code with no Medicare rate", () => {
    expect(auditLineItems([line({ id: "a", code: "T0099", amountCents: 9_000_000 })], rates)).toEqual([]);
  });

  test("uses a threshold of five", () => {
    expect(PRICE_OUTLIER_THRESHOLD).toBe(5);
  });
});

describe("medicareMultiple", () => {
  const rates = withReferenceData({ medicareRatesCents: { T0001: 10_000 } });

  test("reports how many times the Medicare rate a Line Item charges per unit", () => {
    expect(medicareMultiple(line({ id: "a", units: 2, amountCents: 50_000 }), rates)).toBe(2.5);
  });

  test("reports nothing for a code with no Medicare rate", () => {
    expect(medicareMultiple(line({ id: "a", code: "T0099" }), rates)).toBeUndefined();
  });

  test("reports nothing when units are not a positive number", () => {
    expect(medicareMultiple(line({ id: "a", units: 0 }), rates)).toBeUndefined();
  });
});

describe("auditLineItems", () => {
  test("reports Findings from every Check on one Bill", () => {
    const referenceData = withReferenceData({
      unitLimits: { T0001: { maxUnits: 1, basis: "line" } },
      codingPairs: [{ columnOne: "T0010", columnTwo: "T0011", effectiveDate: "2020-01-01", modifierIndicator: 0 }],
      medicareRatesCents: { T0020: 1_000 },
    });

    const findings = auditLineItems(
      [
        line({ id: "dup1", code: "T0005" }),
        line({ id: "dup2", code: "T0005" }),
        line({ id: "qty", units: 3 }),
        line({ id: "whole", code: "T0010" }),
        line({ id: "part", code: "T0011" }),
        line({ id: "price", code: "T0020", amountCents: 90_000 }),
      ],
      referenceData,
    );

    expect(findings.map((finding) => finding.check).sort()).toEqual([
      "duplicate",
      "price-outlier",
      "quantity-anomaly",
      "unbundling",
    ]);
  });
});
