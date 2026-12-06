import { describe, expect, it } from "vitest";
import {
  alternarNo,
  classeNormalizada,
  estadoDoNo,
  filtrarArvore,
  montarArvore,
  resolverSelecao,
  resumoDaSelecao,
  rotuloClasse,
  seriesDaSelecao,
  tipoDoNome,
  type ModeloDaArvore,
  type NoArvore,
} from "./arvore-selecao";

const ELE: ModeloDaArvore = {
  uploadId: "up-ele",
  serie: "u:ele:ele.ifc",
  rotulo: "Elétrica · ELE.ifc",
  elementos: [
    { localId: 1, pavimento: "Térreo", classe: "IFCFLOWSEGMENT", nome: "Eletroduto galvanizado:3/4:101" },
    { localId: 2, pavimento: "Térreo", classe: "IFCFLOWSEGMENT", nome: "Eletroduto galvanizado:3/4:102" },
    { localId: 3, pavimento: "Térreo", classe: "IFCFLOWSEGMENT", nome: "Eletroduto leve:1:103" },
    { localId: 4, pavimento: "Térreo", classe: "IFCFLOWTERMINAL", nome: "Luminária de sobrepor:T1:104" },
    { localId: 5, pavimento: "1º Pavimento", classe: "IFCFLOWSEGMENT", nome: "Eletroduto galvanizado:3/4:105" },
    { localId: 6, pavimento: null, classe: "IFCWALLSTANDARDCASE", nome: null },
  ],
};

function achar(arvore: readonly NoArvore[], rotulos: string[]): NoArvore {
  let nos = arvore;
  let no: NoArvore | undefined;
  for (const r of rotulos) {
    no = nos.find((n) => n.rotulo === r);
    if (!no) throw new Error(`nó ${r} não achado`);
    nos = no.filhos;
  }
  return no!;
}

describe("nomes", () => {
  it("tipo tira o id do Revit e o vazio vira (sem nome)", () => {
    expect(tipoDoNome("Eletroduto galvanizado:3/4:123456")).toBe("Eletroduto galvanizado:3/4");
    expect(tipoDoNome("  Parede  ")).toBe("Parede");
    expect(tipoDoNome(null)).toBe("(sem nome)");
  });
  it("classe junta StandardCase e mostra no jeito do IFC", () => {
    expect(classeNormalizada("IFCWALLSTANDARDCASE")).toBe("IFCWALL");
    expect(classeNormalizada(null)).toBe("IFCPRODUCT");
    expect(rotuloClasse("IFCFLOWSEGMENT")).toBe("Tubo/duto (IfcFlowSegment)");
    expect(rotuloClasse("IFCXYZTHING")).toBe("IfcXyzthing");
  });
});

describe("montarArvore", () => {
  const arvore = montarArvore([ELE]);
  it("arquivo › pavimento › classe › tipo, com contagem, sem pavimento por último", () => {
    expect(arvore[0].qtd).toBe(6);
    expect(arvore[0].filhos.map((p) => p.rotulo)).toEqual(["1º Pavimento", "Térreo", "Sem pavimento"]);
    const terreo = achar(arvore, ["Elétrica · ELE.ifc", "Térreo"]);
    expect(terreo.qtd).toBe(4);
    const segmento = terreo.filhos[0];
    expect(segmento.filhos.map((t) => [t.rotulo, t.qtd])).toEqual([
      ["Eletroduto galvanizado:3/4", 2],
      ["Eletroduto leve:1", 1],
    ]);
  });
});

describe("marcar e resolver", () => {
  const arvore = montarArvore([ELE]);
  const terreo = achar(arvore, ["Elétrica · ELE.ifc", "Térreo"]);
  const galv = terreo.filhos[0].filhos[0];

  it("marcar um tipo resolve só aqueles elementos", () => {
    const c = alternarNo([], arvore, galv.id);
    expect(resolverSelecao(c, [ELE]).get("up-ele")).toEqual([1, 2]);
    expect(estadoDoNo(terreo, c)).toBe("parcial");
    expect(estadoDoNo(galv, c)).toBe("marcado");
  });

  it("marcar o pavimento depois engole o tipo", () => {
    const c = alternarNo(alternarNo([], arvore, galv.id), arvore, terreo.id);
    expect(c).toHaveLength(1);
    expect(resolverSelecao(c, [ELE]).get("up-ele")).toEqual([1, 2, 3, 4]);
  });

  it("desmarcar um tipo coberto pelo arquivo deixa o resto marcado", () => {
    const tudo = alternarNo([], arvore, arvore[0].id);
    const c = alternarNo(tudo, arvore, galv.id);
    expect(estadoDoNo(galv, c)).toBe("vazio");
    expect(estadoDoNo(arvore[0], c)).toBe("parcial");
    expect(resolverSelecao(c, [ELE]).get("up-ele")).toEqual([3, 4, 5, 6]);
  });

  it("desmarcar o exato tira o critério", () => {
    expect(alternarNo(alternarNo([], arvore, galv.id), arvore, galv.id)).toEqual([]);
  });

  it("a regra vale na revisão nova do mesmo arquivo (mesma série, outro upload)", () => {
    const c = alternarNo([], arvore, galv.id);
    const r01 = { ...ELE, uploadId: "up-ele-r01", elementos: [...ELE.elementos, { localId: 9, pavimento: "Térreo", classe: "IFCFLOWSEGMENT", nome: "Eletroduto galvanizado:3/4:999" }] };
    expect(resolverSelecao(c, [r01]).get("up-ele-r01")).toEqual([1, 2, 9]);
  });

  it("séries e resumo", () => {
    const c = alternarNo([], arvore, galv.id);
    expect(seriesDaSelecao(c, [])).toEqual(["u:ele:ele.ifc"]);
    expect(resumoDaSelecao(c, () => "ELE")).toBe("ELE › Térreo › Tubo/duto (IfcFlowSegment) › Eletroduto galvanizado:3/4");
    expect(resumoDaSelecao([], () => "ELE")).toBe("Nada escolhido");
  });
});

describe("filtrarArvore", () => {
  it("acha sem acento e mantém o caminho", () => {
    const f = filtrarArvore(montarArvore([ELE]), "luminaria");
    expect(f[0].filhos.map((p) => p.rotulo)).toEqual(["Térreo"]);
    expect(f[0].filhos[0].filhos[0].filhos.map((t) => t.rotulo)).toEqual(["Luminária de sobrepor:T1"]);
  });
});
