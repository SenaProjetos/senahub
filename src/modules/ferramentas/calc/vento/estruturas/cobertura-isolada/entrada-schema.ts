/**
 * Validação da entrada da cobertura isolada com Zod — o ÚNICO arquivo da cobertura com Zod. O esquema confere a FORMA;
 * as regras são as de `regras.ts` (puro), as mesmas que a tela usa.
 */

import { z } from "zod";
import { escolhasVentoForma, numero } from "../galpao/entrada-schema";
import type { EntradaCobertura } from "./entrada";
import { problemasDaCobertura, type ProblemaDaEntrada } from "./regras";

const forma = z.object({
  ...escolhasVentoForma,
  cobertura: z.enum(["uma_agua", "duas_aguas"], { error: "Escolha o tipo de cobertura." }),
  a: numero("O comprimento a"),
  b: numero("A largura b"),
  h: numero("A altura livre h"),
  inclinacao: z.object({
    modo: z.enum(["graus", "porcento", "altura"], { error: "Escolha como informar a inclinação." }),
    valor: numero("A inclinação"),
  }, { error: "Informe a inclinação." }),
  espacamentoPorticos: numero("O espaçamento entre pórticos"),
  tercas: numero("O espaçamento das terças"),
  obstrucao: z.boolean({ error: "Informe se pode haver obstrução sob ou junto à cobertura." }),
  abas: z.object({
    longitudinal: numero("A altura da aba longitudinal"),
    transversal: numero("A altura da aba transversal"),
  }, { error: "Informe as alturas das abas." }),
});

/** Cada problema das regras puras vira um erro do Zod no campo dele. */
const conferir = (valor: EntradaCobertura, ctx: z.RefinementCtx) => {
  const problemas: ProblemaDaEntrada[] = problemasDaCobertura(valor);
  for (const p of problemas) ctx.addIssue({ code: "custom", message: p.mensagem, path: p.caminho });
};

export const entradaCoberturaSchema = forma.superRefine(conferir);

// O esquema e o tipo têm de ser o mesmo: se um divergir, estas linhas deixam de compilar.
type Cabe<A, B> = A extends B ? true : never;
export type EntradaCoberturaValidada = z.infer<typeof entradaCoberturaSchema>;
export const _formaConfere: [Cabe<EntradaCoberturaValidada, EntradaCobertura>, Cabe<EntradaCobertura, EntradaCoberturaValidada>] = [
  true,
  true,
];
