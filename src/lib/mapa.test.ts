import { describe, expect, it } from "vitest";

import { centroAoZoomNoPonto, latLonDaTela, passosDaRoda, telaDe, type Vista } from "./mapa";

const v: Vista = { centro: { latitude: -8.05, longitude: -34.88 }, zoom: 15, largura: 600, altura: 400 };

describe("centroAoZoomNoPonto", () => {
  it("o lugar sob o cursor fica parado ao aproximar e ao afastar", () => {
    for (const zoom of [16, 14, 18]) {
      const sob = latLonDaTela(450, 120, v);
      const nova: Vista = { ...v, zoom, centro: centroAoZoomNoPonto(v, 450, 120, zoom) };
      const [x, y] = telaDe(sob.latitude, sob.longitude, nova);
      expect(x).toBeCloseTo(450, 6);
      expect(y).toBeCloseTo(120, 6);
    }
  });
  it("cursor no centro do quadro mantém o centro", () => {
    const c = centroAoZoomNoPonto(v, 300, 200, 17);
    expect(c.latitude).toBeCloseTo(v.centro.latitude, 9);
    expect(c.longitude).toBeCloseTo(v.centro.longitude, 9);
  });
});

describe("passosDaRoda", () => {
  it("um clique da roda (100) é um nível; rolar para cima aproxima", () => {
    expect(passosDaRoda(0, -100)).toEqual({ passos: 1, resto: 0 });
    expect(passosDaRoda(0, 100)).toEqual({ passos: -1, resto: 0 });
  });
  it("o touchpad (deltas pequenos) acumula até fechar um nível", () => {
    let acc = 0;
    let total = 0;
    for (let i = 0; i < 9; i++) {
      const r = passosDaRoda(acc, -12);
      acc = r.resto;
      total += r.passos;
    }
    expect(total).toBe(1);
    expect(acc).toBe(0);
  });
  it("trocar de sentido descarta o que sobrou do outro sentido", () => {
    expect(passosDaRoda(-45, 100)).toEqual({ passos: -1, resto: 0 });
    expect(passosDaRoda(60, -100)).toEqual({ passos: 1, resto: 0 });
  });
  it("um giro forte dá no máximo um nível por evento", () => {
    expect(passosDaRoda(0, -450).passos).toBe(1);
    expect(passosDaRoda(0, -450).resto).toBe(0);
  });
});
