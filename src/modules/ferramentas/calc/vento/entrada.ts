/**
 * Validação da entrada do vento (NBR 6123:2023) com Zod — o ÚNICO arquivo do motor com Zod.
 * Mensagens em pt-BR, ditas para o engenheiro corrigir. Usado pelo savefile, pelo estudo e
 * pela calculadora avulsa.
 */

import { z } from "zod";
import { periodoFundamental } from "./fatores";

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

const caManualSchema = z.object({
  valor: positivo("O Ca manual"),
  justificativa: z
    .string({ error: "Justifique o Ca manual." })
    .trim()
    .min(1, "Justifique o Ca manual: a norma exige o motivo de usar um valor fora do ábaco."),
});

const dadosTerreno = {
  dt: positivo("A altura do talude ou morro (dt)"),
  thetaGraus: numero("A inclinação média da encosta").refine((n) => n >= 0, {
    error: "A inclinação média da encosta não pode ser negativa.",
  }),
  distanciaAB: positivo("A distância de A a B"),
  distanciaDeB: numero("A posição em relação a B"),
};

const taludeSchema = z.object({ tipo: z.literal("talude"), ...dadosTerreno });
const morroSchema = z.object({ tipo: z.literal("morro"), ...dadosTerreno });
const feicaoSchema = z.discriminatedUnion("tipo", [taludeSchema, morroSchema], {
  error: "Cada elevação da envoltória do S1 é um talude ou um morro.",
});

export const s1Schema = z.discriminatedUnion(
  "tipo",
  [
    z.object({ tipo: z.literal("plano") }),
    z.object({ tipo: z.literal("vale") }),
    z.object({ tipo: z.literal("direto"), valor: positivo("O S1 informado") }),
    taludeSchema,
    morroSchema,
    z.object({
      tipo: z.literal("envoltoria"),
      feicoes: z
        .array(feicaoSchema, { error: "A envoltória do S1 precisa das elevações do terreno." })
        .min(1, "A envoltória do S1 precisa de ao menos uma elevação do terreno."),
    }),
  ],
  { error: "Escolha o tipo de terreno do S1." },
);

const pavimentoSchema = z.object({
  nome: z.string({ error: "Dê um nome ao pavimento." }).trim().min(1, "Dê um nome ao pavimento."),
  cota: numero("A cota do pavimento"),
});

const faixaSchema = z.object({
  nome: z.string({ error: "Dê um nome à faixa." }).trim().min(1, "Dê um nome à faixa."),
  primeiro: z.number({ error: "Índice do primeiro pavimento da faixa inválido." }).int().min(0),
  ultimo: z.number({ error: "Índice do último pavimento da faixa inválido." }).int().min(0),
  larguraU: positivo("A largura U da faixa"),
  larguraV: positivo("A largura V da faixa"),
});

const s1PorDirecaoSchema = z.object({ 0: s1Schema, 90: s1Schema, 180: s1Schema, 270: s1Schema });

const ctSchema = z.union([z.literal(0.01), z.literal(0.02), z.literal(0.04)], {
  error: "O coeficiente de atrito Ct deve ser 0,01, 0,02 ou 0,04.",
});

const edificioBase = z.object({
  v0: positivo("A velocidade básica V0"),
  categoria: categoriaSchema,
  grupoS3: grupoS3Schema,
  turbulencia: turbulenciaSchema,
  vizinhanca: z.boolean({ error: "Informe se há efeitos de vizinhança." }),
  fv: positivo("O fator FV"),
  ct: ctSchema,
  sistema: sistemaSchema,
  cotaTerreno: numero("A cota do terreno"),
  topo: numero("A cota do topo"),
  pavimentos: z.array(pavimentoSchema, { error: "Informe os pavimentos." }),
  faixas: z.array(faixaSchema, { error: "Informe as faixas." }),
  s1: s1PorDirecaoSchema,
  caManual: z.record(z.string(), caManualSchema, { error: "Ca manual inválido." }),
});

type EntradaBase = z.infer<typeof edificioBase>;

/** Regras entre campos; cada frase diz o que corrigir. */
function validarEdificio(e: EntradaBase, ctx: z.RefinementCtx) {
  const erro = (message: string, path: (string | number)[] = []) =>
    ctx.addIssue({ code: "custom", message, path });

  if (!(e.topo > e.cotaTerreno)) {
    erro("A cota do topo deve ficar acima da cota do terreno.", ["topo"]);
  }

  const n = e.pavimentos.length;
  for (let i = 1; i < n; i++) {
    if (!(e.pavimentos[i].cota > e.pavimentos[i - 1].cota)) {
      erro(`As cotas dos pavimentos devem crescer: "${e.pavimentos[i].nome}" não fica acima do anterior.`, [
        "pavimentos",
        i,
        "cota",
      ]);
    }
  }
  if (n > 0 && e.pavimentos[n - 1].cota > e.topo) {
    erro("O último pavimento não pode ficar acima da cota do topo.", ["pavimentos", n - 1, "cota"]);
  }
  const primeiroAcima = e.pavimentos.findIndex((p) => p.cota >= e.cotaTerreno);
  if (primeiroAcima < 0) {
    erro("Informe ao menos um pavimento na cota do terreno ou acima dela.", ["pavimentos"]);
  }

  // As faixas, em ordem, cobrem sem lacuna nem sobreposição os pavimentos acima do terreno.
  if (e.faixas.length === 0) {
    erro("Informe ao menos uma faixa (embasamento e/ou torre).", ["faixas"]);
  } else if (primeiroAcima >= 0) {
    let esperado = primeiroAcima;
    e.faixas.forEach((f, k) => {
      if (f.ultimo < f.primeiro || f.ultimo >= n) {
        erro(`A faixa "${f.nome}" aponta para pavimentos que não existem.`, ["faixas", k]);
      } else if (f.primeiro !== esperado) {
        erro(
          `A faixa "${f.nome}" deve começar no pavimento ${esperado + 1} da lista: as faixas cobrem ` +
            "os pavimentos acima do terreno em sequência, sem lacuna nem sobreposição.",
          ["faixas", k, "primeiro"],
        );
      }
      esperado = f.ultimo + 1;
    });
    if (esperado !== n && e.faixas.every((f) => f.ultimo >= f.primeiro && f.ultimo < n)) {
      erro("As faixas não chegam ao último pavimento: estenda a faixa de cima.", ["faixas"]);
    }
  }

  for (const chave of Object.keys(e.caManual)) {
    const m = /^(\d+):(0|90)$/.exec(chave);
    if (!m || Number(m[1]) >= e.faixas.length) {
      erro(`O Ca manual "${chave}" não corresponde a nenhuma faixa e direção (0 ou 90).`, ["caManual", chave]);
    }
  }

  const h = e.topo - e.cotaTerreno;
  if (h > 0 && periodoFundamental(e.sistema, h) <= 0) {
    erro(
      "Com esse sistema estrutural a altura é pequena demais para a fórmula do período fundamental " +
        "(T1 sai nulo ou negativo). Confira o topo e o terreno ou escolha outro sistema.",
      ["topo"],
    );
  }
}

export const entradaEdificioSchema = edificioBase.superRefine(validarEdificio);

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
    edificioBase.extend({ modo: z.literal("edificio") }).superRefine(validarEdificio),
  ],
  { error: "Escolha o modo de cálculo (pressão numa altura ou edifício)." },
);

export type EntradaEdificioValidada = z.infer<typeof entradaEdificioSchema>;
export type EntradaPressaoValidada = z.infer<typeof entradaPressaoSchema>;
export type EntradaFerramenta = z.infer<typeof entradaFerramentaSchema>;
