import { diasUteisEntre, ehDiaUtil, type Calendario, type Dia } from "@/lib/calendario-trabalho";

/**
 * "Gerar EAP das disciplinas" pelas FASES do card (spec 2026-11-27-card-eap-fases-datas §6.1): cada fase escolhida
 * vira uma linha de atividade (com a duração em dias úteis e a restrição de início do card) sob o agrupamento da
 * fase. Regra pura, sem I/O — quem grava é `disciplina-service.ts`.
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
