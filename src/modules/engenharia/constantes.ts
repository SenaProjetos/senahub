/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Tipos de padrão técnico (client-safe — usado no form e como validação leve). */
export const TIPOS_PADRAO = [
  { v: "prancha", l: "Prancha" },
  { v: "carimbo", l: "Carimbo" },
  { v: "detalhe", l: "Detalhe" },
  { v: "nota", l: "Nota / memorial" },
  { v: "outro", l: "Outro" },
] as const;

export const TIPO_PADRAO_LABEL: Record<string, string> = Object.fromEntries(
  TIPOS_PADRAO.map((t) => [t.v, t.l]),
);

