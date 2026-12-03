import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO, rotuloDaAtividade } from "@/modules/planejamento/anotacao";

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * Grava uma entrada do diário da COORDENAÇÃO (sem disciplina). Com `eapTarefaId` (o "Registrar no diário" da anotação da
 * EAP), a linha tem de ser do mesmo projeto e a entrada guarda a foto do rótulo (`ATV-01842 · Nome`), que sobrevive à linha
 * apagada (FK `SetNull`). A permissão fica na action.
 */
export async function gravarEntradaCoordenacao(
  p: { projetoId: string; autorId: string; data: string; texto: string; eapTarefaId?: string },
  db: Db = prisma,
): Promise<{ id: string }> {
  let atividade: { eapTarefaId: string; eapTarefaRotulo: string } | null = null;
  if (p.eapTarefaId) {
    const linha = await db.eapTarefa.findUnique({ where: { id: p.eapTarefaId }, select: { projetoId: true, idCorporativo: true, nome: true } });
    if (!linha || linha.projetoId !== p.projetoId) throw new ActionError(MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO);
    atividade = { eapTarefaId: p.eapTarefaId, eapTarefaRotulo: rotuloDaAtividade(linha) };
  }
  return db.diarioEntrada.create({
    data: {
      projetoId: p.projetoId,
      disciplinaId: null,
      autorId: p.autorId,
      data: new Date(`${p.data}T00:00:00.000Z`),
      texto: p.texto,
      ...atividade,
    },
    select: { id: true },
  });
}
