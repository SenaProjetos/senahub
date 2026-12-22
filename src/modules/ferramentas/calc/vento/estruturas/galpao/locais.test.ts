import { describe, expect, it } from "vitest";
import { locaisCalhaCentral } from "../coeficientes";
import type { EntradaGalpao } from "./entrada";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { acoesLocais, type AcaoLocal } from "./locais";
import type { Superficie } from "./zonas";
import { topoDoTrecho, zonasDaDirecao } from "./zonas";

const rodar = (sobre: Partial<EntradaGalpao>, d: 0 | 90 | 180 | 270 = 0) => {
  const e = galpaoDeReferencia(sobre);
  const g = geometriaGalpao(e);
  return { g, ...acoesLocais(g, e.cobertura, d) };
};

const achar = (acoes: AcaoLocal[], superficie: Superficie, faixa: string) => {
  const r = acoes.filter((a) => a.superficie === superficie && a.faixa === faixa);
  expect(r, `${superficie} ${faixa}`).toHaveLength(1);
  return r[0]!;
};

const faixasDaCobertura = (acoes: AcaoLocal[]) =>
  acoes.filter((a) => a.superficie === "agua_1" || a.superficie === "agua_2").map((a) => a.faixa);

describe("acoesLocais — paredes (Nota 4 da Tab. 6)", () => {
  it("memorial a 0°: cpe médio −0,9 nas duas paredes paralelas, faixa de 6 m na ponta de barlavento", () => {
    const { acoes, pendencias, avisos } = rodar({}, 0);
    expect(pendencias).toEqual([]);
    expect(avisos).toEqual([]);
    for (const s of ["parede_y0", "parede_yb"] as const) {
      const a = achar(acoes, s, "Faixa de barlavento da parede");
      expect(a.cpe).toBeCloseTo(-0.9, 6);
      expect(a.rets).toEqual([{ u0: 0, u1: 6, v0: 0, v1: 6 }]);
      expect(a.origem).toBe("Tab. 6 — cpe médio, h/b = 0,20, a/b = 1,33");
    }
    expect(acoes.some((a) => a.superficie === "empena_x0" || a.superficie === "empena_xa")).toBe(false);
  });

  it("a 180°: a faixa fica na ponta x = a", () => {
    const { acoes } = rodar({}, 180);
    expect(achar(acoes, "parede_y0", "Faixa de barlavento da parede").rets).toEqual([{ u0: 34, u1: 40, v0: 0, v1: 6 }]);
  });

  it("a 90° e 270°: as paralelas são as empenas, faixa a partir do lado de barlavento, recortada pelo telhado", () => {
    const { g, acoes } = rodar({}, 90);
    const e = achar(acoes, "empena_x0", "Faixa de barlavento da parede");
    expect(e.cpe).toBeCloseTo(-0.9, 6);
    expect(e.rets).toHaveLength(1);
    expect(e.rets[0]).toMatchObject({ u0: 0, u1: 6, v0: 0 });
    expect(e.rets[0]!.v1).toBeCloseTo(topoDoTrecho(g, "duas_aguas", 0, 6), 10);
    expect(e.rets[0]!.v1).toBeCloseTo(6 + g.c * (6 / 15), 10);
    expect(acoes.some((a) => a.superficie === "parede_y0")).toBe(false);
    const o = rodar({}, 270).acoes;
    expect(achar(o, "empena_xa", "Faixa de barlavento da parede").rets[0]).toMatchObject({ u0: 24, u1: 30 });
  });

  it("uma água a 0°: a parede alta (y = 0) tem a altura H", () => {
    const { g, acoes } = rodar({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 25 } });
    expect(achar(acoes, "parede_y0", "Faixa de barlavento da parede").rets[0]!.v1).toBeCloseTo(g.H, 10);
    expect(achar(acoes, "parede_yb", "Faixa de barlavento da parede").rets[0]!.v1).toBeCloseTo(g.h, 10);
  });

  it("h/b acima de 6: pendência da Tab. 6 (mesma frase das zonas) e nenhuma faixa de parede", () => {
    const e = galpaoDeReferencia({ a: 10, b: 5, h: 40 });
    const g = geometriaGalpao(e);
    const r = acoesLocais(g, "duas_aguas", 0);
    expect(r.acoes.some((a) => a.superficie === "parede_y0")).toBe(false);
    expect(r.pendencias).toHaveLength(2);
    expect(r.pendencias.every((p) => p.codigo === "fora_da_tabela")).toBe(true);
    const doZonas = zonasDaDirecao(g, "duas_aguas", 0, false).pendencias.map((p) => p.mensagem);
    for (const p of r.pendencias) expect(doZonas).toContain(p.mensagem);
  });

  it("a/b > 4: usa a linha 2–4 com o mesmo aviso das zonas", () => {
    const { avisos, acoes } = rodar({ a: 150, b: 30 });
    expect(avisos).toContain("Tabela 6 com a/b > 4: usada a linha 2 ≤ a/b ≤ 4");
    expect(achar(acoes, "parede_y0", "Faixa de barlavento da parede").cpe).toBeCloseTo(-1.0, 6);
  });
});

describe("acoesLocais — duas águas (Tab. 7, memorial θ = 8°)", () => {
  const { g, acoes, pendencias } = rodar({});

  it("oitão: largura y nas duas empenas, nas duas águas", () => {
    expect(pendencias).toEqual([]);
    const o1 = achar(acoes, "agua_1", "Oitão");
    expect(o1.cpe).toBeCloseTo(-1.4, 6);
    expect(o1.rets).toEqual([
      { u0: 0, u1: 4.5, v0: 0, v1: 15 },
      { u0: 35.5, u1: 40, v0: 0, v1: 15 },
    ]);
    expect(o1.origem).toBe("Tab. 7 — cpe médio, θ = 8,0°, h/b = 0,20");
    expect(achar(acoes, "agua_2", "Oitão").rets[0]).toEqual({ u0: 0, u1: 4.5, v0: 15, v1: 30 });
  });

  it("canto do beiral: x1 × y nos quatro cantos, sem o oitão", () => {
    expect(g.x1).toBe(10);
    const c1 = achar(acoes, "agua_1", "Canto do beiral");
    expect(c1.cpe).toBeCloseTo(-1.4, 6);
    expect(c1.rets).toEqual([
      { u0: 4.5, u1: 10, v0: 0, v1: 4.5 },
      { u0: 30, u1: 35.5, v0: 0, v1: 4.5 },
    ]);
    expect(achar(acoes, "agua_2", "Canto do beiral").rets[0]).toEqual({ u0: 4.5, u1: 10, v0: 25.5, v1: 30 });
  });

  it("beiral: largura y entre os cantos", () => {
    const b1 = achar(acoes, "agua_1", "Beiral");
    expect(b1.cpe).toBeCloseTo(-1.2, 6);
    expect(b1.rets).toEqual([{ u0: 10, u1: 30, v0: 0, v1: 4.5 }]);
    expect(achar(acoes, "agua_2", "Beiral").rets).toEqual([{ u0: 10, u1: 30, v0: 25.5, v1: 30 }]);
  });

  it("cumeeira: y de cada lado, entre os oitões", () => {
    const c1 = achar(acoes, "agua_1", "Cumeeira");
    expect(c1.cpe).toBeCloseTo(-1.2, 6);
    expect(c1.rets).toEqual([{ u0: 4.5, u1: 35.5, v0: 10.5, v1: 15 }]);
    expect(achar(acoes, "agua_2", "Cumeeira").rets).toEqual([{ u0: 4.5, u1: 35.5, v0: 15, v1: 19.5 }]);
  });

  it("a lista da cobertura é a mesma nas quatro direções", () => {
    const base = acoesLocais(g, "duas_aguas", 0).acoes.filter((a) => a.superficie.startsWith("agua"));
    for (const d of [90, 180, 270] as const) {
      const outra = acoesLocais(g, "duas_aguas", d).acoes.filter((a) => a.superficie.startsWith("agua"));
      expect(outra).toEqual(base);
    }
  });

  it("θ 45° com h/b 0,2: só a cumeeira (−1,1); faixa com cpe nulo não sai", () => {
    const r = rodar({ inclinacao: { modo: "graus", valor: 45 } });
    expect(r.pendencias).toEqual([]);
    expect(new Set(faixasDaCobertura(r.acoes))).toEqual(new Set(["Cumeeira"]));
    expect(achar(r.acoes, "agua_1", "Cumeeira").cpe).toBeCloseTo(-1.1, 6);
  });

  it("θ fora da Tab. 7: pendência com a mesma frase das zonas e nada na cobertura", () => {
    const e = galpaoDeReferencia({ inclinacao: { modo: "graus", valor: 70 } });
    const gg = geometriaGalpao(e);
    const r = acoesLocais(gg, "duas_aguas", 0);
    expect(faixasDaCobertura(r.acoes)).toEqual([]);
    expect(r.pendencias).toHaveLength(1);
    expect(r.pendencias[0]!.codigo).toBe("fora_da_tabela");
    expect(zonasDaDirecao(gg, "duas_aguas", 0, false).pendencias.map((p) => p.mensagem)).toContain(r.pendencias[0]!.mensagem);
  });
});

describe("acoesLocais — uma água (Tab. 8)", () => {
  const sobre: Partial<EntradaGalpao> = { cobertura: "uma_agua", a: 70, b: 30, inclinacao: { modo: "graus", valor: 25 } };

  it("θ 25°: L1 = L2 = −0,9; H1 −1,8, H2 −0,7, gabarito de oitão −2,0", () => {
    const { acoes, pendencias } = rodar(sobre);
    expect(pendencias).toEqual([]);
    expect(achar(acoes, "agua_1", "L1").cpe).toBeCloseTo(-0.9, 6);
    expect(achar(acoes, "agua_1", "L2").cpe).toBeCloseTo(-0.9, 6);
    expect(achar(acoes, "agua_1", "H1").cpe).toBeCloseTo(-1.8, 6);
    expect(achar(acoes, "agua_1", "H2").cpe).toBeCloseTo(-0.7, 6);
    expect(achar(acoes, "agua_1", "He").cpe).toBeCloseTo(-2.0, 6);
    expect(achar(acoes, "agua_1", "Le").cpe).toBeCloseTo(-2.0, 6);
  });

  it("H1/H2 são faixas de profundidade y no beiral alto e L1/L2 no baixo (o meio da água não tem ação local); He/Le a metade inteira", () => {
    const { acoes } = rodar(sobre);
    expect(achar(acoes, "agua_1", "H1").rets).toEqual([
      { u0: 4.5, u1: 30, v0: 0, v1: 4.5 },
      { u0: 40, u1: 65.5, v0: 0, v1: 4.5 },
    ]);
    expect(achar(acoes, "agua_1", "H2").rets).toEqual([{ u0: 30, u1: 40, v0: 0, v1: 4.5 }]);
    expect(achar(acoes, "agua_1", "L1").rets).toEqual([
      { u0: 4.5, u1: 30, v0: 25.5, v1: 30 },
      { u0: 40, u1: 65.5, v0: 25.5, v1: 30 },
    ]);
    expect(achar(acoes, "agua_1", "L2").rets).toEqual([{ u0: 30, u1: 40, v0: 25.5, v1: 30 }]);
    expect(achar(acoes, "agua_1", "He").rets).toEqual([
      { u0: 0, u1: 4.5, v0: 0, v1: 15 },
      { u0: 65.5, u1: 70, v0: 0, v1: 15 },
    ]);
    expect(achar(acoes, "agua_1", "Le").rets[0]).toEqual({ u0: 0, u1: 4.5, v0: 15, v1: 30 });
  });

  it("a < 2b: H1/L1 vão até a/2 e não sobra miolo (H2/L2 não saem)", () => {
    const { acoes } = rodar({ ...sobre, a: 40 });
    expect(achar(acoes, "agua_1", "H1").rets).toEqual([
      { u0: 4.5, u1: 20, v0: 0, v1: 4.5 },
      { u0: 20, u1: 35.5, v0: 0, v1: 4.5 },
    ]);
    expect(acoesLocais(geometriaGalpao(galpaoDeReferencia({ ...sobre, a: 40 })), "uma_agua", 0).acoes.map((a) => a.faixa)).not.toContain("H2");
  });

  it("θ < 5°: Tab. 7 pela Nota 2, com aviso, tudo em agua_1", () => {
    const { acoes, avisos, pendencias } = rodar({ ...sobre, inclinacao: { modo: "graus", valor: 3 } });
    expect(pendencias).toEqual([]);
    expect(avisos).toContain("Nota 2 da Tabela 8: telhado de uma água com θ < 5° calculado pela Tabela 7");
    expect(acoes.some((a) => a.superficie === "agua_2")).toBe(false);
    expect(achar(acoes, "agua_1", "Oitão").cpe).toBeLessThan(0);
  });

  it("θ > 30°: pendência da Tab. 8", () => {
    const { acoes, pendencias } = rodar({ ...sobre, inclinacao: { modo: "graus", valor: 35 } });
    expect(faixasDaCobertura(acoes)).toEqual([]);
    expect(pendencias.map((p) => p.codigo)).toEqual(["fora_da_tabela"]);
  });
});

describe("acoesLocais — calha central (Tab. 9)", () => {
  // a/b = 2, h = 15 (h/b = 0,5), θ −10°, platibanda 0,08·h.
  const sobre: Partial<EntradaGalpao> = {
    cobertura: "calha_central",
    a: 60,
    b: 30,
    h: 15,
    platibanda: 0.08 * 15,
    inclinacao: { modo: "graus", valor: 10 },
  };

  it("a/b = 2, θ −10°, h'p/h 0,08: beiral −1,8 até y, −1,5 até a/4, −1,0 até a/2; empena −1,2", () => {
    const { g, acoes, pendencias } = rodar(sobre);
    expect(pendencias).toEqual([]);
    expect(g.y).toBe(4.5);
    expect(achar(acoes, "agua_1", "Beiral de 0 a y").cpe).toBeCloseTo(-1.8, 6);
    expect(achar(acoes, "agua_1", "Beiral de 0 a y").rets).toEqual([
      { u0: 0, u1: 4.5, v0: 0, v1: 4.5 },
      { u0: 55.5, u1: 60, v0: 0, v1: 4.5 },
    ]);
    expect(achar(acoes, "agua_1", "Beiral de y a a/4").cpe).toBeCloseTo(-1.5, 6);
    expect(achar(acoes, "agua_1", "Beiral de y a a/4").rets).toEqual([
      { u0: 4.5, u1: 15, v0: 0, v1: 4.5 },
      { u0: 45, u1: 55.5, v0: 0, v1: 4.5 },
    ]);
    expect(achar(acoes, "agua_1", "Beiral de a/4 a a/2").cpe).toBeCloseTo(-1.0, 6);
    expect(achar(acoes, "agua_1", "Beiral de a/4 a a/2").rets).toEqual([
      { u0: 15, u1: 30, v0: 0, v1: 4.5 },
      { u0: 30, u1: 45, v0: 0, v1: 4.5 },
    ]);
    // O lado y = b é o espelho em y.
    expect(achar(acoes, "agua_2", "Beiral de 0 a y").rets[0]).toEqual({ u0: 0, u1: 4.5, v0: 25.5, v1: 30 });
    const e1 = achar(acoes, "agua_1", "Empena");
    expect(e1.cpe).toBeCloseTo(-1.2, 6);
    // O canto y × y já pertence ao beiral (mais severo): a faixa de empena começa depois dele.
    expect(e1.rets).toEqual([
      { u0: 0, u1: 4.5, v0: 4.5, v1: 15 },
      { u0: 55.5, u1: 60, v0: 4.5, v1: 15 },
    ]);
    expect(achar(acoes, "agua_2", "Empena").rets[0]).toEqual({ u0: 0, u1: 4.5, v0: 15, v1: 25.5 });
  });

  it("dois valores na figura: até a/4 e até a/4–a/2 (a/b = 2, θ −10°, h'p/h 0,2)", () => {
    const { acoes } = rodar({ ...sobre, platibanda: 0.2 * 15 });
    const faixas = acoes.filter((a) => a.superficie === "agua_1" && a.faixa.startsWith("Beiral")).map((a) => [a.faixa, a.cpe]);
    expect(faixas).toEqual([
      ["Beiral de 0 a a/4", -1.2],
      ["Beiral de a/4 a a/2", -0.8],
    ]);
  });

  it("a/b = 1: um trecho até a/2 de cada ponta", () => {
    const { acoes, pendencias } = rodar({ ...sobre, a: 30, platibanda: 0.08 * 15, inclinacao: { modo: "graus", valor: 15 } });
    expect(pendencias).toEqual([]);
    const b = achar(acoes, "agua_1", "Beiral de 0 a a/2");
    expect(b.cpe).toBeCloseTo(-1.0, 6); // a/b 1, θ −15°, h'p/h ≤ 0,10
    expect(b.rets).toEqual([
      { u0: 0, u1: 15, v0: 0, v1: 4.5 },
      { u0: 15, u1: 30, v0: 0, v1: 4.5 },
    ]);
  });

  it("a/b entre 1 e 2 usa a/b = 2, e θ entre as figuras usa a mais próxima, com aviso", () => {
    const { acoes, avisos } = rodar({ ...sobre, a: 45, inclinacao: { modo: "graus", valor: 14 } });
    expect(avisos.some((a) => a.includes("a/b"))).toBe(true);
    expect(avisos.some((a) => a.includes("θ"))).toBe(true);
    // Figura de a/b = 2, θ −15°, h'p/h 0,10: −1,8 / −1,5 / −0,8.
    expect(achar(acoes, "agua_1", "Beiral de y a a/4").cpe).toBeCloseTo(-1.5, 6);
    expect(achar(acoes, "agua_1", "Beiral de a/4 a a/2").cpe).toBeCloseTo(-0.8, 6);
  });

  it("linha da tabela sem ações locais: só as paredes saem, sem pendência", () => {
    // a/b = 1, θ −10°, h'p/h = 0,15: a figura só vai até 0,10.
    const { g, acoes, pendencias } = rodar({ ...sobre, a: 30, platibanda: 0.15 * 15 });
    expect(locaisCalhaCentral(g.ab, g.theta, 0.15)).toBeNull();
    expect(pendencias).toEqual([]);
    expect(faixasDaCobertura(acoes)).toEqual([]);
    expect(acoes.some((a) => a.superficie === "parede_y0")).toBe(true);
  });

  it("θ fora de −10°…−15° é pendência, não 'sem ações locais'", () => {
    const { acoes, pendencias } = rodar({ ...sobre, inclinacao: { modo: "graus", valor: 20 } });
    expect(faixasDaCobertura(acoes)).toEqual([]);
    expect(pendencias).toHaveLength(1);
    expect(pendencias[0]!.codigo).toBe("fora_da_tabela");
    expect(pendencias[0]!.mensagem).toContain("Tabela 9");
  });

  it("θ derivado no limite (−10° por porcento) não vira pendência", () => {
    const { pendencias, acoes } = rodar({ ...sobre, inclinacao: { modo: "porcento", valor: (Math.tan((10 * Math.PI) / 180) * 100) } });
    expect(pendencias).toEqual([]);
    expect(faixasDaCobertura(acoes).length).toBeGreaterThan(0);
  });

  it("h/b fora de 0,5: pendência com a mesma frase das zonas", () => {
    const e = galpaoDeReferencia({ ...sobre, h: 6 });
    const g = geometriaGalpao(e);
    const r = acoesLocais(g, "calha_central", 0);
    expect(faixasDaCobertura(r.acoes)).toEqual([]);
    const doZonas = zonasDaDirecao(g, "calha_central", 0, false).pendencias.map((p) => p.mensagem);
    expect(r.pendencias.map((p) => p.mensagem)).toEqual(doZonas);
  });

  it("não altera o que a tabela devolve por referência", () => {
    const antes = JSON.stringify(locaisCalhaCentral(2, -10, 0.1));
    rodar(sobre);
    expect(JSON.stringify(locaisCalhaCentral(2, -10, 0.1))).toBe(antes);
  });
});
