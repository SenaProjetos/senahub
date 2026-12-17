import { describe, expect, it } from "vitest";

import type { Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";

import {
  MOTIVO_ORIGENS_DIFERENTES,
  geometriaDoEstudo,
  origensDiferentes,
  parearPorCota,
  type PavimentoIfc,
  type PredioIfc,
} from "./geometria-ifc";

const RET_EST: Ponto2[] = [
  [0, 0],
  [20, 0],
  [20, 10],
  [0, 10],
];
const RET_ARQ: Ponto2[] = [
  [-0.2, -0.2],
  [20.2, -0.2],
  [20.2, 10.2],
  [-0.2, 10.2],
];

function pav(
  nome: string,
  cota: number,
  contorno: Ponto2[] = RET_EST,
  avisos: { cota?: string[]; contorno?: string[] } = {},
): PavimentoIfc {
  return {
    globalId: `g-${nome}`,
    nome,
    cota,
    contorno,
    zMin: cota,
    zMax: cota + 3,
    avisosCota: avisos.cota ?? [],
    avisosContorno: avisos.contorno ?? [],
  };
}

function predio(pavimentos: PavimentoIfc[], topo: number): PredioIfc {
  return { globalId: "b", nome: "Edifício", pavimentos, topo };
}

describe("parearPorCota", () => {
  it("estrutura [0; 3; 6] × arquitetura [0,05; 3,05; 6,05]: três pares", () => {
    const p = parearPorCota([pav("E0", 0), pav("E1", 3), pav("E2", 6)], [pav("A0", 0.05), pav("A1", 3.05), pav("A2", 6.05)]);
    expect(p.map((x) => x.arquitetura)).toEqual([0, 1, 2]);
    expect(p.map((x) => x.estrutural)).toEqual([0, 1, 2]);
    for (const x of p) expect(x.diferenca).toBeCloseTo(0.05, 9);
    expect(origensDiferentes(p)).toBe(false);
  });

  it("arquitetura [100; 103]: nenhum par e origens diferentes", () => {
    const p = parearPorCota([pav("E0", 0), pav("E1", 3), pav("E2", 6)], [pav("A0", 100), pav("A1", 103)]);
    expect(p.every((x) => x.arquitetura === null && x.diferenca === null)).toBe(true);
    expect(origensDiferentes(p)).toBe(true);
  });

  it("um pavimento da arquitetura serve a um só da estrutura (o mais próximo)", () => {
    const p = parearPorCota([pav("E0", 0), pav("E1", 0.1)], [pav("A0", 0.08)]);
    expect(p.map((x) => x.arquitetura)).toEqual([null, 0]);
  });

  it("tolerância de 0,2 m por padrão; aceita outra", () => {
    expect(parearPorCota([pav("E0", 0)], [pav("A0", 0.25)])[0].arquitetura).toBeNull();
    expect(parearPorCota([pav("E0", 0)], [pav("A0", 0.25)], 0.3)[0].arquitetura).toBe(0);
  });

  it("metade exata dos pavimentos pareados não é origem diferente; menos da metade é", () => {
    const est = [pav("E0", 0), pav("E1", 3), pav("E2", 6), pav("E3", 9)];
    expect(origensDiferentes(parearPorCota(est, [pav("A0", 0), pav("A1", 3)]))).toBe(false);
    expect(origensDiferentes(parearPorCota(est, [pav("A0", 0)]))).toBe(true);
  });
});

describe("geometriaDoEstudo", () => {
  it("cota da estrutura, contorno da arquitetura pareada; sem par: contorno da estrutura e aviso", () => {
    const est = predio([pav("Térreo", 0), pav("Tipo", 3), pav("Cobertura", 6)], 8);
    const arq = predio([pav("A Térreo", 0.05, RET_ARQ), pav("A Tipo", 3.05, RET_ARQ)], 7);
    const p = parearPorCota(est.pavimentos, arq.pavimentos);
    const g = geometriaDoEstudo(est, arq, p);

    expect(g.pavimentos.map((x) => x.cota)).toEqual([0, 3, 6]);
    expect(g.pavimentos.map((x) => x.nome)).toEqual(["Térreo", "Tipo", "Cobertura"]);
    expect(g.pavimentos[0].contorno).toEqual(RET_ARQ);
    expect(g.pavimentos[1].contorno).toEqual(RET_ARQ);
    expect(g.pavimentos[2].contorno).toEqual(RET_EST);
    expect(g.avisos).toHaveLength(1);
    expect(g.avisos[0]).toContain("Cobertura");
    expect(g.avisos[0]).toContain("platibanda e reservatório podem faltar");
  });

  it("topo = o maior zMax dos dois modelos", () => {
    const est = predio([pav("Térreo", 0), pav("Tipo", 3)], 6);
    const arq = predio([pav("A Térreo", 0, RET_ARQ), pav("A Tipo", 3, RET_ARQ)], 7.4);
    expect(geometriaDoEstudo(est, arq, parearPorCota(est.pavimentos, arq.pavimentos)).topo).toBe(7.4);
    const arqBaixa = predio(arq.pavimentos, 5);
    expect(geometriaDoEstudo(est, arqBaixa, parearPorCota(est.pavimentos, arqBaixa.pavimentos)).topo).toBe(6);
  });

  it("sem arquitetura: contornos da estrutura, um aviso só, topo da estrutura", () => {
    const est = predio([pav("Térreo", 0), pav("Tipo", 3)], 6);
    const g = geometriaDoEstudo(est, null, parearPorCota(est.pavimentos, []));
    expect(g.pavimentos.map((x) => x.contorno)).toEqual([RET_EST, RET_EST]);
    expect(g.topo).toBe(6);
    expect(g.avisos).toHaveLength(1);
    expect(g.avisos[0]).toContain("platibanda e reservatório podem faltar");
  });

  it("origens diferentes: a arquitetura não entra (nem no topo) e o motivo vira aviso", () => {
    const est = predio([pav("Térreo", 0), pav("Tipo", 3), pav("Cobertura", 6)], 8);
    const arq = predio([pav("A0", 100, RET_ARQ), pav("A1", 103, RET_ARQ)], 106);
    const g = geometriaDoEstudo(est, arq, parearPorCota(est.pavimentos, arq.pavimentos));
    expect(g.topo).toBe(8);
    expect(g.pavimentos.map((x) => x.contorno)).toEqual([RET_EST, RET_EST, RET_EST]);
    expect(g.avisos).toContain(MOTIVO_ORIGENS_DIFERENTES);
  });

  it("pavimento da arquitetura sem elementos: contorno da estrutura e aviso", () => {
    const est = predio([pav("Térreo", 0)], 3);
    const arq = predio([pav("A Térreo", 0, [])], 3);
    const g = geometriaDoEstudo(est, arq, parearPorCota(est.pavimentos, arq.pavimentos));
    expect(g.pavimentos[0].contorno).toEqual(RET_EST);
    expect(g.avisos[0]).toContain("platibanda e reservatório podem faltar");
  });

  it("contorno da arquitetura: só os avisos de contorno dela seguem, com o nome do pavimento", () => {
    const est = predio([pav("Térreo", 0)], 3);
    const arq = predio(
      [pav("A Térreo", 0, RET_ARQ, { contorno: ["contorno aproximado pelo fecho convexo"], cota: ["cota da arquitetura"] })],
      3,
    );
    const g = geometriaDoEstudo(est, arq, parearPorCota(est.pavimentos, arq.pavimentos));
    expect(g.avisos).toEqual(["Térreo (arquitetura): contorno aproximado pelo fecho convexo"]);
  });

  it("estrutura sem Elevation + arquitetura pareada: o aviso de cota da estrutura aparece, o da arquitetura não", () => {
    const est = predio(
      [pav("Térreo", 0, RET_EST, { cota: ["pavimento sem Elevation: cota pelo elemento mais baixo"], contorno: ["grade"] })],
      3,
    );
    const arq = predio([pav("A Térreo", 0.05, RET_ARQ, { cota: ["pavimento sem Elevation: cota pelo elemento mais baixo"] })], 3);
    const g = geometriaDoEstudo(est, arq, parearPorCota(est.pavimentos, arq.pavimentos));
    expect(g.pavimentos[0].contorno).toEqual(RET_ARQ);
    expect(g.avisos).toEqual(["Térreo (estrutura): pavimento sem Elevation: cota pelo elemento mais baixo"]);
  });

  it("contorno da estrutura (sem par): avisos de cota e de contorno da estrutura seguem", () => {
    const est = predio([pav("Térreo", 0, RET_EST, { cota: ["c1"], contorno: ["k1"] })], 3);
    const g = geometriaDoEstudo(est, null, parearPorCota(est.pavimentos, []));
    expect(g.avisos).toContain("Térreo (estrutura): c1");
    expect(g.avisos).toContain("Térreo (estrutura): k1");
  });
});

describe("geometriaDoEstudo: pavimentos na mesma cota viram um (Ruling 32)", () => {
  const ret = (x0: number, y0: number, x1: number, y1: number): Ponto2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const juntar = (a: Ponto2[], b: Ponto2[], cotaB = 30.4) => {
    const est = predio([pav("Tipo", 27), pav("ROOFTOP", 30.4, a), pav("Fundo da piscina", cotaB, b)], 34);
    return geometriaDoEstudo(est, null, parearPorCota(est.pavimentos, []));
  };

  it("junta os nomes, avisa e fica com o contorno maior quando ele contém o outro (folga de 0,05 m)", () => {
    const g = juntar(ret(0, 0, 20, 12), ret(5, -0.04, 12, 6), 30.45);
    expect(g.pavimentos.map((p) => p.nome)).toEqual(["Tipo", "ROOFTOP / Fundo da piscina"]);
    expect(g.pavimentos[1]).toMatchObject({ cota: 30.4, contorno: ret(0, 0, 20, 12) });
    const aviso = g.avisos.find((a) => a.includes("Fundo da piscina") && a.includes("ROOFTOP"));
    expect(aviso).toMatch(/mesma cota/);
    expect(aviso).toContain("30,40");
  });

  it("contornos que não se contêm: fecho convexo dos dois", () => {
    const g = juntar(ret(0, 0, 10, 10), ret(8, 0, 16, 10));
    const xs = g.pavimentos[1].contorno.map((p) => p[0]);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 16]);
  });

  it("um deles sem planta: fica a planta que existe; diferença de 0,06 m não junta", () => {
    expect(juntar([], ret(0, 0, 10, 10)).pavimentos[1].contorno).toEqual(ret(0, 0, 10, 10));
    expect(juntar(ret(0, 0, 20, 12), ret(0, 0, 10, 10), 30.46).pavimentos).toHaveLength(3);
  });

  it("nível sem nome no IFC ganha um pela cota", () => {
    const est = predio([pav(" ", 2.8)], 6);
    expect(geometriaDoEstudo(est, null, parearPorCota(est.pavimentos, [])).pavimentos[0].nome).toBe("Nível 2,80");
  });

  it("pavimento sem planta em nenhum modelo: aviso de que usa a largura da faixa vizinha", () => {
    const est = predio([pav("Térreo", 0), pav("Barrilete", 3, [])], 6);
    const g = geometriaDoEstudo(est, null, parearPorCota(est.pavimentos, []));
    expect(g.avisos.some((a) => a.startsWith("Barrilete:") && a.includes("faixa vizinha"))).toBe(true);
  });
});
