import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import type { Dia } from "@/lib/calendario-trabalho";
import { prisma } from "@/lib/prisma";
import { paraDia } from "@/modules/planejamento/agenda";
import { chaveDoPar } from "./arvore";
import { alvosNaBase, motivoDatasTravadas, MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA, type StatusAlvo } from "./trava";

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
