import { describe, expect, test } from "vitest";
import type { Finding } from "@/audit/types";
import { letterProblems, templateLetter, type LetterRequest } from "./letter";

const error: Finding = {
  check: "duplicate",
  kind: "error",
  lineItemIds: ["a", "b"],
  amountInQuestionCents: 9_800,
  evidence: { source: "bill", summary: "Code T0001 is billed 2 times for 2026-11-03." },
};

const negotiable: Finding = {
  check: "price-outlier",
  kind: "negotiable",
  lineItemIds: ["c"],
  amountInQuestionCents: 37_800,
  evidence: {
    source: "reference-data",
    snapshotDate: "2026-10-01",
    summary: "Code T0002 is charged at $412.00 per unit, 12.1× the national Medicare rate of $34.00.",
  },
};

const request = (findings: readonly Finding[]): LetterRequest => ({
  provider: "Lakeshore General Hospital",
  accountNumber: "SAMPLE-0043",
  billDate: "2026-11-21",
  findings,
});

describe("templateLetter", () => {
  test("asks for each Error to be corrected or justified, with its Evidence and amount", () => {
    const letter = templateLetter(request([error]));

    expect(letter).toContain("Code T0001 is billed 2 times for 2026-11-03.");
    expect(letter).toContain("$98.00");
    expect(letter).toMatch(/correct .* or .* document/i);
  });

  test("asks for a reduction, not a correction, for a Negotiable Finding", () => {
    const letter = templateLetter(request([negotiable]));

    expect(letter).toContain("12.1× the national Medicare rate");
    expect(letter).toMatch(/reduc/i);
    expect(letter).not.toMatch(/billing errors/i);
  });

  test("keeps Errors and Negotiable Findings in separate sections when both are contested", () => {
    const letter = templateLetter(request([negotiable, error]));

    expect(letter.indexOf("Code T0001")).toBeLessThan(letter.indexOf("Code T0002"));
  });

  test("names the provider, account and Bill date", () => {
    const letter = templateLetter(request([error]));

    expect(letter).toContain("Lakeshore General Hospital");
    expect(letter).toContain("SAMPLE-0043");
    expect(letter).toContain("November 21, 2026");
  });

  test("leaves out the account and date lines when the Bill does not print them", () => {
    const letter = templateLetter({ ...request([error]), accountNumber: "", billDate: "" });

    expect(letter).not.toContain("Account");
    expect(letter).not.toContain("dated");
  });

  test("says the requests rest on Medicare rules and leaves placeholders for the patient's details", () => {
    const letter = templateLetter(request([error]));

    expect(letter).toContain("Medicare");
    expect(letter).toContain("[Your name]");
  });

  test("never alleges wrongdoing", () => {
    expect(letterProblems(templateLetter(request([error, negotiable])), request([error, negotiable]))).toEqual([]);
  });
});

describe("letterProblems", () => {
  const good = templateLetter(request([error]));

  test("accepts a letter that states every contested Finding's amount", () => {
    expect(letterProblems(good, request([error]))).toEqual([]);
  });

  test("rejects a letter that alleges fraud", () => {
    expect(letterProblems(`${good}\nThis is fraud.`, request([error]))).not.toEqual([]);
  });

  test("rejects a letter that threatens legal action", () => {
    expect(letterProblems(`${good}\nI will sue.`, request([error]))).not.toEqual([]);
  });

  test("rejects a letter that leaves out a contested amount", () => {
    expect(letterProblems(good.replaceAll("$98.00", "an amount"), request([error]))).not.toEqual([]);
  });

  test("rejects a letter that names a dollar amount found nowhere in the Findings", () => {
    expect(letterProblems(`${good}\nPlease also refund $5,000.00.`, request([error]))).not.toEqual([]);
  });

  test("rejects an empty letter", () => {
    expect(letterProblems("  ", request([error]))).not.toEqual([]);
  });
});
