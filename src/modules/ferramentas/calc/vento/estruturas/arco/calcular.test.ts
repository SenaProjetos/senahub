import { describe, expect, it } from "vitest";
import { AVISO_COLUNAS } from "../cobertura-isolada/calcular";
import { exigeJustificativa } from "../leituras";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "./arco-de-teste";
import {
  AVISO_CASOS_INDEPENDENTES,
  AVISO_CASOS_INDEPENDENTES_SEM_BAIXO,
  AVISO_ORIENTACAO_623,
  AVISO_SECAO_CIRCULAR,
  AVISO_TAB18_A_20,
  calcularArco,
  pendenciasDasColunas,
  pendenciaSemColunas,
} from "./calcular";

const chaves = (r: ReturnType<typeof calcularArco>) => r.leituras.map((l) => l.chave);

describe("calcularArco — aberto", () => {
  const r = calcularArco(ARCO_ABERTO_DE_TESTE);
  const qv = r.q![0].vedacao.q;

  it("atrito de 7.2.2: Ft ≈ 312 kN, extremidades ≈ 19,5 kN e intermediários ≈ 39,0 kN", () => {
    expect(r.atrito?.metodo).toBe("7.2.2");
    if (r.atrito?.metodo !== "7.2.2") return;
    expect(r.atrito.direcoes.map((a) => a.direcao)).toEqual([0, 180]);
    for (const a of r.atrito.direcoes) {
      expect(Math.abs(a.ft / 1000 - 312)).toBeLessThan(3);
      expect(a.porPortico).toHaveLength(9);
      expect(Math.abs(a.porPortico[0]!.ft / 1000 - 19.5)).toBeLessThan(0.2);
      expect(Math.abs(a.porPortico[8]!.ft / 1000 - 19.5)).toBeLessThan(0.2);
      expect(Math.abs(a.porPortico[4]!.ft / 1000 - 39.0)).toBeLessThan(0.4);
    }
  });

  it("telhas: ±2,0 no geral e −2,6 × qVedacao no vão extremo (−1,8 − 0,8)", () => {
    expect(r.telhas!.geral.pressao).toBeCloseTo(2 * qv, 6);
    expect(r.telhas!.geral.succao).toBeCloseTo(-2 * qv, 6);
    expect(r.telhas!.extremo.succao).toBeCloseTo(-2.6 * qv, 6);
  });

  it("leituras: extensão de 7.2, caso para baixo e Tab. 15; a aprovação exige justificativa", () => {
    expect(chaves(r)).toEqual(expect.arrayContaining(["ext.72", "baixo", "tab15.p1"]));
    expect(chaves(r).some((c) => c.startsWith("tab6."))).toBe(false);
    expect(new Set(chaves(r)).size).toBe(r.leituras.length);
    expect(exigeJustificativa(r.leituras)).toBe(true);
  });

  it("sem paredes nem colunas; os pórticos têm as seis cordas", () => {
    expect(r.paredes).toBeNull();
    expect(r.porticos.length).toBe(r.casos.length);
    for (const p of r.porticos) {
      for (const g of p.grupos) {
        expect(g.cargas).toHaveLength(6);
        expect(g.colunas).toEqual([]);
      }
    }
    expect(r.envoltoria.colunas).toEqual([]);
    expect(r.envoltoria.cordas).toHaveLength(6);
  });

  it("avisos fixos, com as colunas fora e cada caso independente", () => {
    expect(r.avisos).toEqual(
      expect.arrayContaining([
        AVISO_ORIENTACAO_623,
        AVISO_SECAO_CIRCULAR,
        AVISO_TAB18_A_20,
        AVISO_COLUNAS,
        AVISO_CASOS_INDEPENDENTES,
      ]),
    );
    expect(r.avisos).not.toContain(AVISO_CASOS_INDEPENDENTES_SEM_BAIXO);
    expect(r.pendencias).toEqual([]);
  });

  it("com `nenhum`, o aviso dos casos independentes não fala em caso para baixo", () => {
    const sem = calcularArco(arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "nenhum" } }));
    expect(sem.avisos).toContain(AVISO_CASOS_INDEPENDENTES_SEM_BAIXO);
    expect(sem.avisos).not.toContain(AVISO_CASOS_INDEPENDENTES);
    expect(sem.avisos.some((a) => a.includes("caso para baixo"))).toBe(false);
    const informado = calcularArco(
      arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } }),
    );
    expect(informado.avisos).toContain(AVISO_CASOS_INDEPENDENTES);
    expect(informado.avisos).not.toContain(AVISO_CASOS_INDEPENDENTES_SEM_BAIXO);
  });

  it("abas só com altura: as quatro direções com o q da estrutura", () => {
    expect(r.abas).toEqual([]);
    const comAbas = calcularArco(arcoDeReferencia({ condicao: "aberto", abas: { longitudinal: 1, transversal: 0 } }));
    expect(comAbas.abas).toHaveLength(8);
    expect(comAbas.abas[0]!.pressao).toBeCloseTo(0.05 * comAbas.q![0].estrutura.q, 6);
  });
});

describe("calcularArco — fechado (memorial vento2)", () => {
  const r = calcularArco(ARCO_DE_TESTE);
  const qv = r.q![0].vedacao.q;

  it("leituras da Tab. 15 e da Tab. 6, sem a extensão do aberto", () => {
    expect(chaves(r)).toEqual(expect.arrayContaining(["tab15.p1", "tab6.a3b3"]));
    expect(chaves(r)).not.toContain("ext.72");
    expect(chaves(r)).not.toContain("baixo");
  });

  it("o pórtico junta as seis cordas e as duas colunas no mesmo caso", () => {
    expect(r.paredes).not.toBeNull();
    expect(r.porticos.map((p) => p.caso)).toEqual(r.casos.map((c) => c.id));
    for (const p of r.porticos) {
      const colunas = r.paredes!.colunas.find((c) => c.caso === p.caso)!;
      for (const g of p.grupos) {
        expect(g.cargas).toHaveLength(6);
        expect(g.colunas.map((c) => c.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
        const grupoDasColunas = colunas.grupos.find((x) => x.porticos.includes(g.porticos[0]!))!;
        expect(g.colunas).toEqual(grupoDasColunas.cargas);
      }
      expect(p.grupos.flatMap((g) => g.porticos).sort((m, n) => m - n)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    }
    expect(r.envoltoria.colunas.map((b) => b.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
  });

  it("nós das terças por grupo, um item por grupo de cada caso", () => {
    expect(r.nos).toHaveLength(r.porticos.reduce((s, p) => s + p.grupos.length, 0));
    expect(r.nos[0]!.nos.length).toBeGreaterThan(2);
  });

  it("atrito de 6.1.5 nas quatro direções e terças de fechamento", () => {
    expect(r.atrito?.metodo).toBe("6.1.5");
    if (r.atrito?.metodo === "6.1.5") expect(r.atrito.direcoes.map((a) => a.direcao)).toEqual([0, 90, 180, 270]);
    expect(r.paredes!.tercasFechamento.length).toBeGreaterThan(0);
    expect(r.tercas.length).toBeGreaterThan(0);
  });

  it("telhas: a Tab. 17 com o cpi de cada caso (−1,8 − 0) no vão extremo; sem ±2,0", () => {
    expect(r.telhas!.extremo.succao).toBeCloseTo(-1.8 * qv, 6);
    expect(r.telhas!.geral.succao).toBeCloseTo(-1.12 * qv, 6);
    expect(r.abas).toEqual([]);
  });

  it("avisos fixos sem os do aberto", () => {
    expect(r.avisos).toEqual(expect.arrayContaining([AVISO_ORIENTACAO_623, AVISO_SECAO_CIRCULAR, AVISO_TAB18_A_20]));
    expect(r.avisos).not.toContain(AVISO_COLUNAS);
    expect(r.avisos).not.toContain(AVISO_CASOS_INDEPENDENTES);
    expect(r.avisos).not.toContain(AVISO_CASOS_INDEPENDENTES_SEM_BAIXO);
    expect(r.pendencias).toEqual([]);
  });

  it("a < b com duas faces permeáveis (empenas): cada caso acha as paredes, e todo grupo tem as duas colunas", () => {
    const e = arcoDeReferencia({ a: 20, cpi: { tipo: "duas_faces", facesPermeaveis: "empenas" } });
    const curto = calcularArco(e);
    expect(curto.pendencias).toEqual([]);
    expect(curto.paredes!.casos.map((c) => c.id)).toEqual(curto.casos.map((c) => c.id));
    expect(curto.casos.find((c) => c.direcao === 0)!.cpi).toBe(0.2);
    expect(curto.casos.find((c) => c.direcao === 90)!.cpi).toBe(-0.3);
    for (const p of curto.porticos) {
      for (const g of p.grupos) expect(g.colunas.map((c) => c.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
    }
  });

  it("caso da cobertura sem o caso de paredes de mesmo id: pendência, nunca coluna vazia calada", () => {
    expect(pendenciasDasColunas(["0|0", "90|0.2"], ["0|0", "90|-0.3"])).toEqual([pendenciaSemColunas("90|0.2")]);
    expect(pendenciaSemColunas("90|0.2")).toMatchObject({ codigo: "entrada_incompleta", alvo: "cpi" });
    expect(pendenciasDasColunas(["0|0"], ["0|0"])).toEqual([]);
  });

  it("a pendência nomeia o caso em palavras, nunca pelo id interno", () => {
    expect(pendenciaSemColunas("90|-0.3").mensagem).toContain("“Vento a 90°, cpi −0,3”");
    expect(pendenciaSemColunas("0|0.2").mensagem).toContain("“Vento a 0°, cpi +0,2”");
    expect(pendenciaSemColunas("180|0").mensagem).toContain("“Vento a 180°, cpi 0”");
    expect(pendenciaSemColunas("90|-0.3").mensagem).not.toContain("|");
    expect(pendenciaSemColunas("90|-0.3").mensagem).toMatch(/avise o suporte\.$/);
  });

  it("a < b: os pórticos têm colunas", () => {
    const curto = calcularArco(arcoDeReferencia({ a: 20 }));
    expect(curto.pendencias).toEqual([]);
    for (const p of curto.porticos) {
      for (const g of p.grupos) expect(g.colunas.map((c) => c.barra).sort()).toEqual(["coluna_y0", "coluna_yb"]);
    }
  });

  it("fora do campo dos ensaios (a ≥ 3b): leitura campo.623", () => {
    expect(chaves(calcularArco(arcoDeReferencia({ a: 100 })))).toContain("campo.623");
    expect(chaves(r)).not.toContain("campo.623");
  });
});

describe("calcularArco — entrada com problema", () => {
  it("f > b/2: só a pendência, casos vazios", () => {
    const r = calcularArco(arcoDeReferencia({ f: 16 }));
    expect(r.pendencias).toHaveLength(1);
    expect(r.pendencias[0]).toMatchObject({ codigo: "entrada_incompleta", alvo: "f" });
    expect(r.casos).toEqual([]);
    expect(r.porticos).toEqual([]);
    expect(r.leituras).toEqual([]);
    expect(r.paredes).toBeNull();
    expect(r.q).toBeNull();
    expect(r.atrito).toBeNull();
  });
});
