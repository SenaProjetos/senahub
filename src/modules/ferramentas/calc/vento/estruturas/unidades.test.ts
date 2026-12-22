import { describe, expect, it } from "vitest";
import { fmtKnTf, kNParaTf } from "./unidades";

describe("unidades", () => {
  it("kN para tf", () => {
    expect(kNParaTf(1)).toBeCloseTo(0.101972, 9);
  });
  it("fmtKnTf: sinal Unicode, vírgula e uma casa a mais em tf", () => {
    expect(fmtKnTf(-0.255, 2, "kN/m²")).toBe("−0,26 kN/m² (−0,026 tf/m²)");
  });
  it("fmtKnTf: positivo e outras unidades", () => {
    expect(fmtKnTf(1.5, 1, "kN/m")).toBe("1,5 kN/m (0,15 tf/m)");
    expect(fmtKnTf(10, 1, "kN")).toBe("10,0 kN (1,02 tf)");
  });
});
