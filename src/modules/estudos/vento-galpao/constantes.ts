/**
 * Constantes do estudo de vento em galpão sem Zod: o tipo persistido chega ao navegador (editor, `acesso.ts`) sem levar o
 * esquema do documento (`conteudo.ts`, só no servidor).
 */

/** `EstudoProjeto.tipo` do estudo de vento em galpão. Chave persistida: nunca mudar. */
export const TIPO_ESTUDO_VENTO_GALPAO = "vento_galpao";

/** Limites do documento (o esquema e a tela usam os mesmos). */
export const MAX_CORTES = 20;
export const MAX_CPI_INFORMADOS = 10;
