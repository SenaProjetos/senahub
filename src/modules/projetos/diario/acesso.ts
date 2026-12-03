/**
 * Regras de acesso PURAS do diário de projeto (sem I/O — testáveis).
 * Escrita numa disciplina: responsável dela ou quem atua em disciplina alheia.
 * Edição/exclusão de uma entrada: autor da entrada ou quem atua em disciplina alheia.
 *
 * `atuaEmDisciplinaAlheia` é `projetos:atuar_disciplina_alheia` já resolvido pelo chamador
 * (`podeAtuarEmDisciplinaAlheia`). Até 2026-09-15 estas funções recebiam o `role` e decidiam pelo
 * papel (`GLOBAL_ROLES`).
 */

/** Pode escrever no diário da disciplina: responsável dela OU atua em disciplina alheia. */
export function podeEscreverNoDiario(params: {
  atuaEmDisciplinaAlheia: boolean;
  ehResponsavelDaDisciplina: boolean;
}): boolean {
  return params.atuaEmDisciplinaAlheia || params.ehResponsavelDaDisciplina;
}

/**
 * Pode escrever no diário da COORDENAÇÃO (entrada sem disciplina, vale para o projeto inteiro):
 * coordenador do projeto (perfil Coordenador que enxerga o projeto, `projetos/coordenacao.ts`) OU atua em disciplina alheia.
 */
export function podeEscreverNaCoordenacao(params: {
  atuaEmDisciplinaAlheia: boolean;
  ehCoordenadorDoProjeto: boolean;
}): boolean {
  return params.atuaEmDisciplinaAlheia || params.ehCoordenadorDoProjeto;
}

/** Frase de quem não pode escrever no diário da coordenação: a action recusa com ela e o botão desabilitado a mostra. */
export const MOTIVO_SO_COORDENACAO =
  "Só o coordenador do projeto (ou quem coordena as disciplinas) pode escrever no diário da coordenação.";

/** Pode editar/excluir uma entrada: autor dela OU atua em disciplina alheia. */
export function podeGerirEntrada(params: {
  userId: string;
  atuaEmDisciplinaAlheia: boolean;
  autorId: string;
}): boolean {
  return params.atuaEmDisciplinaAlheia || params.userId === params.autorId;
}
