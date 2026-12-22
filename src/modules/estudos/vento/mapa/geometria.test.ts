import { describe, expect, it } from "vitest";

import { azimuteDaDirecao, sentidoDoVento } from "@/modules/ferramentas/calc/vento/direcoes";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";

import {
  azimuteDoVetor,
  centroDoContorno,
  contornoNaTela,
  isopletasNaTela,
  latLonDaTela,
  metrosPorPixel,
  norteDaAlca,
  posicaoDaAlca,
  telaDe,
  zoomDeAbertura,
  type Vista,
} from "./geometria";

const vista = (latitude: number, longitude: number, zoom: number): Vista => ({
  centro: { latitude, longitude },
  zoom,
  largura: 600,
  altura: 400,
});

describe("telaDe × latLonDaTela", () => {
  it.each([
    [vista(-14.5, -51.9, 4), -8.05, -34.9],
    [vista(-9.65, -35.73, 12), -9.6, -35.7],
    [vista(-23.55, -46.63, 18), -23.5502, -46.6301],
  ])("ida e volta", (v, lat, lon) => {
    const [x, y] = telaDe(lat, lon, v);
    const p = latLonDaTela(x, y, v);
    expect(p.latitude).toBeCloseTo(lat, 9);
    expect(p.longitude).toBeCloseTo(lon, 9);
  });
  it("o centro da vista cai no meio do quadro", () => {
    const [x, y] = telaDe(-9.65, -35.73, vista(-9.65, -35.73, 15));
    expect(x).toBeCloseTo(300, 9);
    expect(y).toBeCloseTo(200, 9);
  });
});

describe("metrosPorPixel", () => {
  it("equador no zoom 0 e 60° no zoom 1", () => {
    expect(metrosPorPixel(0, 0)).toBeCloseTo(156543.03, 1);
    expect(metrosPorPixel(60, 1)).toBeCloseTo(39135.76, 1);
  });
});

describe("centroDoContorno", () => {
  const quadrado: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  it("quadrado, com e sem o último vértice repetido", () => {
    expect(centroDoContorno(quadrado)).toEqual([5, 5]);
    expect(centroDoContorno([...quadrado, [0, 0]])).toEqual([5, 5]);
  });
  it("contorno em coordenadas de levantamento (x ≈ 300 000 m)", () => {
    const c = centroDoContorno(quadrado.map(([x, y]) => [x + 300_000, y + 9_000_000] as [number, number]));
    expect(c?.[0]).toBeCloseTo(300_005, 6);
    expect(c?.[1]).toBeCloseTo(9_000_005, 6);
  });
  it("vazio = nulo; pontos colineares = média dos vértices", () => {
    expect(centroDoContorno([])).toBeNull();
    expect(centroDoContorno([[0, 0], [1, 1], [2, 2]])).toEqual([1, 1]);
  });
});

describe("azimuteDoVetor", () => {
  it("+Y do modelo com norte 90° aponta para oeste; −90 ≡ 270", () => {
    expect(azimuteDoVetor([0, 1], 90)).toBeCloseTo(270, 9);
    expect(azimuteDoVetor([0, 1], -90)).toBeCloseTo(azimuteDoVetor([0, 1], 270), 9);
  });
  it("coerente com o cálculo: de onde vem cada direção = azimuteDaDirecao", () => {
    for (const d of DIRECOES) {
      const [sx, sy] = sentidoDoVento(d, 30);
      const az = azimuteDoVetor([-sx, -sy], 20);
      const esperado = azimuteDaDirecao(d, 30, 20);
      expect(Math.min(Math.abs(az - esperado), 360 - Math.abs(az - esperado))).toBeLessThan(1e-9);
    }
  });
});

describe("contornoNaTela", () => {
  const obra = { latitude: -9.65, longitude: -35.73 };
  const v = vista(obra.latitude, obra.longitude, 17);
  const quadrado: [number, number][] = [[0, 0], [20, 0], [20, 20], [0, 20]];
  it("norte 0: escala real e centrado na obra", () => {
    const pts = contornoNaTela(quadrado, obra, 0, v);
    const xs = pts.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(20 / metrosPorPixel(obra.latitude, 17), 6);
    const [cx, cy] = telaDe(obra.latitude, obra.longitude, v);
    expect(pts.reduce((s, p) => s + p[0], 0) / 4).toBeCloseTo(cx, 6);
    expect(pts.reduce((s, p) => s + p[1], 0) / 4).toBeCloseTo(cy, 6);
  });
  it("norte 90: o vértice no +Y do modelo fica a oeste do centro", () => {
    const pts = contornoNaTela([[0, -10], [0, 10], [1, 0]], obra, 90, v);
    const [cx] = telaDe(obra.latitude, obra.longitude, v);
    expect(pts[1][0]).toBeLessThan(cx);
  });
});

describe("alça de giro", () => {
  it("alça a 45° do +Y do modelo: ponteiro acima da obra → norte 45; à direita → 315; múltiplo de 0,5", () => {
    expect(norteDaAlca([100, 100], [100, 40])).toBe(45);
    expect(norteDaAlca([100, 100], [160, 100])).toBe(315);
    expect(norteDaAlca([100, 100], [137, 61]) % 0.5).toBe(0);
  });
  it.each([0, 12.5, 90, 181, 359.5])("posição da alça e volta ao norte %s", (n) => {
    expect(norteDaAlca([200, 200], posicaoDaAlca([200, 200], n, 80))).toBe(n);
  });
});

describe("isopletasNaTela", () => {
  it("Brasil inteiro: todas as curvas, caminhos SVG", () => {
    const c = isopletasNaTela(vista(-14.5, -51.9, 4));
    expect(c.length).toBeGreaterThan(5);
    for (const curva of c) expect(curva.caminho.startsWith("M")).toBe(true);
  });
  it("zoom 18 no meio do oceano: nenhuma curva", () => {
    expect(isopletasNaTela(vista(0, -20, 18))).toEqual([]);
  });
});

describe("zoomDeAbertura", () => {
  const ret = (l: number): [number, number][] => [[0, 0], [l, 0], [l, l / 2], [0, l / 2]];
  it("prédio de 30 m → 18; de 2 km → 15; sem contorno → 16", () => {
    expect(zoomDeAbertura(ret(30), -8, 600, 400)).toBe(18);
    expect(zoomDeAbertura(ret(2000), -8, 600, 400)).toBe(15);
    expect(zoomDeAbertura([], -8, 600, 400)).toBe(16);
  });
});
