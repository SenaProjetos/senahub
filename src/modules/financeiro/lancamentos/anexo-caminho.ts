/**
 * Caminho de anexo de lançamento: só o que a rota de upload grava (pasta fixa + 24 hex + extensão simples). A action
 * recebe o caminho do cliente; sem esta regra, quem tem `financeiro:gerir` ligaria a um lançamento — e depois baixaria
 * ou apagaria pelo anexo — um arquivo de outra área do storage.
 */
export const PASTA_ANEXO_LANCAMENTO = "financeiro/lancamentos";
export const PASTA_COMPROVANTE_PRODUCAO = "financeiro/folha-projetistas/comprovantes";

/** Teto do arquivo anexado (o mesmo das rotas de upload). */
export const MAX_ANEXO_BYTES = 25 * 1024 * 1024;

export const MOTIVO_CAMINHO_ANEXO = "Arquivo inválido: envie o arquivo de novo.";

export function caminhoDeAnexoValido(caminho: string, pasta: string): boolean {
  if (!caminho.startsWith(`${pasta}/`)) return false;
  return /^[0-9a-f]{24}(\.[a-z0-9]{1,10})?$/.test(caminho.slice(pasta.length + 1));
}
