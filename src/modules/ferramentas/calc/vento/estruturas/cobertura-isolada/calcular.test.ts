import { describe, expect, it } from "vitest";
import { DIRECOES } from "../../tipos";
import {
  AVISO_ABAS,
  AVISO_COLUNAS,
  AVISO_PLACAS_RETICULADOS,
  PENDENCIA_A_MENOR_QUE_B,
  ROTULO_CPI_OBSTRUCAO_BARLAVENTO,
  ROTULO_CPI_OBSTRUCAO_SOTAVENTO,
  calcularCoberturaIsolada,
} from "./calcular";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./cobertura-de-teste";

describe("calcularCoberturaIsolada — memorial vento1 (método 2)", () => {
  const r = calcularCoberturaIsolada(COBERTURA_DE_TESTE);

  it("cai no galpão, sem pendências", () => {
    expect(r.metodo.tipo).toBe("galpao");
    expect(r.pendencias).toEqual([]);
    expect(r.tabelas).toBeNull();
    expect(r.galpao).not.toBeNull();
    expect(r.galpao!.semParedes).toBe(true);
  });

  it("o rótulo de cada caso diz o que o cpi significa, não (informado)", () => {
    for (const c of r.galpao!.casos) {
      expect(c.rotuloCpi).toBe(c.cpi > 0 ? ROTULO_CPI_OBSTRUCAO_SOTAVENTO : ROTULO_CPI_OBSTRUCAO_BARLAVENTO);
    }
    expect(r.galpao!.casos.find((c) => c.id === "90|0.8")!.rotuloCpi).toBe("cpi +0,80 (obstrução na borda de sotavento)");
  });

  it("q da estrutura 526 N/m² em z = 9,61, S2 0,976", () => {
    const q = r.q![90].estrutura;
    expect(Math.abs(q.q - 526)).toBeLessThan(0.5);
    expect(q.z1).toBeCloseTo(9.61, 2);
    expect(q.s2).toBeCloseTo(0.976, 3);
  });

  it("90° cpi +0,8: barlavento −0,99 kN/m² (−4,945 kN/m), sotavento −0,63 (−3,156)", () => {
    const caso = r.galpao!.casos.find((c) => c.id === "90|0.8")!;
    const z1 = caso.zonas.find((z) => z.superficie === "agua_1")!;
    const z2 = caso.zonas.find((z) => z.superficie === "agua_2")!;
    expect(z1.pressao / 1000).toBeCloseTo(-0.99, 2);
    expect(z2.pressao / 1000).toBeCloseTo(-0.63, 2);
    const interno = r.galpao!.porticos.find((p) => p.caso === "90|0.8")!.grupos.find((g) => g.porticos.length === 7)!;
    const kNm = (barra: string) => interno.cargas.find((c) => c.barra === barra)!.trechos[0]!.kNm;
    expect(Math.abs(kNm("agua_1") - -4.945)).toBeLessThan(0.005);
    expect(Math.abs(kNm("agua_2") - -3.156)).toBeLessThan(0.005);
  });

  it("0° cpi −0,3: zona E/G −0,26 kN/m² (−1,315 kN/m)", () => {
    const caso = r.galpao!.casos.find((c) => c.id === "0|-0.3")!;
    const e = caso.zonas.find((z) => z.nome === "E")!;
    expect(e.pressao / 1000).toBeCloseTo(-0.26, 2);
    const cargas = r.galpao!.porticos.find((p) => p.caso === "0|-0.3")!.grupos.map(
      (g) => g.cargas.find((c) => c.barra === "agua_1")!.trechos[0]!.kNm,
    );
    expect(cargas.some((k) => Math.abs(k - -1.315) < 0.005)).toBe(true);
  });

  it("atrito 7.2.2: Ft = 315,63 kN, 19,73 kN nos pórticos de extremidade e 39,45 kN nos intermediários (9 pórticos)", () => {
    expect(r.atrito.map((a) => a.direcao)).toEqual([0, 180]);
    const a0 = r.atrito[0]!;
    expect(Math.abs(a0.ft / 1000 - 315.63)).toBeLessThan(0.1);
    expect(a0.porPortico).toHaveLength(9);
    expect(a0.porPortico[0]!.ft / 1000).toBeCloseTo(19.73, 2);
    expect(a0.porPortico[4]!.ft / 1000).toBeCloseTo(39.45, 2);
    expect(a0.porPortico.reduce((s, p) => s + p.ft, 0)).toBeCloseTo(a0.ft, 6);
  });

  it("vedações ±2,0 × q vedação (classe A, o maior entre as direções) ≈ ±1,10 kN/m²", () => {
    const qv = Math.max(...DIRECOES.map((d) => r.q![d].vedacao.q));
    expect(r.vedacoes!.pressao).toBeCloseTo(2 * qv, 9);
    expect(r.vedacoes!.succao).toBeCloseTo(-2 * qv, 9);
    expect(r.vedacoes!.pressao / 1000).toBeCloseTo(1.1, 1);
  });

  it("avisos fixos, sem o das abas", () => {
    expect(r.avisos).toContain(AVISO_COLUNAS);
    expect(r.avisos).toContain(AVISO_PLACAS_RETICULADOS);
    expect(r.avisos).not.toContain(AVISO_ABAS);
    expect(r.abas).toEqual([]);
  });
});

describe("calcularCoberturaIsolada — abas", () => {
  it("abas longitudinais 0,5 m em 90°: 1,3·q·0,5 e 0,8·q·0,5, com o aviso", () => {
    const r = calcularCoberturaIsolada(coberturaDeReferencia({ abas: { longitudinal: 0.5, transversal: 0 } }));
    const q = r.q![90].estrutura.q;
    const em90 = r.abas.filter((x) => x.direcao === 90);
    expect(em90.find((x) => x.tipo === "perpendicular_barlavento")!.porMetro).toBeCloseTo((1.3 * q * 0.5) / 1000, 9);
    expect(em90.find((x) => x.tipo === "perpendicular_sotavento")!.porMetro).toBeCloseTo((0.8 * q * 0.5) / 1000, 9);
    expect(r.avisos).toContain(AVISO_ABAS);
  });
});

describe("calcularCoberturaIsolada — a < b no método 2", () => {
  it("só a pendência da decisão 1, no lugar da do galpão", () => {
    const r = calcularCoberturaIsolada(coberturaDeReferencia({ a: 20, b: 30 }));
    expect(r.metodo.tipo).toBe("galpao");
    expect(r.pendencias).toHaveLength(1);
    expect(r.pendencias[0]!.mensagem).toBe(PENDENCIA_A_MENOR_QUE_B);
  });

  it("a < b no método 1 não é pendência", () => {
    const r = calcularCoberturaIsolada(coberturaDeReferencia({ a: 20, b: 30, h: 16 }));
    expect(r.metodo.tipo).toBe("tabelas");
    expect(r.pendencias).toEqual([]);
  });
});

describe("calcularCoberturaIsolada — método 1", () => {
  const r = calcularCoberturaIsolada(coberturaDeReferencia({ h: 16 }));

  it("galpao null e tabelas com 4 casos, pórticos, envoltória e terças", () => {
    expect(r.metodo.tipo).toBe("tabelas");
    expect(r.galpao).toBeNull();
    expect(r.tabelas!.casos).toHaveLength(4);
    expect(r.tabelas!.porticos).toHaveLength(4);
    expect(r.tabelas!.envoltoria.length).toBeGreaterThan(0);
    expect(r.tabelas!.tercas.length).toBeGreaterThan(0);
    expect(r.pendencias).toEqual([]);
  });

  it("atrito 7.2.2 também no método 1", () => {
    const q = r.q![0].estrutura.q;
    expect(r.atrito[0]!.ft).toBeCloseTo(0.5 * q * 40 * 30, 6);
  });
});

describe("calcularCoberturaIsolada — θ fora da tabela com h dentro", () => {
  it("duas águas a 5% cai no galpão com o aviso do motivo", () => {
    const r = calcularCoberturaIsolada(coberturaDeReferencia({ h: 20, inclinacao: { modo: "porcento", valor: 5 } }));
    expect(r.metodo.tipo).toBe("galpao");
    expect(r.avisos).toContain(r.metodo.motivo);
    expect(r.metodo.motivo).toContain("θ fora da Tab. 25");
  });

  it("o motivo h < 0,5·ℓ2 não vira aviso", () => {
    const r = calcularCoberturaIsolada(COBERTURA_DE_TESTE);
    expect(r.avisos).not.toContain(r.metodo.motivo);
  });
});

describe("calcularCoberturaIsolada — entrada com problema", () => {
  it("devolve pendências e nada calculado, sem lançar", () => {
    const r = calcularCoberturaIsolada(coberturaDeReferencia({ v0: 0 }));
    expect(r.pendencias.length).toBeGreaterThan(0);
    expect(r.pendencias[0]).toMatchObject({ codigo: "entrada_incompleta", alvo: "v0" });
    expect(r.galpao).toBeNull();
    expect(r.tabelas).toBeNull();
    expect(r.q).toBeNull();
    expect(r.vedacoes).toBeNull();
    expect(r.atrito).toEqual([]);
  });
});
