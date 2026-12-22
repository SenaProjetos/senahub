import { describe, expect, it } from "vitest";
import { CURVAS_CA, MOTIVO_CA_FORA_DO_ABACO, caDoAbaco, caNaBorda, type Turbulencia } from "./abaco-ca";
import { valorEntreCurvas } from "./curvas";

const TURBULENCIAS: Turbulencia[] = ["baixa", "alta"];

function ca(turbulencia: Turbulencia, hSobreL1: number, l1SobreL2: number): number {
  const r = caDoAbaco(turbulencia, hSobreL1, l1SobreL2);
  if (!r.ok) throw new Error(r.motivo);
  return r.ca;
}

describe("curvas digitalizadas (Figuras 4 e 5)", () => {
  it("Figura 4 tem os níveis de 0,7 a 2,2 e a Figura 5 de 0,7 a 1,6", () => {
    const niveis = (t: Turbulencia) => [...new Set(CURVAS_CA[t].map((c) => c.valor))].sort((a, b) => a - b);
    expect(niveis("baixa")).toEqual([0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2.0, 2.1, 2.2]);
    expect(niveis("alta")).toEqual([0.7, 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6]);
  });

  it("toda curva tem ao menos 8 pontos", () => {
    for (const t of TURBULENCIAS) {
      for (const curva of CURVAS_CA[t]) expect(curva.pontos.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("o ponto do meio de cada curva devolve o próprio nível", () => {
    for (const t of TURBULENCIAS) {
      for (const curva of CURVAS_CA[t]) {
        const meio = curva.pontos[Math.floor(curva.pontos.length / 2)];
        expect(Math.abs(valorEntreCurvas(meio, CURVAS_CA[t], 0.1)!.valor - curva.valor)).toBeLessThanOrEqual(0.02);
        const [l1SobreL2, hSobreL1] = [10 ** meio[0], 10 ** meio[1]];
        const r = caDoAbaco(t, hSobreL1, l1SobreL2);
        // a curva 2,2 fica acima de h/ℓ1 = 40, fora do domínio
        if (r.ok) expect(Math.abs(r.ca - curva.valor)).toBeLessThanOrEqual(0.02);
      }
    }
  });
});

describe("caDoAbaco", () => {
  it("edifício com h/ℓ1 = 2 e ℓ1/ℓ2 = 1 em baixa turbulência", () => {
    const valor = ca("baixa", 2.0, 1.0);
    expect(valor).toBeGreaterThanOrEqual(1.15);
    expect(valor).toBeLessThanOrEqual(1.25);
  });

  it("cresce com h/ℓ1 em ℓ1/ℓ2 = 1", () => {
    const serie = [0.5, 1, 2, 5, 10, 20].map((h) => ca("baixa", h, 1));
    for (let i = 1; i < serie.length; i++) expect(serie[i]).toBeGreaterThan(serie[i - 1]);
  });

  it("arredonda a 0,01", () => {
    const valor = ca("baixa", 3.3, 1.7);
    expect(Math.round(valor * 100) / 100).toBe(valor);
  });

  it("valor que arredonda para o limite sai com a casa que mostra por que ficou fora", () => {
    expect(MOTIVO_CA_FORA_DO_ABACO(30.2 / 6.2, 6.2 / 24.9)).toContain("h/ℓ1 = 4,87 e ℓ1/ℓ2 = 0,249 ficam fora");
    expect(MOTIVO_CA_FORA_DO_ABACO(1.2, 4.001)).toContain("ℓ1/ℓ2 = 4,001 ficam fora");
  });

  it("fora do ábaco devolve a frase com os limites da figura", () => {
    expect(caDoAbaco("baixa", 0.25, 2)).toEqual({
      ok: false,
      motivo:
        "h/ℓ1 = 0,25 e ℓ1/ℓ2 = 2,00 ficam fora do ábaco da Figura 4 (h/ℓ1 de 0,5 a 40; ℓ1/ℓ2 de 0,25 a 4). Informe o Ca manual com a justificativa.",
    });
    expect(caDoAbaco("baixa", 5, 5)).toEqual({ ok: false, motivo: MOTIVO_CA_FORA_DO_ABACO(5, 5) });
    expect(caDoAbaco("baixa", 41, 1).ok).toBe(false);
    expect(caDoAbaco("baixa", Number.NaN, 1).ok).toBe(false);
  });

  it("não lê onde não há curva desenhada (ℓ1/ℓ2 abaixo de 0,25)", () => {
    expect(caDoAbaco("baixa", 2, 0.22)).toEqual({ ok: false, motivo: MOTIVO_CA_FORA_DO_ABACO(2, 0.22) });
    expect(caDoAbaco("alta", 2, 0.22)).toEqual({ ok: false, motivo: MOTIVO_CA_FORA_DO_ABACO(2, 0.22, "alta") });
  });

  it("os limites do domínio ainda são lidos", () => {
    expect(caDoAbaco("baixa", 0.5, 4).ok).toBe(true);
    expect(caDoAbaco("baixa", 40, 0.25).ok).toBe(true);
    expect(caDoAbaco("alta", 6, 0.25).ok).toBe(true);
  });

  it("alta turbulência usa a Figura 5 (h/ℓ1 até 6)", () => {
    expect(caDoAbaco("alta", 10, 1)).toEqual({
      ok: false,
      motivo:
        "h/ℓ1 = 10,00 e ℓ1/ℓ2 = 1,00 ficam fora do ábaco da Figura 5 (h/ℓ1 de 0,5 a 6; ℓ1/ℓ2 de 0,25 a 4). Informe o Ca manual com a justificativa.",
    });
  });

  it("alta turbulência nunca passa da baixa", () => {
    const pontos: [number, number][] = [
      [1, 1],
      [2, 0.5],
      [4, 2],
      [0.8, 3],
      [5, 0.3],
    ];
    for (const [h, l] of pontos) expect(ca("alta", h, l)).toBeLessThanOrEqual(ca("baixa", h, l));
  });
});

describe("caNaBorda", () => {
  it("a premissa vale nas duas figuras: na borda o Ca não cai quando h/ℓ1 ou ℓ1/ℓ2 sobem", () => {
    for (const t of TURBULENCIAS) {
      const hs = t === "baixa" ? [0.5, 1, 2, 5, 10, 20, 40] : [0.5, 1, 2, 4, 6];
      const ls = [0.25, 0.3, 0.5, 1, 2, 3, 4];
      for (const l of [0.25, 1, 3]) {
        const serie = hs.map((h) => caDoAbaco(t, h, l)).flatMap((r) => (r.ok ? [r.ca] : []));
        for (let i = 1; i < serie.length; i++) expect(serie[i]).toBeGreaterThanOrEqual(serie[i - 1] - 0.02);
      }
      const borda = ls.map((l) => caDoAbaco(t, 0.5, l)).flatMap((r) => (r.ok ? [r.ca] : []));
      expect(borda.length).toBeGreaterThan(3);
      for (let i = 1; i < borda.length; i++) expect(borda[i]).toBeGreaterThanOrEqual(borda[i - 1] - 0.02);
    }
  });

  it("h/ℓ1 abaixo de 0,5: lê em 0,5 com o mesmo ℓ1/ℓ2", () => {
    const r = caNaBorda("baixa", 0.08, 3.17);
    expect(r).not.toBeNull();
    expect(r?.hSobreL1).toBe(0.5);
    expect(r?.l1SobreL2).toBe(3.17);
    expect(r?.ca).toBe(ca("baixa", 0.5, 3.17));
    expect(r?.justificativa).toContain("h/ℓ1 = 0,08 abaixo de 0,5");
    expect(r?.justificativa).toContain("a favor da segurança");
  });

  it("h/ℓ1 e ℓ1/ℓ2 abaixo: lê no canto", () => {
    const r = caNaBorda("baixa", 0.25, 0.2);
    expect(r?.ca).toBe(ca("baixa", 0.5, 0.25));
    expect(r?.justificativa).toContain("ℓ1/ℓ2 = 0,20 abaixo de 0,25");
  });

  it("acima do limite ou dentro do ábaco: nulo (a borda não fica a favor da segurança ou não é preciso)", () => {
    expect(caNaBorda("baixa", 50, 1)).toBeNull();
    expect(caNaBorda("baixa", 0.3, 5)).toBeNull();
    expect(caNaBorda("alta", 8, 1)).toBeNull();
    expect(caNaBorda("baixa", 1, 1)).toBeNull();
    expect(caNaBorda("baixa", 0, 1)).toBeNull();
  });
});
