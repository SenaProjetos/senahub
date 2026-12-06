import { z } from "zod";

/** Teto de conflitos por execução: acima disso a regra é ampla demais para tratar um a um (e o envio fica pesado). */
export const MAXIMO_CONFLITOS_POR_EXECUCAO = 5000;

const id = z.string().min(1).max(64);
const texto = (max: number) => z.string().trim().max(max, `Use até ${max.toLocaleString("pt-BR")} caracteres.`);

export const criterioSchema = z.object({
  serie: z.string().min(1).max(400),
  pavimento: z.string().max(200).optional(),
  classe: z.string().max(80).optional(),
  tipo: z.string().max(300).optional(),
});

export const selecaoSchema = z.array(criterioSchema).max(500, "Seleção grande demais: junte os itens marcando o nível de cima na árvore.");

export const nomeTesteSchema = texto(120).min(1, "Dê um nome ao teste.");

export const regraTesteSchema = z.object({
  nome: nomeTesteSchema,
  selecaoA: selecaoSchema,
  selecaoB: selecaoSchema,
  toleranciaMm: z.number().min(0, "A tolerância vai de 0 a 1.000 mm.").max(1000, "A tolerância vai de 0 a 1.000 mm."),
  refinarPorMalha: z.boolean(),
});

export const criarTesteSchema = regraTesteSchema.extend({ projetoId: id });

export const salvarRegraSchema = regraTesteSchema.extend({ testeId: id, versao: z.number().int().min(1) });

export const idTesteSchema = z.object({ testeId: id });

/**
 * Um conflito achado nesta execução. Os modelos vão pelo índice da lista `modelos`, e nomes, classes e pavimento pelo
 * índice da lista `nomes`: o envio fica pequeno (5.000 conflitos cabem no limite de 1 MB de uma action).
 */
export const itemExecucaoSchema = z.object({
  a: z.string().min(1).max(64),
  b: z.string().min(1).max(64),
  ua: z.number().int().min(0),
  ub: z.number().int().min(0),
  na: z.number().int().min(-1),
  nb: z.number().int().min(-1),
  ca: z.number().int().min(-1),
  cb: z.number().int().min(-1),
  pav: z.number().int().min(-1),
  p: z.number().finite(),
  caixa: z.boolean(),
});

export const registrarExecucaoSchema = z.object({
  testeId: id,
  versao: z.number().int().min(1),
  modelos: z.array(z.object({ serie: z.string().min(1).max(400), uploadId: z.string().min(1).max(64) })).min(1).max(50),
  nomes: z.array(z.string().max(400)).max(30000),
  itens: z
    .array(itemExecucaoSchema)
    .max(
      MAXIMO_CONFLITOS_POR_EXECUCAO,
      `Mais de ${MAXIMO_CONFLITOS_POR_EXECUCAO.toLocaleString("pt-BR")} conflitos: a regra está ampla demais. Divida o teste (por pavimento ou por tipo).`,
    ),
});

const idsConflitos = z.array(id).min(1).max(MAXIMO_CONFLITOS_POR_EXECUCAO);

export const mudarSituacaoSchema = z.object({
  ids: idsConflitos,
  situacao: z.enum(["revisado", "aprovado", "resolvido"]),
});

export const atribuirSchema = z.object({ ids: idsConflitos, disciplinaId: id.nullable() });

export const comentarSchema = z.object({ id, comentario: texto(2000) });

export const criarGrupoSchema = z.object({
  testeId: id,
  nome: texto(120).min(1, "Dê um nome ao grupo."),
  ids: z.array(id).max(MAXIMO_CONFLITOS_POR_EXECUCAO),
});

export const moverParaGrupoSchema = z.object({ ids: idsConflitos, grupoId: id.nullable() });

export const editarGrupoSchema = z.object({
  grupoId: id,
  nome: texto(120).min(1, "Dê um nome ao grupo."),
  comentario: texto(2000),
});

export const idGrupoSchema = z.object({ grupoId: id });

export const criarConjuntoSchema = z.object({
  projetoId: id,
  nome: texto(120).min(1, "Dê um nome ao conjunto."),
  criterios: selecaoSchema.min(1, "Marque algo na árvore antes de salvar o conjunto."),
});

export const idConjuntoSchema = z.object({ conjuntoId: id });
