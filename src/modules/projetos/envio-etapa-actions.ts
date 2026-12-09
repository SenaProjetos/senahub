"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { defineAction } from "@/lib/with-action";

import { desfazerEnvioEtapa, enviarEtapaParaAnalise, fasesParaSinalizarEnvio } from "./envio-etapa-service";

/**
 * Botão do card: "Enviei os documentos desta etapa para análise" (áudio do dono, 2026-10-10). Sem
 * permissão fina: o gate é ser RESPONSÁVEL da disciplina, conferido no serviço — vale para o PJ,
 * que não tem `projetos:gerir`.
 */
const base = { modulo: "projetos", interno: true, entidade: "DisciplinaEtapa" } as const;
const schema = z.object({ etapaId: z.string().min(1) });

export const enviarEtapaAnalise = defineAction(
  { ...base, acao: "enviar-etapa-analise", schema, entidadeId: (_d, i) => i.etapaId },
  async (i, { user }) => {
    const r = await enviarEtapaParaAnalise({ etapaId: i.etapaId, userId: user.id });
    revalidatePath(`/projetos/${r.projetoId}`);
    return r;
  },
);

export const desfazerEnvioEtapaAnalise = defineAction(
  { ...base, acao: "desfazer-envio-etapa-analise", schema, entidadeId: (_d, i) => i.etapaId },
  async (i, { user }) => {
    const r = await desfazerEnvioEtapa({ etapaId: i.etapaId, userId: user.id });
    revalidatePath(`/projetos/${r.projetoId}`);
    return r;
  },
);

/**
 * Depois do envio de arquivos: quais fases o diálogo oferece marcar como enviadas (só lê; só pergunta, nunca marca).
 * Sem auditoria: ler não é evento. A regra de quem pode (responsável da disciplina) está no serviço.
 */
export const fasesParaSinalizarEnvioAction = defineAction(
  {
    ...base,
    acao: "fases-para-sinalizar-envio",
    audit: false,
    schema: z.object({ documentoIds: z.array(z.string().min(1)).max(500) }),
  },
  async (i, { user }) => fasesParaSinalizarEnvio({ documentoIds: i.documentoIds, userId: user.id }),
);
