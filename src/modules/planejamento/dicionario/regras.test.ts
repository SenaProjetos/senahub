import { describe, expect, it } from "vitest";
import {
  CODIGO_GEN,
  ID_GEN,
  catalogoEfetivoDasLinhas,
  MOTIVO_GEN_FIXO,
  MOTIVO_ITEM_COM_VARIANTES,
  MOTIVO_MAE_ELA_MESMA,
  MOTIVO_MAE_OUTRA_DISCIPLINA,
  MOTIVO_MAE_TEM_MAE,
  MOTIVO_NOME_DO_DICIONARIO,
  MOTIVO_NOME_REPETIDO,
  divergeDoDicionario,
  linhaCarregaCodigo,
  motivoNomeRepetido,
  motivoParaAlterarGen,
  motivoParaMae,
  motivoParaRenomearLinha,
  nomeDoItem,
  opcoesParaLinha,
  sugerirCodigo,
  validarCodigo,
  valorInicialDaLinha,
  type ItemRegra,
} from "./regras";

const item = (p: Partial<ItemRegra> & { id: string }): ItemRegra => ({
  codigo: p.id.toUpperCase(),
  nome: p.id,
  disciplinaCatalogoId: null,
  maeId: null,
  ativo: true,
  ...p,
});

describe("código da tarefa (R34)", () => {
  it("sugere pela disciplina, tipo e sistema, com GER no que falta", () => {
    expect(sugerirCodigo({ siglaDisciplina: "EST", siglaTipo: "MOD", siglaSistema: "SUP" }, new Set())).toBe("EST·MOD·SUP");
    expect(sugerirCodigo({ siglaDisciplina: "HID", siglaTipo: "CMP", siglaSistema: null }, new Set())).toBe("HID·COM·GER");
    expect(sugerirCodigo({ siglaDisciplina: null, siglaTipo: "PLN", siglaSistema: null }, new Set())).toBe("GER·PLA·GER");
    expect(sugerirCodigo({ siglaDisciplina: "PCI", siglaTipo: "EMT", siglaSistema: null }, new Set())).toBe("PCI·EMI·GER");
  });

  it("colisão ganha -02, -03", () => {
    expect(sugerirCodigo({ siglaDisciplina: "ELE", siglaTipo: "LAN", siglaSistema: null }, new Set(["ELE·LAN·GER"]))).toBe("ELE·LAN·GER-02");
    expect(
      sugerirCodigo({ siglaDisciplina: "ELE", siglaTipo: "LAN", siglaSistema: null }, new Set(["ELE·LAN·GER", "ELE·LAN·GER-02"])),
    ).toBe("ELE·LAN·GER-03");
  });

  it("valida o formato", () => {
    expect(validarCodigo("PCI·LAN·DTE")).toBeNull();
    expect(validarCodigo("ELE·DIM·SPDA")).toBeNull();
    expect(validarCodigo("ELE·LAN·GER-02")).toBeNull();
    expect(validarCodigo(CODIGO_GEN)).toBeNull();
    expect(validarCodigo("EST-MOD-SUP")).not.toBeNull();
    expect(validarCodigo("est·mod·sup")).not.toBeNull();
  });
});

describe("tarefa-mãe (R14, dois níveis)", () => {
  const mae = item({ id: "m", disciplinaCatalogoId: "ele" });

  it("a mãe não pode ter mãe", () => {
    expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "ele", temVariantes: false }, { ...mae, maeId: "avo" })).toBe(MOTIVO_MAE_TEM_MAE);
  });
  it("quem já é mãe não vira variante", () => {
    expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "ele", temVariantes: true }, mae)).toBe(MOTIVO_ITEM_COM_VARIANTES);
  });
  it("mãe e variante da mesma disciplina", () => {
    expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "hid", temVariantes: false }, mae)).toBe(MOTIVO_MAE_OUTRA_DISCIPLINA);
  });
  it("não é mãe de si mesma", () => {
    expect(motivoParaMae({ id: "m", disciplinaCatalogoId: "ele", temVariantes: false }, mae)).toBe(MOTIVO_MAE_ELA_MESMA);
  });
  it("GEN não é mãe", () => {
    expect(motivoParaMae({ id: "v", disciplinaCatalogoId: null, temVariantes: false }, item({ id: ID_GEN, codigo: CODIGO_GEN }))).toBe(
      MOTIVO_GEN_FIXO,
    );
  });
  it("sem mãe ou mãe válida passa", () => {
    expect(motivoParaMae({ id: null, disciplinaCatalogoId: "ele", temVariantes: false }, null)).toBeNull();
    expect(motivoParaMae({ id: null, disciplinaCatalogoId: "ele", temVariantes: false }, mae)).toBeNull();
  });
});

describe("GEN", () => {
  it("não muda", () => {
    expect(motivoParaAlterarGen(CODIGO_GEN)).toBe(MOTIVO_GEN_FIXO);
    expect(motivoParaAlterarGen("EST·MOD·SUP")).toBeNull();
  });
});

describe("nome do item", () => {
  it("grava em maiúsculas, com acento e cedilha, sem espaço nas pontas", () => {
    expect(nomeDoItem("  Cálculo de carga térmica ")).toBe("CÁLCULO DE CARGA TÉRMICA");
    expect(nomeDoItem("Lançamento de CFTV")).toBe("LANÇAMENTO DE CFTV");
  });
});

describe("nome repetido", () => {
  const itens = [
    item({ id: "a", nome: "Modelagem Elétrica", disciplinaCatalogoId: "ele" }),
    item({ id: "b", nome: "Modelagem antiga", disciplinaCatalogoId: "ele", ativo: false }),
  ];
  it("recusa o mesmo nome ativo na mesma disciplina, sem acento e caixa", () => {
    expect(motivoNomeRepetido("modelagem eletrica", "ele", itens)).toBe(MOTIVO_NOME_REPETIDO);
  });
  it("outra disciplina, item inativo ou o próprio item passam", () => {
    expect(motivoNomeRepetido("Modelagem Elétrica", "hid", itens)).toBeNull();
    expect(motivoNomeRepetido("Modelagem antiga", "ele", itens)).toBeNull();
    expect(motivoNomeRepetido("Modelagem Elétrica", "ele", itens, "a")).toBeNull();
  });
});

describe("lista da linha", () => {
  const itens = [
    item({ id: "est-mod", nome: "Modelagem superestrutura", disciplinaCatalogoId: "est" }),
    item({ id: "ele-lan", nome: "Lançamento de pontos", disciplinaCatalogoId: "ele" }),
    item({ id: "ele-lan-ilu", nome: "Pontos de iluminação", disciplinaCatalogoId: "ele", maeId: "ele-lan" }),
    item({ id: "ele-velho", nome: "Velho", disciplinaCatalogoId: "ele", ativo: false }),
    item({ id: "ger-pla", nome: "Planejamento", disciplinaCatalogoId: null }),
    item({ id: ID_GEN, codigo: CODIGO_GEN, nome: "Fora do dicionário" }),
  ];
  const ids = (g: ReturnType<typeof opcoesParaLinha>) => g.map((x) => [x.mae.id, x.variantes.map((v) => v.id)]);

  it("da disciplina + itens sem disciplina; GEN primeiro; variantes sob a mãe; só ativos", () => {
    expect(ids(opcoesParaLinha(itens, { disciplinaCatalogoId: "ele", todas: false }))).toEqual([
      [ID_GEN, []],
      ["ele-lan", ["ele-lan-ilu"]],
      ["ger-pla", []],
    ]);
  });
  it("sem disciplina (ou 'todas') mostra todas", () => {
    expect(opcoesParaLinha(itens, { disciplinaCatalogoId: null, todas: false })).toHaveLength(4);
    expect(opcoesParaLinha(itens, { disciplinaCatalogoId: "ele", todas: true })).toHaveLength(4);
  });
});

describe("linha da EAP", () => {
  it("só atividade e marco que não são agrupamento carregam código", () => {
    expect(linhaCarregaCodigo({ tipoEap: "atv", ehResumo: false })).toBe(true);
    expect(linhaCarregaCodigo({ tipoEap: "mrc", ehResumo: false })).toBe(true);
    expect(linhaCarregaCodigo({ tipoEap: "atv", ehResumo: true })).toBe(false);
    expect(linhaCarregaCodigo({ tipoEap: "fas", ehResumo: false })).toBe(false);
  });
  it("linha nova de atividade ou marco nasce GEN", () => {
    expect(valorInicialDaLinha("atv")).toBe(ID_GEN);
    expect(valorInicialDaLinha("mrc")).toBe(ID_GEN);
    expect(valorInicialDaLinha("fas")).toBeNull();
  });
  it("nome travado só em atividade com item que não é GEN", () => {
    expect(motivoParaRenomearLinha({ codigoItem: "EST·MOD·SUP", tipoEap: "atv", ehResumo: false })).toBe(MOTIVO_NOME_DO_DICIONARIO);
    expect(motivoParaRenomearLinha({ codigoItem: "EST·MOD·SUP", tipoEap: "atv", ehResumo: true })).toBeNull();
    expect(motivoParaRenomearLinha({ codigoItem: CODIGO_GEN, tipoEap: "atv", ehResumo: false })).toBeNull();
    expect(motivoParaRenomearLinha({ codigoItem: null, tipoEap: "atv", ehResumo: false })).toBeNull();
  });
  it("diverge só com as duas disciplinas conhecidas e diferentes", () => {
    expect(divergeDoDicionario("a", "b")).toBe(true);
    expect(divergeDoDicionario("a", "a")).toBe(false);
    expect(divergeDoDicionario(null, "b")).toBe(false);
    expect(divergeDoDicionario("a", null)).toBe(false);
  });
});

describe("disciplina efetiva de catálogo", () => {
  it("herda do agrupamento e traduz a disciplina do projeto para a do catálogo; legada fica nula", () => {
    const linhas = [
      { id: "g", parentId: null, disciplinaId: "d-est", etapaId: null },
      { id: "a", parentId: "g", disciplinaId: null, etapaId: null },
      { id: "b", parentId: null, disciplinaId: "d-legada", etapaId: null },
      { id: "c", parentId: null, disciplinaId: null, etapaId: null },
    ];
    const m = catalogoEfetivoDasLinhas(linhas, new Map([["d-est", "cat-est"], ["d-legada", null]]));
    expect([m.get("g"), m.get("a"), m.get("b"), m.get("c")]).toEqual(["cat-est", "cat-est", null, null]);
  });
});
