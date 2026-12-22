import { describe, expect, it } from "vitest";

import { EXAGERO_MAXIMO, faixaDeCotas, RECORTE_PREDIO, svgPerfil, textoDoExagero } from "./vento-perfil";

/** Perfil de −3000 a +1000 m, de 30 em 30 m, com a cota dada pela função. */
function perfil(cota: (x: number) => number) {
  const pts = [];
  for (let x = -3000; x <= 1000; x += 30) pts.push({ distancia: x, cota: cota(x) });
  return pts;
}

const exagero = (svg: string) => Number(/data-exagero="([\d.]+)"/.exec(svg)?.[1]);

describe("faixaDeCotas", () => {
  it("desnível pequeno em quilômetros: o exagero para no máximo e a faixa cresce", () => {
    const f = faixaDeCotas(5, 15, 4000);
    expect(f.exagero).toBeCloseTo(EXAGERO_MAXIMO, 6);
    expect(f.yMax - f.yMin).toBeGreaterThan(10);
    expect(f.yMin).toBeCloseTo(5 - 1.2, 6);
  });
  it("desnível grande: a faixa é a das cotas com folga e o exagero fica abaixo do máximo", () => {
    const f = faixaDeCotas(0, 1000, 4000);
    expect(f.yMin).toBeCloseTo(-120, 6);
    expect(f.yMax).toBeCloseTo(1120, 6);
    expect(f.exagero).toBeLessThan(EXAGERO_MAXIMO);
  });
});

describe("textoDoExagero", () => {
  it("escreve o exagero, uma casa abaixo de 10", () => {
    expect(textoDoExagero(10)).toBe("escala vertical 10× a horizontal");
    expect(textoDoExagero(2.54)).toBe("escala vertical 2,5× a horizontal");
    expect(textoDoExagero(1.02)).toBe("escala vertical = horizontal");
  });
});

describe("svgPerfil", () => {
  const quasePlano = perfil((x) => (x > -200 && x < 0 ? 15 : 7));

  it("perfil inteiro de terreno quase plano: exagero no máximo, escrito no desenho", () => {
    const svg = svgPerfil(quasePlano, { tipo: "plano" });
    expect(exagero(svg)).toBeCloseTo(EXAGERO_MAXIMO, 1);
    expect(svg).toContain("escala vertical 10× a horizontal");
  });

  it("recorte no prédio: só o trecho, com as bordas no limite do recorte", () => {
    const svg = svgPerfil(quasePlano, { tipo: "plano" }, { recorte: RECORTE_PREDIO });
    expect(svg).toContain(">-200<");
    expect(svg).toContain(">100<");
    expect(svg).not.toContain(">-3000<");
    expect(exagero(svg)).toBeLessThanOrEqual(EXAGERO_MAXIMO + 1e-6);
  });

  it("recorte esconde os pontos A/B/C de fora dele, mas a legenda segue a do perfil inteiro", () => {
    const s1 = { tipo: "talude", dt: 40, thetaGraus: 10, distanciaAB: 230, distanciaDeB: 1000 } as const;
    const inteiro = svgPerfil(quasePlano, s1);
    const recorte = svgPerfil(quasePlano, s1, { recorte: RECORTE_PREDIO });
    expect(inteiro).toMatch(/>A</);
    expect(recorte).not.toMatch(/>A</);
    expect(recorte).toContain("Talude: dt = 40");
  });
});
