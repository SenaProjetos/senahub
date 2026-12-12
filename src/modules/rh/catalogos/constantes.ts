/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Espelha o enum Prisma `Setor` (mesma lista usada em `rh/funcionarios/actions.ts`). */
export const SETOR_VALUES = ["diretoria", "administrativo", "juridico", "engenharia", "ti"] as const;

