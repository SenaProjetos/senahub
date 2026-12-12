/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

export const ALVO_TIPOS = [
  "todos",
  "categoria",
  "usuarios",
  "setor",
  "contratacao",
  "perfil",
] as const;
export type AvisoAlvoTipo = (typeof ALVO_TIPOS)[number];

export const SETORES = ["diretoria", "administrativo", "juridico", "engenharia", "ti"] as const;
export const CONTRATACOES = ["clt", "estagio", "pj", "autonomo_rpa", "pro_labore"] as const;

