import "server-only";

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import { notificarMuitos } from "@/lib/notificar";
import { idsDasContasPrincipais } from "@/lib/conta-principal-queries";
import { ID_GEN, nomeDoItem } from "./regras";
import { criarItemNoTx } from "./service";
import type { NovoItem } from "./schemas";

/**
 * Pedido de item novo do dicionário (R17): quem monta a EAP pede; uma conta principal atende (cria o item e, se a linha de
 * origem ainda está em GEN, aplica nela) ou recusa com resposta. O status só sai de `aberta` por `updateMany` condicionado —
 * duas decisões ao mesmo tempo: uma vence, a outra recebe `MOTIVO_SOLICITACAO_DECIDIDA`.
 */
export const MOTIVO_SOLICITACAO_DECIDIDA = "Este pedido já foi respondido por outra pessoa.";

type Enviar = typeof notificarMuitos;

/** O aviso vai DEPOIS da gravação: falhar ao avisar não pode virar erro de uma decisão que já foi gravada. */
async function avisar(enviar: Enviar, ...args: Parameters<Enviar>): Promise<void> {
  try {
    await enviar(...args);
  } catch (e) {
    console.error("[dicionario] aviso:", e);
  }
}
const TELA = "/configuracoes/dicionario-tarefas?aba=solicitacoes";

export async function solicitarItem(
  i: { nomeSugerido: string; disciplinaCatalogoId: string | null; observacao: string | null; projetoId: string | null; eapTarefaId: string | null },
  autorId: string,
  enviar: Enviar = notificarMuitos,
): Promise<{ id: string }> {
  const s = await prisma.solicitacaoTarefaDicionario.create({
    data: {
      solicitanteId: autorId,
      nomeSugerido: i.nomeSugerido,
      disciplinaCatalogoId: i.disciplinaCatalogoId,
      observacao: i.observacao,
      projetoId: i.projetoId,
      eapTarefaId: i.eapTarefaId,
    },
    select: { id: true },
  });
  const destino = (await idsDasContasPrincipais()).filter((id) => id !== autorId);
  if (destino.length > 0) {
    await avisar(
      enviar,
      destino,
      { titulo: "Pedido de tarefa no dicionário", corpo: `Pediram a tarefa “${i.nomeSugerido}”.`, href: TELA, tag: `dicionario-pedido-${s.id}` },
      { categoria: "dicionario_tarefa" },
    );
  }
  return s;
}

export async function atenderSolicitacao(
  i: { solicitacaoId: string; item: NovoItem },
  autorId: string,
  enviar: Enviar = notificarMuitos,
): Promise<{ itemId: string; aplicadaNaLinha: boolean; projetoId: string | null }> {
  const r = await prisma.$transaction(async (tx) => {
    const pedido = await tx.solicitacaoTarefaDicionario.findUnique({
      where: { id: i.solicitacaoId },
      select: { status: true, solicitanteId: true, eapTarefaId: true, projetoId: true },
    });
    if (!pedido) throw new ActionError("Pedido não encontrado.");
    const { count } = await tx.solicitacaoTarefaDicionario.updateMany({
      where: { id: i.solicitacaoId, status: "aberta" },
      data: { status: "atendida", decididoPorId: autorId, decididoEm: new Date() },
    });
    if (count !== 1) throw new ActionError(MOTIVO_SOLICITACAO_DECIDIDA);
    const item = await criarItemNoTx(tx, i.item, autorId).catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new ActionError(`Já existe uma tarefa com o código ${i.item.codigo}.`);
      throw e;
    });
    await tx.solicitacaoTarefaDicionario.update({ where: { id: i.solicitacaoId }, data: { itemId: item.id } });
    let aplicadaNaLinha = false;
    if (pedido.eapTarefaId) {
      const w = await tx.eapTarefa.updateMany({
        where: { id: pedido.eapTarefaId, tarefaDicionarioId: ID_GEN, tipoEap: { in: ["atv", "mrc"] }, filhas: { none: {} } },
        data: { tarefaDicionarioId: item.id, nome: nomeDoItem(i.item.nome) },
      });
      aplicadaNaLinha = w.count === 1;
    }
    return { itemId: item.id, aplicadaNaLinha, projetoId: pedido.projetoId, solicitanteId: pedido.solicitanteId, codigo: item.codigo };
  });
  if (r.solicitanteId !== autorId) {
    await avisar(
      enviar,
      [r.solicitanteId],
      {
        titulo: "Seu pedido no dicionário foi atendido",
        corpo: `A tarefa ${r.codigo} “${nomeDoItem(i.item.nome)}” foi criada${r.aplicadaNaLinha ? " e aplicada na linha do pedido" : ""}.`,
        href: r.projetoId ? `/planejamento/${r.projetoId}` : "/configuracoes/dicionario-tarefas",
      },
      { categoria: "dicionario_tarefa" },
    );
  }
  return { itemId: r.itemId, aplicadaNaLinha: r.aplicadaNaLinha, projetoId: r.projetoId };
}

export async function recusarSolicitacao(
  i: { solicitacaoId: string; resposta: string },
  autorId: string,
  enviar: Enviar = notificarMuitos,
): Promise<void> {
  const resposta = i.resposta.trim();
  if (resposta.length < 3) throw new ActionError("Escreva a resposta para quem pediu.");
  const pedido = await prisma.solicitacaoTarefaDicionario.findUnique({
    where: { id: i.solicitacaoId },
    select: { solicitanteId: true, nomeSugerido: true },
  });
  if (!pedido) throw new ActionError("Pedido não encontrado.");
  const { count } = await prisma.solicitacaoTarefaDicionario.updateMany({
    where: { id: i.solicitacaoId, status: "aberta" },
    data: { status: "recusada", resposta, decididoPorId: autorId, decididoEm: new Date() },
  });
  if (count !== 1) throw new ActionError(MOTIVO_SOLICITACAO_DECIDIDA);
  if (pedido.solicitanteId !== autorId) {
    await avisar(
      enviar,
      [pedido.solicitanteId],
      { titulo: "Seu pedido no dicionário foi recusado", corpo: `“${pedido.nomeSugerido}”: ${resposta}`, href: "/configuracoes/dicionario-tarefas" },
      { categoria: "dicionario_tarefa" },
    );
  }
}
