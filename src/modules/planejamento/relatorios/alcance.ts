import type { Alcance } from "./tipos";

/**
 * O que quem pede pode ver nos relatórios (spec §5.2). PURO: quem chama já resolveu as permissões.
 * - projetos: empresa toda para superusuário, sócio e escopo global; senão os que a pessoa enxerga (`escopoProjeto`);
 * - pessoas (R21): horas de outras pessoas só para coordenação e sócios (e superusuário);
 * - custo (R28) e datas (atraso/duração) seguem as permissões que já existem.
 */
export function alcanceDoRelatorio(v: {
  superUsuario: boolean;
  ehSocio: boolean;
  escopoGlobal: boolean;
  coordenador: boolean;
  podeVerCusto: boolean;
  podeVerDatas: boolean;
}): Alcance {
  return {
    projetos: v.superUsuario || v.ehSocio || v.escopoGlobal ? "todos" : "escopo",
    pessoas: v.superUsuario || v.ehSocio || v.coordenador ? "todas" : "so_eu",
    custo: v.podeVerCusto,
    datas: v.podeVerDatas,
  };
}
