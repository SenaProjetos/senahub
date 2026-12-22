import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Pendencia } from "../../pendencias";

const mock = vi.hoisted(() => ({ pendencias: [] as Pendencia[] }));

vi.mock("./casos", () => ({
  casosDeCarga: () => ({ casos: [], pendencias: [...mock.pendencias], avisos: [] }),
}));

import { calcularGalpao } from "./calcular";
import { galpaoDeReferencia } from "./galpao-de-teste";

describe("calcularGalpao — casos vazios", () => {
  beforeEach(() => {
    mock.pendencias = [];
  });

  it("sem outra explicação, entra a pendência de segurança sobre a permeabilidade", () => {
    const r = calcularGalpao(galpaoDeReferencia());
    expect(r.casos).toEqual([]);
    expect(r.pendencias).toHaveLength(1);
    expect(r.pendencias[0]!.mensagem).toContain("permeabilidade");
  });

  it("com outra pendência explicando o vazio, a de segurança não entra", () => {
    const fora: Pendencia = { codigo: "fora_da_tabela", mensagem: "Tabela 7: fora da tabela." };
    mock.pendencias = [fora];
    const r = calcularGalpao(galpaoDeReferencia());
    expect(r.casos).toEqual([]);
    expect(r.pendencias).toEqual([fora]);
  });
});
