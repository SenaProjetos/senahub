/**
 * Validação da entrada do galpão com Zod — o ÚNICO arquivo do galpão com Zod. O esquema confere a FORMA; as regras são
 * as de `regras.ts` (puro), as mesmas que a tela usa. Usado pelo savefile, pelo estudo e pela calculadora avulsa.
 */

import { z } from "zod";
import { s1Forma } from "../../entrada";
import type { EntradaGalpao } from "./entrada";
import { problemasDoGalpao, type ProblemaDaEntrada } from "./regras";

export const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });

export const condicaoCpiSchema = z.discriminatedUnion(
  "tipo",
  [
    z.object({
      tipo: z.literal("duas_faces"),
      facesPermeaveis: z.enum(["empenas", "laterais"], { error: "Escolha as faces permeáveis." }),
    }),
    z.object({ tipo: z.literal("quatro_faces") }),
    z.object({ tipo: z.literal("estanque") }),
    z.object({ tipo: z.literal("barlavento"), proporcao: numero("A proporção da abertura dominante") }),
    z.object({
      tipo: z.literal("informado"),
      valores: z.array(numero("O cpi"), { error: "Informe os valores do cpi." }),
      justificativa: z.string({ error: "Justifique o cpi informado." }),
    }),
  ],
  { error: "Escolha a condição de pressão interna." },
);

/** As escolhas do vento (`EscolhasVento`), comuns ao galpão e à cobertura isolada. */
export const escolhasVentoForma = {
  v0: numero("A velocidade básica V0"),
  s1: z.object({ 0: s1Forma, 90: s1Forma, 180: s1Forma, 270: s1Forma }),
  categoria: z.enum(["I", "II", "III", "IV", "V"], { error: "Escolha a categoria de rugosidade." }),
  classe: z.enum(["A", "B", "C"], { error: "Escolha a classe da edificação." }),
  grupoS3: z.enum(["1", "2", "3", "4", "5"], { error: "Escolha o grupo do fator S3." }),
  reduzirS3Vedacao: z.boolean({ error: "Informe se usa 0,92·S3 na vedação." }),
};

const forma = z.object({
  ...escolhasVentoForma,
  cobertura: z.enum(["duas_aguas", "uma_agua", "calha_central"], { error: "Escolha o tipo de cobertura." }),
  a: numero("O comprimento a"),
  b: numero("A largura b"),
  h: numero("O pé-direito h"),
  platibanda: numero("A altura da platibanda").default(0),
  inclinacao: z.object({
    modo: z.enum(["graus", "porcento", "altura"], { error: "Escolha como informar a inclinação." }),
    valor: numero("A inclinação"),
  }),
  espacamentoPorticos: numero("O espaçamento entre pórticos"),
  tercasCobertura: numero("O espaçamento das terças de cobertura"),
  tercasFechamento: numero("O espaçamento das terças de fechamento"),
  cpi: condicaoCpiSchema,
  modoQ: z.enum(["faixas", "topo"], { error: "Escolha como calcular o q das paredes." }),
  cortes: z.array(numero("A altura de corte"), { error: "Informe as alturas de corte." }),
  ct: z.union([z.literal(0.01), z.literal(0.02), z.literal(0.04)], {
    error: "O coeficiente de atrito Ct deve ser 0,01, 0,02 ou 0,04.",
  }),
  altaTurbulencia: z.boolean({ error: "Informe se a turbulência é alta." }),
});

/** Cada problema das regras puras vira um erro do Zod no campo dele. */
const conferir = (valor: EntradaGalpao, ctx: z.RefinementCtx) => {
  const problemas: ProblemaDaEntrada[] = problemasDoGalpao(valor);
  for (const p of problemas) ctx.addIssue({ code: "custom", message: p.mensagem, path: p.caminho });
};

export const entradaGalpaoSchema = forma.superRefine(conferir);

// O esquema e o tipo têm de ser o mesmo: se um divergir, estas linhas deixam de compilar.
type Cabe<A, B> = A extends B ? true : never;
export type EntradaGalpaoValidada = z.infer<typeof entradaGalpaoSchema>;
export const _formaConfere: [Cabe<EntradaGalpaoValidada, EntradaGalpao>, Cabe<EntradaGalpao, EntradaGalpaoValidada>] = [
  true,
  true,
];
