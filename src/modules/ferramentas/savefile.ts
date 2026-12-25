/**
 * Serialização e parse do arquivo de salvamento portátil (.shcalc.json).
 * Puro — sem I/O, sem Prisma. Roda tanto no cliente quanto no servidor.
 */

import { z } from "zod";
import { entradaSchema as unitConvertSchema } from "./calc/unit-convert";
import { entradaSchema as sectionSchema } from "./calc/section-properties";
import { entradaSchema as beamFlexureSchema } from "./calc/concrete-beam-flexure";
import { entradaSchema as anchorageSchema } from "./calc/rebar-anchorage";
import { entradaSchema as steelSummarySchema } from "./calc/steel-summary";
import { entradaSchema as pileSptSchema } from "./calc/pile-spt";
import { entradaSchema as loadDescentSchema } from "./calc/load-descent";
import { entradaSchema as actionCombosSchema } from "./calc/action-combos";
import { entradaSchema as concreteColumnSchema } from "./calc/concrete-column";
import { entradaSchema as slabBaresSchema } from "./calc/slab-bares";
import { entradaSchema as stairSchema } from "./calc/stair";
import { entradaSchema as punchingSchema } from "./calc/punching";
import { entradaSchema as footingSchema } from "./calc/footing";
import { entradaSchema as eccentricFootingSchema } from "./calc/eccentric-footing";
import { entradaSchema as sapataSptSchema } from "./calc/sapata-spt";
import { entradaSchema as recalqueSchema } from "./calc/recalque-fundacao";
import { entradaSchema as reservoirSchema } from "./calc/reservoir";
import { entradaSchema as electricalDemandSchema } from "./calc/electrical-demand";
import { entradaSchema as pumpRecalqueSchema } from "./calc/pump-recalque";
import { entradaSchema as poolPumpSchema } from "./calc/pool-pump";
import { entradaSchema as soilInfiltrationSchema } from "./calc/soil-infiltration";
import { entradaFerramentaSchema as ventoSchema } from "./calc/vento/entrada";
import { entradaGalpaoSchema as ventoGalpaoSchema } from "./calc/vento/estruturas/galpao/entrada-schema";
import { entradaCoberturaSchema as ventoCoberturaSchema } from "./calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { entradaArcoSchema as ventoArcoSchema } from "./calc/vento/estruturas/arco/entrada-schema";

export const SAVEFILE_APP = "senahub" as const;
export const SAVEFILE_KIND = "shcalc" as const;

/** Schema do cabeçalho comum a qualquer ferramenta. */
const headerSchema = z.object({
  app: z.literal(SAVEFILE_APP),
  kind: z.literal(SAVEFILE_KIND),
  ferramenta: z.string().min(1),
  versaoCalc: z.number().int().positive(),
  titulo: z.string().min(1),
  norma: z.string().optional(),
  geradoEm: z.string().datetime(),
});

/** Schemas de entradas por ferramenta (adicionar aqui à medida que novas ferramentas forem criadas). */
const ENTRADAS_SCHEMAS: Record<string, z.ZodTypeAny> = {
  "conversor-unidades": unitConvertSchema,
  "propriedades-secao": sectionSchema,
  "viga-concreto": beamFlexureSchema,
  "pilar-concreto": concreteColumnSchema,
  "laje-macica": slabBaresSchema,
  "puncao": punchingSchema,
  "escada": stairSchema,
  "sapata-isolada": footingSchema,
  "sapata-excentrica": eccentricFootingSchema,
  "ancoragem": anchorageSchema,
  "resumo-aco": steelSummarySchema,
  "descida-cargas": loadDescentSchema,
  "combinacoes-acoes": actionCombosSchema,
  "estaca-spt": pileSptSchema,
  "sapata-spt": sapataSptSchema,
  "recalque-fundacao": recalqueSchema,
  "reservatorios": reservoirSchema,
  "corrente-demanda": electricalDemandSchema,
  "bomba-recalque": pumpRecalqueSchema,
  "bomba-piscina": poolPumpSchema,
  "esgoto-infiltracao": soilInfiltrationSchema,
  "vento-nbr6123-2023": ventoSchema,
  "vento-galpao-nbr6123-2023": ventoGalpaoSchema,
  "vento-cobertura-isolada-nbr6123-2023": ventoCoberturaSchema,
  "vento-arco-nbr6123-2023": ventoArcoSchema,
};

/** Ferramentas cujo schema já fala com o engenheiro em pt-BR: a primeira mensagem dele vai junto do erro. */
const COM_MENSAGEM_DO_SCHEMA = new Set([
  "vento-nbr6123-2023",
  "vento-galpao-nbr6123-2023",
  "vento-cobertura-isolada-nbr6123-2023",
  "vento-arco-nbr6123-2023",
]);

const savefileSchema = headerSchema.extend({
  entradas: z.record(z.string(), z.unknown()),
});

export type ShcalcFile = z.infer<typeof savefileSchema>;

type SerializarInput = {
  ferramenta: string;
  versaoCalc: number;
  titulo: string;
  norma?: string;
  entradas: Record<string, unknown>;
};

/** Serializa um cálculo para o formato .shcalc.json (string JSON). */
export function serializar(input: SerializarInput): string {
  const file: ShcalcFile = {
    app: SAVEFILE_APP,
    kind: SAVEFILE_KIND,
    ferramenta: input.ferramenta,
    versaoCalc: input.versaoCalc,
    titulo: input.titulo,
    norma: input.norma,
    geradoEm: new Date().toISOString(),
    entradas: input.entradas,
  };
  return JSON.stringify(file, null, 2);
}

export type ParseResult =
  | { ok: true; data: ShcalcFile }
  | { ok: false; erro: string };

/**
 * Lê e valida um arquivo .shcalc.json.
 * Valida o header e as entradas usando o schema da ferramenta alvo.
 * Retorna { ok: false, erro } com mensagem amigável em caso de falha.
 */
export function parse(json: string, ferramentaEsperada?: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, erro: "Arquivo inválido: não é um JSON válido." };
  }

  const header = savefileSchema.safeParse(raw);
  if (!header.success) {
    return {
      ok: false,
      erro: "Arquivo inválido: não é um arquivo de salvamento SenaHub (.shcalc).",
    };
  }

  const data = header.data;

  if (ferramentaEsperada && data.ferramenta !== ferramentaEsperada) {
    return {
      ok: false,
      erro: `Este arquivo é de "${data.ferramenta}", não de "${ferramentaEsperada}". Abra-o na ferramenta correta.`,
    };
  }

  const entradasSchema = ENTRADAS_SCHEMAS[data.ferramenta];
  if (entradasSchema) {
    const validacao = entradasSchema.safeParse(data.entradas);
    if (!validacao.success) {
      const detalhe = COM_MENSAGEM_DO_SCHEMA.has(data.ferramenta) ? validacao.error.issues[0]?.message : undefined;
      return {
        ok: false,
        erro:
          `Entradas incompatíveis com a versão atual da ferramenta "${data.ferramenta}". O arquivo pode ser de uma versão mais antiga.` +
          (detalhe ? ` ${detalhe}` : ""),
      };
    }
  }

  return { ok: true, data };
}
