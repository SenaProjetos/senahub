import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { paraDataUtc, paraDia, planoDoProjeto, type PlanoDoProjeto } from "@/modules/planejamento/agenda";
import { rotuloBaseline } from "@/modules/planejamento/baselines";
import { travarDisciplina } from "@/modules/projetos/status-pelas-fases-service";
import { sincronizarPrazoDisciplina } from "@/modules/projetos/etapas-service";
import {
  planejarDatasDosCards,
  type AvisoDoCard,
  type DisciplinaDoCard,
  type EtapaDoCard,
  type LinhaComDatas,
  type MudancaDoCard,
} from "./sincronizar";
import { emExecucao, type StatusAlvo } from "./trava";

/**
 * A EAP grava o combinado nos cards (spec 2026-11-27, §6.2): na MESMA transação que congela a linha de base
 * (aprovação = BL-00, e cada nova linha de base), as fases em execução recebem início e término das linhas
 * delas, e a disciplina sem fase recebe o prazo. A regra mora em `sincronizar.ts` (pura); aqui só lê e grava.
 * Substituiu o "Aplicar ao projeto", que gravava só o prazo, à mão, a partir do previsto do rascunho.
 */

export type ResultadoDatasDosCards = { alterados: MudancaDoCard[]; avisos: AvisoDoCard[] };

type Db = Prisma.TransactionClient | typeof prisma;

// O filtro da escrita da fase diz o mesmo que `emExecucao` (trava.ts): sai da regra, não de uma segunda lista.
const TODOS_OS_STATUS: StatusAlvo[] = ["aguardando", "em_andamento", "em_revisao", "entregue", "aprovado"];
const STATUS_EM_EXECUCAO = TODOS_OS_STATUS.filter(emExecucao);

/**
 * Monta a entrada de `planejarDatasDosCards`. Roda DENTRO da transação da linha de base: leituras planas e em
 * sequência (uma conexão só; nada de relação aninhada nem `Promise.all`).
 */
export async function entradaDosCards(
  db: Db,
  projetoId: string,
  linhas: LinhaComDatas[],
): Promise<Parameters<typeof planejarDatasDosCards>[0]> {
  const projeto = await db.projeto.findUnique({ where: { id: projetoId }, select: { prazoPlanejado: true } });
  const disciplinas = await db.disciplina.findMany({
    where: { projetoId },
    orderBy: { id: "asc" },
    select: { id: true, disciplinaTextoLegado: true, status: true, prazo: true },
  });
  const ids = disciplinas.map((d) => d.id);
  const etapas = ids.length
    ? await db.disciplinaEtapa.findMany({
        where: { disciplinaId: { in: ids } },
        orderBy: [{ ordem: "asc" }, { id: "asc" }],
        select: { id: true, disciplinaId: true, etapaId: true, status: true, inicio: true, prazo: true },
      })
    : [];
  const responsaveis = ids.length
    ? await db.disciplinaResponsavel.findMany({ where: { disciplinaId: { in: ids } }, select: { disciplinaId: true, userId: true } })
    : [];

  // Siglas das fases: as do card e as que só a EAP tem (aviso "fase fora do card").
  const faseIds = [...new Set([...etapas.map((e) => e.etapaId), ...linhas.flatMap((l) => (l.etapaId ? [l.etapaId] : []))])];
  const fases = faseIds.length
    ? await db.pranchaCatalogo.findMany({ where: { id: { in: faseIds } }, select: { id: true, sigla: true } })
    : [];
  const siglaDaFase = new Map(fases.map((f) => [f.id, f.sigla]));

  const pessoaIds = [...new Set(linhas.flatMap((l) => l.pessoas))];
  const pessoas = pessoaIds.length
    ? await db.user.findMany({ where: { id: { in: pessoaIds } }, select: { id: true, name: true } })
    : [];

  const etapasPorDisciplina = new Map<string, EtapaDoCard[]>();
  for (const e of etapas) {
    const lista = etapasPorDisciplina.get(e.disciplinaId) ?? [];
    lista.push({
      id: e.id,
      etapaId: e.etapaId,
      sigla: siglaDaFase.get(e.etapaId) ?? e.etapaId,
      status: e.status,
      inicio: e.inicio ? paraDia(e.inicio) : null,
      prazo: e.prazo ? paraDia(e.prazo) : null,
    });
    etapasPorDisciplina.set(e.disciplinaId, lista);
  }
  const responsaveisPorDisciplina = new Map<string, string[]>();
  for (const r of responsaveis) {
    const lista = responsaveisPorDisciplina.get(r.disciplinaId) ?? [];
    lista.push(r.userId);
    responsaveisPorDisciplina.set(r.disciplinaId, lista);
  }

  const cards: DisciplinaDoCard[] = disciplinas.map((d) => ({
    id: d.id,
    nome: d.disciplinaTextoLegado,
    status: d.status,
    prazo: d.prazo ? paraDia(d.prazo) : null,
    responsaveis: responsaveisPorDisciplina.get(d.id) ?? [],
    etapas: etapasPorDisciplina.get(d.id) ?? [],
  }));

  return {
    linhas,
    disciplinas: cards,
    prazoPlanejado: projeto?.prazoPlanejado ? paraDia(projeto.prazoPlanejado) : null,
    nomeDaPessoa: new Map(pessoas.map((p) => [p.id, p.name])),
    siglaDaFase,
  };
}

/** As linhas do plano com as datas do motor (o que vira a linha de base). Tarefa sem resultado no motor fica de fora. */
export function linhasComDatas(
  plano: PlanoDoProjeto,
  tarefas: readonly {
    id: string;
    parentId: string | null;
    disciplinaId: string | null;
    etapaId: string | null;
    atribuicoes: readonly { userId: string | null }[];
  }[],
): LinhaComDatas[] {
  return tarefas.flatMap((t) => {
    const a = plano.resultado.linhas.get(t.id);
    if (!a) return [];
    return [
      {
        id: t.id,
        parentId: t.parentId,
        disciplinaId: t.disciplinaId,
        etapaId: t.etapaId,
        inicio: a.inicio,
        fim: a.fim,
        pessoas: t.atribuicoes.flatMap((x) => (x.userId ? [x.userId] : [])),
      },
    ];
  });
}

/**
 * Grava nos cards as datas da linha de base que está sendo congelada. Só o que mudou, nunca status, %,
 * pagamento ou responsável. Sem mudança, não escreve nada (mas devolve os avisos).
 *
 * Por disciplina, em ordem crescente de id (a mesma ordem para todo mundo, sem deadlock): trava a disciplina
 * (`travarDisciplina`, a ordem disciplina → fases de quem escreve fase) e grava condicionado ao que foi lido —
 * fase que saiu de execução ou cujas datas alguém mudou entre a leitura e a trava fica como está e sai da lista.
 */
export async function gravarDatasDosCardsNoTx(
  tx: Prisma.TransactionClient,
  p: { projetoId: string; linhas: LinhaComDatas[]; autorId: string | null; baselineNumero: number },
): Promise<ResultadoDatasDosCards> {
  const plano = planejarDatasDosCards(await entradaDosCards(tx, p.projetoId, p.linhas));
  if (plano.mudancas.length === 0) return { alterados: [], avisos: plano.avisos };

  const baseline = rotuloBaseline(p.baselineNumero);
  const porDisciplina = new Map<string, MudancaDoCard[]>();
  for (const m of plano.mudancas) {
    const lista = porDisciplina.get(m.disciplinaId) ?? [];
    lista.push(m);
    porDisciplina.set(m.disciplinaId, lista);
  }

  const gravadas = new Set<MudancaDoCard>();
  for (const disciplinaId of [...porDisciplina.keys()].sort()) {
    await travarDisciplina(tx, disciplinaId);
    let mexeuEmEtapa = false;
    for (const m of porDisciplina.get(disciplinaId)!) {
      if (m.alvo === "etapa") {
        // recalculo-ok: só datas do cronograma aprovado, status intacto
        const r = await tx.disciplinaEtapa.updateMany({
          where: {
            id: m.id,
            status: { in: STATUS_EM_EXECUCAO },
            inicio: m.antes.inicio ? paraDataUtc(m.antes.inicio) : null,
            prazo: m.antes.prazo ? paraDataUtc(m.antes.prazo) : null,
          },
          data: { inicio: paraDataUtc(m.depois.inicio), prazo: paraDataUtc(m.depois.prazo) },
        });
        if (r.count !== 1) continue;
        mexeuEmEtapa = true;
        await tx.auditLog.create({
          data: {
            userId: p.autorId,
            modulo: "planejamento",
            acao: "datas-do-card-pelo-cronograma",
            entidade: "DisciplinaEtapa",
            entidadeId: m.id,
            detalhe: { antes: m.antes, novo: { ...m.depois, baseline } },
          },
        });
      } else {
        // Relida depois da trava: `Disciplina.prazo` não é `@db.Date` (pode ter hora), então a comparação é pelo dia.
        // Ganhou fase entre a leitura e a trava = o prazo passa a vir das fases; fica como está.
        const atual = await tx.disciplina.findUnique({ where: { id: m.id }, select: { status: true, prazo: true } });
        const fases = await tx.disciplinaEtapa.count({ where: { disciplinaId: m.id } });
        if (!atual || !emExecucao(atual.status) || fases > 0) continue;
        if ((atual.prazo ? paraDia(atual.prazo) : null) !== m.antes.prazo) continue;
        await tx.disciplina.update({ where: { id: m.id }, data: { prazo: paraDataUtc(m.depois.prazo) } });
        await tx.auditLog.create({
          data: {
            userId: p.autorId,
            modulo: "planejamento",
            acao: "datas-do-card-pelo-cronograma",
            entidade: "Disciplina",
            entidadeId: m.id,
            detalhe: { antes: m.antes, novo: { ...m.depois, baseline } },
          },
        });
      }
      gravadas.add(m);
    }
    if (mexeuEmEtapa) await sincronizarPrazoDisciplina(tx, disciplinaId);
  }

  return { alterados: plano.mudancas.filter((m) => gravadas.has(m)), avisos: plano.avisos };
}

/**
 * Prévia, sem gravar: o que aprovar (ou a nova linha de base) faria nos cards agora — as mesmas linhas, do mesmo
 * plano do motor que vai virar a linha de base.
 */
export async function previaDatasDosCards(projetoId: string): Promise<ResultadoDatasDosCards> {
  const plano = await planoDoProjeto(projetoId);
  if (!plano) return { alterados: [], avisos: [] };
  const tarefas = await prisma.eapTarefa.findMany({
    where: { projetoId },
    orderBy: { id: "asc" },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true, atribuicoes: { select: { userId: true } } },
  });
  const r = planejarDatasDosCards(await entradaDosCards(prisma, projetoId, linhasComDatas(plano, tarefas)));
  return { alterados: r.mudancas, avisos: r.avisos };
}
