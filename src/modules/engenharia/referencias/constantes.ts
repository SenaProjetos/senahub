/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Tipos de referência técnica (client-safe — usado no form e como filtro). */
export const TIPOS_REFERENCIA = [
  { v: "artigo", l: "Artigo" },
  { v: "livro", l: "Livro" },
  { v: "nota_tecnica", l: "Nota técnica" },
  { v: "outro", l: "Outro" },
] as const;

export const TIPO_REFERENCIA_LABEL: Record<string, string> = Object.fromEntries(
  TIPOS_REFERENCIA.map((t) => [t.v, t.l]),
);

