/**
 * Validação da entrada do vento (NBR 6123:2023) com Zod — o ÚNICO arquivo do motor com Zod.
 * O esquema confere a FORMA; as regras do edifício, do S1 e do Ca manual são as de `regras-entrada.ts` (puro), as
 * mesmas que o estudo do projeto usa no navegador. Usado pelo savefile, pelo estudo e pela calculadora avulsa.
 */

import { z } from "zod";
import { problemasDaEntrada, problemasDoCaManual, problemasDoS1, type ProblemaDaEntrada } from "./regras-entrada";

/** Cada problema das regras puras vira um erro do Zod no campo dele. */
const conferir =
  <T>(regras: (valor: T) => ProblemaDaEntrada[]) =>
  (valor: T, ctx: z.RefinementCtx) => {
    for (const p of regras(valor)) ctx.addIssue({ code: "custom", message: p.mensagem, path: p.caminho });
  };

const numero = (rotulo: string) => z.number({ error: `${rotulo}: informe um número.` });
const positivo = (rotulo: string) =>
  numero(rotulo).refine((n) => n > 0, { error: `${rotulo} deve ser maior que zero.` });

const categoriaSchema = z.enum(["I", "II", "III", "IV", "V"], { error: "Escolha a categoria de rugosidade." });
const classeSchema = z.enum(["A", "B", "C"], { error: "Escolha a classe da edificação." });
const grupoS3Schema = z.enum(["1", "2", "3", "4", "5"], { error: "Escolha o grupo do fator S3." });
const turbulenciaSchema = z.enum(["baixa", "alta"], { error: "Escolha a turbulência (baixa ou alta)." });
const sistemaSchema = z.enum(["concreto_sem_cortinas", "concreto_com_cortinas", "aco_soldada"], {
  error: "Escolha o sistema estrutural.",
});

const caManualForma = z.object({
  valor: numero("O Ca manual"),
  justificativa: z.string({ error: "Justifique o Ca manual." }).trim(),
});
const caManualSchema = caManualForma.superRefine(conferir(problemasDoCaManual));

const dadosTerreno = {
  dt: numero("A altura do talude ou morro (dt)"),
  thetaGraus: numero("A inclinação média da encosta"),
  distanciaAB: numero("A distância de A a B"),
  distanciaDeB: numero("A posição em relação a B"),
};

const taludeSchema = z.object({ tipo: z.literal("talude"), ...dadosTerreno });
const morroSchema = z.object({ tipo: z.literal("morro"), ...dadosTerreno });
const feicaoSchema = z.discriminatedUnion("tipo", [taludeSchema, morroSchema], {
  error: "Cada elevação da envoltória do S1 é um talude ou um morro.",
});

/** A forma do S1 sem as regras, para quem já confere o S1 nas regras do próprio esquema. */
export const s1Forma = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("plano") }),
    z.object({ tipo: z.literal("vale") }),
    z.object({ tipo: z.literal("direto"), valor: numero("O S1 informado") }),
    taludeSchema,
    morroSchema,
    z.object({
      tipo: z.literal("envoltoria"),
      feicoes: z.array(feicaoSchema, { error: "A envoltória do S1 precisa das elevações do terreno." }),
    }),
  ],
  { error: "Escolha o tipo de terreno do S1." },
);
export const s1Schema = s1Forma.superRefine(conferir(problemasDoS1));

const pavimentoSchema = z.object({
  nome: z.string({ error: "Dê um nome ao pavimento." }).trim(),
  cota: numero("A cota do pavimento"),
});

const faixaSchema = z.object({
  nome: z.string({ error: "Dê um nome à faixa." }).trim(),
  primeiro: z.number({ error: "Índice do primeiro pavimento da faixa inválido." }),
  ultimo: z.number({ error: "Índice do último pavimento da faixa inválido." }),
  larguraU: numero("A largura U da faixa"),
  larguraV: numero("A largura V da faixa"),
});

const s1PorDirecaoSchema = z.object({ 0: s1Forma, 90: s1Forma, 180: s1Forma, 270: s1Forma });

const ctSchema = z.union([z.literal(0.01), z.literal(0.02), z.literal(0.04)], {
  error: "O coeficiente de atrito Ct deve ser 0,01, 0,02 ou 0,04.",
});

const edificioForma = z.object({
  v0: numero("A velocidade básica V0"),
  categoria: categoriaSchema,
  grupoS3: grupoS3Schema,
  turbulencia: turbulenciaSchema,
  vizinhanca: z.boolean({ error: "Informe se há efeitos de vizinhança." }),
  fv: numero("O fator FV"),
  ct: ctSchema,
  sistema: sistemaSchema,
  cotaTerreno: numero("A cota do terreno"),
  topo: numero("A cota do topo"),
  pavimentos: z.array(pavimentoSchema, { error: "Informe os pavimentos." }),
  faixas: z.array(faixaSchema, { error: "Informe as faixas." }),
  s1: s1PorDirecaoSchema,
  caManual: z.record(z.string(), caManualForma, { error: "Ca manual inválido." }),
});

export const entradaEdificioSchema = edificioForma.superRefine(conferir(problemasDaEntrada));

const pressaoBase = z.object({
  v0: positivo("A velocidade básica V0"),
  categoria: categoriaSchema,
  classe: classeSchema,
  grupoS3: grupoS3Schema,
  z: numero("A altura z").refine((n) => n >= 0, { error: "A altura z não pode ser negativa." }),
  s1: s1Schema,
  forca: z
    .object({
      l1: positivo("A largura ℓ1"),
      l2: positivo("A largura ℓ2"),
      h: positivo("A altura h"),
      turbulencia: turbulenciaSchema,
      caManual: caManualSchema.optional(),
    })
    .optional(),
});

export const entradaPressaoSchema = pressaoBase;

export const entradaFerramentaSchema = z.discriminatedUnion(
  "modo",
  [
    pressaoBase.extend({ modo: z.literal("pressao") }),
    edificioForma.extend({ modo: z.literal("edificio") }).superRefine(conferir(problemasDaEntrada)),
  ],
  { error: "Escolha o modo de cálculo (pressão numa altura ou edifício)." },
);

export type EntradaEdificioValidada = z.infer<typeof entradaEdificioSchema>;
export type EntradaPressaoValidada = z.infer<typeof entradaPressaoSchema>;
export type EntradaFerramenta = z.infer<typeof entradaFerramentaSchema>;
