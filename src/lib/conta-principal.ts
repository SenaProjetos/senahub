/**
 * Conta principal (R17 do dicionário de tarefas, spec 2026-12-03-dicionario-tarefas-design.md): a conta com acesso total
 * à plataforma — superusuário ou sócio ativo. É o mesmo par de `podeVerCusto` sem a permissão `ponto:custo`. Não é o
 * perfil "administrativo" do RH nem a gestão de RH. PURO: a sessão já traz `superUsuario` e `ehSocio` resolvidos.
 */
export function ehContaPrincipal(u: { superUsuario: boolean; ehSocio: boolean }): boolean {
  return u.superUsuario || u.ehSocio;
}

export const MOTIVO_SO_CONTA_PRINCIPAL = "Só as contas principais (superusuário e sócios) alteram o dicionário de tarefas.";
