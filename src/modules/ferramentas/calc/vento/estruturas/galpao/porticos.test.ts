import { describe, expect, it } from "vitest";
import { casosDeCarga, type CasoCarga } from "./casos";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import {
  cargasDoPortico,
  envoltoriaDasBarras,
  gruposDePorticos,
  nosDoPortico,
  posicoesDosPorticos,
  type CargaBarra,
} from "./porticos";

const caso = (casos: CasoCarga[], id: string) => {
  const c = casos.find((x) => x.id === id);
  expect(c, id).toBeDefined();
  return c!;
};

const carga = (cargas: CargaBarra[], barra: CargaBarra["barra"]) => {
  const c = cargas.find((x) => x.barra === barra);
  expect(c, barra).toBeDefined();
  return c!;
};

describe("posicoesDosPorticos", () => {
  it("40 m a cada 5 m: 9 pórticos, larguras 2,5 / 5 … / 2,5", () => {
    const p = posicoesDosPorticos(40, 5);
    expect(p).toHaveLength(9);
    expect(p.map((q) => q.x)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40]);
    expect(p.map((q) => q.largura)).toEqual([2.5, 5, 5, 5, 5, 5, 5, 5, 2.5]);
    expect(p.reduce((s, q) => s + q.largura, 0)).toBeCloseTo(40, 9);
  });

  it("40 m a cada 6 m: 8 pórticos, último vão de 4 m, a soma das larguras é a", () => {
    const p = posicoesDosPorticos(40, 6);
    expect(p).toHaveLength(8);
    expect(p.map((q) => q.x)).toEqual([0, 6, 12, 18, 24, 30, 36, 40]);
    expect(p.map((q) => q.largura)).toEqual([3, 6, 6, 6, 6, 6, 5, 2]);
    expect(p.reduce((s, q) => s + q.largura, 0)).toBeCloseTo(40, 9);
  });

  it("as faixas de influência fecham o comprimento sem buraco nem sobreposição", () => {
    const p = posicoesDosPorticos(40, 6);
    expect(p[0]!.de).toBe(0);
    expect(p.at(-1)!.ate).toBe(40);
    for (let i = 1; i < p.length; i++) expect(p[i]!.de).toBeCloseTo(p[i - 1]!.ate, 9);
  });

  it("espaçamento maior que o comprimento: só as duas extremidades", () => {
    const p = posicoesDosPorticos(10, 20);
    expect(p.map((q) => q.x)).toEqual([0, 10]);
    expect(p.map((q) => q.largura)).toEqual([5, 5]);
  });

  it("entrada inválida: sem pórticos", () => {
    expect(posicoesDosPorticos(0, 5)).toEqual([]);
    expect(posicoesDosPorticos(40, 0)).toEqual([]);
  });
});

describe("cargasDoPortico — memorial (duas águas, 40 × 30, h 6, θ 8°, S3 = 1,00)", () => {
  const e = galpaoDeReferencia();
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);

  it("0|-0,3, pórtico em x = 5 (largura 5, dentro de A1): coluna_y0 = −1,276 kN/m", () => {
    const cargas = cargasDoPortico(caso(casos, "0|-0.3"), 5, 5, g, e.cobertura);
    const col = carga(cargas, "coluna_y0");
    expect(col.trechos).toHaveLength(1);
    expect(col.trechos[0]!.de).toBe(0);
    expect(col.trechos[0]!.ate).toBeCloseTo(6, 9);
    expect(col.trechos[0]!.kNm).toBeCloseTo(-1.276, 2);
    expect(Math.abs(col.trechos[0]!.kNm + 1.276)).toBeLessThan(0.005);
  });

  it("90|0: agua_1 = −2,755 kN/m, uniforme (um trecho só, do beiral à cumeeira)", () => {
    const cargas = cargasDoPortico(caso(casos, "90|0"), 5, 5, g, e.cobertura);
    const agua = carga(cargas, "agua_1");
    expect(agua.trechos).toHaveLength(1);
    expect(agua.trechos[0]!.de).toBe(0);
    expect(agua.trechos[0]!.ate).toBeCloseTo(15, 9);
    expect(Math.abs(agua.trechos[0]!.kNm + 2.755)).toBeLessThan(0.005);
  });

  it("devolve as quatro barras nas duas águas e as águas medem a projeção desde a coluna", () => {
    const cargas = cargasDoPortico(caso(casos, "0|-0.3"), 5, 5, g, e.cobertura);
    expect(cargas.map((c) => c.barra)).toEqual(["coluna_y0", "coluna_yb", "agua_1", "agua_2"]);
    const a2 = carga(cargas, "agua_2");
    expect(a2.trechos[0]!.de).toBe(0);
    expect(a2.trechos.at(-1)!.ate).toBeCloseTo(15, 9);
  });

  it("pórtico em x = 10 (metade em A1, metade em A2) = média ponderada pela largura", () => {
    const c = caso(casos, "0|-0.3");
    const meio = cargasDoPortico(c, 10, 5, g, e.cobertura);
    const emA1 = cargasDoPortico(c, 5, 5, g, e.cobertura);
    const emA2 = cargasDoPortico(c, 15, 5, g, e.cobertura);
    const k = (cs: CargaBarra[]) => carga(cs, "coluna_y0").trechos[0]!.kNm;
    expect(k(emA1)).not.toBeCloseTo(k(emA2), 3);
    expect(k(meio)).toBeCloseTo((k(emA1) + k(emA2)) / 2, 9);
  });

  it("na extremidade a faixa é recortada em [0, a]: pórtico em x = 0 usa só o lado de dentro", () => {
    const c = caso(casos, "0|-0.3");
    const ponta = carga(cargasDoPortico(c, 0, 2.5, g, e.cobertura), "coluna_y0").trechos[0]!.kNm;
    const interno = carga(cargasDoPortico(c, 5, 5, g, e.cobertura), "coluna_y0").trechos[0]!.kNm;
    expect(ponta).toBeCloseTo(interno / 2, 9);
    const fim = carga(cargasDoPortico(c, 40, 2.5, g, e.cobertura), "coluna_y0").trechos[0]!.kNm;
    expect(fim).toBeLessThan(0);
  });

  it("a faixa explícita vence a centrada (pórtico de vão desigual)", () => {
    const c = caso(casos, "0|-0.3");
    const p = posicoesDosPorticos(40, 6).at(-2)!; // x = 36, faixa [33, 38]
    const exato = carga(cargasDoPortico(c, p.x, p.largura, g, e.cobertura, { de: p.de, ate: p.ate }), "coluna_y0");
    const a3 = c.zonas.find((z) => z.nome === "A3" && z.superficie === "parede_y0")!;
    expect(exato.trechos[0]!.kNm).toBeCloseTo((a3.pressao * 5) / 1000, 9); // [33, 38] cai toda em A3
  });

  it("empenas ficam fora do pórtico: só colunas e águas", () => {
    const cargas = cargasDoPortico(caso(casos, "0|-0.3"), 5, 5, g, e.cobertura);
    expect(cargas.every((c) => /^(coluna_y0|coluna_yb|agua_1|agua_2)$/.test(c.barra))).toBe(true);
  });

  it("a carga usa a pressão da ZONA (q da estrutura), nunca a ação local", () => {
    const c = caso(casos, "0|-0.3");
    const zona = c.zonas.find((z) => z.superficie === "parede_y0" && z.ret.u0 === 0)!;
    const col = carga(cargasDoPortico(c, 5, 5, g, e.cobertura), "coluna_y0");
    expect(col.trechos[0]!.kNm).toBeCloseTo((zona.pressao * 5) / 1000, 9);
  });

  it("não altera o caso recebido", () => {
    const c = caso(casos, "0|-0.3");
    const antes = JSON.stringify(c);
    cargasDoPortico(c, 5, 5, g, e.cobertura);
    expect(JSON.stringify(c)).toBe(antes);
  });
});

describe("cargasDoPortico — faixas de altura, uma água e calha", () => {
  it("modo faixas: a coluna tem um trecho por faixa de altura, cada um com seu q", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [3] });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "0|-0.3");
    const col = carga(cargasDoPortico(c, 5, 5, g, e.cobertura), "coluna_y0");
    expect(col.trechos.map((t) => [t.de, t.ate])).toEqual([[0, 3], [3, 6]]);
    expect(col.trechos[1]!.kNm).toBeLessThan(col.trechos[0]!.kNm); // q maior em cima, sucção mais forte
  });

  it("uma água, 90|0: só agua_1, com um trecho por zona (alto e baixo) ao longo de y", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "90|0");
    const cargas = cargasDoPortico(c, 5, 5, g, e.cobertura);
    expect(cargas.map((x) => x.barra)).toEqual(["coluna_y0", "coluna_yb", "agua_1"]);
    const agua = carga(cargas, "agua_1");
    expect(agua.trechos).toHaveLength(2);
    expect(agua.trechos[0]!.ate).toBeCloseTo(g.b / 2, 9);
    expect(agua.trechos[1]!.de).toBeCloseTo(g.b / 2, 9);
    expect(agua.trechos[1]!.ate).toBeCloseTo(g.b, 9);
    // a coluna do lado alto tem a altura H
    expect(carga(cargas, "coluna_y0").trechos.at(-1)!.ate).toBeCloseTo(g.H, 9);
    expect(carga(cargas, "coluna_yb").trechos.at(-1)!.ate).toBeCloseTo(g.h, 9);
  });

  it("calha central, 0|…: as duas águas descem para a calha, com a coluna até o beiral", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      h: 15,
      platibanda: 0,
      inclinacao: { modo: "graus", valor: 10 },
    });
    const g = geometriaGalpao(e);
    const c = casosDeCarga(e, g).casos[0]!;
    const cargas = cargasDoPortico(c, 5, 5, g, e.cobertura);
    expect(cargas.map((x) => x.barra)).toEqual(["coluna_y0", "coluna_yb", "agua_1", "agua_2"]);
    expect(carga(cargas, "coluna_y0").trechos.at(-1)!.ate).toBeCloseTo(15, 9);
  });

  it("fora da tabela (sem zonas): sem barras", () => {
    const e = galpaoDeReferencia({ h: 200 });
    const g = geometriaGalpao(e);
    const c: CasoCarga = { id: "0|0", direcao: 0, cpi: 0, rotuloCpi: "", zonas: [], locais: [], qVedacao: 0 };
    expect(cargasDoPortico(c, 5, 5, g, e.cobertura)).toEqual([]);
  });
});

describe("gruposDePorticos — decisão 4", () => {
  const e = galpaoDeReferencia({ espacamentoPorticos: 5 });
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);
  const pos = posicoesDosPorticos(g.a, 5);

  it("a 90° o vento é uniforme em x: 2 grupos, extremidade e intermediário", () => {
    const grupos = gruposDePorticos(caso(casos, "90|0"), pos, g, e.cobertura);
    expect(grupos).toHaveLength(2);
    expect(grupos[0]!.porticos).toEqual([0, 8]);
    expect(grupos[1]!.porticos).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const ponta = carga(grupos[0]!.cargas, "agua_1").trechos[0]!.kNm;
    const miolo = carga(grupos[1]!.cargas, "agua_1").trechos[0]!.kNm;
    expect(ponta).toBeCloseTo(miolo / 2, 9);
  });

  it("a 0° as faixas A1/A2/A3 separam os pórticos, e todo pórtico cai em exatamente um grupo", () => {
    const grupos = gruposDePorticos(caso(casos, "0|-0.3"), pos, g, e.cobertura);
    expect(grupos.length).toBeGreaterThan(2);
    const todos = grupos.flatMap((x) => x.porticos).sort((m, n) => m - n);
    expect(todos).toEqual(pos.map((_, i) => i));
  });
});

describe("envoltoriaDasBarras", () => {
  const e = galpaoDeReferencia({ espacamentoPorticos: 5 });
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);
  const pos = posicoesDosPorticos(g.a, 5);

  it("é o pior valor de todos os pórticos e casos, por barra", () => {
    const env = envoltoriaDasBarras(casos, pos, g, e.cobertura);
    expect(env.map((x) => x.barra)).toEqual(["coluna_y0", "coluna_yb", "agua_1", "agua_2"]);
    const todos: number[] = [];
    for (const c of casos) {
      for (const p of pos) {
        for (const cb of cargasDoPortico(c, p.x, p.largura, g, e.cobertura, { de: p.de, ate: p.ate })) {
          if (cb.barra === "agua_1") todos.push(...cb.trechos.map((t) => t.kNm));
        }
      }
    }
    const a1 = env.find((x) => x.barra === "agua_1")!;
    expect(a1.max).toBeCloseTo(Math.max(...todos), 9);
    expect(a1.min).toBeCloseTo(Math.min(...todos), 9);
    expect(a1.min).toBeLessThan(0);
  });
});

describe("nosDoPortico", () => {
  const e = galpaoDeReferencia();
  const g = geometriaGalpao(e);
  const { casos } = casosDeCarga(e, g);

  it("coluna: nós em z = e, 2e… até h, sem a base; a soma é a carga menos a meia faixa da base", () => {
    const cargas = cargasDoPortico(caso(casos, "0|-0.3"), 5, 5, g, e.cobertura);
    const nos = nosDoPortico(cargas, g, 1.5, 1.5).filter((n) => n.barra === "coluna_y0");
    expect(nos.map((n) => n.posicao)).toEqual([1.5, 3, 4.5, 6]);
    const kNm = carga(cargas, "coluna_y0").trechos[0]!.kNm;
    expect(nos[0]!.kN).toBeCloseTo(kNm * 1.5, 9);
    expect(nos[3]!.kN).toBeCloseTo(kNm * 0.75, 9); // o nó do topo leva meia faixa
    expect(nos.reduce((s, n) => s + n.kN, 0)).toBeCloseTo(kNm * (6 - 0.75), 9);
  });

  it("água: nós do beiral à cumeeira ao longo do comprimento inclinado, a soma é a carga inteira", () => {
    const cargas = cargasDoPortico(caso(casos, "90|0"), 5, 5, g, e.cobertura);
    const nos = nosDoPortico(cargas, g, 1.5, 1.5).filter((n) => n.barra === "agua_1");
    expect(nos[0]!.posicao).toBe(0);
    expect(nos.at(-1)!.posicao).toBeCloseTo(g.comprimentoAgua, 9);
    expect(nos[1]!.posicao).toBeCloseTo(1.5, 9);
    const kNm = carga(cargas, "agua_1").trechos[0]!.kNm;
    expect(nos.reduce((s, n) => s + n.kN, 0)).toBeCloseTo(kNm * g.comprimentoAgua, 9);
    expect(nos[1]!.kN).toBeCloseTo(kNm * 1.5, 9);
    expect(nos[0]!.kN).toBeCloseTo(kNm * 0.75, 9);
  });

  it("carga em dois trechos: o nó que cruza a divisa soma os dois pedaços", () => {
    const e1 = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const g1 = geometriaGalpao(e1);
    const c = caso(casosDeCarga(e1, g1).casos, "90|0");
    const cargas = cargasDoPortico(c, 5, 5, g1, e1.cobertura);
    const agua = carga(cargas, "agua_1");
    const nos = nosDoPortico(cargas, g1, 2, 2).filter((n) => n.barra === "agua_1");
    const inclinado = g1.comprimentoAgua;
    const total = agua.trechos.reduce((s, t) => s + t.kNm * (t.ate - t.de), 0) * (inclinado / g1.b);
    expect(nos.reduce((s, n) => s + n.kN, 0)).toBeCloseTo(total, 9);
  });

  it("espaçamento inválido: sem nós; sem carga: sem nós", () => {
    const cargas = cargasDoPortico(caso(casos, "0|-0.3"), 5, 5, g, e.cobertura);
    expect(nosDoPortico(cargas, g, 0, 1.5).filter((n) => n.barra.startsWith("agua"))).toEqual([]);
    expect(nosDoPortico([], g, 1.5, 1.5)).toEqual([]);
  });
});
