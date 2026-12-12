import { describe, expect, test } from "vitest";
import { auditLineItems } from "@/audit/audit";
import { SAMPLE_BILLS, ILLUSTRATIVE_REFERENCE_DATA } from "./sample-bills";

const checksFor = (billId: string) => {
  const bill = SAMPLE_BILLS.find((sample) => sample.id === billId);
  if (!bill) throw new Error(`No sample Bill called ${billId}`);
  return auditLineItems(bill.lineItems, ILLUSTRATIVE_REFERENCE_DATA).map((finding) => finding.check);
};

describe("sample Bills", () => {
  test("the everything Bill produces exactly one Finding per Check", () => {
    expect(checksFor("everything")).toEqual(["duplicate", "unbundling", "quantity-anomaly", "price-outlier"]);
  });

  test("the duplicate Bill produces only a Duplicate Finding", () => {
    expect(checksFor("duplicate")).toEqual(["duplicate"]);
  });

  test("the clean Bill produces no Findings", () => {
    expect(checksFor("clean")).toEqual([]);
  });
});
