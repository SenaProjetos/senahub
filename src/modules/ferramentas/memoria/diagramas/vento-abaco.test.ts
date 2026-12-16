import { describe, expect, it } from "vitest";
import { CURVAS_CA } from "../../calc/vento/abaco-ca";
import { svgAbaco } from "./vento-abaco";
import { coresForaDaPaleta } from "./vento-comum";

const conta = (svg: string, trecho: string) => svg.split(trecho).length - 1;

describe("svgAbaco", () => {
  const pontos = [
    { hSobreL1: 3, l1SobreL2: 0.5, rotulo: "Torre 0°/180°" },
    { hSobreL1: 1.5, l1SobreL2: 2, rotulo: "Torre 90°/270°" },
  ];

  it("começa com <svg, um <path por curva e um círculo por ponto (baixa e alta turbulência)", () => {
    for (const t of ["baixa", "alta"] as const) {
      const svg = svgAbaco(t, pontos);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(conta(svg, "<path")).toBe(CURVAS_CA[t].length);
      expect(conta(svg, "<circle")).toBe(pontos.length);
      expect(svg).not.toMatch(/NaN|Infinity/);
    }
  });

  it("escapa o rótulo", () => {
    const svg = svgAbaco("baixa", [{ hSobreL1: 2, l1SobreL2: 1, rotulo: "<b>&\"x\"" }]);
    expect(svg).toContain("&lt;b&gt;&amp;&quot;x&quot;");
    expect(svg).not.toContain("<b>");
  });

  it("ponto fora do ábaco é marcado na borda, com o aviso no rótulo", () => {
    const svg = svgAbaco("baixa", [{ hSobreL1: 0.2, l1SobreL2: 1.5, rotulo: "Embasamento 0°/180°" }]);
    expect(conta(svg, "<circle")).toBe(1);
    expect(svg).toContain("fora do ábaco");
    expect(svg).not.toMatch(/NaN|Infinity/);
  });

  it("toda cor vem da paleta do vento", () => {
    expect(coresForaDaPaleta(svgAbaco("baixa", pontos))).toEqual([]);
  });
});
