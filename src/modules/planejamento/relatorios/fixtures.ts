/**
 * Ensaio do anexo A do plano (docs/superpowers/plans/2026-12-04-relatorios-horas-por-tarefa.md), para os testes dos
 * motores. Os números esperados dos testes foram feitos À MÃO no anexo — nunca derive um esperado rodando o motor.
 * Só usado por testes.
 */
import { ID_GEN } from "@/modules/planejamento/dicionario/regras";
import { tabelaDeCustoHora } from "./custo-hora";
import { montarFatos, type EntradaFatos, type LinhaBruta, type SessaoBruta } from "./fatos";
import { FAIXAS_AREA_PADRAO } from "./faixas-area";
import type { Alcance, BaseRelatorio, Nomes } from "./tipos";

export const PERIODO = { de: "2031-10-01", ate: "2031-11-30" };
export const TODOS: Alcance = { projetos: "todos", pessoas: "todas", custo: true, datas: true };

const s = (userId: string, projetoId: string, dia: string, minutos: number, linha: string | null, extra: Partial<SessaoBruta> = {}): SessaoBruta => {
  const inicio = new Date(`${dia}T13:00:00Z`);
  return {
    userId,
    projetoId,
    inicio,
    fim: new Date(inicio.getTime() + minutos * 60000),
    tipoAlocacao: "projeto",
    disciplinaCatId: "est",
    eapTarefaId: linha,
    temTarefa: linha !== null,
    ...extra,
  };
};

const l = (id: string, projetoId: string, itemId: string | null, etapaId: string, status: string, datas: [string | null, string | null], planejadoMin: number): LinhaBruta => ({
  id,
  parentId: null,
  projetoId,
  tipoEap: "atv",
  status,
  disciplinaCatId: "est",
  etapaId,
  itemId,
  inicioReal: datas[0],
  fimReal: datas[1],
  nome: id.toUpperCase(),
  codigoEap: `ATV-${id}`,
  planejadoMin,
});

export function entradaDoEnsaio(comparar: "original" | "atual" = "original"): EntradaFatos {
  const bl00: [string, number, string][] = [
    ["l1", 180, "2031-10-15"],
    ["l2", 120, "2031-10-20"],
    ["l3", 240, "2031-11-10"],
    ["l6", 360, "2031-10-28"],
    ["l7", 60, "2031-11-15"],
  ];
  const bl01P1: [string, number, string][] = [
    ["l1", 240, "2031-10-18"],
    ["l2", 120, "2031-10-25"],
    ["l3", 240, "2031-11-12"],
  ];
  const base = new Map(bl00.map(([id, min, fim]) => [id, { orcadoMin: min, fim }]));
  if (comparar === "atual") for (const [id, min, fim] of bl01P1) base.set(id, { orcadoMin: min, fim });

  return {
    sessoes: [
      s("ana", "p1", "2031-10-05", 240, "l1"),
      s("beto", "p1", "2031-10-06", 120, "l2"),
      s("ana", "p1", "2031-11-03", 180, "l3"),
      s("beto", "p1", "2031-11-04", 60, "l4"),
      s("caio", "p1", "2031-11-05", 60, "l5"),
      s("ana", "p1", "2031-11-06", 30, null),
      s("beto", "p1", "2031-11-12", 90, "l8"),
      s("beto", "p2", "2031-10-07", 300, "l6"),
      s("caio", "p2", "2031-11-10", 120, "l7"),
      s("ana", "p2", "2031-11-11", 60, null, { tipoAlocacao: "reuniao_externa", disciplinaCatId: null }),
    ],
    linhas: [
      l("l1", "p1", "m", "bs", "con", ["2031-10-05", "2031-10-20"], 240),
      l("l2", "p1", "v", "ex", "con", ["2031-10-06", "2031-10-25"], 120),
      l("l3", "p1", "d", "ex", "and", ["2031-11-03", null], 240),
      l("l4", "p1", ID_GEN, "ex", "and", [null, null], 0),
      l("l5", "p1", null, "ex", "and", [null, null], 0),
      l("l8", "p1", "r", "ex", "and", ["2031-11-12", null], 0),
      l("l6", "p2", "m", "bs", "con", ["2031-10-07", "2031-10-30"], 360),
      l("l7", "p2", "d", "bs", "con", ["2031-11-10", "2031-11-19"], 120),
    ],
    itens: new Map([
      ["m", { maeId: null, sistemaId: "sup", tipoSigla: "MOD", disciplinaCatId: "est" }],
      ["v", { maeId: "m", sistemaId: "sup", tipoSigla: "MOD", disciplinaCatId: "est" }],
      ["d", { maeId: null, sistemaId: "sup", tipoSigla: "DOC", disciplinaCatId: "est" }],
      ["r", { maeId: null, sistemaId: null, tipoSigla: "REV", disciplinaCatId: "est" }],
      [ID_GEN, { maeId: null, sistemaId: null, tipoSigla: null, disciplinaCatId: null }],
    ]),
    base,
    projetos: [
      { id: "p1", codigo: "P1", nome: "Projeto 1", clienteId: "c1", tipoEmpreendimentoId: "res", areaM2: 200, situacao: "em_andamento", temBase: true },
      { id: "p2", codigo: "P2", nome: "Projeto 2", clienteId: "c2", tipoEmpreendimentoId: "com", areaM2: null, situacao: "em_andamento", temBase: true },
    ],
    custo: tabelaDeCustoHora(
      [
        { userId: "ana", ano: 2031, mes: 10, minutos: 240, custoCent: 20000 },
        { userId: "beto", ano: 2031, mes: 10, minutos: 120, custoCent: 8000 },
        { userId: "beto", ano: 2031, mes: 10, minutos: 300, custoCent: 20000 },
      ],
      [{ ano: 2031, mes: 10 }],
    ),
    agora: new Date("2031-12-15T12:00:00Z"),
  };
}

export function ensaio(o: { comparar?: "original" | "atual"; alcance?: Alcance; viewerId?: string } = {}): { base: BaseRelatorio; nomes: Nomes } {
  const base = montarFatos(entradaDoEnsaio(o.comparar), o.alcance ?? TODOS, o.viewerId ?? "socio");
  const nomes: Nomes = {
    tarefas: new Map([
      ["m", { codigo: "EST·MOD·SUP", nome: "MODELAGEM SUPERESTRUTURA", ativo: true }],
      ["v", { codigo: "EST·MOD·SUP-SMK", nome: "MODELAGEM DE VIGAS", ativo: true }],
      ["d", { codigo: "EST·DOC·SUP", nome: "ELABORAÇÃO DE PRANCHAS DA SUPERESTRUTURA", ativo: true }],
      ["r", { codigo: "EST·REV·GER", nome: "REVISÃO DO PROJETO ESTRUTURAL", ativo: true }],
    ]),
    disciplinas: new Map([["est", "Estrutura"]]),
    fases: new Map([
      ["bs", "Básico"],
      ["ex", "Executivo"],
    ]),
    sistemas: new Map([["sup", "Superestrutura"]]),
    tipos: new Map([
      ["MOD", "Modelagem"],
      ["DOC", "Documentação"],
      ["REV", "Revisão"],
    ]),
    clientes: new Map([
      ["c1", "Cliente 1"],
      ["c2", "Cliente 2"],
    ]),
    tiposEmpreendimento: new Map([
      ["res", "Residencial"],
      ["com", "Comercial"],
    ]),
    pessoas: new Map([
      ["ana", "Ana"],
      ["beto", "Beto"],
      ["caio", "Caio"],
    ]),
    faixas: [...FAIXAS_AREA_PADRAO],
  };
  return { base, nomes };
}
