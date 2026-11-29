import "server-only";

import type { StatusDisciplina } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";
import { paraDataUtc, paraDia } from "@/modules/planejamento/agenda";
import { emExecucao } from "@/modules/planejamento/card-eap/trava";
import { datasDaBaseDoPar, exigirDatasDaEtapaLivres } from "@/modules/planejamento/card-eap/trava-service";
import { prazoPassaDoPlanejado, transicaoEtapaPermitida } from "./etapas";
import { motivoInicioDaEtapa } from "./etapas-padrao";
import { sincronizarPrazoDisciplina } from "./etapas-service";
import { mensagemTransicaoDisciplina } from "./status";
import { recalcularStatusDisciplina, travarDisciplina, type ResultadoRecalculo } from "./status-pelas-fases-service";

/**
 * Cria ou atualiza a etapa de uma disciplina — o miolo de `salvarEtapaDisciplina` (a action só soma aviso, revalidação e
 * o resumo dos percentuais). Fora da action para o smoke rodar o mesmo caminho.
 *
 * Fase NOVA para um par (disciplina, fase) que já está na linha de base do cronograma aprovado, e em execução (spec
 * 2026-11-27 §6.3): nasce com o combinado da base (`datasDaBaseDoPar`), não com as datas digitadas — senão nasceria
 * travada e em branco, sem poder receber data nem sair do card. Lido e gravado na MESMA transação, depois da trava da
 * disciplina; a trava das datas de uma fase que já existe também é conferida ali (uma aprovação no meio não é desfeita).
 */

export type EntradaSalvarEtapa = {
  disciplinaId: string;
  etapaId: string;
  prazo?: string | null;
  inicio?: string | null;
  percentual: number;
  status?: StatusDisciplina;
  ordem?: number;
};

export type ResultadoSalvarEtapa = {
  id: string;
  projetoId: string;
  prazoDisciplina: string | null;
  recalculo: ResultadoRecalculo;
  /** Fase nova que entrou com as datas do cronograma aprovado (no lugar das digitadas). */
  datasDoCronograma: { inicio: string; prazo: string } | null;
};

export const MOTIVO_FASE_MUDOU = "A fase mudou enquanto a tela estava aberta — atualize e tente de novo.";

const diaOuNulo = (d: Date | null | undefined) => (d ? paraDia(d) : null);

export async function salvarEtapaNoBanco(input: EntradaSalvarEtapa, autorId: string): Promise<ResultadoSalvarEtapa> {
  const disciplina = await prisma.disciplina.findUnique({
    where: { id: input.disciplinaId },
    select: { projetoId: true, projeto: { select: { prazoPlanejado: true } } },
  });
  if (!disciplina) throw new ActionError("Disciplina não encontrada.");

  // A fase tem de ser do catálogo de fase de verdade, global ou deste projeto. Sem isso um
  // id forjado de "folha" ou de outro projeto viraria etapa (mesmo papel de `disciplinasValidas`).
  const fase = await prisma.pranchaCatalogo.findFirst({
    where: {
      id: input.etapaId,
      categoria: "fase",
      OR: [{ projetoId: null }, { projetoId: disciplina.projetoId }],
    },
    select: { id: true, ativo: true, nome: true },
  });
  if (!fase) throw new ActionError("Fase não encontrada no catálogo.");

  const par = { projetoId: disciplina.projetoId, disciplinaId: input.disciplinaId, etapaId: input.etapaId };
  const existente = await prisma.disciplinaEtapa.findUnique({
    where: { disciplinaId_etapaId: { disciplinaId: input.disciplinaId, etapaId: input.etapaId } },
    select: { id: true, status: true, liberadaEm: true, percentual: true, inicio: true, prazo: true },
  });
  const statusFinal = input.status ?? existente?.status ?? "aguardando";
  // Fase nova em execução para um par da linha de base: as datas são as do cronograma (as digitadas não contam).
  const daBase = !existente && emExecucao(statusFinal) ? await datasDaBaseDoPar(prisma, par) : null;

  const inicioEfetivo = input.inicio !== undefined ? input.inicio : diaOuNulo(existente?.inicio);
  if (!daBase) {
    // P-08 na ETAPA: se só o formulário da disciplina checasse, uma etapa levaria o prazo
    // consolidado além do planejado por um caminho que nunca passa pela regra. Só quando o prazo MUDA:
    // o cronograma aprovado pode ter gravado um prazo além do planejado, e o diálogo o reenvia com o %.
    if (prazoPassaDoPlanejado({ novo: input.prazo, gravado: diaOuNulo(existente?.prazo), planejado: disciplina.projeto.prazoPlanejado })) {
      throw new ActionError("O prazo da etapa não pode ultrapassar o prazo planejado do projeto.");
    }
    const motivoInicio = motivoInicioDaEtapa(inicioEfetivo, input.prazo ?? null);
    if (motivoInicio) throw new ActionError(motivoInicio);
    // Spec 2026-11-27 §6.3: fase em execução com linha na linha de base tem as datas do cronograma aprovado.
    // Só recusa quando início ou prazo MUDAM — o diálogo reenvia as datas junto com % e status. (De novo na transação.)
    await exigirDatasDaEtapaLivres(prisma, { ...par, inicio: inicioEfetivo, prazo: input.prazo ?? null });
  }
  if (!existente && !fase.ativo) {
    throw new ActionError(`A fase "${fase.nome}" está inativa — não pode receber etapa nova.`);
  }
  // F7.4: o pool da fase foi congelado na liberação. Mudar o percentual depois não mudaria o
  // pagamento — só faria a tela mentir sobre de onde ele veio.
  if (existente?.liberadaEm && Math.round(Number(existente.percentual) * 100) !== Math.round(input.percentual * 100)) {
    throw new ActionError("O pagamento desta fase já foi liberado — o percentual dela está fixado.");
  }
  if (existente && input.status && !transicaoEtapaPermitida(existente.status, input.status)) {
    throw new ActionError(
      input.status === "aprovado"
        ? "Etapa não é aprovada por aqui: use \"Aprovar fase\" (quem aprova disciplinas) ou a aprovação da disciplina."
        : mensagemTransicaoDisciplina(existente.status, input.status),
    );
  }

  return prisma.$transaction(async (tx) => {
    // Disciplina antes da fase: a mesma ordem de travas de todo escritor de fase (status-pelas-fases-service).
    await travarDisciplina(tx, input.disciplinaId);
    const atual = await tx.disciplinaEtapa.findUnique({
      where: { disciplinaId_etapaId: { disciplinaId: input.disciplinaId, etapaId: input.etapaId } },
      select: { id: true },
    });
    // Criada ou excluída por outra pessoa depois da leitura: as regras acima foram decididas sobre outro estado.
    if (!!atual !== !!existente) throw new ActionError(MOTIVO_FASE_MUDOU);

    let datasDoCronograma: { inicio: string; prazo: string } | null = null;
    if (atual) {
      // Uma aprovação (ou nova linha de base) entre a leitura e a trava pode ter gravado as datas desta fase.
      await exigirDatasDaEtapaLivres(tx, { ...par, inicio: inicioEfetivo, prazo: input.prazo ?? null });
    } else if (emExecucao(statusFinal)) {
      datasDoCronograma = await datasDaBaseDoPar(tx, par);
      // O cronograma foi aprovado (ou a linha de base mudou de par) entre a leitura e a trava.
      if (!!datasDoCronograma !== !!daBase) throw new ActionError(MOTIVO_FASE_MUDOU);
    }

    const ordem =
      input.ordem ??
      (existente
        ? undefined
        : ((await tx.disciplinaEtapa.aggregate({
            where: { disciplinaId: input.disciplinaId },
            _max: { ordem: true },
          }))._max.ordem ?? -1) + 1);
    const prazo = input.prazo ? paraDataUtc(input.prazo) : null;
    const etapa = await tx.disciplinaEtapa.upsert({
      where: { disciplinaId_etapaId: { disciplinaId: input.disciplinaId, etapaId: input.etapaId } },
      create: {
        disciplinaId: input.disciplinaId,
        etapaId: input.etapaId,
        inicio: datasDoCronograma ? paraDataUtc(datasDoCronograma.inicio) : input.inicio ? paraDataUtc(input.inicio) : null,
        prazo: datasDoCronograma ? paraDataUtc(datasDoCronograma.prazo) : prazo,
        percentual: input.percentual,
        status: input.status ?? "aguardando",
        ordem: ordem ?? 0,
      },
      update: {
        prazo,
        ...(input.inicio !== undefined ? { inicio: input.inicio ? paraDataUtc(input.inicio) : null } : {}),
        percentual: input.percentual,
        ...(input.status ? { status: input.status } : {}),
        ...(input.ordem !== undefined ? { ordem: input.ordem } : {}),
      },
      select: { id: true },
    });
    if (datasDoCronograma) {
      await tx.auditLog.create({
        data: {
          userId: autorId,
          modulo: "planejamento",
          acao: "datas-do-card-pelo-cronograma",
          entidade: "DisciplinaEtapa",
          entidadeId: etapa.id,
          detalhe: {
            antes: { inicio: null, prazo: null },
            novo: { ...datasDoCronograma, motivo: "fase acrescentada ao card com linha no cronograma aprovado" },
          },
        },
      });
    }
    // Status da disciplina vem das fases (spec 2026-11-13): fase nova ou status mudado recalcula aqui.
    const recalculo = await recalcularStatusDisciplina(tx, input.disciplinaId, {
      autorId,
      motivo: `fase ${fase.nome} salva no editor de etapas`,
    });
    const prazoDisciplina = await sincronizarPrazoDisciplina(tx, input.disciplinaId);
    return { id: etapa.id, projetoId: disciplina.projetoId, prazoDisciplina, recalculo, datasDoCronograma };
  });
}
