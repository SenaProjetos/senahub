import "server-only";

import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { herdarResponsaveisNoProjeto } from "@/modules/planejamento/recursos-service";
import { ID_GEN, MOTIVO_LINHA_SEM_CODIGO, linhaCarregaCodigo } from "./regras";

/**
 * Escolher a tarefa do dicionário de uma linha da EAP (spec §5.4). É CLASSIFICAÇÃO, não plano: vale no cronograma aprovado
 * sem abrir revisão nem criar linha de base (nunca `exigirPlanoEditavel`). A escrita é condicionada ao item lido pela tela
 * (`lidoId`): se outra pessoa (ou a classificação assistida) trocou antes, recusa em vez de sobrescrever.
 */
export const MOTIVO_LINHA_MUDOU = "A tarefa do dicionário desta linha mudou enquanto você escolhia. Recarregue e tente de novo.";
export const MOTIVO_ITEM_INATIVO = "Esta tarefa do dicionário está desativada.";
export { MOTIVO_LINHA_SEM_CODIGO };

export async function definirTarefaDaLinha(
  p: { linhaId: string; itemId: string; lidoId: string | null },
): Promise<{ projetoId: string }> {
  const linha = await prisma.eapTarefa.findUnique({
    where: { id: p.linhaId },
    select: { projetoId: true, tipoEap: true, tarefaDicionarioId: true, _count: { select: { filhas: true } } },
  });
  if (!linha) throw new ActionError("Tarefa não encontrada.");
  if (!linhaCarregaCodigo({ tipoEap: linha.tipoEap, ehResumo: linha._count.filhas > 0 })) throw new ActionError(MOTIVO_LINHA_SEM_CODIGO);
  const item = await prisma.tarefaDicionario.findUnique({
    where: { id: p.itemId },
    select: { id: true, nome: true, ativo: true, disciplinaCatalogoId: true },
  });
  if (!item) throw new ActionError("Tarefa do dicionário não encontrada.");
  if (!item.ativo && item.id !== linha.tarefaDicionarioId) throw new ActionError(MOTIVO_ITEM_INATIVO);

  // Disciplina: só preenche quando a linha não tem nenhuma (própria nem herdada) e o projeto tem UMA disciplina desse catálogo.
  // E só no RASCUNHO: disciplina é campo do plano — no aprovado (mesmo com revisão aberta) a escolha do item é só
  // classificação e não mexe no plano; a disciplina se define pelo painel, com a trava de sempre.
  let disciplinaNova: string | null = null;
  const cronograma = await prisma.cronogramaProjeto.findUnique({ where: { projetoId: linha.projetoId }, select: { aprovado: true } });
  if (item.id !== ID_GEN && item.disciplinaCatalogoId && !cronograma?.aprovado) {
    const arvore = await prisma.eapTarefa.findMany({
      where: { projetoId: linha.projetoId },
      select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
    });
    const disciplinas = await prisma.disciplina.findMany({ where: { projetoId: linha.projetoId }, select: { id: true, disciplinaId: true } });
    const doCatalogo = disciplinas.filter((d) => d.disciplinaId === item.disciplinaCatalogoId);
    // Nem a linha nem um agrupamento acima tem disciplina (legada conta como "tem": nunca muda disciplina preenchida).
    if (!temDisciplinaAcima(arvore, p.linhaId) && doCatalogo.length === 1) disciplinaNova = doCatalogo[0].id;
  }

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.eapTarefa.updateMany({
      where: { id: p.linhaId, tarefaDicionarioId: p.lidoId },
      data: { tarefaDicionarioId: item.id, ...(item.id !== ID_GEN ? { nome: item.nome } : {}) },
    });
    if (count !== 1) throw new ActionError(MOTIVO_LINHA_MUDOU);
    if (disciplinaNova) {
      const d = await tx.eapTarefa.updateMany({ where: { id: p.linhaId, disciplinaId: null }, data: { disciplinaId: disciplinaNova } });
      if (d.count === 0) disciplinaNova = null;
    }
  });
  // Como em toda troca de disciplina da linha: o responsável da disciplina desce para ela (D22).
  if (disciplinaNova) await herdarResponsaveisNoProjeto(prisma, linha.projetoId, [p.linhaId]);
  return { projetoId: linha.projetoId };
}

function temDisciplinaAcima(arvore: readonly { id: string; parentId: string | null; disciplinaId: string | null }[], id: string): boolean {
  const porId = new Map(arvore.map((l) => [l.id, l]));
  const vistos = new Set<string>();
  let atual = porId.get(id);
  while (atual && !vistos.has(atual.id)) {
    if (atual.disciplinaId) return true;
    vistos.add(atual.id);
    atual = atual.parentId ? porId.get(atual.parentId) : undefined;
  }
  return false;
}
