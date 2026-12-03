"use server";

import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { criarEntradaCoordenacaoSchema, criarEntradaDiarioSchema, editarEntradaDiarioSchema } from "./schemas";
import { MOTIVO_SO_COORDENACAO, podeEscreverNaCoordenacao, podeEscreverNoDiario, podeGerirEntrada } from "./acesso";
import { ehCoordenadorDoProjeto, entradasDaLinha, ultimasEntradasDisciplina } from "./queries";
import { gravarEntradaCoordenacao } from "./service";
import { escopoProjeto } from "@/modules/projetos/queries";

import { podeAtuarEmDisciplinaAlheia } from "@/lib/permissions";
import { z } from "zod";

// Gate grosso = acesso ao projeto (projetos:ver); o gate fino (responsável da
// disciplina / autor da entrada) é verificado dentro de cada handler.
const base = { modulo: "projetos", recurso: "projetos", permissao: "ver", entidade: "DiarioEntrada" } as const;

export const criarEntradaDiario = defineAction(
  { ...base, acao: "criar-entrada-diario", schema: criarEntradaDiarioSchema, entidadeId: (d) => (d as { projetoId: string }).projetoId },
  async (i, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: i.disciplinaId },
      select: { projetoId: true, responsaveis: { select: { userId: true } } },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    const ehResp = disciplina.responsaveis.some((r) => r.userId === user.id);
    const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
    if (!podeEscreverNoDiario({ atuaEmDisciplinaAlheia, ehResponsavelDaDisciplina: ehResp })) {
      throw new ActionError("Só o responsável pela disciplina (ou quem coordena as disciplinas) pode escrever no diário.");
    }
    const entrada = await prisma.diarioEntrada.create({
      data: {
        projetoId: disciplina.projetoId,
        disciplinaId: i.disciplinaId,
        autorId: user.id,
        data: new Date(`${i.data}T00:00:00.000Z`),
        texto: i.texto,
      },
      select: { id: true },
    });
    revalidatePath(`/projetos/${disciplina.projetoId}/diario`);
    return { id: entrada.id, projetoId: disciplina.projetoId };
  },
);

/** Projeto visível para a pessoa (escopo de dados) — entrada de projeto fora dele "não existe". */
async function projetoNoEscopo(user: Parameters<typeof escopoProjeto>[0], projetoId: string): Promise<boolean> {
  const projeto = await prisma.projeto.findFirst({ where: { id: projetoId, AND: [escopoProjeto(user)] }, select: { id: true } });
  return !!projeto;
}

/** Entrada do diário da coordenação: sem disciplina, vale para o projeto inteiro. */
export const criarEntradaCoordenacao = defineAction(
  {
    ...base,
    // Mesmo par da página da aba (`projetos:diario`), não só `projetos:ver`.
    permissao: "diario",
    acao: "criar-entrada-coordenacao",
    interno: true,
    schema: criarEntradaCoordenacaoSchema,
    entidadeId: (d) => (d as { projetoId: string }).projetoId,
  },
  async (i, { user }) => {
    if (!(await projetoNoEscopo(user, i.projetoId))) throw new ActionError("Projeto não encontrado.");
    const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
    const coordenador = await ehCoordenadorDoProjeto(user, i.projetoId);
    if (!podeEscreverNaCoordenacao({ atuaEmDisciplinaAlheia, ehCoordenadorDoProjeto: coordenador })) {
      throw new ActionError(MOTIVO_SO_COORDENACAO);
    }
    const entrada = await gravarEntradaCoordenacao({ projetoId: i.projetoId, autorId: user.id, data: i.data, texto: i.texto, eapTarefaId: i.eapTarefaId });
    revalidatePath(`/projetos/${i.projetoId}/diario`);
    if (i.eapTarefaId) revalidatePath(`/planejamento/${i.projetoId}`);
    return { id: entrada.id, projetoId: i.projetoId };
  },
);

export const editarEntradaDiario = defineAction(
  { ...base, permissao: "diario", interno: true, acao: "editar-entrada-diario", schema: editarEntradaDiarioSchema, entidadeId: (d) => (d as { projetoId: string }).projetoId },
  async (i, { user }) => {
    const entrada = await prisma.diarioEntrada.findUnique({
      where: { id: i.id },
      select: { autorId: true, projetoId: true },
    });
    if (!entrada || !(await projetoNoEscopo(user, entrada.projetoId))) throw new ActionError("Entrada não encontrada.");
    const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
    if (!podeGerirEntrada({ userId: user.id, atuaEmDisciplinaAlheia, autorId: entrada.autorId })) {
      throw new ActionError("Só o autor (ou quem coordena as disciplinas) pode editar esta entrada.");
    }
    await prisma.diarioEntrada.update({ where: { id: i.id }, data: { texto: i.texto } });
    revalidatePath(`/projetos/${entrada.projetoId}/diario`);
    return { id: i.id, projetoId: entrada.projetoId };
  },
);

export const excluirEntradaDiario = defineAction(
  { ...base, permissao: "diario", interno: true, acao: "excluir-entrada-diario", schema: z.object({ id: z.string().min(1) }), entidadeId: (d) => (d as { projetoId: string }).projetoId },
  async (i, { user }) => {
    const entrada = await prisma.diarioEntrada.findUnique({
      where: { id: i.id },
      select: { autorId: true, projetoId: true },
    });
    if (!entrada || !(await projetoNoEscopo(user, entrada.projetoId))) throw new ActionError("Entrada não encontrada.");
    const atuaEmDisciplinaAlheia = await podeAtuarEmDisciplinaAlheia(user);
    if (!podeGerirEntrada({ userId: user.id, atuaEmDisciplinaAlheia, autorId: entrada.autorId })) {
      throw new ActionError("Só o autor (ou quem coordena as disciplinas) pode excluir esta entrada.");
    }
    await prisma.diarioEntrada.delete({ where: { id: i.id } });
    revalidatePath(`/projetos/${entrada.projetoId}/diario`);
    return { id: i.id, projetoId: entrada.projetoId };
  },
);

// ── Leitura para o atalho do diário (card disciplina + ponto) ───────────────

/**
 * Últimas 5 entradas de uma disciplina, para o modal do atalho (fora do painel).
 * `interno: true` = mesmo piso da página `/diario`: o diário é da equipe
 * interna, cliente NUNCA lê (escopoProjeto sozinho deixaria o cliente ver o
 * diário do próprio projeto, pois ele tem `projetos:ver`).
 */
export const buscarUltimasEntradasDiario = defineAction(
  { ...base, acao: "buscar-ultimas-entradas-diario", interno: true, schema: z.object({ disciplinaId: z.string().min(1) }), audit: false },
  async ({ disciplinaId }, { user }) => {
    const disciplina = await prisma.disciplina.findFirst({
      where: { id: disciplinaId, projeto: { AND: [escopoProjeto(user)] } },
      select: { id: true },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    return ultimasEntradasDisciplina(disciplinaId);
  },
);

/**
 * Entradas do diário ligadas a uma linha da EAP, para a lista "No diário" do painel da linha. Mesmo público da aba do diário
 * (`projetos:diario`, interno) e a linha num projeto do escopo da pessoa.
 */
export const entradasDoDiarioDaLinha = defineAction(
  { ...base, permissao: "diario", interno: true, audit: false, acao: "entradas-diario-linha", schema: z.object({ eapTarefaId: z.string().min(1) }) },
  async ({ eapTarefaId }, { user }) => {
    const linha = await prisma.eapTarefa.findFirst({
      where: { id: eapTarefaId, projeto: { AND: [escopoProjeto(user)] } },
      select: { id: true },
    });
    if (!linha) throw new ActionError("Linha não encontrada.");
    return entradasDaLinha(eapTarefaId);
  },
);
