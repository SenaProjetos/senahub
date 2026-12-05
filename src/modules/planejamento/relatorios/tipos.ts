/**
 * Tipos dos relatórios de horas por tarefa (spec 2026-12-04-relatorios-horas-por-tarefa-design.md). PURO: só tipos e
 * constantes, usado pelos motores, pela leitura e pela tela.
 */

export type Unidade = "semana" | "mes" | "trimestre" | "semestre" | "ano";

export type Dimensao =
  | "tarefa"
  | "disciplina"
  | "fase"
  | "projeto"
  | "cliente"
  | "tipoEmpreendimento"
  | "sistema"
  | "tipoAtividade"
  | "pessoa"
  | "faixaArea";

/** Dimensões que são atributo do ITEM do dicionário: só nelas GEN e "sem tarefa" viram linhas próprias (spec §5.10). */
export const DIMENSOES_DO_ITEM: readonly Dimensao[] = ["tarefa", "sistema", "tipoAtividade"];

/** Por que uma hora não tem tarefa do dicionário (spec §5.3). */
export type MotivoSemTarefa = "sem_card" | "card_manual" | "linha_sem_codigo" | "reuniao";

export const MOTIVOS_SEM_TAREFA: readonly MotivoSemTarefa[] = ["sem_card", "card_manual", "linha_sem_codigo", "reuniao"];

/** Siglas do tipo de atividade (`EapCatalogo` `tipo_atividade`) que contam como Revisão e Correção (P9). */
export const TIPOS_REVISAO: readonly string[] = ["REV", "COR"];

/** O que quem pede pode ver — decidido no servidor (spec §5.2). */
export type Alcance = {
  projetos: "todos" | "escopo";
  pessoas: "todas" | "so_eu";
  custo: boolean;
  datas: boolean;
};

/** Uma sessão de trabalho, já com o que o relatório precisa. */
export type FatoHora = {
  projetoId: string;
  /** null = outra pessoa, anônima para quem só vê as próprias horas. */
  pessoaId: string | null;
  /** Dia de São Paulo do início da sessão. */
  dia: string;
  minutos: number;
  /** Id do `DisciplinaCatalogo` (da sessão; sem ela, a efetiva da linha). */
  disciplinaId: string | null;
  linhaId: string | null;
  /** Fase efetiva da linha da sessão — também quando a linha é um agrupamento (que não vira `LinhaFato`). */
  faseId: string | null;
  /** null = a hora tem tarefa do dicionário (ou é GEN). */
  semTarefa: MotivoSemTarefa | null;
  /** null = sem permissão de custo ou sem custo da hora. */
  custoCent: number | null;
  estimado: boolean;
  /** true = a pessoa não tem custo da hora (PJ, sem mês fechado). */
  semCusto: boolean;
};

/** Uma linha `atv`/`mrc` da EAP, com os atributos lidos do item do dicionário e da árvore. */
export type LinhaFato = {
  id: string;
  projetoId: string;
  itemId: string | null;
  /** Item de primeiro nível (mãe ?? item); null para GEN, sem item ou agrupamento. */
  tarefaChave: string | null;
  ehGen: boolean;
  faseId: string | null;
  disciplinaId: string | null;
  sistemaId: string | null;
  tipoSigla: string | null;
  concluida: boolean;
  inicioReal: string | null;
  fimReal: string | null;
  planejadoMin: number;
  /** null = a linha não existe na linha de base escolhida (ou ela não tem horas). */
  orcadoMin: number | null;
  fimBase: string | null;
  nome: string;
  codigoEap: string | null;
};

export type ProjetoFato = {
  id: string;
  codigo: string;
  nome: string;
  clienteId: string;
  tipoEmpreendimentoId: string | null;
  areaM2: number | null;
  situacao: string;
  temBase: boolean;
};

export type BaseRelatorio = {
  fatos: FatoHora[];
  linhas: Map<string, LinhaFato>;
  projetos: Map<string, ProjetoFato>;
  alcance: Alcance;
  viewerId: string;
};

export type Nomes = {
  tarefas: Map<string, { codigo: string; nome: string; ativo: boolean }>;
  disciplinas: Map<string, string>;
  fases: Map<string, string>;
  sistemas: Map<string, string>;
  tipos: Map<string, string>;
  clientes: Map<string, string>;
  tiposEmpreendimento: Map<string, string>;
  pessoas: Map<string, string>;
  /** Limites das faixas de área, em m², crescentes. */
  faixas: number[];
};

export type Resumo = { media: number | null; mediana: number | null; n: number };
