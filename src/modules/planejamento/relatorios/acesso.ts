/**
 * O portão dos relatórios por tarefa fora da página (rota do Excel, atalho na aba Resultados). A página passa por
 * `requirePermission("planejamento", "relatorios")`, cujo piso de sócio NÃO cobre esta permissão (ela não está em
 * PERMISSOES_BASE): quem decide é só `can`. PURO.
 */
export type ContaDoPortao = { ativo: boolean; tipo: string; mustChangePassword: boolean };

/** `permitido` = `can(user, "planejamento", "relatorios")`. */
export function podeAbrirRelatorios(u: ContaDoPortao, permitido: boolean): boolean {
  return u.ativo && u.tipo === "interno" && !u.mustChangePassword && permitido;
}
