import { describe, expect, it } from "vitest";
import {
  ehAtributoTecnico,
  filtrarPropriedades,
  formatarValorPropriedade,
  resumoDoElemento,
} from "@/modules/coordenacao/propriedades-elemento";

describe("resumoDoElemento", () => {
  it("nome, categoria em português e marca", () => {
    const r = resumoDoElemento([
      { nome: "_category", valor: "IFCBEAM" },
      { nome: "Name", valor: "Viga de concreto:25x50" },
      { nome: "Tag", valor: "2482418" },
    ]);
    expect(r.titulo).toBe("Viga de concreto:25x50");
    expect(r.categoria).not.toMatch(/^IFC/);
    expect(r.marca).toBe("2482418");
  });
  it("sem nome, o título é a categoria; sem marca, null", () => {
    const r = resumoDoElemento([{ nome: "_category", valor: "IFCWALL" }]);
    expect(r.titulo).toBe(r.categoria);
    expect(r.marca).toBeNull();
  });
});

describe("formatarValorPropriedade", () => {
  it("verdadeiro e falso em português", () => {
    expect(formatarValorPropriedade("true")).toBe("Sim");
    expect(formatarValorPropriedade("FALSE")).toBe("Não");
    expect(formatarValorPropriedade(".T.")).toBe("Sim");
  });
  it("número longo com 3 casas no formato brasileiro; curto e texto ficam", () => {
    expect(formatarValorPropriedade("1368.5662452022414")).toBe("1.368,566");
    expect(formatarValorPropriedade("0")).toBe("0");
    expect(formatarValorPropriedade("2.5")).toBe("2.5");
    expect(formatarValorPropriedade("25x50")).toBe("25x50");
  });
});

describe("atributos técnicos", () => {
  it("os que o fragments acrescenta", () => {
    expect(ehAtributoTecnico("_guid")).toBe(true);
    expect(ehAtributoTecnico("Name")).toBe(false);
  });
});

describe("filtrarPropriedades", () => {
  const grupos = [
    { nome: "Geral", props: [{ nome: "Name", valor: "Viga" }, { nome: "Tag", valor: "123" }] },
    { nome: "Pset_BeamCommon", props: [{ nome: "LoadBearing", valor: "true" }, { nome: "Span", valor: "1368.566245" }] },
  ];
  it("sem termo, tudo", () => {
    expect(filtrarPropriedades(grupos, "  ")).toHaveLength(2);
  });
  it("por nome, valor e valor formatado, sem acento nem caixa; grupo vazio sai", () => {
    expect(filtrarPropriedades(grupos, "span").map((g) => g.nome)).toEqual(["Pset_BeamCommon"]);
    expect(filtrarPropriedades(grupos, "sim")[0].props.map((p) => p.nome)).toEqual(["LoadBearing"]);
    expect(filtrarPropriedades(grupos, "VIGA")[0].props).toHaveLength(1);
    expect(filtrarPropriedades(grupos, "nada")).toEqual([]);
  });
  it("termo no nome do grupo traz o grupo inteiro", () => {
    expect(filtrarPropriedades(grupos, "beamcommon")[0].props).toHaveLength(2);
  });
});
