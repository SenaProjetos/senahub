import { describe, expect, it } from "vitest";
import { faixasDeAltura, qEstrutura, qVedacao } from "./q";
import { s2, s3, vk } from "../fatores";
import type { EscolhasVento } from "./tipos";

const escolhas = (extra: Partial<EscolhasVento> = {}): EscolhasVento => ({
  v0: 30,
  s1: { 0: { tipo: "plano" }, 90: { tipo: "plano" }, 180: { tipo: "plano" }, 270: { tipo: "plano" } },
  categoria: "II",
  classe: "B",
  grupoS3: "3",
  reduzirS3Vedacao: false,
  ...extra,
});

describe("faixasDeAltura", () => {
  it("ordena, tira repetidos e o que está fora de 0 < z < h", () => {
    expect(faixasDeAltura([7, 5, 0, 5, -1], 6)).toEqual([5]);
  });
  it("sem cortes devolve lista vazia", () => {
    expect(faixasDeAltura([], 6)).toEqual([]);
  });
});

describe("qEstrutura", () => {
  it("memorial vento0: modo topo, cobertura em H", () => {
    const { paredes, cobertura } = qEstrutura(escolhas(), 0, "topo", [], 6, 8.11);
    expect(cobertura.s2).toBeCloseTo(0.9617, 3);
    expect(cobertura.vk).toBeCloseTo(28.85, 1);
    expect(cobertura.q).toBeCloseTo(510.3, 0);
    expect(Math.abs(cobertura.q - 510.3)).toBeLessThan(0.5);
    // modo topo: uma faixa de parede [0, h] avaliada em H
    expect(paredes).toHaveLength(1);
    expect(paredes[0]).toMatchObject({ z0: 0, z1: 6 });
    expect(paredes[0].q).toBeCloseTo(cobertura.q, 6);
  });

  it("modo faixas com cortes [5]: faixas [0–5] e [5–6], cada uma com S2 do topo", () => {
    const { paredes, cobertura } = qEstrutura(escolhas(), 0, "faixas", [5], 6, 8.11);
    expect(paredes).toHaveLength(2);
    expect(paredes[0]).toMatchObject({ z0: 0, z1: 5 });
    expect(paredes[1]).toMatchObject({ z0: 5, z1: 6 });
    expect(paredes[0].s2).toBeCloseTo(s2(5, "II", "B"), 9);
    expect(paredes[1].s2).toBeCloseTo(s2(6, "II", "B"), 9);
    expect(cobertura.s2).toBeCloseTo(s2(8.11, "II", "B"), 9);
  });

  it("S1 de cada faixa é lido no topo da faixa", () => {
    const e = escolhas({ s1: { 0: { tipo: "direto", valor: 1.1 }, 90: { tipo: "plano" }, 180: { tipo: "plano" }, 270: { tipo: "plano" } } });
    const { cobertura } = qEstrutura(e, 0, "topo", [], 6, 8);
    expect(cobertura.vk).toBeCloseTo(vk(30, 1.1, s2(8, "II", "B"), s3("3")), 9);
  });
});

describe("qVedacao", () => {
  it("usa S2 de classe A em z = H, mesmo com classe B escolhida", () => {
    const f = qVedacao(escolhas(), 0, 8.11);
    expect(f.s2).toBeCloseTo(s2(8.11, "II", "A"), 9);
    expect(f.z1).toBe(8.11);
  });
  it("reduzirS3Vedacao multiplica Vk por 0,92", () => {
    const normal = qVedacao(escolhas(), 0, 8.11);
    const reduzida = qVedacao(escolhas({ reduzirS3Vedacao: true }), 0, 8.11);
    expect(reduzida.vk / normal.vk).toBeCloseTo(0.92, 9);
  });
});
