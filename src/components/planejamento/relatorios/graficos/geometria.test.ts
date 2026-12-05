import { describe, expect, it } from "vitest";
import { arcosDaRosca, cortarTop, escalaLinear, faixaHorizontal, larguraEstimada, rotuloQueCabe, ticksBonitos, ticksNaUnidade } from "./geometria";

describe("geometria dos gráficos", () => {
  it("escala linear", () => {
    const e = escalaLinear([0, 10], [0, 200]);
    expect(e(5)).toBe(100);
    expect(escalaLinear([0, 0], [0, 200])(0)).toBe(0);
  });

  it("ticks bonitos", () => {
    expect(ticksBonitos(11)).toEqual([0, 2, 4, 6, 8, 10, 12]);
    expect(ticksBonitos(0)).toEqual([0, 1]);
    expect(ticksBonitos(100)).toEqual([0, 20, 40, 60, 80, 100]);
  });

  it("marcas do eixo redondas na unidade mostrada (minutos lidos em horas)", () => {
    // 1000 min = 16,7 h: as marcas caem em 5 h, 10 h, 15 h, 20 h — não em 500/1000 min (8,3 h, 16,7 h).
    expect(ticksNaUnidade(1000, 4, 60)).toEqual([0, 300, 600, 900, 1200]);
    expect(ticksNaUnidade(11, 5, 1)).toEqual(ticksBonitos(11, 5));
  });

  it("rosca: dois valores iguais = dois arcos de 180°", () => {
    const a = arcosDaRosca([1, 1], 50, 12);
    expect(a).toHaveLength(2);
    expect(a[0].fim - a[0].inicio).toBeCloseTo(Math.PI, 6);
    expect(a[1].fim - a[1].inicio).toBeCloseTo(Math.PI, 6);
    expect(a.every((x) => !x.d.includes("NaN"))).toBe(true);
  });

  it("rosca vazia não desenha nada", () => {
    expect(arcosDaRosca([0, 0], 50, 12)).toEqual([]);
  });

  it("rosca com uma fatia só fecha o círculo sem NaN", () => {
    const a = arcosDaRosca([3], 50, 12);
    expect(a).toHaveLength(1);
    expect(a[0].d).not.toContain("NaN");
  });

  it("top N: o resto vira 'outros'", () => {
    const r = cortarTop([5, 4, 3, 2, 1].map((v) => ({ v })), 3, (x) => x.v);
    expect(r.itens.map((x) => x.v)).toEqual([5, 4, 3]);
    expect(r.outros).toBe(3);
  });
});

describe("faixaHorizontal — onde as barras horizontais podem crescer", () => {
  it("só positivos: do fim dos rótulos até antes do espaço do valor", () => {
    expect(faixaHorizontal(0, { largura: 640, rotulo: 220, valor: 130 })).toEqual([220, 510]);
  });

  it("com negativo: reserva o espaço do valor também à esquerda, para o número não cobrir o rótulo", () => {
    expect(faixaHorizontal(-5, { largura: 640, rotulo: 220, valor: 130 })).toEqual([350, 510]);
  });
});

describe("rotuloQueCabe — o nome da barra nunca passa da margem esquerda", () => {
  it("nome em maiúsculas comprido é cortado com reticências e cabe na largura", () => {
    const r = rotuloQueCabe("ELABORAÇÃO DE PRANCHAS DA SUPERESTRUTURA", 204);
    expect(r.endsWith("…")).toBe(true);
    expect(r.startsWith("ELABORAÇÃO")).toBe(true);
    expect(larguraEstimada(r)).toBeLessThanOrEqual(204);
  });

  it("nome que cabe fica inteiro", () => {
    expect(rotuloQueCabe("Modelagem da superestrutura", 204)).toBe("Modelagem da superestrutura");
  });
});
