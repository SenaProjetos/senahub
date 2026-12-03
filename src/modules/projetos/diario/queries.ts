import "server-only";
import { prisma } from "@/lib/prisma";
import { podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import { podeEscreverNaCoordenacao, podeEscreverNoDiario, podeGerirEntrada } from "./acesso";
import { coordenoOProjeto } from "@/modules/projetos/coordenacao-queries";
import type { SessionUser } from "@/lib/session";
import { resumoDaAnotacao } from "@/modules/planejamento/anotacao";

export type EntradaDiario = {
  id: string;
  disciplinaId: string;
  data: string; // ISO YYYY-MM-DD
  texto: string;
  autorId: string;
  autorNome: string;
  autorImage: string | null;
  editado: boolean;
  criadoEm: string;
  podeGerir: boolean;
};

export type DiarioDisciplina = {
  disciplinaId: string;
  disciplinaNome: string;
  podeEscrever: boolean;
  entradas: EntradaDiario[];
};

/**
 * Diário do projeto agrupado por disciplina, na ótica de um usuário interno.
 * A visibilidade do projeto já é garantida pelo caller (aba dentro do projeto);
 * aqui montamos as flags finas: quem pode escrever em cada disciplina e quem
 * pode editar/excluir cada entrada.
 */
export async function diarioDoProjeto(user: SessionUser, projetoId: string): Promise<DiarioDisciplina[]> {
  const disciplinas = await prisma.disciplina.findMany({
    where: { projetoId },
    orderBy: { ordem: "asc" },
    select: {
      id: true,
      disciplinaTextoLegado: true,
      responsaveis: { select: { userId: true } },
      diarioEntradas: {
        orderBy: [{ data: "desc" }, { createdAt: "desc" }],
        select: {
          id: true,
          disciplinaId: true,
          data: true,
          texto: true,
          autorId: true,
          createdAt: true,
          updatedAt: true,
          autor: { select: { name: true, image: true } },
        },
      },
    },
  });

  const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
  return disciplinas.map((d) => {
    const ehResp = d.responsaveis.some((r) => r.userId === user.id);
    return {
      disciplinaId: d.id,
      disciplinaNome: d.disciplinaTextoLegado,
      podeEscrever: podeEscreverNoDiario({ atuaEmDisciplinaAlheia, ehResponsavelDaDisciplina: ehResp }),
      entradas: d.diarioEntradas.map((e) => ({
        id: e.id,
        disciplinaId: d.id,
        data: e.data.toISOString().slice(0, 10),
        texto: e.texto,
        autorId: e.autorId,
        autorNome: e.autor.name,
        autorImage: e.autor.image,
        editado: e.updatedAt.getTime() - e.createdAt.getTime() > 1000,
        criadoEm: e.createdAt.toISOString(),
        podeGerir: podeGerirEntrada({ userId: user.id, atuaEmDisciplinaAlheia, autorId: e.autorId }),
      })),
    };
  });
}

export type EntradaCoordenacao = Omit<EntradaDiario, "disciplinaId"> & {
  /** Registrada da anotação de uma linha da EAP: o rótulo (foto) e o id (nulo = a linha foi apagada). Nulo = entrada comum. */
  atividade: { id: string | null; rotulo: string } | null;
};

export type DiarioCoordenacao = {
  podeEscrever: boolean;
  entradas: EntradaCoordenacao[];
};

/** Coordenador DESTE projeto: perfil de acesso Coordenador que enxerga o projeto (`coordenacao.ts`). */
export async function ehCoordenadorDoProjeto(user: SessionUser, projetoId: string): Promise<boolean> {
  return coordenoOProjeto(user, projetoId);
}

/**
 * Diário da coordenação: entradas SEM disciplina (decisões e análises que valem para o projeto
 * inteiro). Visibilidade do projeto garantida pelo caller, como em `diarioDoProjeto`.
 */
export async function diarioCoordenacao(user: SessionUser, projetoId: string): Promise<DiarioCoordenacao> {
  const [entradas, atuaEmDisciplinaAlheia, coordenador] = await Promise.all([
    prisma.diarioEntrada.findMany({
      where: { projetoId, disciplinaId: null },
      orderBy: [{ data: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        data: true,
        texto: true,
        autorId: true,
        createdAt: true,
        updatedAt: true,
        eapTarefaId: true,
        eapTarefaRotulo: true,
        autor: { select: { name: true, image: true } },
      },
    }),
    podeAtuarEmDisciplinaAlheia(user),
    ehCoordenadorDoProjeto(user, projetoId),
  ]);
  return {
    podeEscrever: podeEscreverNaCoordenacao({ atuaEmDisciplinaAlheia, ehCoordenadorDoProjeto: coordenador }),
    entradas: entradas.map((e) => ({
      id: e.id,
      data: e.data.toISOString().slice(0, 10),
      texto: e.texto,
      autorId: e.autorId,
      autorNome: e.autor.name,
      autorImage: e.autor.image,
      editado: e.updatedAt.getTime() - e.createdAt.getTime() > 1000,
      criadoEm: e.createdAt.toISOString(),
      podeGerir: podeGerirEntrada({ userId: user.id, atuaEmDisciplinaAlheia, autorId: e.autorId }),
      atividade: e.eapTarefaRotulo ? { id: e.eapTarefaId, rotulo: e.eapTarefaRotulo } : null,
    })),
  };
}

export type EntradaDaLinha = { id: string; data: string; autorNome: string; resumo: string };

/** Entradas do diário registradas de uma linha da EAP (painel da linha), mais recentes primeiro. */
export async function entradasDaLinha(eapTarefaId: string, n = 5): Promise<EntradaDaLinha[]> {
  const entradas = await prisma.diarioEntrada.findMany({
    where: { eapTarefaId },
    orderBy: [{ data: "desc" }, { createdAt: "desc" }],
    take: n,
    select: { id: true, data: true, texto: true, autor: { select: { name: true } } },
  });
  return entradas.map((e) => ({
    id: e.id,
    data: e.data.toISOString().slice(0, 10),
    autorNome: e.autor.name,
    resumo: resumoDaAnotacao(e.texto, 160),
  }));
}

export type UltimaEntradaDiario = {
  id: string;
  data: string; // ISO YYYY-MM-DD
  texto: string;
  autorNome: string;
  autorImage: string | null;
  criadoEm: string;
  editado: boolean;
};

/** Últimas N entradas de UMA disciplina (mais recente primeiro) — para o atalho fora do painel. */
export async function ultimasEntradasDisciplina(disciplinaId: string, n = 5): Promise<UltimaEntradaDiario[]> {
  const entradas = await prisma.diarioEntrada.findMany({
    where: { disciplinaId },
    orderBy: [{ data: "desc" }, { createdAt: "desc" }],
    take: n,
    select: { id: true, data: true, texto: true, createdAt: true, updatedAt: true, autor: { select: { name: true, image: true } } },
  });
  return entradas.map((e) => ({
    id: e.id,
    data: e.data.toISOString().slice(0, 10),
    texto: e.texto,
    autorNome: e.autor.name,
    autorImage: e.autor.image,
    criadoEm: e.createdAt.toISOString(),
    editado: e.updatedAt.getTime() - e.createdAt.getTime() > 1000,
  }));
}

export type DisciplinaEscrevivel = { id: string; nome: string };

/**
 * Disciplinas do projeto em que o usuário PODE escrever no diário: quem atua em
 * disciplina alheia vê todas (mesma regra de `podeEscreverNoDiario`); demais só as que
 * são responsáveis. Base do atalho no ponto — projeto sem nenhuma disciplina
 * elegível devolve lista vazia (o caller esconde o atalho).
 */
export async function disciplinasEscreviveisNoProjeto(user: SessionUser, projetoId: string): Promise<DisciplinaEscrevivel[]> {
  const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
  const disciplinas = await prisma.disciplina.findMany({
    where: {
      projetoId,
      ...(atuaEmDisciplinaAlheia ? {} : { responsaveis: { some: { userId: user.id } } }),
    },
    orderBy: { ordem: "asc" },
    select: { id: true, disciplinaTextoLegado: true },
  });
  // Volta a se chamar `nome` na fronteira da UI: `DisciplinaEscrevivel` é tipo de tela.
  // A F1.19c renomeou a coluna no schema, não o rótulo exibido.
  return disciplinas.map((d) => ({ id: d.id, nome: d.disciplinaTextoLegado }));
}
