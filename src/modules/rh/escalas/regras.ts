/** Regras da grade que a tela também usa, sem Zod de propósito: o componente de cliente importa daqui e o Zod fica em `schemas.ts` (plano docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). */

/** Horas/dia da grade PADRÃO semeada para o estágio. Não é teto: o dia pode passar disso. */
export const HORAS_DIA_ESTAGIO = 6;
/** Jornada semanal máxima do estágio (Lei 11.788, art. 10, II). */
export const HORAS_SEMANA_ESTAGIO = 30;

/**
 * Motivo pelo qual a grade passa do teto semanal do estágio, ou `null` se cabe. Espelho de ponto é
 * assinado com hash em `EspelhoAceite` — gravar grade acima do teto documenta jornada ilegal.
 *
 * Só a SEMANA é travada, por decisão do dono (2026-09-24): o escritório compensa horários entre os
 * dias ("jogo de horas") quando o estagiário tem outros compromissos, então um dia pode passar de
 * 6h desde que a semana feche em até 30h.
 */
export function excessoJornadaEstagio(dias: { ativo: boolean; horasDia: number }[]): string | null {
  const ativos = dias.filter((d) => d.ativo);
  const semana = ativos.reduce((acc, d) => acc + d.horasDia, 0);
  if (semana > HORAS_SEMANA_ESTAGIO) {
    return `Estágio tem no máximo ${HORAS_SEMANA_ESTAGIO}h por semana (Lei 11.788) — esta grade soma ${semana}h.`;
  }
  return null;
}

/**
 * Contratações com grade padrão editável. `pj`, `autonomo_rpa` e `pro_labore` não têm jornada
 * controlada e ficam sem grade de propósito (ver nota em `EscalaContratacao` no schema).
 */
export const CONTRATACOES_COM_ESCALA = ["clt", "estagio"] as const;
export type ContratacaoComEscala = (typeof CONTRATACOES_COM_ESCALA)[number];

