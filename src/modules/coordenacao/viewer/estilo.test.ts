import { describe, expect, it } from "vitest";
import {
  chaveDoEstilo,
  CLASSES_POR_FAMILIA,
  ESTILOS_VIEWER,
  ehEstiloViewer,
  estiloInicial,
  FAMILIAS,
  LARGURA_MAPA_FAMILIAS,
  localIdsPorFamilia,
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
  it("ids locais agrupados por família da classe; mobiliário fica de fora", () => {
    const g = localIdsPorFamilia({ IFCWALLSTANDARDCASE: [30, 70], IFCWALL: [5], IFCSLAB: [100], IFCFURNISHINGELEMENT: [50] });
    expect(g.get(FAMILIAS.reboco)).toEqual([30, 70, 5]);
    expect(g.get(FAMILIAS.piso)).toEqual([100]);
    expect(g.size).toBe(2);
  });
  it("o byte vai na posição do item de geometria (um elemento pode ter vários)", () => {
    const m = mapaDeFamilias(new Map([[FAMILIAS.piso, [0, 4]], [FAMILIAS.reboco, [2]]]))!;
    expect(Array.from(m.dados.slice(0, 5))).toEqual([FAMILIAS.piso, 0, FAMILIAS.reboco, 0, FAMILIAS.piso]);
  });
  it("a altura cresce com o maior item", () => {
    const m = mapaDeFamilias(new Map([[FAMILIAS.madeira, [LARGURA_MAPA_FAMILIAS * 2 + 1]]]))!;
    expect(m.altura).toBe(3);
    expect(m.dados[LARGURA_MAPA_FAMILIAS * 2 + 1]).toBe(FAMILIAS.madeira);
  });
  it("sem nenhum item, nada", () => {
    expect(mapaDeFamilias(new Map())).toBeNull();
    expect(mapaDeFamilias(new Map([[FAMILIAS.piso, []]]))).toBeNull();
  });
});
