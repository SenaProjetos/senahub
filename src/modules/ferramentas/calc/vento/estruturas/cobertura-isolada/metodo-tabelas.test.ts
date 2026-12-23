import { describe, expect, it } from "vitest";
import { geometriaGalpao } from "../galpao/geometria";
import { qEstrutura, qVedacao } from "../q";
import { coberturaDeReferencia } from "./cobertura-de-teste";
import type { EntradaCobertura } from "./entrada";
import {
  casosTabela,
  envoltoriaTabela,
  porticosTabela,
  tercasTabela,
  type CasoTabela,
} from "./metodo-tabelas";
import { paraGalpao } from "./para-galpao";
import { AVISO_TAB24_CARREG2_NULO } from "./tabelas";

const RAD = Math.PI / 180;

const montar = (e: EntradaCobertura) => {
  const g = geometriaGalpao(paraGalpao(e));
  return { e, g, ...casosTabela(e, g) };
};

const caso = (casos: CasoTabela[], id: string) => {
  const c = casos.find((x) => x.id === id);
  expect(c, id).toBeDefined();
  return c!;
};

describe("duas águas (a 40, b 30, h 16, θ 8°)", () => {
  const { e, g, casos, avisos } = montar(coberturaDeReferencia({ h: 16 }));

  it("tem 4 casos e nenhum aviso", () => {
    expect(casos.map((c) => c.id)).toEqual(["90|C1", "90|C2", "270|C1", "270|C2"]);
    expect(avisos).toEqual([]);
  });

  it("90|C1: agua_1 (barlavento) cp 0,938 e agua_2 cp −0,077 (tgθ 0,141 do memorial)", () => {
    const c = caso(casos, "90|C1");
    const p1 = c.panos.find((p) => p.agua === "agua_1")!;
    const p2 = c.panos.find((p) => p.agua === "agua_2")!;
    expect(c.panos).toHaveLength(2);
    expect(p1.cp).toBeCloseTo(0.938, 2);
    expect(p2.cp).toBeCloseTo(-0.077, 2);
    expect([p1.v0, p1.v1, p2.v0, p2.v1]).toEqual([0, 15, 15, 30]);
    expect(p1.pressao).toBeCloseTo(p1.cp * c.q, 9);
  });

  it("270°: a água de barlavento é agua_2", () => {
    const c90 = caso(casos, "90|C1");
    const c270 = caso(casos, "270|C1");
    expect(c270.panos.find((p) => p.agua === "agua_2")!.cp).toBeCloseTo(c90.panos.find((p) => p.agua === "agua_1")!.cp, 9);
    expect(c270.panos.find((p) => p.agua === "agua_1")!.cp).toBeCloseTo(c90.panos.find((p) => p.agua === "agua_2")!.cp, 9);
  });

  it("q é o da estrutura (classe escolhida) em z = H", () => {
    expect(caso(casos, "90|C1").q).toBeCloseTo(qEstrutura(e, 90, "topo", [], g.h, g.H).cobertura.q, 9);
  });

  it("pórtico interno = cp·q·5; as pontas (2,5) formam outro grupo", () => {
    const p = porticosTabela(casos, e).find((x) => x.caso === "90|C1")!;
    const c = caso(casos, "90|C1");
    expect(p.grupos).toHaveLength(2);
    const ponta = p.grupos.find((gr) => gr.largura === 2.5)!;
    const interno = p.grupos.find((gr) => gr.largura === 5)!;
    expect(ponta.porticos).toEqual([0, 8]);
    expect(interno.porticos).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const pano of c.panos) {
      const carga = interno.cargas.find((x) => x.barra === pano.agua)!;
      expect(carga.inicio).toBeCloseTo((pano.cp * c.q * 5) / 1000, 9);
      expect(carga.fim).toBe(carga.inicio);
    }
  });

  it("espaçamento 6 em a = 40: a soma das larguras é 40", () => {
    const p = porticosTabela(casos, { ...e, espacamentoPorticos: 6 })[0]!;
    const soma = p.grupos.reduce((s, gr) => s + gr.largura * gr.porticos.length, 0);
    expect(soma).toBeCloseTo(40, 9);
  });

  it("envoltória: maior ↓ e maior ↑ por barra", () => {
    const env = envoltoriaTabela(porticosTabela(casos, e));
    expect(env.map((x) => x.barra).sort()).toEqual(["agua_1", "agua_2"]);
    for (const x of env) {
      expect(x.baixo).toBeGreaterThan(0);
      expect(x.cima).toBeLessThan(0);
    }
  });

  it("terças: baixo ≥ 0, cima ≤ 0, com o caso que governa; q classe A", () => {
    const t = tercasTabela(casos, e, g);
    expect(t.length).toBeGreaterThan(2);
    expect(t[0]!.posicao).toBe(0);
    expect(t[t.length - 1]!.posicao).toBeCloseTo(30, 9);
    expect(t.some((x) => Math.abs(x.posicao - 15) < 1e-9)).toBe(true);
    for (const x of t) {
      expect(x.baixo).toBeGreaterThanOrEqual(0);
      expect(x.cima).toBeLessThanOrEqual(0);
      expect(casos.map((c) => c.id)).toContain(x.governa.baixo);
      expect(casos.map((c) => c.id)).toContain(x.governa.cima);
    }
    // Terça do beiral y = 0: o maior ↓ é o cpb do 90|C1 com q classe A × 2,5.
    const c = caso(casos, "90|C1");
    const cpb = c.panos.find((p) => p.agua === "agua_1")!.cp;
    expect(t[0]!.governa.baixo).toBe("90|C1");
    expect(t[0]!.baixo).toBeCloseTo((cpb * qVedacao(e, 90, g.H).q * 2.5) / 1000, 9);
  });
});

describe("uma água (b 10, θ 10°, terças a 2,5)", () => {
  const { e, g, casos, avisos } = montar(
    coberturaDeReferencia({ cobertura: "uma_agua", b: 10, h: 5, inclinacao: { modo: "graus", valor: 10 } }),
  );
  const cos = Math.cos(10 * RAD);

  it("tgθ 0,176: 4 casos, sem aviso", () => {
    expect(Math.tan(10 * RAD)).toBeCloseTo(0.176, 3);
    expect(casos.map((c) => c.id)).toEqual(["90|C1", "90|C2", "270|C1", "270|C2"]);
    expect(avisos).toEqual([]);
  });

  it("os panos têm as bordas nas terças (água ≈ 10,15 m)", () => {
    expect(g.comprimentoAgua).toBeCloseTo(10.154, 3);
    const c = caso(casos, "90|C1");
    expect(c.panos).toHaveLength(5);
    const bordas = [c.panos[0]!.v0, ...c.panos.map((p) => p.v1)];
    const esperado = [0, 2.5 * cos, 5 * cos, 7.5 * cos, 10 * cos, 10];
    bordas.forEach((v, i) => expect(v).toBeCloseTo(esperado[i]!, 9));
    expect(c.panos.every((p) => p.agua === "agua_1")).toBe(true);
    const terc = tercasTabela(casos, e, g).map((t) => t.posicao);
    bordas.forEach((v, i) => expect(terc[i]).toBeCloseTo(v, 9));
  });

  it("cp do pano = interpolação linear no meio dele", () => {
    const c = caso(casos, "90|C1");
    const tg = Math.tan(10 * RAD);
    // 90|C1: vento do lado alto, ↑ 2,0 na borda alta (y = 0) e tgθ na baixa (y = b).
    expect(c.bordas).toEqual([{ agua: "agua_1", barlavento: -2.0, sotavento: -tg }]);
    for (const p of c.panos) {
      const meio = (p.v0 + p.v1) / 2;
      expect(p.cp).toBeCloseTo(-2.0 + (-tg + 2.0) * (meio / 10), 9);
    }
    // 270°: barlavento em y = b.
    const c270 = caso(casos, "270|C1");
    expect(c270.panos[c270.panos.length - 1]!.cp).toBeGreaterThan(c270.panos[0]!.cp);
  });

  it("pórtico: carga trapezoidal, início = −2,0·q·s na borda alta em 90|C1", () => {
    const c = caso(casos, "90|C1");
    const p = porticosTabela(casos, e).find((x) => x.caso === "90|C1")!;
    const interno = p.grupos.find((gr) => gr.largura === 5)!;
    expect(interno.cargas).toHaveLength(1);
    const carga = interno.cargas[0]!;
    expect(carga.barra).toBe("agua_1");
    expect(carga.inicio).toBeCloseTo((-2.0 * c.q * 5) / 1000, 9);
    expect(carga.fim).toBeCloseTo((-Math.tan(10 * RAD) * c.q * 5) / 1000, 9);
  });

  it("terças: baixo ≥ 0 e cima ≤ 0, com o caso que governa", () => {
    const t = tercasTabela(casos, e, g);
    for (const x of t) {
      expect(x.baixo).toBeGreaterThanOrEqual(0);
      expect(x.cima).toBeLessThanOrEqual(0);
      expect(x.governa.baixo).not.toBe("");
      expect(x.governa.cima).not.toBe("");
    }
    expect(t[0]!.governa.cima).toBe("90|C1");
  });

  it("terças a 2,5 com água de 2,0 → um pano só, com o valor médio", () => {
    const r = montar(coberturaDeReferencia({ cobertura: "uma_agua", b: 2, h: 1, inclinacao: { modo: "graus", valor: 10 } }));
    const c = caso(r.casos, "90|C1");
    expect(c.panos).toHaveLength(1);
    const [b] = c.bordas;
    expect(c.panos[0]!.cp).toBeCloseTo((b!.barlavento + b!.sotavento) / 2, 9);
    expect([c.panos[0]!.v0, c.panos[0]!.v1]).toEqual([0, 2]);
  });

  it("tgθ ≥ 0,3: sem C2 e o aviso uma vez", () => {
    const r = montar(coberturaDeReferencia({ cobertura: "uma_agua", b: 10, h: 5, inclinacao: { modo: "porcento", valor: 40 } }));
    expect(r.casos.map((c) => c.id)).toEqual(["90|C1", "270|C1"]);
    expect(r.avisos).toEqual([AVISO_TAB24_CARREG2_NULO]);
  });

  it("tgθ = 0: nenhum −0 nas saídas", () => {
    const r = montar(coberturaDeReferencia({ cobertura: "uma_agua", b: 10, h: 5, inclinacao: { modo: "graus", valor: 0 } }));
    for (const c of r.casos) {
      for (const b of c.bordas) expect(Object.is(b.sotavento, -0)).toBe(false);
    }
  });
});
