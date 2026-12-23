import { describe, expect, it } from "vitest";
import { DIRECOES } from "../../tipos";
import { AVISO_DIAGONAIS_UMA_AGUA, calcularGalpao } from "./calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./galpao-de-teste";

describe("calcularGalpao — memorial vento0 (duas águas 40 × 30, h 6, θ 8°, pórticos a 5 m, terças 2,5, Ct 0,02)", () => {
  const r = calcularGalpao(GALPAO_DE_TESTE);

  it("a entrada de teste é a do memorial", () => {
    expect(GALPAO_DE_TESTE).toMatchObject({
      v0: 30,
      categoria: "II",
      classe: "B",
      grupoS3: "3",
      cobertura: "duas_aguas",
      a: 40,
      b: 30,
      h: 6,
      espacamentoPorticos: 5,
      tercasCobertura: 2.5,
      tercasFechamento: 2.5,
      modoQ: "topo",
      ct: 0.02,
      cpi: { tipo: "quatro_faces" },
    });
    expect(GALPAO_DE_TESTE.inclinacao).toEqual({ modo: "graus", valor: 8 });
  });

  it("sem pendências e com 8 casos (4 direções × 2 cpi)", () => {
    expect(r.pendencias).toEqual([]);
    expect(r.casos).toHaveLength(8);
    expect(r.diagonais).toBeNull();
  });

  it("q ≈ 0,51 kN/m² (estrutura em H, S3 = 1,00) e q da vedação por direção", () => {
    const q = r.casos[0]!.zonas[0]!.q;
    expect(q / 1000).toBeCloseTo(0.51, 2);
    for (const d of DIRECOES) {
      expect(r.qVedacao![d].q).toBeGreaterThan(0);
      expect(r.qVedacao![d].z1).toBeCloseTo(r.geometria.H, 9);
    }
  });

  it("um item de pórticos e de envoltória por caso; os nós saem por caso e grupo", () => {
    expect(r.porticos.map((p) => p.caso)).toEqual(r.casos.map((c) => c.id));
    expect(r.envoltoria.length).toBeGreaterThan(0);
    expect(r.nos.length).toBeGreaterThanOrEqual(r.casos.length);
    for (const n of r.nos) expect(n.nos.length).toBeGreaterThan(0);
  });

  it("terças de cobertura e de fechamento saem preenchidas", () => {
    expect(r.tercasCobertura.length).toBeGreaterThan(0);
    expect(r.tercasFechamento.length).toBeGreaterThan(0);
  });

  it("atrito a 0° = 6,86 kN (q da estrutura em H, h = pé-direito, Ct 0,02)", () => {
    const a0 = r.atrito.find((a) => a.direcao === 0)!;
    expect(a0.exige).toBe(true);
    expect(a0.total).toBeCloseTo(6.86, 2);
  });
});

describe("calcularGalpao — pórticos do memorial", () => {
  const r = calcularGalpao(GALPAO_DE_TESTE);
  const grupos = (id: string) => r.porticos.find((p) => p.caso === id)!.grupos;
  const kNm = (grupo: { cargas: { barra: string; trechos: { kNm: number }[] }[] }, nome: string) => {
    const t = grupo.cargas.find((c) => c.barra === nome)!.trechos;
    expect(t).toHaveLength(1);
    return t[0]!.kNm;
  };

  it("0° com cpi −0,3: o pórtico da zona A (x = 5 m, grupo 2) carrega −1,276 kN/m em todas as barras", () => {
    const g = grupos("0|-0.3")[1]!;
    expect(g.porticos).toEqual([1]);
    for (const b of ["coluna_y0", "coluna_yb", "agua_1", "agua_2"]) expect(kNm(g, b)).toBeCloseTo(-1.276, 3);
  });

  it("0° com cpi 0: o mesmo pórtico = −2,041 kN/m", () => {
    const g = grupos("0|0")[1]!;
    for (const b of ["coluna_y0", "coluna_yb", "agua_1", "agua_2"]) expect(kNm(g, b)).toBeCloseTo(-2.041, 3);
  });

  it("90° com cpi 0: EF na água de barlavento = −2,755 kN/m; coluna de barlavento (A, Ce +0,7) = +1,786 kN/m", () => {
    const g = grupos("90|0")[1]!;
    expect(g.porticos).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(kNm(g, "agua_1")).toBeCloseTo(-2.755, 3);
    expect(kNm(g, "coluna_y0")).toBeCloseTo(1.786, 3);
  });
});

describe("calcularGalpao — entrada e pendências", () => {
  it("platibanda ausente vale 0: sem pendência falsa (chamada direta, sem o Zod)", () => {
    const e = galpaoDeReferencia() as Partial<ReturnType<typeof galpaoDeReferencia>>;
    delete e.platibanda;
    const r = calcularGalpao(e as ReturnType<typeof galpaoDeReferencia>);
    expect(r.pendencias).toEqual([]);
    expect(r.casos.length).toBeGreaterThan(0);
  });

  it("entrada com problema vira pendência e nada é calculado", () => {
    const r = calcularGalpao(galpaoDeReferencia({ a: 20, b: 30 }));
    expect(r.pendencias.length).toBeGreaterThan(0);
    expect(r.pendencias.every((p) => p.codigo === "entrada_incompleta")).toBe(true);
    expect(r.pendencias.map((p) => p.mensagem)).toContain("a é o comprimento (a ≥ b): troque os valores.");
    expect(r.casos).toEqual([]);
    expect(r.porticos).toEqual([]);
    expect(r.qVedacao).toBeNull();
  });

  it("abertura dominante a barlavento com proporção < 1: pendência, nunca resultado vazio mudo", () => {
    const r = calcularGalpao(galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 0.5 } }));
    expect(r.casos).toEqual([]);
    expect(r.pendencias.length).toBeGreaterThan(0);
    expect(r.pendencias[0]!.mensagem).toContain("proporção");
  });

  it("fora da tabela vira pendência vinda das zonas (h/b > 6) e não repete a frase entre direções", () => {
    const r = calcularGalpao(galpaoDeReferencia({ h: 200, b: 30 }));
    expect(r.pendencias.length).toBeGreaterThan(0);
    const msgs = r.pendencias.map((p) => p.mensagem);
    expect(new Set(msgs).size).toBe(msgs.length);
  });

  it("uma água: traz as zonas diagonais", () => {
    const r = calcularGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }));
    expect(r.diagonais).not.toBeNull();
    expect(r.diagonais!.length).toBe(2);
  });

  it("uma água: aviso das direções de ±45° (só tabela, fora dos casos); duas águas não tem", () => {
    const uma = calcularGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }));
    expect(uma.avisos).toContain(AVISO_DIAGONAIS_UMA_AGUA);
    expect(calcularGalpao(GALPAO_DE_TESTE).avisos).not.toContain(AVISO_DIAGONAIS_UMA_AGUA);
  });

  it("não muda a entrada recebida", () => {
    const e = galpaoDeReferencia({ cortes: [3, 1] });
    const antes = JSON.stringify(e);
    calcularGalpao(e);
    expect(JSON.stringify(e)).toBe(antes);
  });
});
