/** Zod da aprovação das leituras gravada no cálculo da calculadora (fora de `leituras.ts`: Zod não vai ao navegador). */

import { z } from "zod";

export const aprovacaoLeiturasSchema = z.object({
  assinatura: z.string().max(200_000),
  por: z.string().max(200),
  em: z.string().max(40),
  justificativa: z.string().max(2000).optional(),
});

/**
 * A aprovação gravada nas entradas da calculadora (`entradas.aprovacaoLeituras`), para a memória e o DXF. Ausente ou de
 * forma errada conta como sem aprovação: vira a pendência das leituras, nunca um erro do servidor.
 */
export function aprovacaoDasEntradas(entradas: unknown): z.infer<typeof aprovacaoLeiturasSchema> | undefined {
  if (typeof entradas !== "object" || entradas === null) return undefined;
  const r = aprovacaoLeiturasSchema.optional().safeParse((entradas as Record<string, unknown>).aprovacaoLeituras);
  return r.success ? r.data : undefined;
}

/** As calculadoras de vento em estruturas cujas entradas carregam a aprovação das leituras de tabela. */
export const FERRAMENTAS_COM_APROVACAO_DE_LEITURAS: readonly string[] = [
  "vento-galpao-nbr6123-2023",
  "vento-cobertura-isolada-nbr6123-2023",
  "vento-arco-nbr6123-2023",
];

/**
 * No SERVIDOR, ao salvar o cálculo: a memória imprime `aprovacaoLeituras.por` como a aprovação do RT, então só vale a
 * aprovação feita por quem salva (`por` = nome da sessão). A de outro nome (arquivo .shcalc de outra pessoa, ou forjada)
 * sai das entradas — a memória e o DXF voltam a pedir a aprovação. Outras ferramentas: entradas intactas.
 */
export function entradasComAprovacaoDoAutor<E extends Record<string, unknown>>(ferramenta: string, entradas: E, nomeDoUsuario: string): E {
  if (!FERRAMENTAS_COM_APROVACAO_DE_LEITURAS.includes(ferramenta) || !("aprovacaoLeituras" in entradas)) return entradas;
  const ap = entradas.aprovacaoLeituras;
  const por = typeof ap === "object" && ap !== null ? (ap as Record<string, unknown>).por : undefined;
  if (por === nomeDoUsuario) return entradas;
  const resto: Record<string, unknown> = { ...entradas };
  delete resto.aprovacaoLeituras;
  return resto as E;
}
