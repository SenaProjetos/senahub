/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Teto de conflitos por execução: acima disso a regra é ampla demais para tratar um a um (e o envio fica pesado). */
export const MAXIMO_CONFLITOS_POR_EXECUCAO = 5000;

