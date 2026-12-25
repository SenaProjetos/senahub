/**
 * Validação da entrada do arco com Zod — o ÚNICO arquivo do arco com Zod. O esquema confere a FORMA; as regras são as de
 * `regras.ts` (puro), as mesmas que a tela usa. Campo novo entra com `.default(...)`.
 */

import { z } from "zod";
import { condicaoCpiSchema, escolhasVentoForma, numero } from "../galpao/entrada-schema";
import type { EntradaArco } from "./entrada";
import { problemasDoArco, type ProblemaDaEntrada } from "./regras";

const casoParaBaixoSchema = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("tab25") }),
    z.object({
      tipo: z.literal("informado"),
      partes1a3: numero("O coeficiente das partes 1 a 3"),
      partes4a6: numero("O coeficiente das partes 4 a 6"),
    }),
    z.object({ tipo: z.literal("nenhum") }),
  ],
  { error: "Escolha o critério do caso para baixo." },
);

const forma = z.object({
  ...escolhasVentoForma,
  condicao: z.enum(["fechado", "aberto"], { error: "Escolha se o arco é fechado ou aberto." }),
  a: numero("O comprimento a"),
  b: numero("O vão b"),
  h: numero("A altura h até o arranque"),
  f: numero("A flecha f"),
  espacamentoPorticos: numero("O espaçamento entre pórticos"),
  tercasCobertura: numero("O espaçamento das terças de cobertura"),
  tercasFechamento: numero("O espaçamento das terças de fechamento").default(0),
  cpi: condicaoCpiSchema.default({ tipo: "quatro_faces" }),
  ct: z
    .union([z.literal(0.01), z.literal(0.02), z.literal(0.04)], {
      error: "O coeficiente de atrito Ct deve ser 0,01, 0,02 ou 0,04.",
    })
    .default(0.01),
  abas: z
    .object(
      {
        longitudinal: numero("A altura da aba longitudinal"),
        transversal: numero("A altura da aba transversal"),
      },
      { error: "Informe as alturas das abas." },
    )
    .default({ longitudinal: 0, transversal: 0 }),
  casoParaBaixo: casoParaBaixoSchema.default({ tipo: "tab25" }),
});

/** Cada problema das regras puras vira um erro do Zod no campo dele. */
const conferir = (valor: EntradaArco, ctx: z.RefinementCtx) => {
  const problemas: ProblemaDaEntrada[] = problemasDoArco(valor);
  for (const p of problemas) ctx.addIssue({ code: "custom", message: p.mensagem, path: p.caminho });
};

export const entradaArcoSchema = forma.superRefine(conferir);

// O esquema e o tipo têm de ser o mesmo: se um divergir, estas linhas deixam de compilar.
type Cabe<A, B> = A extends B ? true : never;
export type EntradaArcoValidada = z.infer<typeof entradaArcoSchema>;
export const _formaConfere: [Cabe<EntradaArcoValidada, EntradaArco>, Cabe<EntradaArco, EntradaArcoValidada>] = [true, true];
