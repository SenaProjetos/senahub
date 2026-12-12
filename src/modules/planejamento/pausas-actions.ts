"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction } from "@/lib/with-action";
import { can } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { aposMudarEap } from "./pos-eap";
import { REFINE_PAUSAS_LIDAS, lerPausas, pausasComLidas, pausasSchema } from "./pausas-schema";
import { gravarPausas } from "./pausas-service";
import { avisarCascata, fotoAntesDaPausa } from "./cascata-service";
import { avisarCoordenacaoDaMudanca } from "./planejador-service";
import { comPassoDaAction, projetoDaLinha, rotuloDaLinha } from "./desfazer/passo";

/**
 * Pausar uma atividade (dividir tarefa). Mesma permissão e mesmo escopo da EAP (`planejamento:gerir` + projeto que a
 * pessoa enxerga, via `comPassoDaAction`), um passo de desfazer (só no rascunho ou na revisão aberta), auditoria pelo
 * `defineAction` com as pausas de antes. É acompanhamento (D3): livre também no aprovado, sem trava do plano. Recebe a
 * lista INTEIRA de pausas da linha (vazia = tirar a pausa).
 */

const revisar = (projetoId: string) => {
  revalidatePath(`/planejamento/${projetoId}`);
  revalidatePath("/planejamento");
  revalidatePath("/recursos/por-pessoa");
  revalidatePath("/recursos");
};

const definirPausasSchema = z
  .object({
    id: z.string().min(1),
    pausas: pausasSchema,
    moverSeguintes: z.boolean().default(false),
    /** As pausas que a tela mostrava (obrigatórias): se a lista gravada já é outra, recusa em vez de sobrescrever. */
    pausasLidas: pausasSchema.optional(),
  })
  .refine(pausasComLidas, REFINE_PAUSAS_LIDAS);

export const definirPausas = defineAction(
  {
    modulo: "planejamento",
    recurso: "planejamento",
    permissao: "gerir",
    acao: "definir-pausas",
    entidade: "EapTarefa",
    schema: definirPausasSchema,
    entidadeId: (_d, i) => i.id,
    capturarAntes: async (i) => {
      const t = await prisma.eapTarefa.findUnique({ where: { id: i.id }, select: { pausas: true } });
      return t ? { pausas: lerPausas(t.pausas) } : null;
    },
  },
  comPassoDaAction({ projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Pausar") }, async (i, { user }) => {
    // Aviso em cascata: a carga de ANTES (só no aprovado e só se a lista muda), para saber que conflito a pausa criou.
    const antes = await fotoAntesDaPausa(i.id, i.pausas);
    const r = await gravarPausas({ id: i.id, pausas: i.pausas, moverSeguintes: i.moverSeguintes, pausasLidas: i.pausasLidas });
    // O motor quebra a linha em pedaços (`trechosPrevistos`); cards e previsões de recebimento acompanham.
    await aposMudarEap(r.projetoId, user.id);
    // A mesma lista de novo (duplo clique, "Salvar" sem mudança) não avisa ninguém.
    if (JSON.stringify(r.antes) !== JSON.stringify(lerPausas(i.pausas))) {
      await avisarCoordenacaoDaMudanca({ projetoId: r.projetoId, autorId: user.id, mudanca: { tipo: "pausa", tarefa: r.nome, pausas: i.pausas } });
    }
    const cascata = await avisarCascata({
      antes,
      origem: "pausa",
      autorId: user.id,
      verCargaDaEquipe: () => can(user, "recursos", "ver"),
    });
    revisar(r.projetoId);
    return { cascata, movidas: r.movidas, fixadasQueFicaram: r.fixadasQueFicaram };
  }),
);
