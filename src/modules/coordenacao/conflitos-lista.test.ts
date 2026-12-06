import { describe, expect, it } from "vitest";
import {
  agruparConflitos,
  chaveIgnoradaAtual,
  chaveParCategorias,
  conflitosDoRelatorio,
  filtrarPorTipo,
  tiposNosConflitos,
  escopoInicialDoRelatorio,
  nomeDoLado,
  paresDeCategorias,
  rotuloCategoria,
  type ConflitoListavel,
} from "@/modules/coordenacao/conflitos-lista";

function conflito(
  a: [number, string | null, string | null],
  b: [number, string | null, string | null],
  profundidade: number,
): ConflitoListavel {
  return {
    a: { modeloId: "ARQ", localId: a[0], categoria: a[1], nome: a[2] },
    b: { modeloId: "EST", localId: b[0], categoria: b[1], nome: b[2] },
    profundidade,
  };
}

const lista = [
  conflito([1, "IFCSLAB", "Laje L1"], [10, "IFCBEAM", "V1"], 0.1),
  conflito([1, "IFCSLAB", "Laje L1"], [11, "IFCBEAM", "V2"], 0.3),
  conflito([1, "IFCSLAB", "Laje L1"], [12, "IFCCOLUMN", "P1"], 0.05),
  conflito([2, "IFCWALLSTANDARDCASE", null], [10, "IFCBEAM", "V1"], 0.5),
];

describe("rotuloCategoria", () => {
  it("traduz as classes comuns", () => {
    expect(rotuloCategoria("IFCBEAM")).toBe("Viga");
    expect(rotuloCategoria("IFCWALLSTANDARDCASE")).toBe("Parede");
    expect(rotuloCategoria("IfcSlab")).toBe("Laje");
  });
  it("classe desconhecida perde só o prefixo", () => {
    expect(rotuloCategoria("IFCSHADINGDEVICE")).toBe("SHADINGDEVICE");
    expect(rotuloCategoria(null)).toBe("Elemento");
  });
});

describe("paresDeCategorias", () => {
  it("conta cada combinação, da mais frequente para a menos", () => {
    expect(paresDeCategorias(lista).map((p) => [p.chave, p.total])).toEqual([
      ["Laje|Viga", 2],
      ["Laje|Pilar", 1],
      ["Parede|Viga", 1],
    ]);
  });
  it("classes do mesmo tipo (IfcWall e IfcWallStandardCase) são uma combinação só", () => {
    const duas = [
      conflito([1, "IFCWALL", null], [10, "IFCSLAB", null], 0.1),
      conflito([2, "IFCWALLSTANDARDCASE", null], [11, "IFCSLAB", null], 0.1),
    ];
    expect(paresDeCategorias(duas).map((p) => [p.chave, p.total])).toEqual([["Parede|Laje", 2]]);
  });
});

describe("chaveIgnoradaAtual", () => {
  it("a chave antiga pela classe vira a chave pelo tipo; a nova passa igual", () => {
    expect(chaveIgnoradaAtual("IFCSLAB|IFCWALLSTANDARDCASE")).toBe("Laje|Parede");
    expect(chaveIgnoradaAtual("Laje|Parede")).toBe("Laje|Parede");
    expect(chaveIgnoradaAtual("?|IFCBEAM")).toBe("Elemento|Viga");
  });
});

describe("filtro por tipo de elemento", () => {
  it("tipos presentes contam o conflito uma vez, de qualquer lado", () => {
    expect(tiposNosConflitos(lista)).toEqual([
      { tipo: "Laje", total: 3 },
      { tipo: "Viga", total: 3 },
      { tipo: "Parede", total: 1 },
      { tipo: "Pilar", total: 1 },
    ]);
    const mesmoTipo = [conflito([1, "IFCSLAB", null], [2, "IFCSLAB", null], 0.1)];
    expect(tiposNosConflitos(mesmoTipo)).toEqual([{ tipo: "Laje", total: 1 }]);
  });
  it("fica com quem envolve algum tipo escolhido; nenhum = todos", () => {
    expect(filtrarPorTipo(lista, new Set(["Pilar"])).map((c) => c.b.localId)).toEqual([12]);
    expect(filtrarPorTipo(lista, new Set(["Parede", "Pilar"]))).toHaveLength(2);
    expect(filtrarPorTipo(lista, new Set())).toHaveLength(4);
  });
});

describe("agruparConflitos", () => {
  it("agrupa por elemento do modelo A, quem tem mais conflitos primeiro", () => {
    const grupos = agruparConflitos(lista);
    expect(grupos.map((g) => [g.elemento.localId, g.conflitos.length])).toEqual([
      [1, 3],
      [2, 1],
    ]);
  });

  it("dentro do grupo, maior penetração primeiro", () => {
    const [laje] = agruparConflitos(lista);
    expect(laje.conflitos.map((c) => c.b.localId)).toEqual([11, 10, 12]);
    expect(laje.maiorProfundidade).toBe(0.3);
  });

  it("combinação ignorada some da lista inteira", () => {
    const grupos = agruparConflitos(lista, new Set([chaveParCategorias(lista[0])]));
    expect(grupos.map((g) => [g.elemento.localId, g.conflitos.map((c) => c.b.localId)])).toEqual([
      [2, [10]],
      [1, [12]],
    ]);
  });
});

describe("conflitosDoRelatorio", () => {
  const grupos = agruparConflitos(lista);
  it("um por elemento: o de maior penetração de cada grupo", () => {
    expect(conflitosDoRelatorio(grupos, "um_por_elemento", () => false).map((c) => c.b.localId)).toEqual([11, 10]);
  });
  it("marcados e todos, na ordem da lista", () => {
    expect(conflitosDoRelatorio(grupos, "marcados", (c) => c.b.localId === 12).map((c) => c.b.localId)).toEqual([12]);
    expect(conflitosDoRelatorio(grupos, "todos", () => false)).toHaveLength(4);
  });
  it("começa nos marcados se houver; senão, um por elemento", () => {
    expect(escopoInicialDoRelatorio(3)).toBe("marcados");
    expect(escopoInicialDoRelatorio(0)).toBe("um_por_elemento");
  });
});

describe("nomeDoLado", () => {
  it("usa o Name do IFC e cai para categoria + id", () => {
    expect(nomeDoLado(lista[0].a)).toBe("Laje L1");
    expect(nomeDoLado(lista[3].a)).toBe("Parede #2");
  });
});
