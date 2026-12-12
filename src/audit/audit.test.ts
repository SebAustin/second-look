import { describe, expect, test } from "vitest";
import { auditLineItems } from "./audit";
import type { LineItem, ReferenceData } from "./types";

const REFERENCE_DATA: ReferenceData = { snapshotDate: "2026-10-01" };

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
