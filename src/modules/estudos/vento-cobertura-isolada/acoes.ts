"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { defineAction } from "@/lib/with-action";

import { salvarMemoriaVentoCoberturaNosArquivos } from "./salvar-memoria";

// Mesmo gate grosso das ações do Estudos; o fino (motor liberado, projeto visível, quem edita) é o `exigirAcesso` do serviço.
const base = { modulo: "estudos", recurso: "ferramentas", permissao: "usar", interno: true, entidade: "EstudoProjeto" } as const;

export const salvarMemoriaVentoCoberturaNosArquivosAction = defineAction(
  {
    ...base,
    acao: "salvar-memoria-vento-cobertura-isolada",
    schema: z.object({ estudoId: z.string().min(1, "Estudo inválido.").max(60) }),
    entidadeId: (_d, i) => i.estudoId,
  },
  async (i, { user }) => {
    const r = await salvarMemoriaVentoCoberturaNosArquivos(user, i.estudoId);
    revalidatePath(`/projetos/${r.projetoId}/estudos/${i.estudoId}`);
    return r;
  },
);
