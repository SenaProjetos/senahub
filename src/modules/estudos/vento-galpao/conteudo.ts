import { z } from "zod";

import type { CondicaoCpi } from "@/modules/ferramentas/calc/vento/estruturas/tipos";
import type { Cobertura, ModoInclinacao } from "@/modules/ferramentas/calc/vento/estruturas/galpao/entrada";
import type { Categoria, Classe, GrupoS3 } from "@/modules/ferramentas/calc/vento/tipos";

import { conteudoVazio as conteudoVazioVento, confirmacoesSchema, localSchema, s1PorDirecaoSchema, terrenoSchema, v0Schema, type DocLocal } from "../vento/conteudo";
import { MAX_CORTES, MAX_CPI_INFORMADOS, TIPO_ESTUDO_VENTO_GALPAO } from "./constantes";

export { TIPO_ESTUDO_VENTO_GALPAO };

/**
 * Documento do estudo de vento em galpão (NBR 6123:2023) — **puro**. É o JSON gravado em `EstudoProjeto.conteudo` quando
 * `tipo = "vento_galpao"`. Só ENTRADAS: nenhum resultado do motor (`calcularGalpao`) é gravado.
 *
 * - Local, V0, terreno, S1 e confirmações são as MESMAS partes do estudo do edifício (`vento/conteudo.ts`): as etapas
 *   Local e Terreno servem aos dois. Os eixos ficam em 0°: o X do galpão (ao longo de a) é o eixo U da leitura do terreno.
 * - **Chaves em português, persistidas: nunca renomear.** Campo novo entra com `.default(...)`.
 * - O esquema confere a FORMA. Número em branco é `null` e vira pendência em `entrada-do-estudo.ts` (as frases das regras
 *   do motor), assim o documento grava no meio do preenchimento.
 * - Com Zod: fica no servidor (salvar, memória). A tela não importa este arquivo; o tipo vem de `constantes.ts`.
 */

const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });
/** Medida que pode estar em branco (`null`): a pendência diz o que falta. */
const medida = (rotulo: string) => numero(rotulo).nullable();

const geometriaSchema = z.object({
  cobertura: z.enum(["duas_aguas", "uma_agua", "calha_central"], { error: "Escolha o tipo de cobertura." }),
  a: medida("O comprimento a"),
  b: medida("A largura b"),
  h: medida("O pé-direito h"),
  /** Platibanda h'p acima do beiral (m), só na calha central. */
  platibanda: numero("A altura da platibanda").default(0),
  inclinacao: z.object({
    modo: z.enum(["graus", "porcento", "altura"], { error: "Escolha como informar a inclinação." }),
    valor: medida("A inclinação"),
  }),
  espacamentoPorticos: medida("O espaçamento entre pórticos"),
  tercasCobertura: medida("O espaçamento das terças de cobertura"),
  tercasFechamento: medida("O espaçamento das terças de fechamento"),
});

/** Pressão interna por 6.3.2: a mesma do arco fechado (`vento-arco/conteudo.ts`). */
export const cpiSchema = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("duas_faces"), facesPermeaveis: z.enum(["empenas", "laterais"], { error: "Escolha as faces permeáveis." }) }),
    z.object({ tipo: z.literal("quatro_faces") }),
    z.object({ tipo: z.literal("estanque") }),
    z.object({ tipo: z.literal("barlavento"), proporcao: medida("A proporção da abertura dominante") }),
    z.object({
      tipo: z.literal("informado"),
      valores: z.array(numero("O cpi")).max(MAX_CPI_INFORMADOS, `Informe até ${MAX_CPI_INFORMADOS} valores de cpi.`),
      justificativa: z.string().max(500, "A justificativa do cpi aceita até 500 caracteres."),
    }),
  ],
  { error: "Escolha a condição de pressão interna." },
);

export const conteudoSchema = z.object({
  local: localSchema,
  v0: v0Schema,
  /** Fixo em 0°: o terreno é lido nas direções do galpão (0° = +X, ao longo de a). */
  eixos: z.object({ anguloGraus: z.literal(0, { error: "Os eixos do galpão ficam em 0°." }) }),
  terreno: terrenoSchema,
  s1: s1PorDirecaoSchema,
  geometria: geometriaSchema,
  /** Sem padrão: nula é a pendência "Escolha a categoria de rugosidade." */
  categoria: z.enum(["I", "II", "III", "IV", "V"]).nullable(),
  /** Sem padrão: nula é a pendência "Escolha a classe da edificação." */
  classe: z.enum(["A", "B", "C"]).nullable(),
  grupoS3: z.enum(["1", "2", "3", "4", "5"]),
  reduzirS3Vedacao: z.boolean(),
  cpi: cpiSchema,
  modoQ: z.enum(["faixas", "topo"]),
  /** Alturas de corte das faixas das paredes (m); só valem no modo "faixas". */
  cortes: z.array(numero("A altura de corte")).max(MAX_CORTES, `Informe até ${MAX_CORTES} alturas de corte.`),
  ct: z.union([z.literal(0.01), z.literal(0.02), z.literal(0.04)]),
  altaTurbulencia: z.boolean(),
  confirmacoes: confirmacoesSchema,
  observacoes: z.string().trim().max(2000, "As observações aceitam até 2000 caracteres.").optional(),
});

export type ConteudoGalpao = z.infer<typeof conteudoSchema>;

// O documento tem de caber nas etapas comuns e nos tipos do motor (erro de compilação se divergir).
type Cabe<A, B> = A extends B ? true : never;
const _encaixe: [
  Cabe<ConteudoGalpao, DocLocal>,
  Cabe<ConteudoGalpao["geometria"]["cobertura"], Cobertura>,
  Cabe<ConteudoGalpao["geometria"]["inclinacao"]["modo"], ModoInclinacao>,
  Cabe<NonNullable<ConteudoGalpao["categoria"]>, Categoria>,
  Cabe<NonNullable<ConteudoGalpao["classe"]>, Classe>,
  Cabe<ConteudoGalpao["grupoS3"], GrupoS3>,
  Cabe<Exclude<ConteudoGalpao["cpi"], { tipo: "barlavento" }>, CondicaoCpi>,
] = [true, true, true, true, true, true, true];
void _encaixe;

/**
 * Estudo recém-criado: as partes comuns como as do edifício (nada lido, S1 plano), geometria em branco, sem categoria
 * nem classe, quatro faces permeáveis, q no topo e os padrões da calculadora.
 */
export function conteudoVazio(): ConteudoGalpao {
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
      platibanda: 0,
      inclinacao: { modo: "graus", valor: null },
      espacamentoPorticos: null,
      tercasCobertura: null,
      tercasFechamento: null,
    },
    categoria: null,
    classe: null,
    grupoS3: "3",
    reduzirS3Vedacao: false,
    cpi: { tipo: "quatro_faces" },
    modoQ: "topo",
    cortes: [],
    ct: 0.01,
    altaTurbulencia: false,
    confirmacoes,
  };
}

/** Lê o JSON gravado; `null` quando não passa no esquema (a tela avisa em vez de quebrar). */
export function lerConteudo(json: unknown): ConteudoGalpao | null {
  const r = conteudoSchema.safeParse(json);
  return r.success ? r.data : null;
}
