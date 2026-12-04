import "server-only";

import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/with-action";
import { inicioDoDiaUtc } from "@/lib/data";
import type { Dia } from "@/lib/calendario-trabalho";
import { montarCalendario, paraDataUtc, paraDia } from "../agenda";
import { reservarIdsParaLinhas } from "../id-corporativo";
import { herdarResponsaveisNoProjeto } from "../recursos-service";
import { valorInicialDaLinha } from "../dicionario/regras";
import {
  MOTIVO_ESCOLHA_VAZIA,
  agrupamentosDeFase,
  fimDaLinhaUnica,
  motivoParaNaoGerar,
  opcoesDosCards,
  planejarEapPelasFases,
  type DisciplinaParaGerar,
  type Escolha,
  type LinhaDaEap,
} from "./pelas-fases";

/**
 * "Gerar EAP das disciplinas" no formato PELAS FASES DOS CARDS (spec 2026-11-27-card-eap-fases-datas §6.1): Fase ›
 * Disciplina, com fase, disciplina, duração e restrição de início vindas do card. As regras estão em `pelas-fases.ts`
 * (puro); aqui é o I/O. Quem reagenda é quem chama (`aposMudarEap`).
 */

type Db = Prisma.TransactionClient | typeof prisma;

export type OpcaoPelasFases = {
  disciplinaId: string;
  nome: string;
  responsavel: string | null;
  fases: { etapaId: string; sigla: string; inicio: Dia | null; prazo: Dia | null; aviso: string | null; agrupamentoExiste: boolean }[];
  linhaUnica: boolean;
};

const diaOuNulo = (d: Date | null) => (d ? paraDia(d) : null);

/** Disciplinas do projeto com as fases do card. Leituras planas e em sequência: serve também dentro da transação. */
async function disciplinasDoProjeto(db: Db, projetoId: string): Promise<DisciplinaParaGerar[]> {
  const disciplinas = await db.disciplina.findMany({
    where: { projetoId },
    orderBy: { ordem: "asc" },
    select: { id: true, disciplinaTextoLegado: true, ordem: true, prazo: true },
  });
  const ids = disciplinas.map((d) => d.id);
  const etapas = ids.length
    ? await db.disciplinaEtapa.findMany({
        where: { disciplinaId: { in: ids } },
        select: { disciplinaId: true, etapaId: true, inicio: true, prazo: true },
      })
    : [];
  const catalogo = etapas.length
    ? await db.pranchaCatalogo.findMany({
        where: { id: { in: [...new Set(etapas.map((e) => e.etapaId))] } },
        select: { id: true, sigla: true, nome: true, ordem: true },
      })
    : [];
  const fase = new Map(catalogo.map((c) => [c.id, c]));
  return disciplinas.map((d) => ({
    disciplinaId: d.id,
    // O nome da disciplina NO PROJETO: é o que a linha criada leva.
    nome: d.disciplinaTextoLegado,
    ordem: d.ordem,
    prazo: diaOuNulo(d.prazo),
    fases: etapas
      .filter((e) => e.disciplinaId === d.id)
      .map((e) => {
        const c = fase.get(e.etapaId);
        return {
          etapaId: e.etapaId,
          sigla: c?.sigla ?? "?",
          nomeFase: c?.nome ?? c?.sigla ?? "Fase",
          ordemFase: c?.ordem ?? 0,
          inicio: diaOuNulo(e.inicio),
          prazo: diaOuNulo(e.prazo),
        };
      }),
  }));
}

async function linhasDaEap(db: Db, projetoId: string): Promise<(LinhaDaEap & { ordem: number })[]> {
  return db.eapTarefa.findMany({
    where: { projetoId },
    orderBy: [{ ordem: "asc" }, { id: "asc" }],
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true, tipoEap: true, ordem: true },
  });
}

async function ancoraDoProjeto(db: Db, projetoId: string): Promise<{ ancora: Dia; prazoProjeto: Dia | null }> {
  const cronograma = await db.cronogramaProjeto.findUnique({ where: { projetoId }, select: { inicioProjeto: true } });
  const projeto = await db.projeto.findUnique({ where: { id: projetoId }, select: { prazoPlanejado: true } });
  return { ancora: paraDia(cronograma?.inicioProjeto ?? inicioDoDiaUtc()), prazoProjeto: diaOuNulo(projeto?.prazoPlanejado ?? null) };
}

/** Os anos que o calendário precisa cobrir (âncora, datas do card, prazos). */
function anosDe(ancora: Dia, prazoProjeto: Dia | null, disciplinas: readonly DisciplinaParaGerar[]): number[] {
  const dias: Dia[] = [ancora];
  if (prazoProjeto) dias.push(prazoProjeto);
  for (const d of disciplinas) {
    dias.push(fimDaLinhaUnica(d.prazo, ancora, prazoProjeto));
    for (const f of d.fases) {
      if (f.inicio) dias.push(f.inicio);
      if (f.prazo) dias.push(f.prazo);
    }
  }
  return [...new Set(dias.map((d) => Number(d.slice(0, 4))))];
}

/** O que o formato "Pelas fases dos cards" oferece: pares disciplina + fase sem linha na EAP (árvore efetiva). */
export async function opcoesPelasFases(projetoId: string): Promise<OpcaoPelasFases[]> {
  const disciplinas = await disciplinasDoProjeto(prisma, projetoId);
  if (disciplinas.length === 0) return [];
  const linhas = await linhasDaEap(prisma, projetoId);
  const { ancora, prazoProjeto } = await ancoraDoProjeto(prisma, projetoId);
  const cal = await montarCalendario(anosDe(ancora, prazoProjeto, disciplinas));
  const opcoes = opcoesDosCards({ disciplinas, linhas, ancora, cal });
  if (opcoes.length === 0) return [];

  const responsaveis = await prisma.disciplinaResponsavel.findMany({
    where: { disciplinaId: { in: opcoes.map((o) => o.disciplinaId) }, user: { ativo: true } },
    select: { disciplinaId: true, user: { select: { name: true } } },
    orderBy: { user: { name: "asc" } },
  });
  const primeiro = new Map<string, string>();
  for (const r of responsaveis) if (!primeiro.has(r.disciplinaId)) primeiro.set(r.disciplinaId, r.user.name);
  return opcoes.map((o) => ({ ...o, responsavel: primeiro.get(o.disciplinaId) ?? null }));
}

/**
 * Cria os agrupamentos de fase (ou reaproveita os da raiz) e uma linha por disciplina + fase escolhida; disciplina sem
 * fase vira linha única. Dois cliques simultâneos: a trava por projeto põe a segunda leva na fila, e ela relê a árvore e
 * os agrupamentos — recusa o par que já tem linha e nunca cria um segundo agrupamento da mesma fase.
 */
export async function gerarEapPelasFasesNoProjeto(p: {
  projetoId: string;
  escolhas: Escolha[];
}): Promise<{ criadas: number; agrupamentos: number }> {
  if (p.escolhas.length === 0) throw new ActionError(MOTIVO_ESCOLHA_VAZIA);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"gerar-eap:" + p.projetoId}))`;

    const disciplinas = await disciplinasDoProjeto(tx, p.projetoId);
    const linhas = await linhasDaEap(tx, p.projetoId);
    const motivo = motivoParaNaoGerar(p.escolhas, disciplinas, linhas);
    if (motivo) throw new ActionError(motivo);

    const { ancora, prazoProjeto } = await ancoraDoProjeto(tx, p.projetoId);
    const cal = await montarCalendario(anosDe(ancora, prazoProjeto, disciplinas));
    const agrupamentos = agrupamentosDeFase(linhas);
    const plano = planejarEapPelasFases({ disciplinas, escolhas: p.escolhas, agrupamentos, ancora, prazoProjeto, cal });
    if (plano.length === 0) throw new ActionError(MOTIVO_ESCOLHA_VAZIA);

    // Ordem: o que nasce na raiz vem depois do que a raiz já tem (agrupamentos na ordem das fases, depois as linhas
    // únicas); dentro de agrupamento existente, depois dos filhos dele; dentro de agrupamento novo, a partir de 0.
    const proxima = new Map<string, number>();
    const RAIZ = "";
    for (const l of linhas) {
      const pai = l.parentId ?? RAIZ;
      proxima.set(pai, Math.max(proxima.get(pai) ?? 0, l.ordem + 1));
    }
    const ordemEm = (pai: string) => {
      const n = proxima.get(pai) ?? 0;
      proxima.set(pai, n + 1);
      return n;
    };

    const idsCorporativos = await reservarIdsParaLinhas(tx, plano.map((l) => l.tipoEap));
    const idDaChave = new Map(plano.map((l) => [l.chave, randomUUID()]));
    const dados: Prisma.EapTarefaCreateManyInput[] = plano.map((l, i) => {
      const parentId = l.pai === null ? null : "idExistente" in l.pai ? l.pai.idExistente : idDaChave.get(l.pai.chave)!;
      const inicio = paraDataUtc(l.restricaoInicio ?? ancora);
      return {
        id: idDaChave.get(l.chave)!,
        idCorporativo: idsCorporativos[i],
        projetoId: p.projetoId,
        parentId,
        tipoEap: l.tipoEap,
        tarefaDicionarioId: valorInicialDaLinha(l.tipoEap),
        nome: l.nome,
        disciplinaId: l.disciplinaId,
        etapaId: l.etapaId,
        duracaoDias: l.duracaoDias,
        // O motor acerta as datas em `aposMudarEap`; até lá a linha nasce na restrição (ou na âncora).
        inicioPrevisto: inicio,
        fimPrevisto: inicio,
        ...(l.restricaoInicio ? { restricaoTipo: "iniciar_nao_antes_de" as const, restricaoData: paraDataUtc(l.restricaoInicio) } : {}),
        ordem: ordemEm(parentId ?? RAIZ),
      };
    });

    // Pais antes dos filhos: os agrupamentos novos primeiro, numa leva própria.
    const novosGrupos = dados.filter((d) => d.tipoEap === "fas");
    const atividades = dados.filter((d) => d.tipoEap !== "fas");
    // dicionario-ok: `dados` grava `valorInicialDaLinha` — atividade nasce GEN, agrupamento sem item.
    if (novosGrupos.length > 0) await tx.eapTarefa.createMany({ data: novosGrupos });
    // dicionario-ok: idem.
    await tx.eapTarefa.createMany({ data: atividades });

    // D22: o responsável da disciplina desce para as linhas novas (horas automáticas recalculadas em `aposMudarEap`).
    await herdarResponsaveisNoProjeto(tx, p.projetoId, atividades.map((a) => a.id!));
    return { criadas: atividades.length, agrupamentos: novosGrupos.length };
  });
}
