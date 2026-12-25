import { describe, expect, it } from "vitest";
import { DIRECOES } from "../../tipos";
import { ceParedes } from "../coeficientes";
import type { CasoCarga } from "../galpao/casos";
import { qEstrutura } from "../q";
import { arcoDeReferencia, ARCO_DE_TESTE } from "./arco-de-teste";
import type { EntradaArco } from "./entrada";
import { geometriaArco } from "./geometria";
import { paraGalpaoDasParedes, paredesDoArco } from "./paredes";

const montar = (e: EntradaArco) => paredesDoArco(e, geometriaArco(e.a, e.b, e.h, e.f));
const caso = (casos: CasoCarga[], id: string) => {
  const c = casos.find((x) => x.id === id);
  if (!c) throw new Error(`caso ${id} não saiu`);
  return c;
};
const zonasEm = (c: CasoCarga, superficie: string) => c.zonas.filter((z) => z.superficie === superficie);
const q = (e: EntradaArco, d: (typeof DIRECOES)[number]) => qEstrutura(e, d, "topo", [], e.h, e.h + e.f).cobertura.q;

const ARCO_CURTO = arcoDeReferencia({ a: 20 }); // a < b: as paredes saem do galpão com os eixos trocados

describe("paraGalpaoDasParedes", () => {
  it("a ≥ b: duas águas com a, b e h do arco, inclinação pela flecha, q no topo", () => {
    const { entrada, trocouEixos } = paraGalpaoDasParedes(ARCO_DE_TESTE);
    expect(trocouEixos).toBe(false);
    expect(entrada).toMatchObject({
      cobertura: "duas_aguas",
      a: 40,
      b: 30,
      h: 6,
      inclinacao: { modo: "altura", valor: 3 },
      modoQ: "topo",
      cortes: [],
      cpi: { tipo: "quatro_faces" },
      ct: 0.01,
      tercasFechamento: 2,
      altaTurbulencia: false,
      platibanda: 0,
    });
    expect(entrada.s1).toEqual(ARCO_DE_TESTE.s1);
  });

  it("a < b: troca os eixos (a′ = b, b′ = a), gira o S1 (d′ = d + 90) e as faces permeáveis", () => {
    const s1 = {
      0: { tipo: "direto", valor: 1.0 },
      90: { tipo: "direto", valor: 1.1 },
      180: { tipo: "direto", valor: 1.2 },
      270: { tipo: "direto", valor: 1.3 },
    } as const;
    const e = arcoDeReferencia({ a: 20, s1, cpi: { tipo: "duas_faces", facesPermeaveis: "empenas" } });
    const { entrada, trocouEixos } = paraGalpaoDasParedes(e);
    expect(trocouEixos).toBe(true);
    expect(entrada.a).toBe(30);
    expect(entrada.b).toBe(20);
    expect(entrada.s1).toEqual({ 90: s1[0], 180: s1[90], 270: s1[180], 0: s1[270] });
    expect(entrada.cpi).toEqual({ tipo: "duas_faces", facesPermeaveis: "laterais" });
  });
});

describe("paredesDoArco — fechado a ≥ b (memorial vento2)", () => {
  const e = ARCO_DE_TESTE;
  const r = montar(e);
  const ce = ceParedes(0.2, 40 / 30)!;

  it("os casos de cpi −0,3 e 0 nas quatro direções, só paredes e empenas", () => {
    expect(r.casos.map((c) => c.id)).toEqual(["0|-0.3", "0|0", "90|-0.3", "90|0", "180|-0.3", "180|0", "270|-0.3", "270|0"]);
    for (const c of r.casos) {
      for (const z of c.zonas) expect(z.superficie.startsWith("agua")).toBe(false);
      for (const l of c.locais) expect(l.superficie.startsWith("agua")).toBe(false);
    }
    expect(r.pendencias).toEqual([]);
  });

  it("0°: A1 na parede y = 0, C e D nas empenas, com os Ce da Tab. 6 (h/b 0,2, a/b 4/3)", () => {
    const c = caso(r.casos, "0|0");
    const a1 = zonasEm(c, "parede_y0").find((z) => z.nome === "A1")!;
    expect(a1.ce).toBeCloseTo(ce.a0.A1B1, 9);
    expect(a1.pressao).toBeCloseTo(ce.a0.A1B1 * q(e, 0), 6);
    expect(zonasEm(c, "parede_y0").find((z) => z.nome === "A3")!.ce).toBeCloseTo(ce.a0.A3B3, 9);
    expect(zonasEm(c, "empena_x0")[0]!.ce).toBeCloseTo(ce.a0.C, 9);
    expect(zonasEm(c, "empena_xa")[0]!.ce).toBeCloseTo(ce.a0.D, 9);
  });

  it("90°: A na parede y = 0 (barlavento) e B na y = b, de 0 a h", () => {
    const c = caso(r.casos, "90|-0.3");
    const [a] = zonasEm(c, "parede_y0");
    expect(a!.ce).toBeCloseTo(ce.a90.A, 9);
    expect(a!.pressao).toBeCloseTo((ce.a90.A + 0.3) * q(e, 90), 6);
    expect(a!.ret).toEqual({ u0: 0, u1: 40, v0: 0, v1: 6 });
    expect(zonasEm(c, "parede_yb")[0]!.ce).toBeCloseTo(ce.a90.B, 9);
  });

  it("a empena vai até o topo do arco no trecho, com o recorte do perfil", () => {
    const [emp] = zonasEm(caso(r.casos, "0|0"), "empena_x0");
    expect(emp!.ret.v1).toBeCloseTo(9, 9);
    expect(emp!.recorteTelhado).toBe(true);
  });

  it("leitura tab6.a3b3 (Nota 3) e nenhuma leitura de cobertura do galpão", () => {
    expect(r.leituras.map((l) => l.chave)).toContain("tab6.a3b3");
    expect(r.leituras.some((l) => l.tabela.startsWith("Tab. 7"))).toBe(false);
  });

  it("as colunas do pórtico são as paredes y = 0 e y = b", () => {
    const col = r.colunas.find((c) => c.caso === "90|0")!;
    const meio = col.grupos.find((g) => g.porticos.includes(1))!;
    expect(meio.cargas.map((c) => c.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
    const y0 = meio.cargas.find((c) => c.barra === "coluna_y0")!;
    expect(y0.trechos).toHaveLength(1);
    expect(y0.trechos[0]!.ate).toBeCloseTo(6, 9);
    expect(y0.trechos[0]!.kNm).toBeCloseTo((ce.a90.A * q(e, 90) * 5) / 1000, 6);
  });

  it("terças de fechamento nas paredes y = 0 e y = b, até h", () => {
    expect(r.tercasFechamento.length).toBeGreaterThan(0);
    expect(new Set(r.tercasFechamento.map((t) => t.parede))).toEqual(new Set(["parede_y0", "parede_yb"]));
    expect(Math.max(...r.tercasFechamento.map((t) => t.z))).toBeCloseTo(6, 9);
  });

  it("atrito de 6.1.5 nas quatro direções, com o Ct do arco", () => {
    expect(r.atrito.map((a) => a.direcao)).toEqual([0, 90, 180, 270]);
    const a0 = r.atrito[0]!;
    expect(a0.l1).toBe(30);
    expect(a0.l2).toBe(40);
    expect(a0.exige).toBe(true);
    expect(a0.telhado).toBeCloseTo((0.01 * q(e, 0) * 30 * (40 - 24)) / 1000, 9);
    expect(a0.paredes).toBeCloseTo((0.01 * q(e, 0) * 12 * (40 - 24)) / 1000, 9);
  });
});

describe("paredesDoArco — h = 0 (arco desde o chão)", () => {
  it("nenhuma zona nem ação local de altura zero, com ou sem eixos trocados", () => {
    for (const e of [arcoDeReferencia({ h: 0 }), arcoDeReferencia({ h: 0, a: 20 })]) {
      const r = montar(e);
      for (const c of r.casos) {
        for (const z of c.zonas) expect(z.ret.v1 - z.ret.v0).toBeGreaterThan(0);
        for (const l of c.locais) {
          expect(l.rets.length).toBeGreaterThan(0);
          for (const ret of l.rets) expect(ret.v1 - ret.v0).toBeGreaterThan(0);
        }
        expect(c.zonas.some((z) => z.superficie.startsWith("parede"))).toBe(false);
        expect(c.locais.some((l) => l.superficie.startsWith("parede"))).toBe(false);
      }
    }
  });
});

describe("paredesDoArco — fechado a < b (eixos trocados)", () => {
  const e = ARCO_CURTO; // a 20, b 30
  const r = montar(e);
  const ce = ceParedes(6 / 20, 30 / 20)!;

  it("os ids e as direções estão nos eixos do arco", () => {
    expect(r.casos.map((c) => c.id)).toEqual(["0|-0.3", "0|0", "90|-0.3", "90|0", "180|-0.3", "180|0", "270|-0.3", "270|0"]);
    for (const c of r.casos) expect(c.id.startsWith(`${c.direcao}|`)).toBe(true);
  });

  it("90° do arco bate na parede y = 0 com o Ce de barlavento (C da Tab. 6 girada); D na y = b", () => {
    const c = caso(r.casos, "90|0");
    const [barlavento] = zonasEm(c, "parede_y0");
    expect(barlavento!.nome).toBe("C");
    expect(barlavento!.ce).toBeCloseTo(ce.a0.C, 9);
    expect(barlavento!.ret.u0).toBeCloseTo(0, 9);
    expect(barlavento!.ret.u1).toBeCloseTo(20, 9);
    expect(barlavento!.ret.v1).toBeCloseTo(6, 9);
    expect(barlavento!.recorteTelhado).toBeUndefined();
    expect(zonasEm(c, "parede_yb")[0]!.ce).toBeCloseTo(ce.a0.D, 9);
  });

  it("90° do arco: as faixas A1…A3 ficam nas empenas, com A1 junto a y = 0 (barlavento)", () => {
    const a1 = zonasEm(caso(r.casos, "90|0"), "empena_x0").find((z) => z.nome === "A1")!;
    expect(a1.ce).toBeCloseTo(ce.a0.A1B1, 9);
    expect(a1.ret.u0).toBeCloseTo(0, 9);
    expect(a1.recorteTelhado).toBe(true);
  });

  it("0° do arco: A na empena x = 0 e as faixas D1/D2 na parede y = 0 a partir de x = 0", () => {
    const c = caso(r.casos, "0|0");
    expect(zonasEm(c, "empena_x0")[0]!.ce).toBeCloseTo(ce.a90.A, 9);
    expect(zonasEm(c, "empena_xa")[0]!.ce).toBeCloseTo(ce.a90.B, 9);
    const d1 = zonasEm(c, "parede_y0").find((z) => z.nome === "D1")!;
    expect(d1.ce).toBeCloseTo(ce.a90.C1D1, 9);
    expect(d1.ret).toEqual({ u0: 0, u1: 10, v0: 0, v1: 6 });
  });

  it("os pórticos têm colunas, com a carga da parede y = 0", () => {
    const meio = r.colunas.find((c) => c.caso === "90|0")!.grupos.find((g) => g.porticos.includes(1))!;
    expect(meio.cargas.map((c) => c.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
    const y0 = meio.cargas.find((c) => c.barra === "coluna_y0")!;
    expect(y0.trechos).toEqual([{ de: 0, ate: 6, kNm: expect.closeTo((ce.a0.C * q(e, 90) * 5) / 1000, 6) }]);
  });

  it("ações locais de parede na ponta de barlavento, nos eixos do arco", () => {
    const locais = caso(r.casos, "90|0").locais;
    const emp = locais.find((l) => l.superficie === "empena_x0")!;
    expect(emp.rets[0]!.u0).toBeCloseTo(0, 9);
    expect(emp.rets[0]!.u1).toBeCloseTo(Math.min(0.2 * 20, 6), 9);
    const par = caso(r.casos, "0|0").locais.find((l) => l.superficie === "parede_y0")!;
    expect(par.rets[0]).toEqual({ u0: 0, u1: Math.min(0.2 * 20, 6), v0: 0, v1: 6 });
  });

  it("terças de fechamento nas paredes do arco e atrito com l1/l2 do arco", () => {
    expect(new Set(r.tercasFechamento.map((t) => t.parede))).toEqual(new Set(["parede_y0", "parede_yb"]));
    expect(r.atrito.map((a) => a.direcao)).toEqual([0, 90, 180, 270]);
    expect(r.atrito[0]).toMatchObject({ l1: 30, l2: 20 });
    expect(r.atrito[1]).toMatchObject({ l1: 20, l2: 30 });
  });
});
