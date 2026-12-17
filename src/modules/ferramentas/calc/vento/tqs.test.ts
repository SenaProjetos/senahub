import { describe, expect, it } from "vitest";
import { calcularEdificio, type EntradaEdificio } from "./edificio";
import { pavimentosDe, predioComEmbasamento, predioDeReferencia } from "./predio-de-teste";
import { s1NoPonto } from "./s1";
import { blocoTqs } from "./tqs";

const PLANO = { tipo: "plano" } as const;
const predio = predioDeReferencia;

const bloco = (e: EntradaEdificio, angulo?: number) => blocoTqs(e, calcularEdificio(e), angulo);

describe("blocoTqs — prédio de referência", () => {
  const e = predio();
  const r = calcularEdificio(e);
  const b = blocoTqs(e, r);

  it("parâmetros gerais", () => {
    expect(b).toMatchObject({
      v0: 30,
      s1: 1,
      s1VariaComAltura: false,
      categoria: "IV",
      classe: "B",
      s3: 1,
      fv: 1,
      excentricidadePercent: 7.5,
      turbulencia: "baixa",
    });
    expect(b.avisos).toEqual([]);
  });

  it("uma linha por ângulo na ordem 90, 270, 0, 180, com o Ca do eixo", () => {
    expect(b.linhas.map((l) => l.angulo)).toEqual([90, 270, 0, 180]);
    const ca0 = r.ca.find((c) => c.direcao === 0)!.ca;
    const ca90 = r.ca.find((c) => c.direcao === 90)!.ca;
    expect(b.linhas.map((l) => l.ca)).toEqual([ca90, ca90, ca0, ca0]);
    for (const l of b.linhas) expect([l.defCot, l.cotIni]).toEqual([false, 0]);
  });

  it("vizinhança: excentricidade de 15%", () => {
    expect(bloco(predio({ vizinhanca: true })).excentricidadePercent).toBe(15);
  });
});

describe("blocoTqs — embasamento e torre", () => {
  // Embasamento 20×16 (cotas 0–12), torre 12×10 (cotas 15–24), topo 27: topo do embasamento = 12.
  const e = predioComEmbasamento();
  const r = calcularEdificio(e);
  const b = blocoTqs(e, r);

  it("duas linhas por ângulo: embasamento desde 0, torre com Def Cot e Cot ini no topo do embasamento", () => {
    expect(b.linhas.map((l) => l.angulo)).toEqual([90, 90, 270, 270, 0, 0, 180, 180]);
    const [emb, torre] = b.linhas;
    expect(emb).toMatchObject({ defCot: false, cotIni: 0, ca: r.ca.find((c) => c.faixa === 0 && c.direcao === 90)!.ca });
    expect(torre).toMatchObject({ defCot: true, cotIni: 12, ca: r.ca.find((c) => c.faixa === 1 && c.direcao === 90)!.ca });
  });

  it("Cot ini é relativa ao terreno (terreno em +3)", () => {
    const t = predio({
      cotaTerreno: 3,
      pavimentos: pavimentosDe(9).map((p) => ({ ...p, cota: p.cota + 3 })),
      topo: 30,
      faixas: e.faixas,
    });
    expect(bloco(t).linhas[1].cotIni).toBe(12);
  });
});

describe("blocoTqs — S1 e eixos", () => {
  it("S1 de talude que varia: o maior e s1VariaComAltura, com aviso", () => {
    const talude = { tipo: "talude", dt: 10, thetaGraus: 20, distanciaAB: 20, distanciaDeB: 0 } as const;
    const e = predio({ s1: { 0: talude, 90: PLANO, 180: PLANO, 270: PLANO } });
    const b = bloco(e);
    expect(b.s1).toBeCloseTo(s1NoPonto(talude, 0), 12);
    expect(b.s1).toBeGreaterThan(s1NoPonto(talude, 27));
    expect(b.s1VariaComAltura).toBe(true);
    expect(b.avisos.some((a) => a.includes("S1"))).toBe(true);
  });

  it("S1 de envoltória: o maior de cada altura entre as elevações entra na comparação", () => {
    const degrau = { tipo: "talude", dt: 12, thetaGraus: 25, distanciaAB: 26, distanciaDeB: 0 } as const;
    const grande = { tipo: "talude", dt: 60, thetaGraus: 10, distanciaAB: 340, distanciaDeB: 150 } as const;
    const envoltoria = { tipo: "envoltoria" as const, feicoes: [grande, degrau] };
    const e = predio({ s1: { 0: envoltoria, 90: PLANO, 180: PLANO, 270: PLANO } });
    const b = bloco(e);
    // No térreo o degrau governa; o maior de todos é o dele, e o S1 varia com a altura.
    expect(b.s1).toBeCloseTo(Math.max(s1NoPonto(degrau, 0), s1NoPonto(grande, 0)), 12);
    expect(b.s1VariaComAltura).toBe(true);
  });

  it("anguloEixoUGraus = 20: aviso dos eixos girados", () => {
    const b = bloco(predio(), 20);
    expect(b.avisos).toContain(
      "Os eixos usados (U/V) estão girados 20° em relação ao X/Y do modelo: no TQS, o 0° é o +X do modelo.",
    );
  });

  it("Ca fora do ábaco sem manual: C.A. vazio", () => {
    const e = predio({
      pavimentos: pavimentosDe(3),
      topo: 9,
      faixas: [{ nome: "Embasamento", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 40 }],
    });
    expect(bloco(e).linhas.find((l) => l.angulo === 0)!.ca).toBeNull();
  });
});

describe("blocoTqs — faixa sem altura (laje do terreno)", () => {
  it("fica fora da tabela; a torre começa na cota 0, sem Def Cot", () => {
    const b = bloco(
      predio({
        faixas: [
          { nome: "Laje do térreo", primeiro: 0, ultimo: 0, larguraU: 60, larguraV: 60 },
          { nome: "Torre", primeiro: 1, ultimo: 9, larguraU: 20, larguraV: 10 },
        ],
      }),
    );
    expect(b.linhas.map((l) => [l.angulo, l.defCot, l.cotIni])).toEqual([
      [90, false, 0],
      [270, false, 0],
      [0, false, 0],
      [180, false, 0],
    ]);
    expect(b.avisos).toEqual([]);
  });
});
