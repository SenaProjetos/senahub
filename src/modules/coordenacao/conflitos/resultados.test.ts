import { describe, expect, it } from "vitest";
import {
  arquivosDoRelatorio,
  FILTRO_INICIAL,
  linhasDaTabela,
  passaNoFiltro,
  SEM_RESPONSAVEL,
  situacaoDoGrupo,
  tiposNaTabela,
  type ConflitoDaTabela,
} from "./resultados";
import {
  ACAO_EXCLUIR_TESTE,
  ACAO_RODAR_TESTE,
  itensDosConflitos,
  itensDoGrupo,
  itensDoTeste,
  MOTIVO_JA_NA_SITUACAO,
} from "./acoes";

function c(numero: number, extra: Partial<ConflitoDaTabela> = {}): ConflitoDaTabela {
  return {
    id: `c${numero}`,
    numero,
    situacao: "novo",
    grupoId: null,
    disciplinaId: null,
    nomeA: "Eletroduto galvanizado",
    nomeB: "Viga V1",
    classeA: "IFCFLOWSEGMENT",
    classeB: "IFCBEAM",
    pavimento: "Térreo",
    profundidade: 0.01,
    ...extra,
  };
}

const grupos = [{ id: "g1", nome: "Shaft 1", comentario: null }];

describe("filtro", () => {
  it("situação, responsável, tipo e texto (sem acento, ou pelo número)", () => {
    const x = c(7, { situacao: "aprovado", disciplinaId: "d-ele" });
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, situacoes: new Set(["novo"]) })).toBe(false);
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, responsaveis: new Set([SEM_RESPONSAVEL]) })).toBe(false);
    expect(passaNoFiltro(c(1), { ...FILTRO_INICIAL, responsaveis: new Set([SEM_RESPONSAVEL]) })).toBe(true);
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, tipos: new Set(["Viga"]) })).toBe(true);
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, tipos: new Set(["Janela"]) })).toBe(false);
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, busca: "TERREO" })).toBe(true);
    expect(passaNoFiltro(x, { ...FILTRO_INICIAL, busca: "#7" })).toBe(true);
  });
  it("tipos com contagem", () => {
    expect(tiposNaTabela([c(1), c(2, { classeB: "IFCWINDOW" })])[0]).toEqual({ tipo: "Tubo/duto", total: 2 });
  });
});

describe("linhas da tabela", () => {
  const lista = [c(3), c(1, { grupoId: "g1", situacao: "aprovado" }), c(2, { grupoId: "g1", situacao: "ativo" })];
  it("grupo primeiro, situação mais atrasada, filhos só aberto", () => {
    const fechado = linhasDaTabela(lista, grupos, FILTRO_INICIAL, new Set());
    expect(fechado.map((l) => (l.tipo === "grupo" ? `G:${l.situacao}:${l.conflitos.length}` : l.conflito.numero))).toEqual([
      "G:ativo:2",
      3,
    ]);
    const aberto = linhasDaTabela(lista, grupos, FILTRO_INICIAL, new Set(["g1"]));
    expect(aberto.map((l) => (l.tipo === "grupo" ? "G" : l.conflito.numero))).toEqual(["G", 1, 2, 3]);
  });
  it("grupo sem nenhum que passe no filtro some; sem filtro, grupo vazio aparece", () => {
    const f = { ...FILTRO_INICIAL, situacoes: new Set(["novo"] as const) };
    expect(linhasDaTabela(lista, grupos, f, new Set()).map((l) => l.tipo)).toEqual(["conflito"]);
    expect(linhasDaTabela([], grupos, FILTRO_INICIAL, new Set()).map((l) => l.tipo)).toEqual(["grupo"]);
  });
  it("situação do grupo", () => {
    expect(situacaoDoGrupo([])).toBeNull();
    expect(situacaoDoGrupo([{ situacao: "resolvido" }, { situacao: "revisado" }])).toBe("revisado");
  });
});

describe("relatório", () => {
  const lista = [
    c(1, { disciplinaId: "d-ele", grupoId: "g1" }),
    c(2, { disciplinaId: null }),
    c(3, { disciplinaId: "d-hid", situacao: "aprovado" }),
    c(4, { disciplinaId: "d-hid" }),
  ];
  it("só as situações escolhidas, seções por grupo, soltos no fim", () => {
    const [arq] = arquivosDoRelatorio(lista, grupos, { situacoes: new Set(["novo"]), porResponsavel: false });
    expect(arq.total).toBe(3);
    expect(arq.secoes.map((s) => [s.grupo?.nome ?? null, s.conflitos.map((x) => x.numero)])).toEqual([
      ["Shaft 1", [1]],
      [null, [2, 4]],
    ]);
  });
  it("um arquivo por responsável, sem responsável por último; marcados limitam", () => {
    const arqs = arquivosDoRelatorio(lista, grupos, { situacoes: new Set(["novo"]), porResponsavel: true });
    expect(arqs.map((a) => [a.responsavelId, a.total])).toEqual([
      ["d-ele", 1],
      ["d-hid", 1],
      [null, 1],
    ]);
    const marcados = arquivosDoRelatorio(lista, grupos, { situacoes: new Set(["novo"]), marcados: new Set(["c4"]), porResponsavel: false });
    expect(marcados[0].total).toBe(1);
  });
});

describe("ações", () => {
  const o = { podeGerir: true, ocupado: false, grupos: [{ id: "g1", nome: "Shaft 1" }], responsaveis: [{ id: "d", nome: "Elétrica" }] };
  it("um conflito: focar, situações, grupo, responsável, comentário, apontamento", () => {
    const ids = itensDosConflitos([{ situacao: "aprovado", grupoId: null }], o).map((i) => i.id);
    expect(ids).toContain("focar");
    expect(ids).toContain("situacao:aprovado");
    expect(ids).toContain("apontar");
    expect(ids).not.toContain("tirar-do-grupo");
    const aprovado = itensDosConflitos([{ situacao: "aprovado", grupoId: null }], o).find((i) => i.id === "situacao:aprovado");
    expect(aprovado && aprovado.tipo === "acao" && aprovado.desabilitado).toBe(MOTIVO_JA_NA_SITUACAO);
  });
  it("vários: sem focar nem apontar; quem só vê, só focar", () => {
    const ids = itensDosConflitos([{ situacao: "novo", grupoId: "g1" }, { situacao: "ativo", grupoId: null }], o).map((i) => i.id);
    expect(ids).not.toContain("focar");
    expect(ids).not.toContain("apontar");
    expect(ids).toContain("tirar-do-grupo");
    expect(itensDosConflitos([{ situacao: "novo", grupoId: null }], { ...o, podeGerir: false }).map((i) => i.id)).toEqual(["focar"]);
  });
  it("grupo: excluir pede confirmação", () => {
    const excluir = itensDoGrupo({ podeGerir: true, ocupado: false, vazio: false }).find((i) => i.id === "excluir-grupo");
    expect(excluir && excluir.tipo === "acao" && excluir.confirmar).toBeTruthy();
  });
});

describe("itensDoTeste", () => {
  it("quem só vê não tem menu; excluir pede confirmação e é destrutivo", () => {
    expect(itensDoTeste({ podeGerir: false, ocupado: false })).toEqual([]);
    const itens = itensDoTeste({ podeGerir: true, ocupado: false });
    const excluir = itens.find((i) => i.id === ACAO_EXCLUIR_TESTE);
    expect(excluir && excluir.tipo === "acao" && excluir.variant).toBe("destructive");
    expect(excluir && excluir.tipo === "acao" && excluir.confirmar).toBeTruthy();
  });
  it("rodar desabilitado com o motivo", () => {
    const rodar = itensDoTeste({ podeGerir: true, ocupado: false, motivoRodar: "Ligue os modelos." }).find(
      (i) => i.id === ACAO_RODAR_TESTE,
    );
    expect(rodar && rodar.tipo === "acao" && rodar.desabilitado).toBe("Ligue os modelos.");
  });
});
