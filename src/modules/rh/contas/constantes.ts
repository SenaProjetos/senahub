/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Tipos de conta aceitos — mesma lista que existia em `User.tipoContaBancaria`. */
export const TIPOS_CONTA = ["corrente", "poupanca", "salario", "pagamento"] as const;

