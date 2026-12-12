/**
 * Schema dos parâmetros da página de relatórios (visão salva) — fora de `parametros.ts`, que a tela importa, para o Zod
 * não ir ao navegador.
 */
import { z } from "zod";
import {
  CHAVES_FILTRO,
  CHAVES_POR_MAPA_MAX,
  COMPARAR,
  CRITERIOS,
  DIA,
  DIMENSOES,
  ORDENS,
  TIPOS_GRAFICO,
  UNIDADES,
  VISOES,
  diaValido,
  inicioMinimo,
  type ChaveFiltro,
} from "./parametros";

const ID = z.string().min(1).max(64);

/** Valida o objeto inteiro (visão salva): dias que existem, início até o fim e no máximo 10 anos. */
export const parametrosSchema = z
  .object({
  visao: z.enum(VISOES),
  de: z.string().regex(DIA),
  ate: z.string().regex(DIA),
  unidade: z.enum(UNIDADES),
  agrupar: z.enum(DIMENSOES),
  criterio: z.enum(CRITERIOS),
  comparar: z.enum(COMPARAR).nullable(),
  incluirAndamento: z.boolean(),
  top: z.union([z.literal(5), z.literal(10), z.literal(20)]),
  ordem: z.enum(ORDENS),
  filtros: z.object(Object.fromEntries(CHAVES_FILTRO.map((k) => [k, z.array(ID).max(200)])) as Record<ChaveFiltro, z.ZodArray<typeof ID>>),
  graficos: z
    .record(z.string().max(32), z.enum(TIPOS_GRAFICO))
    .refine((r) => Object.keys(r).length <= CHAVES_POR_MAPA_MAX, "Gráficos demais."),
  agrupamentos: z
    .record(z.string().max(32), z.enum(DIMENSOES))
    .refine((r) => Object.keys(r).length <= CHAVES_POR_MAPA_MAX, "Agrupamentos demais.")
    .default({}),
  serie: ID.nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (!diaValido(v.de)) ctx.addIssue({ code: "custom", path: ["de"], message: "Dia inválido." });
    if (!diaValido(v.ate)) ctx.addIssue({ code: "custom", path: ["ate"], message: "Dia inválido." });
    if (!diaValido(v.de) || !diaValido(v.ate)) return;
    if (v.de > v.ate) ctx.addIssue({ code: "custom", path: ["de"], message: "O início vem depois do fim." });
    else if (v.de < inicioMinimo(v.ate)) ctx.addIssue({ code: "custom", path: ["de"], message: "O período passa de 10 anos." });
  });

