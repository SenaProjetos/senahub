/**
 * O que atravessa a fronteira servidor → tela e servidor → Excel (mapas viram arrays para serializar). PURO.
 */
import type { relatorioConcluidas } from "./motor-concluidas";
import type { ResultadoHoras } from "./motor-horas";
import type { PainelDados } from "./painel";
import type { ChaveFiltro } from "./parametros";
import type { Alcance, BaseRelatorio, Nomes } from "./tipos";

export type NomesDTO = {
  tarefas: [string, { codigo: string; nome: string; ativo: boolean }][];
  disciplinas: [string, string][];
  fases: [string, string][];
  sistemas: [string, string][];
  tipos: [string, string][];
  clientes: [string, string][];
  tiposEmpreendimento: [string, string][];
  pessoas: [string, string][];
  /** Projetos lidos (já no alcance e nos filtros), "código · nome". */
  projetos: [string, string][];
  faixas: number[];
};

export function nomesParaDTO(n: Nomes, base: BaseRelatorio): NomesDTO {
  return {
    tarefas: [...n.tarefas],
    disciplinas: [...n.disciplinas],
    fases: [...n.fases],
    sistemas: [...n.sistemas],
    tipos: [...n.tipos],
    clientes: [...n.clientes],
    tiposEmpreendimento: [...n.tiposEmpreendimento],
    pessoas: [...n.pessoas],
    projetos: [...base.projetos.values()].map((x) => [x.id, `${x.codigo} · ${x.nome}`]),
    faixas: n.faixas,
  };
}

export type RelatorioDaTela = {
  alcance: Alcance;
  horas: ResultadoHoras;
  concluidas: ReturnType<typeof relatorioConcluidas>;
  /** Só na visão Painel. */
  painel: PainelDados | null;
  nomes: NomesDTO;
};

/** O que a página manda ao navegador: sem os nomes (só o Excel, no servidor, usa). */
export type DadosDaTela = Omit<RelatorioDaTela, "nomes">;

export type Opcao = { id: string; rotulo: string; detalhe?: string | null };
export type OpcoesDosFiltros = Record<ChaveFiltro, Opcao[]>;
