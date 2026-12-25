import { z } from "zod";

import type { EntradaArco } from "@/modules/ferramentas/calc/vento/estruturas/arco/entrada";
import type { CondicaoCpi } from "@/modules/ferramentas/calc/vento/estruturas/tipos";
import type { Categoria, Classe, GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";

import { conteudoVazio as conteudoVazioVento, confirmacoesSchema, localSchema, s1PorDirecaoSchema, terrenoSchema, v0Schema, type DocLocal } from "../vento/conteudo";
import { cpiSchema } from "../vento-galpao/conteudo";
import { TIPO_ESTUDO_VENTO_ARCO } from "./constantes";

export { TIPO_ESTUDO_VENTO_ARCO };

/**
 * Documento do estudo de vento em cobertura em arco (NBR 6123:2023, 6.2.3; aberto pela extensão de 7.2) — **puro**. É o
 * JSON gravado em `EstudoProjeto.conteudo` quando `tipo = "vento_arco"`. Só ENTRADAS: nenhum resultado do motor
 * (`calcularArco`) é gravado.
 *
 * - Local, V0, terreno, S1 e confirmações são as MESMAS partes do estudo do edifício (`vento/conteudo.ts`), como no galpão.
 *   Os eixos ficam em 0°: o X do arco (ao longo de a, a geratriz) é o eixo U da leitura do terreno.
 * - O documento guarda os campos das duas condições (trocar e voltar devolve o que foi digitado); a entrada do motor só leva
 *   os da condição escolhida (`entrada-do-estudo.ts`): cpi, Ct e terças de fechamento no fechado, abas e caso para baixo no
 *   aberto.
 * - **Chaves em português, persistidas: nunca renomear.** Campo novo entra com `.default(...)`.
 * - O esquema confere a FORMA. Número em branco é `null` e vira pendência em `entrada-do-estudo.ts` (as frases das regras
 *   do motor), assim o documento grava no meio do preenchimento.
 * - Com Zod: fica no servidor (salvar, memória). A tela não importa este arquivo; o tipo vem de `constantes.ts`.
 */

const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });
/** Medida que pode estar em branco (`null`): a pendência diz o que falta. */
const medida = (rotulo: string) => numero(rotulo).nullable();

const geometriaSchema = z.object({
  /** Comprimento ao longo da geratriz (eixo X). */
  a: medida("O comprimento a"),
  /** Vão do arco, ℓ2 (eixo Y). */
  b: medida("O vão b"),
  /** Altura do apoio até o arranque: paredes no fechado, pilares no aberto; 0 é aceito. */
  h: medida("A altura h até o arranque"),
  /** Flecha, 0 < f ≤ b/2. */
  f: medida("A flecha f"),
  espacamentoPorticos: medida("O espaçamento entre pórticos"),
  /** Ao longo do arco, a partir do arranque. */
  tercasCobertura: medida("O espaçamento das terças de cobertura"),
  /** Só no fechado. */
  tercasFechamento: medida("O espaçamento das terças de fechamento"),
  /** Altura da aba (m) nas bordas longitudinais e nos oitões; 0 = sem aba. Só no aberto. */
  abas: z
    .object({
      longitudinal: numero("A altura da aba longitudinal").default(0),
      transversal: numero("A altura da aba transversal").default(0),
    })
    .default({ longitudinal: 0, transversal: 0 }),
});

/** Critério do caso para baixo do aberto (spec do arco §5.2). Coeficiente em branco é `null` (pendência do campo). */
const casoParaBaixoSchema = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("tab25") }),
    z.object({
      tipo: z.literal("informado"),
      partes1a3: medida("O coeficiente das partes 1 a 3"),
      partes4a6: medida("O coeficiente das partes 4 a 6"),
    }),
    z.object({ tipo: z.literal("nenhum") }),
  ],
  { error: "Escolha o critério do caso para baixo." },
);

export const conteudoSchema = z.object({
  local: localSchema,
  v0: v0Schema,
  /** Fixo em 0°: o terreno é lido nas direções do arco (0° = +X, ao longo da geratriz). */
  eixos: z.object({ anguloGraus: z.literal(0, { error: "Os eixos do arco ficam em 0°." }) }),
  terreno: terrenoSchema,
  s1: s1PorDirecaoSchema,
  /** Fechado (com paredes) ou aberto (sem fechamento lateral). Entra no item conferido "escolhas". */
  condicao: z.enum(["fechado", "aberto"], { error: "Escolha se o arco é fechado ou aberto." }),
  geometria: geometriaSchema,
  /** Sem padrão: nula é a pendência "Escolha a categoria de rugosidade." */
  categoria: z.enum(["I", "II", "III", "IV", "V"], { error: "Escolha a categoria de rugosidade." }).nullable(),
  /** Sem padrão: nula é a pendência "Escolha a classe da edificação." */
  classe: z.enum(["A", "B", "C"], { error: "Escolha a classe da edificação." }).nullable(),
  grupoS3: z.enum(["1", "2", "3", "4", "5"], { error: "Escolha o grupo do fator S3." }),
  reduzirS3Vedacao: z.boolean({ error: "Informe se o S3 da vedação é reduzido." }),
  /** Só no fechado: a mesma pressão interna do galpão (6.3.2), com o mesmo item conferido "cpi". */
  cpi: cpiSchema.default({ tipo: "quatro_faces" }),
  /** Só no fechado: atrito de 6.1.5. */
  ct: z
    .union([z.literal(0.01), z.literal(0.02), z.literal(0.04)], { error: "O coeficiente de atrito Ct deve ser 0,01, 0,02 ou 0,04." })
    .default(0.01),
  /** Só no aberto: entra no item conferido "escolhas", com os coeficientes. */
  casoParaBaixo: casoParaBaixoSchema.default({ tipo: "tab25" }),
  confirmacoes: confirmacoesSchema,
  observacoes: z.string().trim().max(2000, "As observações aceitam até 2000 caracteres.").optional(),
});

export type ConteudoArco = z.infer<typeof conteudoSchema>;

// O documento tem de caber nas etapas comuns e nos tipos do motor (erro de compilação se divergir).
type Cabe<A, B> = A extends B ? true : never;
const _encaixe: [
  Cabe<ConteudoArco, DocLocal>,
  Cabe<ConteudoArco["condicao"], EntradaArco["condicao"]>,
  Cabe<NonNullable<ConteudoArco["categoria"]>, Categoria>,
  Cabe<NonNullable<ConteudoArco["classe"]>, Classe>,
  Cabe<ConteudoArco["grupoS3"], GrupoS3>,
  Cabe<Exclude<ConteudoArco["cpi"], { tipo: "barlavento" }>, CondicaoCpi>,
] = [true, true, true, true, true, true];
void _encaixe;

/**
 * Estudo recém-criado: as partes comuns como as do edifício (nada lido, S1 plano), fechado, geometria em branco, sem abas,
 * sem categoria nem classe, quatro faces permeáveis, Ct 0,01 e a Tab. 25 equivalente no caso para baixo (o padrão da
 * calculadora).
 */
export function conteudoVazio(): ConteudoArco {
  const { local, v0, terreno, s1, confirmacoes } = conteudoVazioVento();
  return {
    local,
    v0,
    eixos: { anguloGraus: 0 },
    terreno,
    s1,
    condicao: "fechado",
    geometria: {
      a: null,
      b: null,
      h: null,
      f: null,
      espacamentoPorticos: null,
      tercasCobertura: null,
      tercasFechamento: null,
      abas: { longitudinal: 0, transversal: 0 },
    },
    categoria: null,
    classe: null,
    grupoS3: "3",
    reduzirS3Vedacao: false,
    cpi: { tipo: "quatro_faces" },
    ct: 0.01,
    casoParaBaixo: { tipo: "tab25" },
    confirmacoes,
  };
}

/** Lê o JSON gravado; `null` quando não passa no esquema (a tela avisa em vez de quebrar). */
export function lerConteudo(json: unknown): ConteudoArco | null {
  const r = conteudoSchema.safeParse(json);
  return r.success ? r.data : null;
}
