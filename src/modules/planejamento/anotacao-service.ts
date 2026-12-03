import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { MOTIVO_ANOTACAO_MUDOU, normalizarAnotacao } from "./anotacao";

type Db = Prisma.TransactionClient | typeof prisma;

/**
 * O ESCRITOR ÚNICO de `EapTarefa.anotacao`. É acompanhamento: livre no aprovado e na revisão, não reagenda, não marca a
 * revisão, não guarda passo de desfazer. A trava é pelo CONTEÚDO que a tela leu (`anotacaoLida`), nunca pelo `updatedAt`,
 * que o reagendamento regrava: um `updateMany` condicionado ao texto lido; zero linhas = sumiu ou outra pessoa gravou antes.
 * Quem chama confere a permissão e o escopo.
 */
export async function salvarAnotacaoNoBanco(
  p: { id: string; texto: string; anotacaoLida: string | null },
  db: Db = prisma,
): Promise<{ projetoId: string; anotacao: string | null }> {
  const lida = normalizarAnotacao(p.anotacaoLida);
  const nova = normalizarAnotacao(p.texto);
  if (nova !== lida) {
    const r = await db.eapTarefa.updateMany({ where: { id: p.id, anotacao: lida }, data: { anotacao: nova } });
    if (r.count === 1) {
      const { projetoId } = await db.eapTarefa.findUniqueOrThrow({ where: { id: p.id }, select: { projetoId: true } });
      return { projetoId, anotacao: nova };
    }
  }
  const atual = await db.eapTarefa.findUnique({ where: { id: p.id }, select: { projetoId: true, anotacao: true } });
  if (!atual) throw new ActionError("Linha não encontrada.");
  if (atual.anotacao !== nova) throw new ActionError(MOTIVO_ANOTACAO_MUDOU);
  return { projetoId: atual.projetoId, anotacao: nova };
}
