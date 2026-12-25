import { z } from "zod";

import { ITENS_CONFIRMAVEIS, type ItemConfirmavel } from "@/modules/ferramentas/calc/vento/confirmacoes";
import type { ParametrosS1 } from "@/modules/ferramentas/calc/vento/s1";
import type { Categoria, Direcao } from "@/modules/ferramentas/calc/vento/tipos";

import { MAX_FAIXAS, type GeometriaIfc } from "./geometria-ifc";
import type { AmostraPerfil } from "./terreno/perfil";

/**
 * Documento do estudo de vento (NBR 6123:2023) — **puro**. É o JSON gravado em `EstudoProjeto.conteudo` quando
 * `tipo = "vento"`. Só ENTRADAS: os instantâneos lidos dos IFCs e do terreno também são entradas (a conta não muda se o
 * arquivo mudar depois); nenhum resultado do motor é gravado.
 *
 * - **Chaves em português, persistidas: nunca renomear.** Campo novo entra com `.default(...)`.
 * - O esquema confere a FORMA (número é número, coordenada na faixa). O que falta ou não fecha para o cálculo (V0
 *   zero, faixas que não cobrem os pavimentos, S1 com dt negativo…) é pendência de `entrada-do-estudo.ts`, que o
 *   engenheiro vê na tela — o documento grava no meio do preenchimento.
 * - Não importa o `calc/vento/entrada.ts` (o Zod do motor): este arquivo chega ao navegador pelo editor.
 */

export const TIPO_ESTUDO_VENTO = "vento";

export const MAX_GEOMETRIAS = 2;
export const MAX_PREDIOS = 20;
export const MAX_PAVIMENTOS_IFC = 300;
export const MAX_PONTOS_CONTORNO = 5000;
export { MAX_FAIXAS };
export const MAX_AMOSTRAS_PERFIL = 400;

const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });
const texto = (max: number) => z.string().max(max);
const avisos = z.array(texto(500)).max(50);

// ─── Instantâneo dos IFCs (forma de `geometria-ifc.ts`) ─────────────────────────────────────────────────────────

const pontoSchema = z.tuple([z.number(), z.number()]);

const pavimentoIfcSchema = z.object({
  globalId: texto(64),
  nome: texto(200),
  cota: z.number(),
  contorno: z.array(pontoSchema).max(MAX_PONTOS_CONTORNO),
  zMin: z.number(),
  zMax: z.number(),
  avisosCota: avisos,
  avisosContorno: avisos,
});

const predioIfcSchema = z.object({
  globalId: texto(64),
  nome: texto(200),
  pavimentos: z.array(pavimentoIfcSchema).max(MAX_PAVIMENTOS_IFC),
  topo: z.number(),
});

const geometriaIfcSchema = z.object({
  uploadId: z.string().min(1).max(60),
  predios: z.array(predioIfcSchema).max(MAX_PREDIOS),
});

// ─── S1 (forma de `calc/vento/s1.ts`) ────────────────────────────────────────────────────────────────────────────

const camposFeicao = {
  dt: numero("A altura dt do talude ou morro"),
  thetaGraus: numero("A inclinação θ da encosta"),
  distanciaAB: numero("A distância de A a B"),
  distanciaDeB: numero("A posição do prédio em relação a B"),
};
const feicaoSchema = z.object({ tipo: z.enum(["talude", "morro"]), ...camposFeicao });

const s1Schema = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("plano") }),
    z.object({ tipo: z.literal("vale") }),
    z.object({ tipo: z.literal("direto"), valor: numero("O S1 informado") }),
    z.object({ tipo: z.literal("talude"), ...camposFeicao }),
    z.object({ tipo: z.literal("morro"), ...camposFeicao }),
    z.object({ tipo: z.literal("envoltoria"), feicoes: z.array(feicaoSchema).min(1).max(10) }),
  ],
  { error: "Escolha o tipo de terreno do S1." },
);

const amostraSchema = z.object({ distancia: z.number(), cota: z.number() });
const perfilSchema = z.array(amostraSchema).max(MAX_AMOSTRAS_PERFIL);

// ─── Demais partes ───────────────────────────────────────────────────────────────────────────────────────────────

const faixaSchema = z.object({
  nome: z.string().trim().min(1, "Dê um nome à faixa.").max(60, "O nome da faixa aceita até 60 caracteres."),
  primeiro: z.number().int().min(0),
  ultimo: z.number().int().min(0),
  larguraU: numero("A largura U da faixa"),
  larguraV: numero("A largura V da faixa"),
});

/** Confirmação de um item; a justificativa só em `leituras_tabela` (obrigatória, na regra pura, com extrapolação ou extensão). */
export const confirmacaoSchema = z.object({
  assinatura: z.string().max(200_000),
  por: texto(200),
  em: texto(40),
  justificativa: z.string().max(2000, "A justificativa aceita até 2000 caracteres.").optional(),
});

const caManualSchema = z.object({
  valor: z.number().min(0),
  justificativa: z.string().max(500, "A justificativa do Ca manual aceita até 500 caracteres."),
  /** A faixa para a qual foi justificado (`BaseDoCa` em `entrada-do-estudo.ts`): mudou, o valor sai da conta até a pessoa reusar ou descartar. */
  base: texto(3000).nullable().default(null),
  /** Nome da faixa e vento de quando foi digitado: a lista dos vencidos mostra, e só no mesmo nome ele volta com um clique. */
  rotulo: texto(200).default(""),
});

const ITENS = ITENS_CONFIRMAVEIS as [ItemConfirmavel, ...ItemConfirmavel[]];

// ─── Partes comuns da família vento (o estudo do galpão reusa estas; forma persistida: nunca mudar) ─────────────

/** Local da obra: coordenadas, norte e de onde vieram. */
export const localSchema = z.object({
  latitude: numero("A latitude").min(-90, "A latitude vai de −90 a 90.").max(90, "A latitude vai de −90 a 90.").nullable(),
  longitude: numero("A longitude")
    .min(-180, "A longitude vai de −180 a 180.")
    .max(180, "A longitude vai de −180 a 180.")
    .nullable(),
  /** Ângulo do +Y do modelo até o norte verdadeiro, horário (convenção de `coordenacao/viewer/sol.ts`). */
  norteGraus: numero("O norte"),
  deOndeVeio: z.enum(["projeto", "digitado"]),
});

/** Velocidade básica: a sugerida pelas isopletas no ponto e a usada (0 = ainda não informada). */
export const v0Schema = z.object({
  sugerido: z.number().nullable(),
  valor: numero("A velocidade básica V0").min(0, "O V0 não pode ser negativo."),
});

/** Perfis do terreno nas quatro direções, para onde foram lidos e os avisos da leitura. */
export const terrenoSchema = z.object({
  perfis: z.object({ 0: perfilSchema, 90: perfilSchema, 180: perfilSchema, 270: perfilSchema }).nullable(),
  lidoEm: texto(40).nullable(),
  /** Para onde os perfis foram lidos: mudou o local, o norte ou os eixos, eles deixam de valer. */
  lidoPara: z
    .object({ latitude: z.number().nullable(), longitude: z.number().nullable(), norteGraus: z.number(), anguloEixoUGraus: z.number() })
    .nullable()
    .default(null),
  /** Avisos da leitura por direção (trecho sem dado tratado como mar): valem enquanto os perfis valem. */
  avisos: z
    .object({ 0: texto(500), 90: texto(500), 180: texto(500), 270: texto(500) })
    .partial()
    .default({}),
});

/** O S1 de cada direção. */
export const s1PorDirecaoSchema = z.object({ 0: s1Schema, 90: s1Schema, 180: s1Schema, 270: s1Schema });

/** Confirmações dos itens, pela assinatura do valor confirmado. */
export const confirmacoesSchema = z.partialRecord(z.enum(ITENS), confirmacaoSchema);

export const conteudoSchema = z.object({
  local: localSchema,
  v0: v0Schema,
  modelos: z.object({
    estruturalUploadId: z.string().max(60).nullable(),
    arquiteturaUploadId: z.string().max(60).nullable(),
    predioGlobalId: texto(64).nullable(),
    lidoEm: texto(40).nullable(),
    geometria: z.array(geometriaIfcSchema).max(MAX_GEOMETRIAS),
  }),
  eixos: z.object({ anguloGraus: numero("O giro dos eixos U/V") }),
  cotaTerreno: numero("A cota do terreno"),
  faixas: z.array(faixaSchema).max(MAX_FAIXAS, `O estudo aceita até ${MAX_FAIXAS} faixas.`),
  /** Giro dos eixos em que as larguras das faixas foram medidas ou conferidas; nulo = ainda sem medida. */
  largurasMedidasEm: z.number().nullable().default(null),
  /** Cota do terreno para a qual as faixas foram propostas ou conferidas; nulo = ainda sem faixas conferidas. */
  faixasParaCota: z.number().nullable().default(null),
  terreno: terrenoSchema,
  s1: s1PorDirecaoSchema,
  /** Sem padrão: nula é a pendência "Escolha a categoria de rugosidade." */
  categoria: z.enum(["I", "II", "III", "IV", "V"]).nullable(),
  grupoS3: z.enum(["1", "2", "3", "4", "5"]),
  turbulencia: z.enum(["baixa", "alta"]),
  vizinhanca: z.boolean(),
  fv: numero("O fator FV"),
  ct: z.union([z.literal(0.01), z.literal(0.02), z.literal(0.04)]),
  sistema: z.enum(["concreto_sem_cortinas", "concreto_com_cortinas", "aco_soldada"]),
  /** Chave `${faixa}:${0 | 90}`, a mesma do motor; índice além das faixas = Ca guardado de uma faixa que saiu. */
  caManual: z.record(z.string().regex(/^\d+:(0|90)$/), caManualSchema),
  confirmacoes: confirmacoesSchema,
  observacoes: z.string().trim().max(2000, "As observações aceitam até 2000 caracteres.").optional(),
});

export type ConteudoVento = z.infer<typeof conteudoSchema>;

/**
 * A parte do documento que as etapas Local e Terreno leem e escrevem. O estudo do edifício e o do galpão têm as duas
 * (o galpão com os eixos fixos em 0°: o X do galpão é o eixo U).
 */
export type DocLocal = Pick<ConteudoVento, "local" | "v0" | "terreno" | "eixos" | "s1" | "confirmacoes">;

// O documento tem de caber nos tipos do motor e da leitura do IFC (erro de compilação se divergir).
type Cabe<A, B> = A extends B ? true : never;
const _encaixe: [
  Cabe<ConteudoVento["s1"][Direcao], ParametrosS1>,
  Cabe<ConteudoVento["modelos"]["geometria"][number], GeometriaIfc>,
  Cabe<NonNullable<ConteudoVento["terreno"]["perfis"]>[Direcao][number], AmostraPerfil>,
  Cabe<NonNullable<ConteudoVento["categoria"]>, Categoria>,
] = [true, true, true, true];
void _encaixe;

const PLANO = { tipo: "plano" } as const;

/** Estudo recém-criado: nada lido, sem categoria, S1 plano nas quatro direções e os padrões da calculadora. */
export function conteudoVazio(): ConteudoVento {
  return {
    local: { latitude: null, longitude: null, norteGraus: 0, deOndeVeio: "digitado" },
    v0: { sugerido: null, valor: 0 },
    modelos: { estruturalUploadId: null, arquiteturaUploadId: null, predioGlobalId: null, lidoEm: null, geometria: [] },
    eixos: { anguloGraus: 0 },
    cotaTerreno: 0,
    faixas: [],
    largurasMedidasEm: null,
    faixasParaCota: null,
    terreno: { perfis: null, lidoEm: null, lidoPara: null, avisos: {} },
    s1: { 0: { ...PLANO }, 90: { ...PLANO }, 180: { ...PLANO }, 270: { ...PLANO } },
    categoria: null,
    grupoS3: "3",
    turbulencia: "baixa",
    vizinhanca: false,
    fv: 1,
    ct: 0.01,
    sistema: "concreto_sem_cortinas",
    caManual: {},
    confirmacoes: {},
  };
}

/** Lê o JSON gravado; `null` quando não passa no esquema (a tela avisa em vez de quebrar). */
export function lerConteudo(json: unknown): ConteudoVento | null {
  const r = conteudoSchema.safeParse(json);
  return r.success ? r.data : null;
}
