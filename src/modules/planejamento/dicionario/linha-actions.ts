"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { aposMudarEap } from "@/modules/planejamento/pos-eap";
import { noEscopoDoProjeto } from "@/modules/planejamento/escopo";
import { projetoDaLinha } from "@/modules/planejamento/desfazer/passo";
import { definirTarefaDaLinha } from "./escolha-service";

/** Escolher a tarefa do dicionário na linha da EAP: quem edita a EAP (`planejamento:gerir`), também no plano aprovado. */
const definirTarefaSchema = z.object({ linhaId: z.string().min(1), itemId: z.string().min(1), lidoId: z.string().min(1).nullable() });

export const definirTarefaDicionarioLinha = defineAction(
  {
    modulo: "planejamento",
    recurso: "planejamento",
    permissao: "gerir",
    acao: "definir-tarefa-dicionario-linha",
    entidade: "EapTarefa",
    schema: definirTarefaSchema,
    entidadeId: (_d, i) => i.linhaId,
    capturarAntes: async (i) => prisma.eapTarefa.findUnique({ where: { id: i.linhaId }, select: { nome: true, tarefaDicionarioId: true, disciplinaId: true } }),
  },
  // Escopo de dados: só linha de projeto que a pessoa enxerga (como as outras ações da EAP).
  noEscopoDoProjeto(async (i) => projetoDaLinha(i.linhaId), async (input, ctx) => {
    const { projetoId } = await definirTarefaDaLinha(input);
    await aposMudarEap(projetoId, ctx.user.id);
    revalidatePath(`/planejamento/${projetoId}`);
    return { projetoId };
  }),
);
