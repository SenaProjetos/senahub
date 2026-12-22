import { describe, expect, it } from "vitest";
import { s2, s3 } from "../../fatores";
import { qVedacao } from "../q";
import { acoesLocais } from "./locais";
import { casosDeCarga, type CasoCarga } from "./casos";
import { galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { areaDaZona, zonasDaDirecao } from "./zonas";

const caso = (casos: CasoCarga[], id: string) => {
  const c = casos.find((x) => x.id === id);
  expect(c, id).toBeDefined();
  return c!;
};

describe("casosDeCarga — memorial (duas águas, 40 × 30, h 6, θ 8°, S3 = 1,00, grupo S3 3), modo topo, quatro faces", () => {
  const e = galpaoDeReferencia();
  const g = geometriaGalpao(e);
  const r = casosDeCarga(e, g);

  it("sai um caso por direção e por cpi, na ordem das direções", () => {
    expect(r.casos).toHaveLength(8);
    expect(r.casos.map((c) => c.id)).toEqual([
      "0|-0.3", "0|0", "90|-0.3", "90|0", "180|-0.3", "180|0", "270|-0.3", "270|0",
    ]);
    expect(r.casos[0]!.rotuloCpi).toContain("cpi");
    expect(r.casos[0]!.direcao).toBe(0);
    expect(r.casos[0]!.cpi).toBe(-0.3);
    expect(r.pendencias).toEqual([]);
    expect(r.avisos).toEqual([]);
  });

  it("0|-0,3: zona A1 com pressão (ce − cpi)·q", () => {
    const c = caso(r.casos, "0|-0.3");
    const a1 = c.zonas.find((z) => z.nome === "A1" && z.superficie === "parede_y0")!;
    expect(a1.ce).toBeCloseTo(-0.8, 6);
    expect(a1.q).toBeCloseTo(510.3, 0);
    expect(a1.pressao).toBeCloseTo((-0.8 + 0.3) * a1.q, 6);
    expect(a1.pressao).toBeCloseTo(-0.5 * 510.3, 0);
  });

  it("cada caso guarda o q da vedação da sua direção, o mesmo das ações locais", () => {
    for (const c of r.casos) {
      expect(c.qVedacao).toBeCloseTo(qVedacao(e, c.direcao, g.H).q, 9);
      for (const l of c.locais) expect(l.q).toBe(c.qVedacao);
    }
    expect(caso(r.casos, "0|-0.3").qVedacao).toBeGreaterThan(0);
  });

  it("0|-0,3: ação local de parede = (cpe médio − cpi)·q da vedação (classe A em H)", () => {
    const c = caso(r.casos, "0|-0.3");
    const qv = qVedacao(e, 0, g.H);
    // Classe A, categoria II, z = H = 8,108 m, grupo S3 3.
    expect(qv.q).toBeCloseTo(0.613 * (30 * s2(g.H, "II", "A") * s3("3")) ** 2, 6);
    const local = c.locais.find((l) => l.faixa === "Faixa de barlavento da parede" && l.superficie === "parede_y0")!;
    expect(local.cpe).toBeCloseTo(-0.9, 6);
    expect(local.q).toBeCloseTo(qv.q, 9);
    expect(local.pressao).toBeCloseTo((-0.9 + 0.3) * qv.q, 6);
  });

  it("90|0: a zona EFI da cobertura tem pressão −1,08·q", () => {
    const c = caso(r.casos, "90|0");
    const efi = c.zonas.find((z) => z.nome === "EFI")!;
    expect(efi.ce).toBeCloseTo(-1.08, 2);
    expect(efi.pressao).toBeCloseTo(efi.ce * efi.q, 6);
    // A cobertura usa o q em H, igual ao das paredes no modo topo.
    expect(efi.q).toBeCloseTo(caso(r.casos, "90|0").zonas.find((z) => z.nome === "A")!.q, 9);
  });

  it("não altera as zonas devolvidas pelas funções de baixo (cada caso é uma cópia)", () => {
    const antes = zonasDaDirecao(g, "duas_aguas", 0, false).zonas;
    const c0 = caso(r.casos, "0|-0.3").zonas[0]!;
    expect(c0.ret).toEqual(antes[0]!.ret);
    expect(c0.ret).not.toBe(antes[0]!.ret);
    expect(caso(r.casos, "0|0").zonas[0]!.ret).not.toBe(c0.ret);
    expect(acoesLocais(g, "duas_aguas", 0).acoes[0]!.rets).toBeDefined();
  });
});

describe("casosDeCarga — modo faixas", () => {
  it("corte em 5 m: a zona A1 vira duas, com q diferentes, e a área se conserva", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [5] });
    const g = geometriaGalpao(e);
    const r = casosDeCarga(e, g);
    const c = caso(r.casos, "0|-0.3");
    const a1 = c.zonas.filter((z) => z.nome === "A1" && z.superficie === "parede_y0");
    expect(a1).toHaveLength(2);
    const [baixo, alto] = a1.sort((m, n) => m.ret.v0 - n.ret.v0);
    expect(baixo!.ret).toEqual({ u0: 0, u1: 10, v0: 0, v1: 5 });
    expect(alto!.ret).toEqual({ u0: 0, u1: 10, v0: 5, v1: 6 });
    expect(alto!.q).toBeGreaterThan(baixo!.q);
    expect(baixo!.pressao).toBeCloseTo(-0.5 * baixo!.q, 6);
    expect(alto!.pressao).toBeCloseTo(-0.5 * alto!.q, 6);
    const area = a1.reduce((s, z) => s + areaDaZona(z, g, "duas_aguas"), 0);
    expect(area).toBeCloseTo(10 * 6, 9);
  });

  it("empena cortada mantém o recorte pelo telhado e a área total", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [5] });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "0|-0.3");
    const cs = c.zonas.filter((z) => z.nome === "C" && z.superficie === "empena_x0");
    expect(cs).toHaveLength(3); // [0, 5], [5, 6] e o oitão acima do beiral
    expect(cs.every((z) => z.recorteTelhado === true)).toBe(true);
    const total = cs.reduce((s, z) => s + areaDaZona(z, g, "duas_aguas"), 0);
    const inteira = zonasDaDirecao(g, "duas_aguas", 0, false).zonas.find((z) => z.nome === "C")!;
    expect(total).toBeCloseTo(areaDaZona(inteira, g, "duas_aguas"), 6);
  });

  it("a empena acima do beiral tem o q do topo (H), igual ao da cobertura e ao do modo topo", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [5] });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "0|-0.3");
    const cs = c.zonas.filter((z) => z.nome === "C" && z.superficie === "empena_x0").sort((m, n) => m.ret.v0 - n.ret.v0);
    expect(cs.map((z) => [z.ret.v0, z.ret.v1])).toEqual([[0, 5], [5, 6], [6, g.H]]);
    const topo = cs[2]!;
    expect(topo.recorteTelhado).toBe(true);
    expect(topo.q).toBeCloseTo(c.zonas.find((z) => z.nome === "E")!.q, 9);
    expect(topo.q).toBeGreaterThan(cs[1]!.q);
    const modoTopo = caso(casosDeCarga(galpaoDeReferencia(), g).casos, "0|-0.3");
    expect(topo.q).toBeCloseTo(modoTopo.zonas.find((z) => z.nome === "C")!.q, 9);
  });

  it("modo topo: a empena é um pedaço só, com o q de H", () => {
    const e = galpaoDeReferencia();
    const g = geometriaGalpao(e);
    const cs = caso(casosDeCarga(e, g).casos, "0|-0.3").zonas.filter((z) => z.nome === "C");
    expect(cs).toHaveLength(1);
    expect(cs[0]!.ret.v1).toBeCloseTo(g.H, 9);
  });

  it("a cobertura fica numa zona só, com o q em H", () => {
    const e = galpaoDeReferencia({ modoQ: "faixas", cortes: [5] });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "0|-0.3");
    expect(c.zonas.filter((z) => z.nome === "E")).toHaveLength(1);
  });
});

describe("casosDeCarga — pendências, avisos e coberturas", () => {
  it("fora da tabela: sem zonas, pendência uma só vez (zonas + locais juntas)", () => {
    const forte = galpaoDeReferencia({ h: 200 });
    const g = geometriaGalpao(forte);
    const r = casosDeCarga(forte, g);
    expect(r.pendencias.length).toBeGreaterThan(0);
    const msgs = r.pendencias.map((p) => p.mensagem);
    expect(new Set(msgs).size).toBe(msgs.length);
  });

  it("calha central: o q da cobertura é o de z = h, e os casos saem", () => {
    const e = galpaoDeReferencia({
      cobertura: "calha_central",
      a: 40,
      b: 30,
      h: 15,
      platibanda: 0,
      inclinacao: { modo: "graus", valor: 10 },
    });
    const g = geometriaGalpao(e);
    const r = casosDeCarga(e, g);
    expect(r.casos.length).toBeGreaterThan(0);
    const c = r.casos[0]!;
    const roof = c.zonas.find((z) => z.superficie === "agua_1")!;
    const wall = c.zonas.find((z) => z.superficie === "parede_y0")!;
    expect(roof.q).toBeCloseTo(wall.q, 9);
  });

  it("uma água: parede alta (y = 0) com q de H e casos por direção", () => {
    const e = galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } });
    const g = geometriaGalpao(e);
    const r = casosDeCarga(e, g);
    expect(r.casos).toHaveLength(8);
    const c = caso(r.casos, "90|0");
    expect(c.zonas.some((z) => z.superficie === "agua_1")).toBe(true);
  });

  it("uma água em faixas: a parede alta vai até H e o último pedaço é o do q de H", () => {
    const e = galpaoDeReferencia({
      cobertura: "uma_agua",
      inclinacao: { modo: "graus", valor: 10 },
      modoQ: "faixas",
      cortes: [5],
    });
    const g = geometriaGalpao(e);
    const c = caso(casosDeCarga(e, g).casos, "0|-0.3");
    const alta = c.zonas.filter((z) => z.nome === "A1" && z.superficie === "parede_y0").sort((m, n) => m.ret.v0 - n.ret.v0);
    const baixa = c.zonas.filter((z) => z.nome === "B1" && z.superficie === "parede_yb").sort((m, n) => m.ret.v0 - n.ret.v0);
    expect(alta.at(-1)!.ret.v1).toBeCloseTo(g.H, 9);
    expect(baixa.at(-1)!.ret.v1).toBeCloseTo(g.h, 9);
    expect(alta.at(-1)!.q).toBeCloseTo(c.zonas.find((z) => z.superficie === "agua_1")!.q, 9);
  });

  it("o id do caso usa o cpi arredondado (abertura a barlavento interpolada)", () => {
    const e = galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 4 } });
    const c = casosDeCarga(e, geometriaGalpao(e)).casos[0]!;
    expect(c.cpi).toBeCloseTo(2 / 3, 6); // o valor interpolado traz casas demais
    expect(c.id).toBe("0|0.667");
    // a pressão usa o cpi inteiro, não o arredondado do id
    const a1 = c.zonas.find((z) => z.nome === "A1" && z.superficie === "parede_y0")!;
    expect(a1.pressao).toBeCloseTo((a1.ce - c.cpi) * a1.q, 9);
  });

  it("abertura a barlavento com proporção < 1: nenhum caso (a pendência é de quem valida)", () => {
    const e = galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 0.5 } });
    expect(casosDeCarga(e, geometriaGalpao(e)).casos).toEqual([]);
  });
});
