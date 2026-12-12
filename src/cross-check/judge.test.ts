import { describe, expect, test } from "vitest";
import { CROSS_CHECK_TOLERANCE, isSafeEndpoint, judgeRate } from "./judge";

describe("judgeRate", () => {
  test("confirms a live rate equal to the Reference Data rate", () => {
    expect(judgeRate(3_400, 3_400)).toBe("confirmed");
  });

  test("confirms a live rate at the edge of the tolerance", () => {
    expect(judgeRate(10_000, 10_000 * (1 + CROSS_CHECK_TOLERANCE))).toBe("confirmed");
    expect(judgeRate(10_000, 10_000 * (1 - CROSS_CHECK_TOLERANCE))).toBe("confirmed");
  });

  test("disagrees when the live rate is outside the tolerance", () => {
    expect(judgeRate(10_000, 11_001)).toBe("disagreed");
    expect(judgeRate(10_000, 8_999)).toBe("disagreed");
  });

  test("disagrees rather than confirming a missing or zero rate", () => {
    expect(judgeRate(10_000, 0)).toBe("disagreed");
    expect(judgeRate(0, 10_000)).toBe("disagreed");
  });
});

describe("isSafeEndpoint", () => {
  test("accepts a public https address", () => {
    expect(isSafeEndpoint("https://rates.example.com/mcp")).toBe(true);
  });

  test.each([
    "http://rates.example.com/mcp",
    "https://localhost/mcp",
    "https://127.0.0.1/mcp",
    "https://10.0.0.5/mcp",
    "https://[::1]/mcp",
    "https://intranet/mcp",
    "https://db.internal/mcp",
    "https://user:pass@rates.example.com/mcp",
    "file:///etc/passwd",
    "not a url",
  ])("refuses %s", (endpoint) => {
    expect(isSafeEndpoint(endpoint)).toBe(false);
  });
});
