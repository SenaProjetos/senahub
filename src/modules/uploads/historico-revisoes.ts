/**
 * Qual revisão o histórico do documento marca como "atual". PURO.
 *
 * Era a de maior número, sempre — e a revisão com todos os arquivos na lixeira continuava "atual"
 * enquanto a tabela já mostrava a anterior (caso CGA_GAS-ELE-PE-001, dez/2026). Atual = a de maior
 * número com algum arquivo fora da lixeira; a que só tem arquivo na lixeira ganha a marca própria.
 */
export type RevisaoDoHistorico = { numero: number; arquivos: readonly { excluido: boolean }[] };

/** Todos os arquivos da revisão estão na lixeira (revisão sem arquivo nenhum não conta). */
export function revisaoNaLixeira(r: RevisaoDoHistorico): boolean {
  return r.arquivos.length > 0 && r.arquivos.every((a) => a.excluido);
}

/** Número da revisão atual, ou `null` quando todas estão na lixeira. */
export function numeroDaRevisaoAtual(revisoes: readonly RevisaoDoHistorico[]): number | null {
  const vivas = revisoes.filter((r) => !revisaoNaLixeira(r));
  return vivas.length ? Math.max(...vivas.map((r) => r.numero)) : null;
}
