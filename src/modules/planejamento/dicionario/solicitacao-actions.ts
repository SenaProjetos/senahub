"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { MOTIVO_SO_CONTA_PRINCIPAL, ehContaPrincipal } from "@/lib/conta-principal";
import { aposMudarEap } from "@/modules/planejamento/pos-eap";
import { noEscopoDoProjeto } from "@/modules/planejamento/escopo";
import { projetoDaLinha } from "@/modules/planejamento/desfazer/passo";
import { novoItemSchema } from "./schemas";
import { atenderSolicitacao, recusarSolicitacao, solicitarItem } from "./solicitacao-service";

const TELA = "/configuracoes/dicionario-tarefas";

const solicitarSchema = z.object({
  nomeSugerido: z.string().trim().min(3, "Nome com ao menos 3 letras.").max(150),
  disciplinaCatalogoId: z.string().min(1).nullable(),
  observacao: z.string().trim().max(500).nullable(),
  projetoId: z.string().min(1).nullable(),
  eapTarefaId: z.string().min(1).nullable(),
});
const atenderSchema = z.object({ solicitacaoId: z.string().min(1), item: novoItemSchema });
const recusarSchema = z.object({ solicitacaoId: z.string().min(1), resposta: z.string().trim().min(3, "Escreva a resposta.").max(500) });

/** Pedir item novo: quem monta a EAP (`planejamento:gerir`). */
export const solicitarItemDicionario = defineAction(
  {
    modulo: "planejamento",
    recurso: "planejamento",
    permissao: "gerir",
    acao: "solicitar-item-dicionario",
    entidade: "SolicitacaoTarefaDicionario",
    schema: solicitarSchema,
    entidadeId: (d) => (d as { id: string }).id,
  },
  // Escopo de dados: a linha (ou o projeto) do pedido tem de ser de um projeto que a pessoa enxerga; o projeto gravado é o da linha.
  noEscopoDoProjeto(async (i) => (i.eapTarefaId ? projetoDaLinha(i.eapTarefaId) : i.projetoId ?? Promise.reject(new Error("sem projeto"))),
    async (input, ctx) => {
      const projetoId = input.eapTarefaId ? await projetoDaLinha(input.eapTarefaId) : input.projetoId;
      const r = await solicitarItem({ ...input, projetoId, observacao: input.observacao || null }, ctx.user.id);
      revalidatePath(TELA);
      return r;
    },
  ),
);

/** Atender e recusar: só conta principal (R17). */
export const atenderSolicitacaoDicionario = defineAction(
  {
    modulo: "planejamento",
    interno: true,
    acao: "atender-solicitacao-dicionario",
    entidade: "SolicitacaoTarefaDicionario",
    schema: atenderSchema,
    entidadeId: (_d, i) => i.solicitacaoId,
    capturarAntes: async (i) => prisma.solicitacaoTarefaDicionario.findUnique({ where: { id: i.solicitacaoId } }),
  },
  async (input, ctx) => {
    if (!ehContaPrincipal(ctx.user)) throw new ActionError(MOTIVO_SO_CONTA_PRINCIPAL);
    const r = await atenderSolicitacao(input, ctx.user.id);
    if (r.aplicadaNaLinha && r.projetoId) await aposMudarEap(r.projetoId, ctx.user.id);
    revalidatePath(TELA);
    return r;
  },
);

export const recusarSolicitacaoDicionario = defineAction(
  {
    modulo: "planejamento",
    interno: true,
    acao: "recusar-solicitacao-dicionario",
    entidade: "SolicitacaoTarefaDicionario",
    schema: recusarSchema,
    entidadeId: (_d, i) => i.solicitacaoId,
    capturarAntes: async (i) => prisma.solicitacaoTarefaDicionario.findUnique({ where: { id: i.solicitacaoId } }),
  },
  async (input, ctx) => {
    if (!ehContaPrincipal(ctx.user)) throw new ActionError(MOTIVO_SO_CONTA_PRINCIPAL);
    await recusarSolicitacao(input, ctx.user.id);
    revalidatePath(TELA);
  },
);
