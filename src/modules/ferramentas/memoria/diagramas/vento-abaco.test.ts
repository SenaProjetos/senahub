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

  it("a legenda diz fora do ábaco exatamente quando o cálculo diz (a figura é desenhada além do domínio)", () => {
    // Deck de 24,9 × 6,2 m de uma torre real: ℓ1/ℓ2 = 0,249, abaixo de 0,25, mas dentro do desenho (0,2 a 4).
    expect(svgAbaco("baixa", [{ hSobreL1: 30.2 / 6.2, l1SobreL2: 6.2 / 24.9, rotulo: "Deck", ca: 1.2 }])).toContain("fora do ábaco");
    expect(svgAbaco("alta", [{ hSobreL1: 6.3, l1SobreL2: 1, rotulo: "Torre", ca: 1.2 }])).toContain("fora do ábaco");
    expect(svgAbaco("baixa", [{ hSobreL1: 2, l1SobreL2: 1, rotulo: "Torre", ca: 1.2 }])).not.toContain("fora do ábaco");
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

describe("svgAbaco — rótulos das curvas", () => {
  it("nenhum rótulo de curva encavala noutro (Figura 5: 1,6 e 1,5 no canto de cima)", () => {
    for (const t of ["baixa", "alta"] as const) {
      const svg = svgAbaco(t, []);
      const rotulos = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" text-anchor="(middle|end)" font-size="9.5"[^>]*>([\d,]+)<\/text>/g)].map(
        (m) => ({ x: Number(m[1]) - (m[3] === "end" ? 8 : 0), y: Number(m[2]), valor: m[4] }),
      );
      expect(rotulos).toHaveLength(CURVAS_CA[t].length);
      for (let i = 0; i < rotulos.length; i++) {
        for (let j = i + 1; j < rotulos.length; j++) {
          const [a, b] = [rotulos[i], rotulos[j]];
          const encavala = Math.abs(a.x - b.x) < 20 && Math.abs(a.y - b.y) < 12;
          expect(encavala, `${t}: ${a.valor} × ${b.valor}`).toBe(false);
        }
      }
    }
  });
});
