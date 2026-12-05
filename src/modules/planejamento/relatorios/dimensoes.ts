/**
 * Valor de cada dimensão para uma hora ou uma linha, e os filtros (spec §5.9, §5.10). Compartilhado pelos dois
 * motores, para um número nunca mudar de grupo conforme a visão. PURO.
 */
import { faixaDaArea, rotuloDaFaixa } from "./faixas-area";
import type { ChaveFiltro } from "./parametros";
import type { Dimensao, FatoHora, LinhaFato, MotivoSemTarefa, Nomes, ProjetoFato } from "./tipos";

/** Grupo de quem não tem valor na dimensão ("Sem fase"…). */
export const CHAVE_SEM = "__sem";
/** Horas de outras pessoas para quem só vê as próprias. */
export const CHAVE_OUTRAS = "__outras";
/** Linhas fixas das dimensões do item. */
export const CHAVE_GEN = "__gen";
export const CHAVE_SEM_TAREFA = "__sem_tarefa";

export const ROTULO_SEM: Record<Dimensao, string> = {
  tarefa: "Sem tarefa",
  disciplina: "Sem disciplina",
  fase: "Sem fase",
  projeto: "Sem projeto",
  cliente: "Sem cliente",
  tipoEmpreendimento: "Sem tipo de empreendimento",
  sistema: "Sem sistema",
  tipoAtividade: "Sem tipo de atividade",
  pessoa: "Outras pessoas",
  faixaArea: "Sem área",
};

/** Nome de cada dimensão (filtro, agrupar, Excel). */
export const ROTULO_DIMENSAO: Record<Dimensao, string> = {
  tarefa: "Tarefa",
  disciplina: "Disciplina",
  fase: "Fase",
  projeto: "Projeto",
  cliente: "Cliente",
  tipoEmpreendimento: "Tipo de empreendimento",
  sistema: "Sistema",
  tipoAtividade: "Tipo de atividade",
  pessoa: "Pessoa",
  faixaArea: "Faixa de área",
};

export const ROTULO_GEN = "Fora do dicionário (GEN)";
export const ROTULO_SEM_TAREFA = "Horas sem tarefa";

export const ROTULO_MOTIVO: Record<MotivoSemTarefa, string> = {
  sem_card: "Sem card escolhido",
  card_manual: "Card fora da EAP",
  linha_sem_codigo: "Linha sem classificação",
  reuniao: "Reunião do projeto",
};

export type Contexto = {
  projeto: ProjetoFato;
  linha?: LinhaFato;
  fato?: FatoHora;
  /** Pessoa do agrupamento (do fato; nos pares do critério concluídas, a do par). */
  pessoaId?: string | null;
};

/** O id cru da dimensão (null = sem valor). */
export function idDaDimensao(dim: Dimensao, c: Contexto, nomes: Nomes): string | null {
  switch (dim) {
    case "tarefa":
      return c.linha?.tarefaChave ?? null;
    case "disciplina":
      return c.fato ? c.fato.disciplinaId : (c.linha?.disciplinaId ?? null);
    case "fase":
      // A hora vem da sessão (que pode estar num agrupamento); o par de concluídas, da linha.
      return c.fato ? c.fato.faseId : (c.linha?.faseId ?? null);
    case "projeto":
      return c.projeto.id;
    case "cliente":
      return c.projeto.clienteId;
    case "tipoEmpreendimento":
      return c.projeto.tipoEmpreendimentoId;
    case "sistema":
      return c.linha?.sistemaId ?? null;
    case "tipoAtividade":
      return c.linha?.tipoSigla ?? null;
    case "pessoa":
      return c.pessoaId ?? c.fato?.pessoaId ?? null;
    case "faixaArea":
      return faixaDaArea(c.projeto.areaM2, nomes.faixas);
  }
}

function rotuloDoId(dim: Dimensao, id: string, c: Contexto, nomes: Nomes): { rotulo: string; inativo: boolean } {
  switch (dim) {
    case "tarefa": {
      const t = nomes.tarefas.get(id);
      return { rotulo: t?.nome ?? id, inativo: t ? !t.ativo : false };
    }
    case "projeto":
      return { rotulo: `${c.projeto.codigo} · ${c.projeto.nome}`, inativo: false };
    case "faixaArea":
      return { rotulo: rotuloDaFaixa(id), inativo: false };
    default: {
      const mapa = {
        disciplina: nomes.disciplinas,
        fase: nomes.fases,
        cliente: nomes.clientes,
        tipoEmpreendimento: nomes.tiposEmpreendimento,
        sistema: nomes.sistemas,
        tipoAtividade: nomes.tipos,
        pessoa: nomes.pessoas,
      }[dim];
      return { rotulo: mapa.get(id) ?? id, inativo: false };
    }
  }
}

export function valorDaDimensao(dim: Dimensao, c: Contexto, nomes: Nomes): { chave: string; rotulo: string; inativo: boolean } {
  const id = idDaDimensao(dim, c, nomes);
  if (id === null) return { chave: dim === "pessoa" ? CHAVE_OUTRAS : CHAVE_SEM, rotulo: ROTULO_SEM[dim], inativo: false };
  return { chave: id, ...rotuloDoId(dim, id, c, nomes) };
}

/** A hora/linha passa em todos os filtros? Filtro vazio não filtra. Tarefa aceita a mãe ou o próprio item. */
export function passaNosFiltros(filtros: Record<ChaveFiltro, string[]>, c: Contexto, nomes: Nomes): boolean {
  for (const [k, valores] of Object.entries(filtros) as [ChaveFiltro, string[]][]) {
    if (valores.length === 0) continue;
    if (k === "situacao") {
      if (!valores.includes(c.projeto.situacao)) return false;
      continue;
    }
    if (k === "tarefa") {
      const ok = [c.linha?.tarefaChave, c.linha?.itemId].some((v) => v != null && valores.includes(v));
      if (!ok) return false;
      continue;
    }
    const id = idDaDimensao(k, c, nomes);
    if (id === null || !valores.includes(id)) return false;
  }
  return true;
}
