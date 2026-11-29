import { diasUteisEntre, ehDiaUtil, type Calendario, type Dia } from "@/lib/calendario-trabalho";
import { chaveDoPar, efetivasDaArvore, type LinhaArvore } from "../card-eap/arvore";

/**
 * "Gerar EAP das disciplinas" pelas FASES do card (spec 2026-11-27-card-eap-fases-datas §6.1): cada fase escolhida
 * vira uma linha de atividade (com a duração em dias úteis e a restrição de início do card) sob o agrupamento da
 * fase. Regra pura, sem I/O — quem grava é `pelas-fases-service.ts`.
 */

export type FaseDoCard = {
  etapaId: string;
  sigla: string;
  nomeFase: string;
  ordemFase: number;
  inicio: Dia | null;
  prazo: Dia | null;
};

export type DisciplinaParaGerar = {
  disciplinaId: string;
  nome: string;
  ordem: number;
  prazo: Dia | null;
  fases: FaseDoCard[];
};

/** `etapaId: null` = linha única (disciplina sem fase). */
export type Escolha = { disciplinaId: string; etapaId: string | null };

export type LinhaNova = {
  /** "fas:<etapaId>" | "atv:<disciplinaId>:<etapaId|unica>" */
  chave: string;
  pai: { chave: string } | { idExistente: string } | null;
  tipoEap: "fas" | "atv";
  nome: string;
  disciplinaId: string | null;
  etapaId: string | null;
  duracaoDias: number;
  restricaoInicio: Dia | null;
};

const MS_DIA = 86_400_000;

function somarDiasCorridos(dia: Dia, n: number): Dia {
  const [a, m, d] = dia.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d) + n * MS_DIA).toISOString().slice(0, 10);
}

const ddmm = (dia: Dia) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Até quando dura a linha única (disciplina sem fase), regra P-36: prazo da disciplina depois da âncora; senão o prazo
 * do projeto depois da âncora; senão âncora + 14 dias corridos.
 */
export function fimDaLinhaUnica(prazo: Dia | null, ancora: Dia, prazoProjeto: Dia | null): Dia {
  if (prazo && prazo > ancora) return prazo;
  if (prazoProjeto && prazoProjeto > ancora) return prazoProjeto;
  return somarDiasCorridos(ancora, 14);
}

/** Aviso mostrado na opção da fase quando o card não cabe como está no cronograma; `null` = tudo certo. */
export function avisoDaFase(f: FaseDoCard, ancora: Dia, cal: Calendario): string | null {
  if (!f.inicio || !f.prazo) return "sem datas no card";
  if (f.inicio < ancora) return `começa ${ddmm(f.inicio)} no card; o cronograma começa ${ddmm(ancora)}`;
  if (!ehDiaUtil(f.inicio, cal)) return `começa ${ddmm(f.inicio)} no card, dia sem expediente: a linha começa no próximo dia útil`;
  return null;
}

export function planejarEapPelasFases(e: {
  disciplinas: readonly DisciplinaParaGerar[];
  escolhas: readonly Escolha[];
  /** Raiz, tipoEap "fas", sem disciplina. */
  agrupamentos: readonly { id: string; etapaId: string }[];
  ancora: Dia;
  prazoProjeto: Dia | null;
  cal: Calendario;
}): LinhaNova[] {
  const escolhidas = new Set(e.escolhas.map((x) => `${x.disciplinaId}|${x.etapaId ?? ""}`));
  const escolheu = (disciplinaId: string, etapaId: string | null) => escolhidas.has(`${disciplinaId}|${etapaId ?? ""}`);
  const existente = new Map(e.agrupamentos.map((g) => [g.etapaId, g.id]));
  const disciplinas = [...e.disciplinas].sort((a, b) => a.ordem - b.ordem);

  const porFase = new Map<string, { ordemFase: number; nomeFase: string; linhas: LinhaNova[] }>();
  const unicas: LinhaNova[] = [];

  for (const d of disciplinas) {
    if (d.fases.length === 0) {
      if (!escolheu(d.disciplinaId, null)) continue;
      const fim = fimDaLinhaUnica(d.prazo, e.ancora, e.prazoProjeto);
      unicas.push({
        chave: `atv:${d.disciplinaId}:unica`,
        pai: null,
        tipoEap: "atv",
        nome: d.nome,
        disciplinaId: d.disciplinaId,
        etapaId: null,
        duracaoDias: Math.max(1, diasUteisEntre(e.ancora, fim, e.cal)),
        restricaoInicio: null,
      });
      continue;
    }
    for (const f of d.fases) {
      if (!escolheu(d.disciplinaId, f.etapaId)) continue;
      const grupo = porFase.get(f.etapaId) ?? { ordemFase: f.ordemFase, nomeFase: f.nomeFase, linhas: [] };
      porFase.set(f.etapaId, grupo);
      const idExistente = existente.get(f.etapaId);
      grupo.linhas.push({
        chave: `atv:${d.disciplinaId}:${f.etapaId}`,
        pai: idExistente ? { idExistente } : { chave: `fas:${f.etapaId}` },
        tipoEap: "atv",
        nome: d.nome,
        disciplinaId: d.disciplinaId,
        etapaId: f.etapaId,
        duracaoDias: f.inicio && f.prazo ? Math.max(1, diasUteisEntre(f.inicio, f.prazo, e.cal)) : 1,
        restricaoInicio: f.inicio ?? null,
      });
    }
  }

  const saida: LinhaNova[] = [];
  const fases = [...porFase.entries()].sort((a, b) => a[1].ordemFase - b[1].ordemFase);
  for (const [etapaId, grupo] of fases) {
    if (!existente.has(etapaId)) {
      saida.push({
        chave: `fas:${etapaId}`,
        pai: null,
        tipoEap: "fas",
        nome: grupo.nomeFase,
        disciplinaId: null,
        etapaId,
        duracaoDias: 1,
        restricaoInicio: null,
      });
    }
    saida.push(...grupo.linhas);
  }
  saida.push(...unicas);
  return saida;
}

/** Linha da EAP como a geração pelas fases precisa ler (plana, na ordem da EAP). */
export type LinhaDaEap = LinhaArvore & { tipoEap: string };

/**
 * Agrupamentos de fase que a geração reaproveita: na raiz, `fas`, sem disciplina, com fase. Dois da mesma fase (feitos à
 * mão) = vale o primeiro na ordem recebida.
 */
export function agrupamentosDeFase(linhas: readonly LinhaDaEap[]): { id: string; etapaId: string }[] {
  const porFase = new Map<string, string>();
  for (const l of linhas) {
    if (l.parentId !== null || l.tipoEap !== "fas" || l.disciplinaId !== null || !l.etapaId) continue;
    if (!porFase.has(l.etapaId)) porFase.set(l.etapaId, l.id);
  }
  return [...porFase.entries()].map(([etapaId, id]) => ({ id, etapaId }));
}

/** O que a EAP já cobre pela árvore efetiva: pares disciplina + fase com linha e disciplinas com qualquer linha. */
export function coberturaDaEap(linhas: readonly LinhaArvore[]): { pares: Set<string>; disciplinas: Set<string> } {
  const pares = new Set<string>();
  const disciplinas = new Set<string>();
  for (const ef of efetivasDaArvore(linhas).values()) {
    if (!ef.disciplinaId) continue;
    disciplinas.add(ef.disciplinaId);
    if (ef.etapaId) pares.add(chaveDoPar(ef.disciplinaId, ef.etapaId));
  }
  return { pares, disciplinas };
}

export type OpcaoDoCard = {
  disciplinaId: string;
  nome: string;
  fases: { etapaId: string; sigla: string; inicio: Dia | null; prazo: Dia | null; aviso: string | null; agrupamentoExiste: boolean }[];
  /** Disciplina sem fase no card e sem linha na EAP: entra como linha única até o prazo. */
  linhaUnica: boolean;
};

/**
 * O que o formato "Pelas fases dos cards" oferece: por disciplina, só as fases SEM linha na EAP (fase acrescentada ao card
 * depois também aparece); disciplina sem fase e sem linha = linha única; disciplina sem nada a gerar fica fora.
 */
export function opcoesDosCards(e: {
  disciplinas: readonly DisciplinaParaGerar[];
  linhas: readonly LinhaDaEap[];
  ancora: Dia;
  cal: Calendario;
}): OpcaoDoCard[] {
  const { pares, disciplinas: comLinha } = coberturaDaEap(e.linhas);
  const grupos = new Set(agrupamentosDeFase(e.linhas).map((g) => g.etapaId));
  const saida: OpcaoDoCard[] = [];
  for (const d of [...e.disciplinas].sort((a, b) => a.ordem - b.ordem)) {
    if (d.fases.length === 0) {
      if (!comLinha.has(d.disciplinaId)) saida.push({ disciplinaId: d.disciplinaId, nome: d.nome, fases: [], linhaUnica: true });
      continue;
    }
    const fases = [...d.fases]
      .sort((a, b) => a.ordemFase - b.ordemFase)
      .filter((f) => !pares.has(chaveDoPar(d.disciplinaId, f.etapaId)))
      .map((f) => ({
        etapaId: f.etapaId,
        sigla: f.sigla,
        inicio: f.inicio,
        prazo: f.prazo,
        aviso: avisoDaFase(f, e.ancora, e.cal),
        agrupamentoExiste: grupos.has(f.etapaId),
      }));
    if (fases.length > 0) saida.push({ disciplinaId: d.disciplinaId, nome: d.nome, fases, linhaUnica: false });
  }
  return saida;
}

export const MOTIVO_ESCOLHA_VAZIA = "Escolha ao menos uma fase.";
export const MOTIVO_JA_GERADA = "Alguém gerou a EAP destas fases agora há pouco. Recarregue a página.";
export const MOTIVO_CARD_MUDOU = "O card de uma das disciplinas mudou. Recarregue a página.";

/** Por que as escolhas não podem ser geradas agora (relido dentro da transação); `null` = pode. */
export function motivoParaNaoGerar(
  escolhas: readonly Escolha[],
  disciplinas: readonly DisciplinaParaGerar[],
  linhas: readonly LinhaArvore[],
): string | null {
  if (escolhas.length === 0) return MOTIVO_ESCOLHA_VAZIA;
  const porId = new Map(disciplinas.map((d) => [d.disciplinaId, d]));
  const { pares, disciplinas: comLinha } = coberturaDaEap(linhas);
  let jaGerada = false;
  for (const x of escolhas) {
    const d = porId.get(x.disciplinaId);
    if (!d) return MOTIVO_CARD_MUDOU;
    if (x.etapaId === null) {
      if (d.fases.length > 0) return MOTIVO_CARD_MUDOU;
      if (comLinha.has(d.disciplinaId)) jaGerada = true;
    } else {
      if (!d.fases.some((f) => f.etapaId === x.etapaId)) return MOTIVO_CARD_MUDOU;
      if (pares.has(chaveDoPar(d.disciplinaId, x.etapaId))) jaGerada = true;
    }
  }
  return jaGerada ? MOTIVO_JA_GERADA : null;
}

/** Chave de uma escolha na tela (`etapaId: null` = linha única). */
export const chaveDaEscolha = (disciplinaId: string, etapaId: string | null) => `${disciplinaId}|${etapaId ?? ""}`;

/**
 * O que a tela vai pedir e o rodapé "Vai criar N agrupamento(s) de fase e M linha(s)": agrupamentos = fases marcadas
 * cujo agrupamento ainda não existe, cada fase uma vez; linhas = pares marcados (inclui as linhas únicas).
 */
export function resumoDaEscolha(
  opcoes: readonly Pick<OpcaoDoCard, "disciplinaId" | "fases" | "linhaUnica">[],
  marcado: (chave: string) => boolean,
): { escolhas: Escolha[]; agrupamentos: number; linhas: number } {
  const escolhas: Escolha[] = [];
  const gruposNovos = new Set<string>();
  for (const o of opcoes) {
    if (o.linhaUnica) {
      if (marcado(chaveDaEscolha(o.disciplinaId, null))) escolhas.push({ disciplinaId: o.disciplinaId, etapaId: null });
      continue;
    }
    for (const f of o.fases) {
      if (!marcado(chaveDaEscolha(o.disciplinaId, f.etapaId))) continue;
      escolhas.push({ disciplinaId: o.disciplinaId, etapaId: f.etapaId });
      if (!f.agrupamentoExiste) gruposNovos.add(f.etapaId);
    }
  }
  return { escolhas, agrupamentos: gruposNovos.size, linhas: escolhas.length };
}
