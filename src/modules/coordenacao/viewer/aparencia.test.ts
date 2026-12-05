import { describe, expect, it } from "vitest";
import {
  ehFundoViewer,
  FUNDOS_VIEWER,
  fundoInicial,
  MARCA_FANTASMA,
  materialFisicoDe,
  normalBiasDaSombra,
  OPACIDADE_DE_VIDRO,
} from "@/modules/coordenacao/viewer/aparencia";

describe("fundo", () => {
  it("a escolha guardada vence; sem ela, o céu", () => {
    expect(fundoInicial("escuro")).toBe("escuro");
    expect(fundoInicial(null)).toBe("ceu");
    expect(fundoInicial("roxo")).toBe("ceu");
  });
  it("todo fundo listado é reconhecido", () => {
    for (const f of FUNDOS_VIEWER) expect(ehFundoViewer(f.id)).toBe(true);
  });
});

describe("materialFisicoDe", () => {
  it("opaco: fosco, sem metal, faz sombra e mantém a cor", () => {
    const m = materialFisicoDe(1);
    expect(m).toMatchObject({ metalico: 0, opacidade: 1, tintaDeVidro: 0, fazSombra: true });
    expect(m.rugosidade).toBeGreaterThan(0.5);
  });
  it("translúcido vira vidro: liso, translúcido na faixa certa e sem sombra", () => {
    const quaseOpaco = materialFisicoDe(OPACIDADE_DE_VIDRO - 0.01);
    expect(quaseOpaco.fazSombra).toBe(false);
    expect(quaseOpaco.opacidade).toBeLessThanOrEqual(0.45);
    expect(quaseOpaco.rugosidade).toBeLessThan(0.2);
    expect(materialFisicoDe(0.05).opacidade).toBe(0.25);
  });
  it("o fantasma do destaque fica translúcido como veio, sem virar vidro", () => {
    expect(materialFisicoDe(0.12, MARCA_FANTASMA)).toMatchObject({ opacidade: 0.12, tintaDeVidro: 0, fazSombra: false });
  });
});

describe("normalBiasDaSombra", () => {
  it("1,5 texel do mapa, que cresce com o modelo", () => {
    // Prédio de raio 100 m num mapa de 2048: texel de ~9,8 cm.
    expect(normalBiasDaSombra(100, 2048)).toBeCloseTo((200 / 2048) * 1.5);
    expect(normalBiasDaSombra(100, 4096)).toBeLessThan(normalBiasDaSombra(100, 2048));
  });
  it("nunca menos de 2 cm (modelo pequeno, mapa grande)", () => {
    expect(normalBiasDaSombra(2, 4096)).toBe(0.02);
    expect(normalBiasDaSombra(0, 0)).toBeGreaterThan(0);
  });
});
