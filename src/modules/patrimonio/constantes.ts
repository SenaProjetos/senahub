/** Constantes da tela, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

export const STATUS_ATIVO = ["ativo", "manutencao", "baixado"] as const;
export const STATUS_ATIVO_LABEL: Record<string, string> = {
  ativo: "Ativo",
  manutencao: "Em manutenção",
  baixado: "Baixado",
};
