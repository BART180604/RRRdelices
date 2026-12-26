import { describe, expect, it } from "vitest";
import { addXof, formatXof, multiplyXof, parseXof } from "./money.js";

describe("XOF helpers", () => {
  it("parses an integer string without floating point", () => {
    expect(parseXof("1500")).toBe(1500n);
  });

  it("rejects decimal and negative strings", () => {
    expect(() => parseXof("1500.00")).toThrow();
    expect(() => parseXof("-1")).toThrow();
  });

  it("adds and multiplies exact bigint values", () => {
    expect(formatXof(addXof(1500n, 250n))).toBe("1750");
    expect(formatXof(multiplyXof(1500n, 2n))).toBe("3000");
  });

  it("rejects negative values", () => {
    expect(() => addXof(-1n, 2n)).toThrow();
  });
});
