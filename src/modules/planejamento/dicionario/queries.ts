import "server-only";

import { prisma } from "@/lib/prisma";
import { versaoVigenteHoje } from "@/modules/projetos/nomenclatura/versoes-queries";
import { ID_GEN } from "./regras";

/** O que a lista de escolha (painel da linha, editor de modelo, classificação) precisa de cada item. */
export type OpcaoDicionario = {
  id: string;
  codigo: string;
  nome: string;
  disciplinaCatalogoId: string | null;
  maeId: string | null;
  ativo: boolean;
};

/** Itens ativos + `GEN`, na ordem do código. */
export async function opcoesDoDicionario(): Promise<OpcaoDicionario[]> {
  return prisma.tarefaDicionario.findMany({
    where: { OR: [{ ativo: true }, { id: ID_GEN }] },
    orderBy: [{ codigo: "asc" }],
    select: { id: true, codigo: true, nome: true, disciplinaCatalogoId: true, maeId: true, ativo: true },
  });
}

/** Sigla oficial de cada disciplina do catálogo na versão vigente (o `codigo` da tabela pode estar desatualizado). */
export async function siglasVigentesDasDisciplinas(): Promise<Map<string, string>> {
  const versao = (await versaoVigenteHoje())?.numero ?? 1;
  const siglas = await prisma.siglaNomenclatura.findMany({
    where: {
      categoria: "disciplina",
      oficial: true,
      disciplinaCatalogoId: { not: null },
      versaoDesde: { lte: versao },
      OR: [{ versaoAte: null }, { versaoAte: { gte: versao } }],
    },
    select: { sigla: true, disciplinaCatalogoId: true },
  });
  return new Map(siglas.map((s) => [s.disciplinaCatalogoId!, s.sigla]));
}

export type ItemDaLista = {
  id: string;
  codigo: string;
  nome: string;
  ativo: boolean;
  versao: number;
  disciplinaCatalogoId: string | null;
  disciplinaNome: string | null;
  disciplinaSigla: string | null;
  tipoAtividadeId: string | null;
  tipoNome: string | null;
  sistemaId: string | null;
  sistemaNome: string | null;
  maeId: string | null;
  maeCodigo: string | null;
  linhas: number;
};

export async function listarDicionario(): Promise<ItemDaLista[]> {
  const [itens, siglas] = await Promise.all([
    prisma.tarefaDicionario.findMany({
      orderBy: [{ codigo: "asc" }],
      select: {
        id: true,
        codigo: true,
        nome: true,
        ativo: true,
        versao: true,
        disciplinaCatalogoId: true,
        disciplinaCatalogo: { select: { nome: true, codigo: true } },
        tipoAtividadeId: true,
        tipoAtividade: { select: { nome: true } },
        sistemaId: true,
        sistema: { select: { nome: true } },
        maeId: true,
        mae: { select: { codigo: true } },
        _count: { select: { linhas: true } },
      },
    }),
    siglasVigentesDasDisciplinas(),
  ]);
  return itens.map((i) => ({
    id: i.id,
    codigo: i.codigo,
    nome: i.nome,
    ativo: i.ativo,
    versao: i.versao,
    disciplinaCatalogoId: i.disciplinaCatalogoId,
    disciplinaNome: i.disciplinaCatalogo?.nome ?? null,
    disciplinaSigla: i.disciplinaCatalogoId ? (siglas.get(i.disciplinaCatalogoId) ?? i.disciplinaCatalogo?.codigo ?? null) : null,
    tipoAtividadeId: i.tipoAtividadeId,
    tipoNome: i.tipoAtividade?.nome ?? null,
    sistemaId: i.sistemaId,
    sistemaNome: i.sistema?.nome ?? null,
    maeId: i.maeId,
    maeCodigo: i.mae?.codigo ?? null,
    linhas: i._count.linhas,
  }));
}

export type SistemaDaLista = { id: string; sigla: string; nome: string; ativo: boolean; itens: number };

export async function listarSistemas(): Promise<SistemaDaLista[]> {
  const s = await prisma.eapCatalogo.findMany({
    where: { categoria: "sistema", projetoId: null },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    select: { id: true, sigla: true, nome: true, ativo: true, _count: { select: { dicionarioSistemas: true } } },
  });
  return s.map((x) => ({ id: x.id, sigla: x.sigla, nome: x.nome, ativo: x.ativo, itens: x._count.dicionarioSistemas }));
}

/** Catálogos para o formulário de item: disciplinas ativas (com sigla vigente) e tipos de atividade. */
export async function catalogosDoFormulario() {
  const [disciplinas, tipos, siglas] = await Promise.all([
    prisma.disciplinaCatalogo.findMany({ where: { ativo: true }, orderBy: [{ ordem: "asc" }, { nome: "asc" }], select: { id: true, nome: true, codigo: true } }),
    prisma.eapCatalogo.findMany({
      where: { categoria: "tipo_atividade", projetoId: null, ativo: true },
      orderBy: { ordem: "asc" },
      select: { id: true, sigla: true, nome: true },
    }),
    siglasVigentesDasDisciplinas(),
  ]);
  return {
    disciplinas: disciplinas
      .filter((d) => siglas.has(d.id))
      .map((d) => ({ id: d.id, nome: d.nome, sigla: siglas.get(d.id) ?? d.codigo ?? "" })),
    tipos,
  };
}

export type SolicitacaoDaLista = {
  id: string;
  nomeSugerido: string;
  observacao: string | null;
  criadoEm: string;
  solicitante: string;
  disciplinaCatalogoId: string | null;
  disciplinaNome: string | null;
  projeto: string | null;
  linha: string | null;
};

/** Pedidos abertos, do mais antigo ao mais novo (a fila das contas principais). */
export async function listarSolicitacoesAbertas(): Promise<SolicitacaoDaLista[]> {
  const s = await prisma.solicitacaoTarefaDicionario.findMany({
    where: { status: "aberta" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      nomeSugerido: true,
      observacao: true,
      createdAt: true,
      disciplinaCatalogoId: true,
      solicitante: { select: { name: true } },
      disciplinaCatalogo: { select: { nome: true } },
      projeto: { select: { codigo: true, nome: true } },
      eapTarefa: { select: { nome: true } },
    },
  });
  return s.map((x) => ({
    id: x.id,
    nomeSugerido: x.nomeSugerido,
    observacao: x.observacao,
    criadoEm: x.createdAt.toISOString(),
    solicitante: x.solicitante.name,
    disciplinaCatalogoId: x.disciplinaCatalogoId,
    disciplinaNome: x.disciplinaCatalogo?.nome ?? null,
    projeto: x.projeto ? `${x.projeto.codigo} — ${x.projeto.nome}` : null,
    linha: x.eapTarefa?.nome ?? null,
  }));
}

/** Código → id e nome padrão dos itens que um modelo pode usar (ativos + GEN). Código fora disso faz a linha nascer GEN. */
export async function itemPorCodigo(): Promise<Map<string, { id: string; nome: string }>> {
  const itens = await prisma.tarefaDicionario.findMany({ where: { OR: [{ ativo: true }, { id: ID_GEN }] }, select: { id: true, codigo: true, nome: true } });
  return new Map(itens.map((i) => [i.codigo, { id: i.id, nome: i.nome }]));
}
