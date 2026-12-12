/**
 * O formato dos ajustes de cenário (Zod) — a validação do rascunho do navegador, do cenário salvo e das actions. As
 * regras sobre ajustes (estado, diferenças, linhas) ficam em `ajustes.ts`, que a tela importa sem levar o Zod.
 */
import { z } from "zod";

const data = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const prioridade = z.enum(["p1", "p2", "p3", "p4"]);
const confianca = z.enum(["confirmada_cliente", "provavel", "estimada", "incerta"]);

export const observadoSchema = z.object({
  status: z.enum(["previsto", "aguardando_aprovacao", "confirmado", "cancelado", "previsao"]),
  excluido: z.boolean(),
  data,
  valor: z.number().int(),
  prioridade: prioridade.nullable(),
  confianca: confianca.nullable(),
  /** Ausente nos cenários salvos antes da F4: lê como "sem caixinha". */
  caixinhaId: z.string().nullable().default(null),
});

/** Campos comuns aos ajustes que miram um lançamento. */
const alvo = {
  eventoId: z.string().min(1),
  /** Foto do lançamento quando foi simulado. Ausente em rascunho antigo (antes da F3). */
  antes: observadoSchema.optional(),
  /** Descrição quando foi simulado — para dizer qual era, se o lançamento sumir. */
  rotulo: z.string().max(300).optional(),
};

export const movimentoSchema = z.object({
  tipo: z.enum(["receita", "despesa"]),
  natureza: z.enum(["resultado", "fora_do_resultado", "transferencia"]),
  valor: z.number().int().positive(),
  data,
  descricao: z.string().min(1).max(200),
  /** Obrigatória só para aplicar ao financeiro: o lançamento real precisa de categoria. */
  categoriaId: z.string().min(1).optional(),
  categoriaNome: z.string().max(200).optional(),
});

export const ajusteSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("REPROGRAMAR_DATA"), ...alvo, data }),
  z.object({ tipo: z.literal("ALTERAR_PRIORIDADE"), ...alvo, prioridade }),
  z.object({ tipo: z.literal("ALTERAR_CONFIANCA"), ...alvo, confianca }),
  /** `caixinhaId: null` = tirar da caixinha. `caixinhaNome` é só para descrever o ajuste. */
  z.object({
    tipo: z.literal("ALTERAR_CAIXINHA"),
    ...alvo,
    caixinhaId: z.string().min(1).nullable(),
    caixinhaNome: z.string().max(200).nullable().optional(),
  }),
  /**
   * Distribuição SIMULADA de uma entrada futura entre caixinhas (spec §4): reserva no planejador,
   * não muda o caixa e nunca vai para o real — a distribuição real acontece em Caixinhas, depois de
   * recebido. Os valores são centavos já rateados.
   */
  z.object({
    tipo: z.literal("ALOCAR"),
    ...alvo,
    regraNome: z.string().max(80).nullable().optional(),
    destinos: z.array(z.object({ caixinhaId: z.string().min(1), caixinhaNome: z.string().max(200).nullable().optional(), valor: z.number().int().positive() })).min(1).max(30),
  }),
  z.object({ tipo: z.literal("EXCLUIR"), ...alvo }),
  z.object({ tipo: z.literal("FORCAR_INCLUSAO"), ...alvo }),
  z.object({ tipo: z.literal("INCLUIR"), id: z.string().min(1).max(64), movimento: movimentoSchema }),
]);

export type MovimentoSimulado = z.infer<typeof movimentoSchema>;
export type AjusteSimulado = z.infer<typeof ajusteSchema>;
export type TipoAjuste = AjusteSimulado["tipo"];
export type AjusteDeLancamento = Exclude<AjusteSimulado, { tipo: "INCLUIR" }>;

/** Premissas de um cenário salvo (spec §11: só a intenção). */
export const premissasSchema = z.object({
  eixos: z.object({
    entradas: z.enum(["confirmadas", "provaveis", "estimadas", "todas"]),
    compromissos: z.enum(["todos", "p1p2", "p1"]),
  }),
  horizonteDias: z.number().int().min(7).max(180),
});
export type Premissas = z.infer<typeof premissasSchema>;

/** Linha do banco → ajuste. Linha que não valida (versão antiga, editada à mão) vira `null`. */
export function daLinha(l: { tipo: string; alvo: unknown; antes: unknown; depois: unknown }): AjusteSimulado | null {
  const alvo = (l.alvo ?? {}) as Record<string, unknown>;
  const depois = (l.depois ?? {}) as Record<string, unknown>;
  const bruto =
    l.tipo === "INCLUIR"
      ? { tipo: l.tipo, id: alvo.simulado, movimento: depois.movimento }
      : { tipo: l.tipo, eventoId: alvo.lancamento, rotulo: alvo.rotulo, antes: l.antes ?? undefined, ...depois };
  const r = ajusteSchema.safeParse(bruto);
  return r.success ? r.data : null;
}
