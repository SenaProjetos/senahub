import "server-only";
import type { StatusEap } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { paraDataUtc, paraDia } from "./agenda";
import type { OrigemDasDatas } from "./concluir-pelo-planejado";
import { aplicarExecucao } from "./execucao";
import { registrarProgresso } from "./progresso-historico-service";
import { ehEtapaDeTerceiro } from "./recursos";
import {
  avisarSeDisciplinaEntregue,
  recalcularStatusDisciplina,
  travarDisciplina,
} from "@/modules/projetos/status-pelas-fases-service";
import { iniciarFasePelaLinhaEap } from "@/modules/projetos/fase-pela-tarefa-service";
import { efetivasDaArvore } from "./card-eap/arvore";

/**
 * Fase ligada a um marco que acabou de ser concluído — o que a tela oferece aprovar (D31). Concluir o marco
 * ENTREGA a fase (decisão #8): `marcadaEntregue` diz que foi este marco quem a levou a "Entregue".
 */
export type FaseDoMarco = { id: string; sigla: string; nome: string; disciplina: string; marcadaEntregue: boolean };

/** Parcela de contrato por entrega que o marco concluído deixa pronta para faturar (F7.2 — D9). */
export type ParcelaDoMarco = { id: string; descricao: string; contrato: string };

/**
 * Grava a execução de uma linha (F7.0) — regras em `execucao.ts` — e, se ela CONCLUIU agora um
 * marco ligado a uma fase da disciplina que ainda não foi liberada, marca a fase como Entregue e a devolve.
 *
 * Só SOBE o status (aguardando ou em andamento → entregue): fase em revisão, já entregue, aprovada ou com
 * pagamento liberado não mexe — e reabrir o marco depois não desfaz a entrega. Não libera pagamento nenhum:
 * quem aprova a fase é `aprovarEtapaDisciplina`, com a permissão e a confirmação dela. Separado da action
 * para o smoke alcançar a regra sem sessão.
 */
export async function registrarExecucaoNaLinha(p: {
  id: string;
  inicioReal: string | null;
  fimReal: string | null;
  /** Dia local de hoje (`YYYY-MM-DD`) — real é o que já aconteceu. */
  hoje: string;
  /** Quem informou — vai para o histórico do % (decisão #17). */
  autorId?: string | null;
  /** Lote 7: % informado sem concluir. Ausente = não muda. */
  progresso?: number;
  /** Lote 7: o que a tarefa de terceiro custou. Ausente = não muda; `null` = apaga. */
  custoRealTerceiro?: number | null;
  /** Quem chama diz se a pessoa vê financeiro — o valor é R$, como o resto do custo. */
  verCusto?: boolean;
  /** O que a tela mostrava ao abrir; diferente do gravado = alguém salvou no meio (ver `registrarExecucaoSchema`). */
  esperado?: { inicioReal: string | null; fimReal: string | null };
}): Promise<{
  projetoId: string;
  nome: string;
  status: StatusEap;
  fase: FaseDoMarco | null;
  parcelasAFaturar: ParcelaDoMarco[];
  /** As datas reais gravadas vieram do planejado (100% sem término): de onde, e quais. */
  datasPeloPlanejado: { origem: OrigemDasDatas; inicioReal: string; fimReal: string } | null;
  /** Início real ou % numa atividade levou a fase dela de "aguardando" a "em andamento" (fase-pela-tarefa). */
  faseIniciada: boolean;
}> {
  const linha = await prisma.eapTarefa.findUnique({
    where: { id: p.id },
    select: {
      nome: true,
      projetoId: true,
      tipoEap: true,
      status: true,
      progresso: true,
      inicioReal: true,
      fimReal: true,
      inicioBaseline: true,
      fimBaseline: true,
      inicioPrevisto: true,
      fimPrevisto: true,
      disciplinaId: true,
      etapaId: true,
      atribuicoes: { select: { papel: true } },
      _count: { select: { filhas: true } },
    },
  });
  if (!linha) throw new ActionError("Tarefa não encontrada.");
  if (p.esperado) {
    const dia = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
    const mudou = dia(linha.inicioReal) !== p.esperado.inicioReal || dia(linha.fimReal) !== p.esperado.fimReal;
    if (mudou) throw new ActionError("A tarefa mudou enquanto você editava. Atualize a tela e tente de novo.");
  }
  if (p.custoRealTerceiro !== undefined) {
    if (!p.verCusto) throw new ActionError("Sem permissão para informar valores.");
    if (!ehEtapaDeTerceiro(linha.atribuicoes)) {
      throw new ActionError("Valor de terceiro só vale em tarefa com o recurso Externo.");
    }
  }

  const dia = (d: Date | null) => (d ? paraDia(d) : null);
  const r = aplicarExecucao(
    {
      tipoEap: linha.tipoEap,
      ehResumo: linha._count.filhas > 0,
      status: linha.status,
      progresso: linha.progresso,
      inicioBaseline: dia(linha.inicioBaseline),
      fimBaseline: dia(linha.fimBaseline),
      inicioPrevisto: dia(linha.inicioPrevisto),
      fimPrevisto: dia(linha.fimPrevisto),
    },
    { inicioReal: p.inicioReal, fimReal: p.fimReal, progresso: p.progresso },
    p.hoje,
  );
  if (!r.ok) throw new ActionError(r.motivo);

  // Decisão #17: o % derivado das datas reais também é histórico — "marcou como concluída na terça" é
  // informação de alguém, e o Valor Agregado de uma data passada depende dela.
  await prisma.$transaction(async (tx) => {
    // Condicional ao estado lido: dois cliques (ou outra pessoa) entre a leitura e a escrita não se sobrescrevem
    // nem duplicam o histórico do % e os avisos de fase/parcela.
    const gravada = await tx.eapTarefa.updateMany({
      // As datas lidas também: o 100% sem término completa as datas a partir desta leitura (concluir pelo planejado).
      where: { id: p.id, status: linha.status, progresso: linha.progresso, inicioReal: linha.inicioReal, fimReal: linha.fimReal },
      data: {
        inicioReal: r.inicioReal ? paraDataUtc(r.inicioReal) : null,
        fimReal: r.fimReal ? paraDataUtc(r.fimReal) : null,
        status: r.status,
        progresso: r.progresso,
        // Coluna é Decimal(12,2): arredonda aqui em vez de o banco fazê-lo em silêncio.
        ...(p.custoRealTerceiro !== undefined
          ? { custoRealTerceiro: p.custoRealTerceiro === null ? null : Math.round(p.custoRealTerceiro * 100) / 100 }
          : {}),
      },
    });
    if (gravada.count !== 1) throw new ActionError("A tarefa mudou enquanto você editava. Atualize a tela e tente de novo.");
    await registrarProgresso(tx, {
      tarefaId: p.id,
      projetoId: linha.projetoId,
      anterior: linha.progresso,
      progresso: r.progresso,
      autorId: p.autorId ?? null,
      origem: "execucao",
      ehResumo: linha._count.filhas > 0,
    });
  });

  // Atividade que começou (início real ou %): a fase dela sai de "aguardando". Não derruba a execução gravada.
  const faseIniciada = linha.tipoEap === "atv" ? (await iniciarFasePelaLinhaEap(p.id, p.autorId ?? null)) != null : false;

  let fase: FaseDoMarco | null = null;
  // Disciplina e fase EFETIVAS do marco (próprias ou herdadas do agrupamento), como o resto da ligação card × EAP: o
  // marco dentro do agrupamento "Executivo" que não repete a fase na própria linha também entrega o Executivo.
  const efetiva =
    r.concluiu && linha.tipoEap === "mrc"
      ? linha.disciplinaId && linha.etapaId
        ? { disciplinaId: linha.disciplinaId, etapaId: linha.etapaId }
        : (efetivasDaArvore(
            await prisma.eapTarefa.findMany({
              where: { projetoId: linha.projetoId },
              select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
            }),
          ).get(p.id) ?? null)
      : null;
  if (efetiva?.disciplinaId && efetiva.etapaId) {
    const de = await prisma.disciplinaEtapa.findUnique({
      where: { disciplinaId_etapaId: { disciplinaId: efetiva.disciplinaId, etapaId: efetiva.etapaId } },
      select: {
        id: true,
        status: true,
        liberadaEm: true,
        etapa: { select: { sigla: true, nome: true } },
        disciplina: { select: { disciplinaTextoLegado: true } },
      },
    });
    if (de && !de.liberadaEm && de.status !== "aprovado") {
      let marcadaEntregue = false;
      if (de.status === "aguardando" || de.status === "em_andamento") {
        // Condicional na escrita: se alguém aprovou ou liberou a fase entre a leitura e agora, não mexe.
        const disciplinaId = efetiva.disciplinaId;
        const recalculo = await prisma.$transaction(async (tx) => {
          await travarDisciplina(tx, disciplinaId);
          const marcada = await tx.disciplinaEtapa.updateMany({
            where: { id: de.id, liberadaEm: null, status: { in: ["aguardando", "em_andamento"] } },
            data: { status: "entregue" },
          });
          if (marcada.count === 0) return null;
          // Status da disciplina vem das fases (spec 2026-11-13).
          return recalcularStatusDisciplina(tx, disciplinaId, {
            autorId: p.autorId ?? null,
            motivo: `marco da EAP concluído: fase ${de.etapa.sigla} entregue`,
          });
        });
        marcadaEntregue = recalculo != null;
        if (recalculo) await avisarSeDisciplinaEntregue(recalculo, disciplinaId, { autorId: p.autorId ?? null });
      }
      fase = {
        id: de.id,
        sigla: de.etapa.sigla,
        nome: de.etapa.nome,
        disciplina: de.disciplina.disciplinaTextoLegado,
        marcadaEntregue,
      };
    }
  }
  // D9: o marco não fatura — mas é o sinal para o financeiro faturar as parcelas presas a ele.
  let parcelasAFaturar: ParcelaDoMarco[] = [];
  if (r.concluiu && linha.tipoEap === "mrc") {
    const parcelas = await prisma.contratoParcelaEntrega.findMany({
      where: {
        marcoId: p.id,
        contrato: { formaCobranca: "por_entrega", statusContrato: { in: ["assinado", "vencido"] } },
        OR: [{ lancamentoId: null }, { lancamento: { status: "previsao" } }],
      },
      select: { id: true, descricao: true, contrato: { select: { titulo: true } } },
    });
    parcelasAFaturar = parcelas.map((x) => ({ id: x.id, descricao: x.descricao, contrato: x.contrato.titulo }));
  }
  const datasPeloPlanejado =
    r.datasPeloPlanejado && r.inicioReal && r.fimReal
      ? { origem: r.datasPeloPlanejado, inicioReal: r.inicioReal, fimReal: r.fimReal }
      : null;
  return { projetoId: linha.projetoId, nome: linha.nome, status: r.status, fase, parcelasAFaturar, datasPeloPlanejado, faseIniciada };
}
