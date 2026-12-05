import { describe, expect, it } from "vitest";
import {
  distanciaDaOrtogonal,
  distanciaEquivalente,
  distanciaParaMeiaAltura,
  fovEquivalente,
  frustumOrtogonal,
  MEIA_ALTURA_MINIMA,
  meiaAlturaNaDistancia,
  metrosPorPixel,
  zoomParaDistancia,
} from "@/modules/coordenacao/viewer/projecao";

describe("perspectiva × ortogonal", () => {
  it("com 90° de abertura, a meia altura é a própria distância", () => {
    expect(meiaAlturaNaDistancia(10, 90)).toBeCloseTo(10);
    expect(distanciaParaMeiaAltura(10, 90)).toBeCloseTo(10);
  });

  it("ida e volta: a ortogonal criada a uma distância volta à mesma distância", () => {
    const fov = 55;
    const meia = meiaAlturaNaDistancia(37, fov);
    const f = frustumOrtogonal(meia, 16 / 9);
    expect(distanciaEquivalente(f.topo, 1, fov)).toBeCloseTo(37);
    // Zoom 2 = metade da altura = metade da distância.
    expect(distanciaEquivalente(f.topo, 2, fov)).toBeCloseTo(18.5);
  });

  it("o zoom para uma distância é o inverso da distância equivalente", () => {
    const fov = 55;
    const topo = meiaAlturaNaDistancia(20, fov);
    const zoom = zoomParaDistancia(topo, 80, fov);
    expect(zoom).toBeCloseTo(0.25);
    expect(distanciaEquivalente(topo, zoom, fov)).toBeCloseTo(80);
  });

  it("o frustum segue a proporção da tela e nunca fica com tamanho zero", () => {
    expect(frustumOrtogonal(5, 2)).toEqual({ esquerda: -10, direita: 10, topo: 5, base: -5 });
    expect(frustumOrtogonal(0, 2).topo).toBe(MEIA_ALTURA_MINIMA);
    expect(frustumOrtogonal(5, 0).direita).toBe(5);
  });

  it("valores degenerados não viram infinito", () => {
    expect(zoomParaDistancia(5, 0, 55)).toBe(1);
    expect(distanciaEquivalente(5, 0, 90)).toBeCloseTo(5);
    expect(metrosPorPixel(5, 0)).toBe(10);
  });

  it("metros por pixel: a altura inteira dividida pelos pixels da tela", () => {
    expect(metrosPorPixel(5, 500)).toBeCloseTo(0.02);
  });
});

describe("distanciaDaOrtogonal", () => {
  it("recua até sair dos modelos, com 1 m de folga", () => {
    expect(distanciaDaOrtogonal(3, 10, 40)).toBe(51);
  });
  it("já fora dos modelos, fica onde está", () => {
    expect(distanciaDaOrtogonal(200, 10, 40)).toBe(200);
  });
});

describe("fovEquivalente", () => {
  it("é o inverso de meiaAlturaNaDistancia", () => {
    const fov = fovEquivalente(5, 60);
    expect(meiaAlturaNaDistancia(60, fov)).toBeCloseTo(5);
    expect(fovEquivalente(10, 10)).toBeCloseTo(90);
  });
  it("distância zero não vira infinito", () => {
    expect(Number.isFinite(fovEquivalente(5, 0))).toBe(true);
  });
});
