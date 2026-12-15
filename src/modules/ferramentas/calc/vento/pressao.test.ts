import { describe, expect, it } from "vitest";
import { caDoAbaco } from "./abaco-ca";
import { calcularPressao, type EntradaPressao } from "./pressao";

const base: EntradaPressao = {
  v0: 35,
  categoria: "II",
  classe: "B",
  grupoS3: "3",
  z: 10,
  s1: { tipo: "plano" },
};

describe("calcularPressao", () => {
  it("V0 35, categoria II, classe B, z 10: S2 0,98, Vk 34,3 e q 721,2", () => {
    const r = calcularPressao(base);
    expect(r.s1).toBe(1);
    expect(r.s2).toBeCloseTo(0.98, 2);
    expect(r.s3).toBe(1);
    expect(r.vk).toBeCloseTo(34.3, 1);
    expect(r.q).toBeGreaterThan(720.7);
    expect(r.q).toBeLessThan(721.7);
    expect(r.forca).toBeNull();
    expect(r.pendencias).toEqual([]);
  });

  it("com face ℓ1 20, ℓ2 10, h 30: f = Ca·q·20·30/1000", () => {
    const r = calcularPressao({ ...base, forca: { l1: 20, l2: 10, h: 30, turbulencia: "baixa" } });
    const lido = caDoAbaco("baixa", 30 / 20, 20 / 10);
    if (!lido.ok) throw new Error(lido.motivo);
    expect(r.forca?.ca.ca).toBe(lido.ca);
    expect(r.forca?.f).toBeCloseTo((lido.ca * r.q * 20 * 30) / 1000, 9);
  });

  it("Ca manual vence o ábaco", () => {
    const r = calcularPressao({
      ...base,
      forca: { l1: 20, l2: 10, h: 30, turbulencia: "baixa", caManual: { valor: 1.3, justificativa: "ensaio" } },
    });
    expect(r.forca?.ca.ca).toBe(1.3);
    expect(r.forca?.f).toBeCloseTo((1.3 * r.q * 20 * 30) / 1000, 9);
  });

  it("fora do ábaco e sem manual: sem força e com pendência", () => {
    const r = calcularPressao({ ...base, forca: { l1: 60, l2: 40, h: 9, turbulencia: "baixa" } });
    expect(r.forca).toBeNull();
    expect(r.pendencias.map((p) => p.codigo)).toEqual(["ca_fora_do_abaco"]);
    expect(r.pendencias[0].mensagem).toContain("Ca manual");
  });

  it("h > 80 m vira pendência, e a força continua calculada", () => {
    const r = calcularPressao({ ...base, forca: { l1: 30, l2: 30, h: 85, turbulencia: "baixa" } });
    expect(r.pendencias.map((p) => p.codigo)).toEqual(["altura_acima_de_80m"]);
    expect(r.forca).not.toBeNull();
  });

  it("alta turbulência com ℓ2/ℓ1 ≤ 1/3 vira pendência; com ℓ2/ℓ1 maior, não", () => {
    const r = calcularPressao({ ...base, forca: { l1: 30, l2: 10, h: 30, turbulencia: "alta" } });
    expect(r.pendencias.map((p) => p.codigo)).toContain("alta_turbulencia_invalida");
    expect(r.pendencias.find((p) => p.codigo === "alta_turbulencia_invalida")?.mensagem).toMatch(/^Com alta turbulência/);
    const ok = calcularPressao({ ...base, forca: { l1: 30, l2: 20, h: 30, turbulencia: "alta" } });
    expect(ok.pendencias).toEqual([]);
  });

  it("S1 entra no Vk", () => {
    const r = calcularPressao({ ...base, s1: { tipo: "direto", valor: 1.1 } });
    expect(r.vk).toBeCloseTo(35 * 1.1 * r.s2, 9);
  });
});
