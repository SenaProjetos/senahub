import { z } from "zod";

import type { CoberturaIsolada } from "@/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/entrada";
import type { ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import type { Categoria, Classe, GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";

import { conteudoVazio as conteudoVazioVento, confirmacoesSchema, localSchema, s1PorDirecaoSchema, terrenoSchema, v0Schema, type DocLocal } from "../vento/conteudo";
import { TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA } from "./constantes";

export { TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA };

/**
 * Documento do estudo de vento em cobertura isolada (NBR 6123:2023, 7.2) — **puro**. É o JSON gravado em
 * `EstudoProjeto.conteudo` quando `tipo = "vento_cobertura_isolada"`. Só ENTRADAS: nenhum resultado do motor
 * (`calcularCoberturaIsolada`) é gravado.
 *
 * - Local, V0, terreno, S1 e confirmações são as MESMAS partes do estudo do edifício (`vento/conteudo.ts`), como no galpão.
 *   Os eixos ficam em 0°: o X da cobertura (ao longo de a, a geratriz) é o eixo U da leitura do terreno.
 * - **Chaves em português, persistidas: nunca renomear.** Campo novo entra com `.default(...)`.
 * - O esquema confere a FORMA. Número em branco é `null` e vira pendência em `entrada-do-estudo.ts` (as frases das regras
 *   do motor), assim o documento grava no meio do preenchimento.
 * - Com Zod: fica no servidor (salvar, memória). A tela não importa este arquivo; o tipo vem de `constantes.ts`.
 */

const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });
/** Medida que pode estar em branco (`null`): a pendência diz o que falta. */
const medida = (rotulo: string) => numero(rotulo).nullable();

const geometriaSchema = z.object({
  cobertura: z.enum(["duas_aguas", "uma_agua"], { error: "Escolha o tipo de cobertura." }),
  a: medida("O comprimento a"),
  b: medida("A largura b"),
  /** Altura livre até a aresta horizontal mais baixa (o beiral; na uma água, o beiral baixo). */
  h: medida("A altura livre h"),
  inclinacao: z.object({
    modo: z.enum(["graus", "porcento", "altura"], { error: "Escolha como informar a inclinação." }),
    valor: medida("A inclinação"),
  }),
  espacamentoPorticos: medida("O espaçamento entre pórticos"),
  tercas: medida("O espaçamento das terças"),
  /** Altura da aba (m) nas bordas ao longo de a e ao longo de b; 0 = sem aba. */
  abas: z
    .object({
      longitudinal: numero("A altura da aba longitudinal").default(0),
      transversal: numero("A altura da aba transversal").default(0),
    })
    .default({ longitudinal: 0, transversal: 0 }),
});

export const conteudoSchema = z.object({
  local: localSchema,
  v0: v0Schema,
  /** Fixo em 0°: o terreno é lido nas direções da cobertura (0° = +X, ao longo de a). */
  eixos: z.object({ anguloGraus: z.literal(0, { error: "Os eixos da cobertura ficam em 0°." }) }),
  terreno: terrenoSchema,
  s1: s1PorDirecaoSchema,
  geometria: geometriaSchema,
  /** Pode haver obstrução sob ou junto à cobertura (7.2.1): força o método da edificação fechada. Item confirmado. */
  obstrucao: z.boolean({ error: "Informe se pode haver obstrução sob ou junto à cobertura." }).default(false),
  /** Sem padrão: nula é a pendência "Escolha a categoria de rugosidade." */
  categoria: z.enum(["I", "II", "III", "IV", "V"], { error: "Escolha a categoria de rugosidade." }).nullable(),
  /** Sem padrão: nula é a pendência "Escolha a classe da edificação." */
  classe: z.enum(["A", "B", "C"], { error: "Escolha a classe da edificação." }).nullable(),
  grupoS3: z.enum(["1", "2", "3", "4", "5"], { error: "Escolha o grupo do fator S3." }),
  reduzirS3Vedacao: z.boolean({ error: "Informe se o S3 da vedação é reduzido." }),
  confirmacoes: confirmacoesSchema,
  observacoes: z.string().trim().max(2000, "As observações aceitam até 2000 caracteres.").optional(),
});

export type ConteudoCobertura = z.infer<typeof conteudoSchema>;

// O documento tem de caber nas etapas comuns e nos tipos do motor (erro de compilação se divergir).
type Cabe<A, B> = A extends B ? true : never;
const _encaixe: [
  Cabe<ConteudoCobertura, DocLocal>,
  Cabe<ConteudoCobertura["geometria"]["cobertura"], CoberturaIsolada>,
  Cabe<ConteudoCobertura["geometria"]["inclinacao"]["modo"], ModoInclinacao>,
  Cabe<NonNullable<ConteudoCobertura["categoria"]>, Categoria>,
  Cabe<NonNullable<ConteudoCobertura["classe"]>, Classe>,
  Cabe<ConteudoCobertura["grupoS3"], GrupoS3>,
] = [true, true, true, true, true, true];
void _encaixe;

/**
 * Estudo recém-criado: as partes comuns como as do edifício (nada lido, S1 plano), geometria em branco, sem abas, sem
 * obstrução, sem categoria nem classe e os padrões da calculadora.
 */
export function conteudoVazio(): ConteudoCobertura {
  const { local, v0, terreno, s1, confirmacoes } = conteudoVazioVento();
  return {
    local,
    v0,
    eixos: { anguloGraus: 0 },
    terreno,
    s1,
    geometria: {
      cobertura: "duas_aguas",
      a: null,
      b: null,
      h: null,
      inclinacao: { modo: "graus", valor: null },
      espacamentoPorticos: null,
      tercas: null,
      abas: { longitudinal: 0, transversal: 0 },
    },
    obstrucao: false,
    categoria: null,
    classe: null,
    grupoS3: "3",
    reduzirS3Vedacao: false,
    confirmacoes,
  };
}

/** Lê o JSON gravado; `null` quando não passa no esquema (a tela avisa em vez de quebrar). */
export function lerConteudo(json: unknown): ConteudoCobertura | null {
  const r = conteudoSchema.safeParse(json);
  return r.success ? r.data : null;
}
