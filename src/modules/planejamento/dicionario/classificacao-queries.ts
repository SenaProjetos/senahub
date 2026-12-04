import "server-only";

import { prisma } from "@/lib/prisma";
import { lerMemoria } from "./memoria-service";
import { opcoesDoDicionario } from "./queries";
import { CODIGO_GEN, catalogoEfetivoDasLinhas, linhaCarregaCodigo } from "./regras";
import { sugerirItem, type ComoSugeriu } from "./sugestao";

/**
 * Classificação assistida (R18): projetos EM ANDAMENTO com atividades/marcos ainda sem tarefa do dicionário, cronograma
 * aprovado primeiro. Concluídos, arquivados e cancelados ficam de fora. Só leitura — quem grava é `confirmarClassificacao`.
 */
export type ProjetoParaClassificar = { projetoId: string; codigo: string; nome: string; aprovado: boolean; pendentes: number };

const SEM_CLASSIFICACAO = { tarefaDicionarioId: null, tipoEap: { in: ["atv" as const, "mrc" as const] }, filhas: { none: {} } };

export async function projetosParaClassificar(): Promise<ProjetoParaClassificar[]> {
  const grupos = await prisma.eapTarefa.groupBy({
    by: ["projetoId"],
    where: { ...SEM_CLASSIFICACAO, projeto: { situacao: "em_andamento" } },
    _count: { _all: true },
  });
  if (grupos.length === 0) return [];
  const projetos = await prisma.projeto.findMany({
    where: { id: { in: grupos.map((g) => g.projetoId) } },
    select: { id: true, codigo: true, nome: true, cronograma: { select: { aprovado: true } } },
  });
  const pendentes = new Map(grupos.map((g) => [g.projetoId, g._count._all]));
  return projetos
    .map((p) => ({ projetoId: p.id, codigo: p.codigo, nome: p.nome, aprovado: p.cronograma?.aprovado ?? false, pendentes: pendentes.get(p.id) ?? 0 }))
    .sort((a, b) => Number(b.aprovado) - Number(a.aprovado) || a.codigo.localeCompare(b.codigo));
}

export type LinhaParaClassificar = {
  linhaId: string;
  nome: string;
  disciplina: string | null;
  disciplinaCatalogoId: string | null;
  fase: string | null;
  sugestao: { codigo: string; como: ComoSugeriu };
  /** Nome que a linha passa a ter com a sugestão (nulo = GEN, mantém o nome). */
  nomePadrao: string | null;
};

export async function linhasParaClassificar(projetoId: string): Promise<{
  projeto: { id: string; codigo: string; nome: string; situacao: string } | null;
  linhas: LinhaParaClassificar[];
}> {
  const projeto = await prisma.projeto.findUnique({ where: { id: projetoId }, select: { id: true, codigo: true, nome: true, situacao: true } });
  if (!projeto) return { projeto: null, linhas: [] };
  const [arvore, disciplinas, opcoes, memoria] = await Promise.all([
    prisma.eapTarefa.findMany({
      where: { projetoId },
      orderBy: { ordem: "asc" },
      select: {
        id: true,
        parentId: true,
        nome: true,
        tipoEap: true,
        disciplinaId: true,
        etapaId: true,
        tarefaDicionarioId: true,
        etapa: { select: { sigla: true } },
        _count: { select: { filhas: true } },
      },
    }),
    prisma.disciplina.findMany({ where: { projetoId }, select: { id: true, disciplinaId: true, disciplinaTextoLegado: true } }),
    opcoesDoDicionario(),
    lerMemoria(),
  ]);
  const catalogo = catalogoEfetivoDasLinhas(arvore, new Map(disciplinas.map((d) => [d.id, d.disciplinaId])));
  const nomeDisciplina = new Map(disciplinas.map((d) => [d.id, d.disciplinaTextoLegado]));
  const porId = new Map(arvore.map((l) => [l.id, l]));
  const herdado = <K extends "disciplinaId" | "etapaId">(id: string, k: K) => {
    let atual = porId.get(id);
    const vistos = new Set<string>();
    while (atual && !vistos.has(atual.id)) {
      if (atual[k]) return atual;
      vistos.add(atual.id);
      atual = atual.parentId ? porId.get(atual.parentId) : undefined;
    }
    return null;
  };
  const itens = opcoes.map((o) => ({ codigo: o.codigo, nome: o.nome, disciplinaCatalogoId: o.disciplinaCatalogoId, ativo: o.ativo }));
  const nomePorCodigo = new Map(opcoes.map((o) => [o.codigo, o.nome]));

  const linhas = arvore
    .filter((l) => l.tarefaDicionarioId === null && linhaCarregaCodigo({ tipoEap: l.tipoEap, ehResumo: l._count.filhas > 0 }))
    .map((l): LinhaParaClassificar => {
      const disciplinaCatalogoId = catalogo.get(l.id) ?? null;
      const sugestao = sugerirItem({ nome: l.nome, disciplinaCatalogoId, tipoEap: l.tipoEap }, itens, memoria);
      const comDisciplina = herdado(l.id, "disciplinaId");
      const comFase = herdado(l.id, "etapaId");
      return {
        linhaId: l.id,
        nome: l.nome,
        disciplina: comDisciplina?.disciplinaId ? (nomeDisciplina.get(comDisciplina.disciplinaId) ?? null) : null,
        disciplinaCatalogoId,
        fase: comFase?.etapa?.sigla ?? null,
        sugestao,
        nomePadrao: sugestao.codigo === CODIGO_GEN ? null : (nomePorCodigo.get(sugestao.codigo) ?? null),
      };
    });
  return { projeto, linhas };
}
