"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { ehContaPrincipal } from "@/lib/conta-principal";
import { ActionError, defineAction } from "@/lib/with-action";
import { MOTIVO_FAIXAS_SO_CONTA_PRINCIPAL, validarLimites } from "./faixas-area";
import { gravarFaixasArea, lerFaixasArea } from "./faixas-service";
import { detalheConcluidas } from "./motor-concluidas";
import { detalheHoras } from "./motor-horas";
import { CRITERIOS } from "./parametros";
import { parametrosSchema } from "./parametros-schema";
import { carregarRelatorio } from "./queries";

const base = { modulo: "planejamento", recurso: "planejamento", permissao: "relatorios", interno: true } as const;

const detalheSchema = z.object({ parametros: parametrosSchema, chave: z.string().min(1).max(200), criterio: z.enum(CRITERIOS) });

/**
 * As linhas que compõem um número da tabela ou do gráfico (detalhe sob demanda). Só leitura: não audita. O alcance é o
 * mesmo da página — a leitura decide de novo, nunca confia no que a tela manda.
 */
export const detalheRelatorioAction = defineAction(
  { ...base, acao: "detalhe-relatorio-horas", schema: detalheSchema, audit: false },
  async (input, ctx) => {
    const { base: dados, nomes, cal, hoje } = await carregarRelatorio(ctx.user, input.parametros);
    if (input.criterio === "horas") return { criterio: "horas" as const, itens: detalheHoras(dados, input.parametros, nomes, input.chave) };
    return { criterio: "concluidas" as const, itens: detalheConcluidas(dados, input.parametros, nomes, hoje, cal, input.chave) };
  },
);

const faixasSchema = z.object({ limites: z.array(z.number()).max(10) });

/** Limites das faixas de área (P8) — só as contas principais. */
export const salvarFaixasAreaAction = defineAction(
  {
    ...base,
    acao: "salvar-faixas-area",
    entidade: "ConfigSistema",
    schema: faixasSchema,
    entidadeId: () => "planejamento.relatorios.faixasArea",
    capturarAntes: async () => ({ limites: await lerFaixasArea() }),
  },
  async (input, ctx) => {
    if (!ehContaPrincipal(ctx.user)) throw new ActionError(MOTIVO_FAIXAS_SO_CONTA_PRINCIPAL);
    const erro = validarLimites(input.limites);
    if (erro) throw new ActionError(erro);
    await gravarFaixasArea(input.limites);
    revalidatePath("/planejamento/relatorios");
    return { limites: input.limites };
  },
);
