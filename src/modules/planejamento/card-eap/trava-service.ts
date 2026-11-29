import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import type { Dia } from "@/lib/calendario-trabalho";
import { prisma } from "@/lib/prisma";
import { paraDia } from "@/modules/planejamento/agenda";
import { chaveDoPar } from "./arvore";
import {
  alvosNaBase,
  faixaDoParNaBase,
  motivoDatasTravadas,
  MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA,
  type StatusAlvo,
} from "./trava";

/**
 * Trava das datas do card pelo cronograma aprovado (spec 2026-11-27, §6.3). A regra é `trava.ts` (pura);
 * aqui só lê o projeto e recusa. A régua é a LINHA DE BASE vigente (`EapTarefa.fimBaseline`, o cache que
 * `congelarBaseline` grava): linha criada durante uma revisão ainda não trava nada.
 */

type Db = Prisma.TransactionClient | typeof prisma;

export type TravasDoProjeto = { aprovado: boolean; pares: Set<string>; disciplinas: Set<string> };

const SEM_TRAVA = (): TravasDoProjeto => ({ aprovado: false, pares: new Set(), disciplinas: new Set() });

/** Leituras planas (sem relação aninhada): serve também dentro de uma transação. */
export async function travasDoProjeto(db: Db, projetoId: string): Promise<TravasDoProjeto> {
  const cronograma = await db.cronogramaProjeto.findUnique({ where: { projetoId }, select: { aprovado: true } });
  if (!cronograma?.aprovado) return SEM_TRAVA();
  const tarefas = await db.eapTarefa.findMany({
    where: { projetoId },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true, fimBaseline: true },
  });
  const { pares, disciplinas } = alvosNaBase(
    tarefas.map((t) => ({
      id: t.id,
      parentId: t.parentId,
      disciplinaId: t.disciplinaId,
      etapaId: t.etapaId,
      naBase: t.fimBaseline != null,
    })),
  );
  return { aprovado: true, pares, disciplinas };
}

export function motivoDaEtapa(
  t: TravasDoProjeto,
  e: { disciplinaId: string; etapaId: string; status: StatusAlvo },
): string | null {
  return motivoDatasTravadas({
    aprovado: t.aprovado,
    naBase: t.pares.has(chaveDoPar(e.disciplinaId, e.etapaId)),
    status: e.status,
    alvo: "etapa",
  });
}

/** Só para disciplina SEM fase: com fase, o prazo dela é consolidado das fases (e a fase é que trava). */
export function motivoDaDisciplina(t: TravasDoProjeto, d: { id: string; status: StatusAlvo }): string | null {
  return motivoDatasTravadas({ aprovado: t.aprovado, naBase: t.disciplinas.has(d.id), status: d.status, alvo: "disciplina" });
}

/**
 * Recusa a gravação de uma fase travada só quando início ou prazo MUDAM: o diálogo reenvia as datas junto
 * com % e status, que seguem livres. Fase que ainda não existe (criando) passa; o status que vale é o gravado.
 */
export async function exigirDatasDaEtapaLivres(
  db: Db,
  p: { disciplinaId: string; etapaId: string; inicio: Dia | null; prazo: Dia | null },
): Promise<void> {
  const etapa = await db.disciplinaEtapa.findUnique({
    where: { disciplinaId_etapaId: { disciplinaId: p.disciplinaId, etapaId: p.etapaId } },
    select: { inicio: true, prazo: true, status: true },
  });
  if (!etapa) return;
  const inicio = etapa.inicio ? paraDia(etapa.inicio) : null;
  const prazo = etapa.prazo ? paraDia(etapa.prazo) : null;
  if (inicio === p.inicio && prazo === p.prazo) return;

  const disciplina = await db.disciplina.findUnique({ where: { id: p.disciplinaId }, select: { projetoId: true } });
  if (!disciplina) return;
  const motivo = motivoDaEtapa(await travasDoProjeto(db, disciplina.projetoId), {
    disciplinaId: p.disciplinaId,
    etapaId: p.etapaId,
    status: etapa.status,
  });
  if (motivo) throw new ActionError(motivo);
}

/**
 * O combinado da linha de base vigente para um par (disciplina, fase), ou `null` se o cronograma não está aprovado ou o
 * par não tem linha na base. É a data com que nasce uma fase acrescentada ao card depois da aprovação para um par que
 * já está no cronograma (senão ela nasceria travada e em branco). Leituras planas: serve dentro da transação.
 */
export async function datasDaBaseDoPar(
  db: Db,
  p: { projetoId: string; disciplinaId: string; etapaId: string },
): Promise<{ inicio: Dia; prazo: Dia } | null> {
  const cronograma = await db.cronogramaProjeto.findUnique({ where: { projetoId: p.projetoId }, select: { aprovado: true } });
  if (!cronograma?.aprovado) return null;
  const tarefas = await db.eapTarefa.findMany({
    where: { projetoId: p.projetoId },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true, inicioBaseline: true, fimBaseline: true },
  });
  return faixaDoParNaBase(
    tarefas.map((t) => ({
      id: t.id,
      parentId: t.parentId,
      disciplinaId: t.disciplinaId,
      etapaId: t.etapaId,
      inicioBase: t.inicioBaseline ? paraDia(t.inicioBaseline) : null,
      fimBase: t.fimBaseline ? paraDia(t.fimBaseline) : null,
    })),
    { disciplinaId: p.disciplinaId, etapaId: p.etapaId },
  );
}

/**
 * Motivo para não gravar `prazo` numa disciplina SEM fase cujo prazo vem do cronograma aprovado — só quando o prazo MUDA
 * de dia (o formulário reenvia o prazo sempre). Disciplina com fase: `null` (o prazo dela é consolidado das fases, e
 * quem trava é a fase). Lê o estado atual: dentro da transação, depois de `travarDisciplina`, vale o que está gravado.
 */
export async function motivoDoPrazoDaDisciplina(db: Db, p: { disciplinaId: string; prazo: Dia | null }): Promise<string | null> {
  const disciplina = await db.disciplina.findUnique({
    where: { id: p.disciplinaId },
    select: { projetoId: true, status: true, prazo: true },
  });
  if (!disciplina) return null;
  // `Disciplina.prazo` não é `@db.Date`: compara pelo dia.
  if ((disciplina.prazo ? paraDia(disciplina.prazo) : null) === p.prazo) return null;
  if ((await db.disciplinaEtapa.count({ where: { disciplinaId: p.disciplinaId } })) > 0) return null;
  return motivoDaDisciplina(await travasDoProjeto(db, disciplina.projetoId), { id: p.disciplinaId, status: disciplina.status });
}

/** Fase travada não sai do card: a linha dela está na linha de base vigente. */
export async function exigirFaseExcluivel(db: Db, etapaDisciplinaId: string): Promise<void> {
  const etapa = await db.disciplinaEtapa.findUnique({
    where: { id: etapaDisciplinaId },
    select: { disciplinaId: true, etapaId: true, status: true },
  });
  if (!etapa) return;
  const disciplina = await db.disciplina.findUnique({ where: { id: etapa.disciplinaId }, select: { projetoId: true } });
  if (!disciplina) return;
  const travas = await travasDoProjeto(db, disciplina.projetoId);
  if (motivoDaEtapa(travas, etapa)) throw new ActionError(MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA);
}
