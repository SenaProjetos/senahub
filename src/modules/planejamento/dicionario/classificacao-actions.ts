"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction, ActionError } from "@/lib/with-action";
import { MOTIVO_SO_CONTA_PRINCIPAL, ehContaPrincipal } from "@/lib/conta-principal";
import { aposMudarEap } from "@/modules/planejamento/pos-eap";
import { confirmarClassificacao } from "./classificacao-service";

const confirmarSchema = z.object({
  projetoId: z.string().min(1),
  itens: z
    .array(z.object({ linhaId: z.string().min(1), codigo: z.string().min(1).max(20) }))
    .min(1, "Marque ao menos uma linha.")
    .max(500, "No máximo 500 linhas por vez."),
});

/** Classificação assistida (R18): só conta principal confirma. */
export const confirmarClassificacaoDicionario = defineAction(
  {
    modulo: "planejamento",
    interno: true,
    acao: "confirmar-classificacao-dicionario",
    entidade: "Projeto",
    schema: confirmarSchema,
    entidadeId: (_d, i) => i.projetoId,
  },
  async (input, ctx) => {
    if (!ehContaPrincipal(ctx.user)) throw new ActionError(MOTIVO_SO_CONTA_PRINCIPAL);
    const r = await confirmarClassificacao(input);
    if (r.gravadas > 0) await aposMudarEap(input.projetoId, ctx.user.id);
    revalidatePath("/configuracoes/dicionario-tarefas/classificar");
    revalidatePath(`/planejamento/${input.projetoId}`);
    return r;
  },
);
