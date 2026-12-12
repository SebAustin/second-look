import { describe, expect, test } from "vitest";
import type { ReferenceData } from "@/audit/types";
import { loadReferenceData, type Snapshot } from "./snapshot";

const illustrative: ReferenceData = {
  snapshotDate: "2026-10-01",
  unitLimits: { T0001: { maxUnits: 4, basis: "date" } },
  codingPairs: [{ columnOne: "T0010", columnTwo: "T0011", effectiveDate: "2020-01-01", modifierIndicator: 0 }],
  medicareRatesCents: { T0001: 1_000 },
};

const snapshot: Snapshot = {
  builtAt: "2026-12-12",
  sources: { rates: "rvu.zip / rates.csv", unitLimits: "mue.zip / mue.csv", codingPairs: "ptp-f1.zip" },
  medicareRatesCents: { T0001: 3_307 },
  unitLimits: { T0001: { maxUnits: 8, basis: "date" } },
  codingPairs: [
    ["T0020", "T0021", "2021-01-01", "", "1"],
    ["T0020", "T0022", "2019-01-01", "2024-06-30", "0"],
    ["T0030", "T0031", "2021-01-01", "", "9"],
  ],
};

const codes = (...list: string[]) => list.map((code) => ({ code }));

describe("loadReferenceData", () => {
  test("uses the illustrative tables and says so when there is no snapshot", () => {
    const loaded = loadReferenceData(undefined, illustrative);

    expect(loaded.forLineItems(codes("T0010"))).toEqual(illustrative);
    expect(loaded.provenance.isAllIllustrative).toBe(true);
    expect(loaded.provenance.rates).toContain("illustrative");
  });

  test("uses the snapshot's tables and names their source files", () => {
    const loaded = loadReferenceData(snapshot, illustrative);
    const referenceData = loaded.forLineItems(codes("T0001"));

    expect(referenceData.medicareRatesCents.T0001).toBe(3_307);
    expect(referenceData.unitLimits.T0001.maxUnits).toBe(8);
    expect(referenceData.snapshotDate).toBe("2026-12-12");
    expect(loaded.provenance).toMatchObject({ rates: "CMS file rvu.zip / rates.csv", isAllIllustrative: false });
  });

  test("falls back table by table, and labels the table that fell back", () => {
    const loaded = loadReferenceData({ ...snapshot, codingPairs: null, sources: { ...snapshot.sources, codingPairs: null } }, illustrative);

    expect(loaded.forLineItems(codes("T0010")).codingPairs).toEqual(illustrative.codingPairs);
    expect(loaded.provenance.codingPairs).toContain("illustrative");
    expect(loaded.provenance.rates).toContain("CMS file");
    expect(loaded.provenance.isAllIllustrative).toBe(false);
  });

  test("gives a Bill only the coding pairs led by its own codes", () => {
    const loaded = loadReferenceData(snapshot, illustrative);

    expect(loaded.forLineItems(codes("T0020", "T0020")).codingPairs.map((pair) => pair.columnTwo)).toEqual(["T0021", "T0022"]);
    expect(loaded.forLineItems(codes("T0099")).codingPairs).toEqual([]);
  });

  test("reads a compact pair row into dates and a modifier indicator", () => {
    const [open, deleted] = loadReferenceData(snapshot, illustrative).forLineItems(codes("T0020")).codingPairs;
    const [notApplicable] = loadReferenceData(snapshot, illustrative).forLineItems(codes("T0030")).codingPairs;

    expect(open).toEqual({ columnOne: "T0020", columnTwo: "T0021", effectiveDate: "2021-01-01", modifierIndicator: 1 });
    expect(deleted).toMatchObject({ deletionDate: "2024-06-30", modifierIndicator: 0 });
    expect(notApplicable.modifierIndicator).toBe(9);
  });
});
