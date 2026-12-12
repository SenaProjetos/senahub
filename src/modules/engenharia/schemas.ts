import { z } from "zod";

/** Metadata devolvida pela rota de upload, persistida pela action. */
const metaArquivo = z.object({
  caminho: z.string().min(1),
  nomeArquivo: z.string().min(1),
  mime: z.string().nullish(),
  tamanho: z.coerce.number().int().nonnegative(),
  hashSha256: z.string().nullish(),
});

export const criarPadraoSchema = z.object({
  titulo: z.string().trim().min(1, "Informe o título.").max(200),
  descricao: z.string().trim().max(2000).optional(),
  tipo: z.string().trim().optional(),
  /** "" ou ausente = padrão geral (sem disciplina). */
  disciplinaId: z.string().optional(),
  meta: metaArquivo,
});
export type CriarPadraoInput = z.infer<typeof criarPadraoSchema>;

const camposNorma = {
  numero: z.string().trim().min(1, "Informe o número.").max(120),
  titulo: z.string().trim().min(1, "Informe o título.").max(300),
  ano: z.coerce.number().int().gte(1900, "Ano inválido.").lte(2100, "Ano inválido."),
  /** Pastas de disciplina da norma. Vazio = pasta "Geral". */
  disciplinaIds: z.array(z.string().min(1)).max(40).default([]),
};

export const criarNormaSchema = z.object({ ...camposNorma, meta: metaArquivo });
export type CriarNormaInput = z.infer<typeof criarNormaSchema>;

/** Editar = metadados e pastas. Trocar o PDF é excluir e incluir de novo. */
export const editarNormaSchema = z.object({ id: z.string().min(1), ...camposNorma });
export type EditarNormaInput = z.infer<typeof editarNormaSchema>;

export const idSchema = z.object({ id: z.string().min(1) });
