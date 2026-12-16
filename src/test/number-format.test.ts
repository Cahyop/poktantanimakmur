import { describe, expect, it } from "vitest";
import { formatNominal, parseNominal } from "@/lib/number-format";

describe("format nominal", () => {
  it("adds Indonesian thousand separators without losing decimals or negative values", () => {
    expect(formatNominal("8029000")).toBe("8.029.000");
    expect(formatNominal("8029000,5")).toBe("8.029.000,5");
    expect(formatNominal("-8029000")).toBe("-8.029.000");
  });

  it("parses formatted nominal strings back to numbers", () => {
    expect(parseNominal("8.029.000")).toBe(8_029_000);
    expect(parseNominal("8.029.000,5")).toBe(8_029_000.5);
    expect(parseNominal("-8.029.000")).toBe(-8_029_000);
  });
});
