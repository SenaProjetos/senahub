import "server-only";

import { prisma } from "@/lib/prisma";
import type { CriterioSelecao } from "@/modules/coordenacao/conflitos/arvore-selecao";
import { ehSituacao, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

/** Leitura dos testes de conflito. O acesso ao projeto é conferido por quem chama (página ou action). */

export type ModeloDaExecucao = { serie: string; uploadId: string };

export type TesteView = {
  id: string;
  nome: string;
  selecaoA: CriterioSelecao[];
  selecaoB: CriterioSelecao[];
  toleranciaMm: number;
  refinarPorMalha: boolean;
  versao: number;
  modelosExecucao: ModeloDaExecucao[] | null;
  ultimaExecucaoEm: string | null;
  contagem: Record<Situacao, number> & { total: number };
};

export type ConflitoTesteView = {
  id: string;
  numero: number;
  guidA: string;
  guidB: string;
  situacao: Situacao;
  grupoId: string | null;
  disciplinaId: string | null;
  comentario: string | null;
  uploadIdA: string;
  uploadIdB: string;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
  pavimento: string | null;
  profundidade: number;
  soPelaCaixa: boolean;
  encontradoEm: string;
  resolvidoEm: string | null;
  situacaoPorNome: string | null;
  situacaoEm: string | null;
};

export type GrupoConflitoView = { id: string; nome: string; comentario: string | null };

export type ConjuntoView = { id: string; nome: string; criterios: CriterioSelecao[] };

function contagemVazia(): TesteView["contagem"] {
  return { novo: 0, ativo: 0, revisado: 0, aprovado: 0, resolvido: 0, total: 0 };
}

export async function testesDoProjeto(projetoId: string): Promise<TesteView[]> {
  const testes = await prisma.testeConflito.findMany({
    where: { projetoId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      nome: true,
      selecaoA: true,
      selecaoB: true,
      toleranciaMm: true,
      refinarPorMalha: true,
      versao: true,
      modelosExecucao: true,
      ultimaExecucaoEm: true,
    },
  });
  const grupos =
    testes.length === 0
      ? []
      : await prisma.conflitoTeste.groupBy({
          by: ["testeId", "situacao"],
          where: { testeId: { in: testes.map((t) => t.id) } },
          _count: { _all: true },
        });
  return testes.map((t) => {
    const contagem = contagemVazia();
    for (const g of grupos) {
      if (g.testeId !== t.id) continue;
      // Situação que não se conhece conta como a lista a mostra (Novo), para o cartão e a tabela baterem.
      const s = ehSituacao(g.situacao) ? g.situacao : SITUACOES[0];
      contagem[s] += g._count._all;
      contagem.total += g._count._all;
    }
    return {
      id: t.id,
      nome: t.nome,
      selecaoA: t.selecaoA as CriterioSelecao[],
      selecaoB: t.selecaoB as CriterioSelecao[],
      toleranciaMm: t.toleranciaMm,
      refinarPorMalha: t.refinarPorMalha,
      versao: t.versao,
      modelosExecucao: (t.modelosExecucao as ModeloDaExecucao[] | null) ?? null,
      ultimaExecucaoEm: t.ultimaExecucaoEm?.toISOString() ?? null,
      contagem,
    };
  });
}

export async function testeDoProjeto(testeId: string): Promise<TesteView | null> {
  const t = await prisma.testeConflito.findUnique({ where: { id: testeId }, select: { projetoId: true } });
  if (!t) return null;
  return (await testesDoProjeto(t.projetoId)).find((x) => x.id === testeId) ?? null;
}

export async function conflitosDoTeste(
  testeId: string,
): Promise<{ conflitos: ConflitoTesteView[]; grupos: GrupoConflitoView[] }> {
  const linhas = await prisma.conflitoTeste.findMany({ where: { testeId }, orderBy: { numero: "asc" } });
  const grupos = await prisma.grupoConflito.findMany({
    where: { testeId },
    orderBy: { createdAt: "asc" },
    select: { id: true, nome: true, comentario: true },
  });
  const pessoas = [...new Set(linhas.map((l) => l.situacaoPorId).filter((x): x is string => !!x))];
  const nomes = new Map(
    (pessoas.length > 0
      ? await prisma.user.findMany({ where: { id: { in: pessoas } }, select: { id: true, name: true } })
      : []
    ).map((u) => [u.id, u.name] as const),
  );
  return {
    grupos,
    conflitos: linhas.map((l) => ({
      id: l.id,
      numero: l.numero,
      guidA: l.guidA,
      guidB: l.guidB,
      situacao: ehSituacao(l.situacao) ? l.situacao : SITUACOES[0],
      grupoId: l.grupoId,
      disciplinaId: l.disciplinaId,
      comentario: l.comentario,
      uploadIdA: l.uploadIdA,
      uploadIdB: l.uploadIdB,
      nomeA: l.nomeA,
      nomeB: l.nomeB,
      classeA: l.classeA,
      classeB: l.classeB,
      pavimento: l.pavimento,
      profundidade: l.profundidade,
      soPelaCaixa: l.soPelaCaixa,
      encontradoEm: l.encontradoEm.toISOString(),
      resolvidoEm: l.resolvidoEm?.toISOString() ?? null,
      situacaoPorNome: l.situacaoPorId ? (nomes.get(l.situacaoPorId) ?? null) : null,
      situacaoEm: l.situacaoEm?.toISOString() ?? null,
    })),
  };
}

export async function conjuntosDoProjeto(projetoId: string): Promise<ConjuntoView[]> {
  const linhas = await prisma.conjuntoSelecaoCoordenacao.findMany({
    where: { projetoId },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, criterios: true },
  });
  return linhas.map((c) => ({ id: c.id, nome: c.nome, criterios: c.criterios as CriterioSelecao[] }));
}

/** Disciplinas do projeto para o "Responsável" de um conflito. */
export async function disciplinasParaResponsavel(projetoId: string): Promise<{ id: string; nome: string }[]> {
  const linhas = await prisma.disciplina.findMany({
    where: { projetoId },
    orderBy: { disciplinaTextoLegado: "asc" },
    select: { id: true, disciplinaTextoLegado: true },
  });
  return linhas.map((d) => ({ id: d.id, nome: d.disciplinaTextoLegado }));
}
