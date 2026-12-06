import { describe, expect, it } from "vitest";
import { COR_DO_SNAP, ROTULO_DO_SNAP, escolherSnap, svgDoSnap } from "@/modules/coordenacao/viewer/snap";
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

/** Projeção de brinquedo: 1 m = 100 px, olhando de cima (x, y). */
const naTela = (p: Vec3): [number, number] => [p[0] * 100, p[1] * 100];
const aresta = { p1: [0, 0, 0] as Vec3, p2: [4, 0, 0] as Vec3 };

describe("escolherSnap", () => {
  it("vértice ganha sempre", () => {
    expect(escolherSnap({ ponto: [4, 0, 0], classe: 0 }, naTela, [400, 0])).toEqual({ ponto: [4, 0, 0], tipo: "vertice" });
  });

  it("cursor perto do meio da aresta gruda no meio exato", () => {
    const r = escolherSnap({ ponto: [2.05, 0, 0], classe: 1, aresta }, naTela, [205, 3]);
    expect(r).toEqual({ ponto: [2, 0, 0], tipo: "meio" });
  });

  it("longe do meio, fica o ponto sobre a aresta", () => {
    const r = escolherSnap({ ponto: [3, 0, 0], classe: 1, aresta }, naTela, [300, 0]);
    expect(r).toEqual({ ponto: [3, 0, 0], tipo: "aresta" });
  });

  it("aresta sem extremos (o fragments não informou) fica no ponto", () => {
    expect(escolherSnap({ ponto: [1, 1, 0], classe: 1 }, naTela, [100, 100]).tipo).toBe("aresta");
  });
});

describe("svgDoSnap", () => {
  it("um símbolo por tipo: quadrado, triângulo e X", () => {
    expect(svgDoSnap("vertice")).toContain("<rect");
    expect(svgDoSnap("meio")).toContain("<polygon");
    expect(svgDoSnap("aresta")).toContain("<path");
  });
  it("cada tipo com nome e cor próprios", () => {
    expect(new Set(Object.values(ROTULO_DO_SNAP)).size).toBe(3);
    expect(new Set(Object.values(COR_DO_SNAP)).size).toBe(3);
    expect(svgDoSnap("meio")).toContain(COR_DO_SNAP.meio);
  });
});
