/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Opções comuns de categoria de cliente (campo livre — string?). */
export const CATEGORIAS_CLIENTE = [
  "Público",
  "Privado",
  "Construtora",
  "Incorporadora",
  "Franquia",
  "Pessoa física",
  "Outro",
] as const;

