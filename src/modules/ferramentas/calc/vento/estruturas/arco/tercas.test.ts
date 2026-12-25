import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE } from "./arco-de-teste";
import { casosDaCobertura } from "./casos";
import type { EntradaArco } from "./entrada";
import { geometriaArco } from "./geometria";
import { cargasDoPorticoArco, nosDoArco } from "./porticos";
import { posicoesDosPorticos } from "../galpao/porticos";
import { tercasDoArco } from "./tercas";

const montar = (e: EntradaArco) => {
  const g = geometriaArco(e.a, e.b, e.h, e.f);
  const { casos } = casosDaCobertura(e, g);
  return { g, casos, tercas: tercasDoArco(casos, g, e) };
};

describe("tercasDoArco", () => {
  it("posições ao longo do arco: s = 0, e, 2e… e o outro arranque; parte (ou as duas da divisa)", () => {
    const { g, tercas } = montar(ARCO_DE_TESTE);
    expect(tercas[0]!.s).toBe(0);
    expect(tercas[0]!.parte).toBe(1);
    expect(tercas[1]!.s).toBeCloseTo(2.5, 12);
    expect(tercas[tercas.length - 1]!.s).toBeCloseTo(g.comprimentoArco, 9);
    expect(tercas[tercas.length - 1]!.parte).toBe(6);
  });

  it("terça em cima da divisa de duas partes toma as duas", () => {
    const e = { ...ARCO_DE_TESTE };
    const g = geometriaArco(e.a, e.b, e.h, e.f);
    const passo = g.partes[0]!.s1; // uma terça por divisa
    const { casos } = casosDaCobertura(e, g);
    const tercas = tercasDoArco(casos, g, { ...e, tercasCobertura: passo });
    expect(tercas).toHaveLength(7);
    expect(tercas[1]!.parte).toEqual([1, 2]);
    expect(tercas[5]!.parte).toEqual([5, 6]);
  });

  it("cada terça tem baixo ≥ cima e nomeia o caso que governa", () => {
    for (const e of [ARCO_DE_TESTE, ARCO_ABERTO_DE_TESTE]) {
      for (const t of montar(e).tercas) {
        expect(t.baixo).toBeGreaterThanOrEqual(t.cima);
        expect(t.baixoExtremo).toBeGreaterThanOrEqual(t.baixo);
        expect(t.cimaExtremo).toBeLessThanOrEqual(t.cima);
        if (t.cima < 0) expect(t.governa.cima).not.toBe("");
      }
    }
  });

  it("aberto: a terça da parte 1 tem cima ≈ −1,92 × qVedacao × 2,5 (q classe A)", () => {
    const { casos, tercas } = montar(ARCO_ABERTO_DE_TESTE);
    const qv = casos.find((c) => c.id === "90|0.8")!.qVedacao;
    const t = tercas[1]!; // s = 2,5, parte 1
    expect(t.parte).toBe(1);
    expect(t.cima).toBeCloseTo((-1.92 * qv * 2.5) / 1000, 9);
    expect(t.governa.cima).toBe("90|0.8");
    // caso para baixo tab25: +1,08 nas partes 1–3 em 90°.
    expect(t.baixo).toBeCloseTo((1.08 * qv * 2.5) / 1000, 9);
    expect(t.governa.baixo).toBe("90|baixo");
  });

  it("vão extremo: a ação local da Tab. 17 com o cpi do caso, cimaExtremo ≤ (−1,8 − 0,8) × qVedacao × 2,5", () => {
    const { casos, tercas } = montar(ARCO_ABERTO_DE_TESTE);
    const qv = casos.find((c) => c.id === "0|0.8")!.qVedacao;
    for (const t of tercas) expect(t.cimaExtremo).toBeLessThanOrEqual((-2.6 * qv * 2.5) / 1000 + 1e-9);
  });

  it("fechado: o vão extremo leva −1,8 − cpi (cpi −0,3 e 0)", () => {
    const { casos, tercas } = montar(ARCO_DE_TESTE);
    const qv = casos.find((c) => c.id === "0|0")!.qVedacao;
    // Em todas as terças a local −1,8 (cpi 0) é mais severa que a Tab. 15 (≥ −1,12).
    for (const t of tercas) expect(t.cimaExtremo).toBeCloseTo((-1.8 * qv * 2.5) / 1000, 9);
  });

  it("terças e nós nas mesmas posições, também com L − k·e entre 1e-9 e 1e-6", () => {
    const { g, casos } = montar(ARCO_DE_TESTE);
    const esp = (g.comprimentoArco - 5e-7) / 12;
    const tercas = tercasDoArco(casos, g, { ...ARCO_DE_TESTE, tercasCobertura: esp });
    const cargas = cargasDoPorticoArco(casos[0]!, posicoesDosPorticos(40, 5)[1]!, g);
    const nos = nosDoArco(cargas, g, esp);
    expect(tercas).toHaveLength(13);
    expect(tercas.map((t) => t.s)).toEqual(nos.map((n) => n.s));
  });

  it("espaçamento não positivo: sem terças", () => {
    const { g, casos } = montar(ARCO_DE_TESTE);
    expect(tercasDoArco(casos, g, { ...ARCO_DE_TESTE, tercasCobertura: 0 })).toEqual([]);
  });
});
