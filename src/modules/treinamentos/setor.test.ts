import { describe, expect, it } from "vitest";

import { ordemDoSetor, setorValido, tituloDoSetor } from "./setor";

describe("setor do vídeo", () => {
  it("valida pela chave de SETORES_GUIA", () => {
    expect(setorValido("projetos")).toBe(true);
    expect(setorValido("inicio")).toBe(true);
    expect(setorValido("geral")).toBe(false);
  });

  it("ordena na ordem do catálogo, desconhecido no fim", () => {
    expect(ordemDoSetor("inicio")).toBe(0);
    expect(ordemDoSetor("projetos")).toBeLessThan(ordemDoSetor("financeiro"));
    expect(ordemDoSetor("geral")).toBeGreaterThan(ordemDoSetor("sistema"));
  });

  it("dá o título do setor", () => {
    expect(tituloDoSetor("projetos")).toBe("Projetos");
    expect(tituloDoSetor("geral")).toBe("geral");
  });
});
