/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** UFs + os dois valores não-geográficos que a spec §10 exige no filtro de Estado. */
export const UFS = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

/** `NA` = não aplicável (software nacional, §15 mostra "—"). Guardado como valor, não como null,
 *  para distinguir "não se aplica" de "ninguém preencheu ainda". */
export const ESTADOS = [...UFS, "NACIONAL", "NA"] as const;

