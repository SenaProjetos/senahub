"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { anotacaoSchema } from "./anotacao-schema";
import { salvarAnotacaoNoBanco } from "./anotacao-service";
import { projetoDaLinha } from "./desfazer/passo";
import { noEscopoDoProjeto } from "./escopo";

/**
 * Anotação da linha da EAP. Quem edita a EAP (`planejamento:gerir`, a permissão que abre o painel da linha), no projeto do
 * seu escopo. Acompanhamento: nada de trava do plano, reagendamento ou passo de desfazer (`anotacao-service.ts`).
 */
export const salvarAnotacaoEap = defineAction(
  {
    modulo: "planejamento",
    recurso: "planejamento",
    permissao: "gerir",
    acao: "salvar-anotacao-eap",
    entidade: "EapTarefa",
    schema: z.object({ id: z.string().min(1), texto: anotacaoSchema, anotacaoLida: z.string().nullable() }),
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { anotacao: true } }),
  },
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.id), async (i) => {
    const r = await salvarAnotacaoNoBanco(i);
    revalidatePath(`/planejamento/${r.projetoId}`);
    revalidatePath(`/projetos/${r.projetoId}/eap`);
    return { anotacao: r.anotacao };
  }),
);
