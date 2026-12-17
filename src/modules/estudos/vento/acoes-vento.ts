"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { defineAction } from "@/lib/with-action";

import { lerModelosDoEstudo, lerTerrenoDoEstudo } from "./leitura";
import { salvarMemoriaVentoNosArquivos } from "./salvar-memoria";

// Mesmo gate grosso das ações do Estudos; o fino (motor liberado, projeto visível, quem edita) é o `exigirAcesso`, que
// cada serviço chama com escrita.
const base = { modulo: "estudos", recurso: "ferramentas", permissao: "usar", interno: true, entidade: "EstudoProjeto" } as const;

const estudoId = z.string().min(1, "Estudo inválido.").max(60);
const uploadId = z.string().min(1).max(60);
const finito = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });

export const lerModelosVentoAction = defineAction(
  {
    ...base,
    acao: "ler-modelos-vento",
    schema: z.object({
      estudoId,
      estruturalUploadId: uploadId,
      arquiteturaUploadId: uploadId.nullable(),
    }),
    entidadeId: (_d, i) => i.estudoId,
  },
  async (i, { user }) => lerModelosDoEstudo(user, i),
);

export const lerTerrenoVentoAction = defineAction(
  {
    ...base,
    acao: "ler-terreno-vento",
    schema: z.object({
      estudoId,
      latitude: finito("A latitude").min(-90, "A latitude vai de −90 a 90.").max(90, "A latitude vai de −90 a 90."),
      longitude: finito("A longitude").min(-180, "A longitude vai de −180 a 180.").max(180, "A longitude vai de −180 a 180."),
      anguloEixoUGraus: finito("O giro dos eixos").min(-360).max(360),
      norteGraus: finito("O norte").min(-360).max(360),
    }),
    entidadeId: (_d, i) => i.estudoId,
  },
  async (i, { user }) => lerTerrenoDoEstudo(user, i),
);

export const salvarMemoriaVentoNosArquivosAction = defineAction(
  {
    ...base,
    acao: "salvar-memoria-vento",
    schema: z.object({ estudoId }),
    entidadeId: (_d, i) => i.estudoId,
  },
  async (i, { user }) => {
    const r = await salvarMemoriaVentoNosArquivos(user, i.estudoId);
    revalidatePath(`/projetos/${r.projetoId}/estudos/${i.estudoId}`);
    return r;
  },
);
