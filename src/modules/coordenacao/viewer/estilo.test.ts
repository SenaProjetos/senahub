import { describe, expect, it } from "vitest";
import {
  chaveDoEstilo,
  CLASSES_POR_FAMILIA,
  ESTILOS_VIEWER,
  ehEstiloViewer,
  estiloInicial,
  FAMILIAS,
  familiasPorLocalId,
  LARGURA_MAPA_FAMILIAS,
  mapaDeFamilias,
} from "@/modules/coordenacao/viewer/estilo";

function familiaDaClasse(classe: string) {
  return CLASSES_POR_FAMILIA.find((c) => c.classes.test(classe))?.familia ?? null;
}

describe("estiloInicial", () => {
  it("Compatibilização abre nas cores do projeto, portal na apresentação", () => {
    expect(estiloInicial(null, "coordenacao")).toBe("projeto");
    expect(estiloInicial(null, "portal")).toBe("apresentacao");
  });
  it("a escolha guardada vence; valor estranho cai no padrão da tela", () => {
    expect(estiloInicial("apresentacao", "coordenacao")).toBe("apresentacao");
    expect(estiloInicial("foto", "portal")).toBe("apresentacao");
  });
  it("cada tela guarda a sua", () => {
    expect(chaveDoEstilo("portal")).not.toBe(chaveDoEstilo("coordenacao"));
  });
  it("todo estilo listado é reconhecido", () => {
    for (const e of ESTILOS_VIEWER) expect(ehEstiloViewer(e.id)).toBe(true);
  });
});

describe("classes IFC", () => {
  it("cada classe cai na família certa", () => {
    expect(familiaDaClasse("IFCWALLSTANDARDCASE")).toBe("reboco");
    expect(familiaDaClasse("IFCWALL")).toBe("reboco");
    expect(familiaDaClasse("IFCSLAB")).toBe("piso");
    expect(familiaDaClasse("IFCCOLUMN")).toBe("concreto");
    expect(familiaDaClasse("IFCDOOR")).toBe("madeira");
    expect(familiaDaClasse("IFCRAILING")).toBe("metal");
    expect(familiaDaClasse("IFCROOF")).toBe("telhado");
    expect(familiaDaClasse("IFCGEOGRAPHICELEMENT")).toBe("terreno");
  });
  it("cortina de vidro e mobiliário ficam sem textura", () => {
    expect(familiaDaClasse("IFCCURTAINWALL")).toBeNull();
    expect(familiaDaClasse("IFCFURNISHINGELEMENT")).toBeNull();
  });
});

describe("mapaDeFamilias", () => {
  const familias = familiasPorLocalId({ IFCWALLSTANDARDCASE: [30, 70], IFCSLAB: [100], IFCFURNISHINGELEMENT: [50] });

  it("família pela classe; mobiliário fica de fora", () => {
    expect(familias.get(30)).toBe(FAMILIAS.reboco);
    expect(familias.get(100)).toBe(FAMILIAS.piso);
    expect(familias.has(50)).toBe(false);
  });
  it("o byte vai na posição do item interno, não do id local", () => {
    // item 0 = local 100 (laje), item 1 = local 50 (móvel), item 2 = local 30 (parede), item 3 sem id local
    const m = mapaDeFamilias([100, 50, 30, null], familias)!;
    expect(Array.from(m.dados.slice(0, 4))).toEqual([FAMILIAS.piso, 0, FAMILIAS.reboco, 0]);
  });
  it("a altura cresce com a quantidade de itens", () => {
    const itens = new Array<number>(LARGURA_MAPA_FAMILIAS * 2 + 1).fill(999);
    itens[LARGURA_MAPA_FAMILIAS * 2] = 70;
    const m = mapaDeFamilias(itens, familias)!;
    expect(m.altura).toBe(3);
    expect(m.dados[LARGURA_MAPA_FAMILIAS * 2]).toBe(FAMILIAS.reboco);
  });
  it("sem nenhum item com família, nada", () => {
    expect(mapaDeFamilias([50, 999], familias)).toBeNull();
    expect(mapaDeFamilias([], familias)).toBeNull();
    expect(mapaDeFamilias([1, 2], new Map())).toBeNull();
  });
});
