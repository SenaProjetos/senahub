"use server";

import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { prisma } from "@/lib/prisma";
import { podeVerFinanceiro } from "@/lib/permissions";
import { whereAudiencia } from "@/lib/audiencias";
import { notificarMuitos } from "@/lib/notificar";
import { formatarCodigo } from "@/modules/projetos/numbering";
import { disciplinaUsaPastas } from "@/modules/projetos/estrutura-tipo";
import { liberarPagamentosProjetista, situacaoPagamento } from "@/modules/uploads/pagamento";
import { bloqueioValorDisciplina } from "@/modules/uploads/rateio";
import { podeSolicitarAprovacao } from "@/modules/projetos/aprovacao-disciplina/regras";
import { STATUS_LABEL } from "@/modules/projetos/status";
import {
  aprovarFasesSemPagamento,
  recalcularStatusDisciplina,
  travarDisciplina,
} from "@/modules/projetos/status-pelas-fases-service";
import { avisarCardsAbertosDaFaseAprovada } from "@/modules/projetos/fase-pela-tarefa-service";
import {
  solicitarAprovacaoDisciplinaSchema,
  confirmarAprovacaoDisciplinaSchema,
  recusarAprovacaoDisciplinaSchema,
} from "@/modules/projetos/schemas";

const CATEGORIA = "aprovacao_disciplina";

/**
 * Passo 1 do fluxo de aprovação em 2 etapas (projetos aprovação/laudo): o responsável
 * marca "projeto aprovado". Disciplina vai para "entregue" com `aprovacaoSolicitadaEm`
 * setado — o rótulo na tela vira "Aguardando confirmação" (ver `rotuloStatusDisciplina`).
 * Confirmação/recusa formal é feita por quem tem `aprovacoes:disciplina`, via as duas ações abaixo.
 */
export const solicitarAprovacaoDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "solicitar-aprovacao-disciplina",
    recurso: "projetos",
    permissao: "ver",
    entidade: "Disciplina",
    schema: solicitarAprovacaoDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    capturarAntes: (input) =>
      prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { status: true, aprovacaoSolicitadaEm: true },
      }),
  },
  async (input, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: {
        responsaveis: true,
        pastas: { select: { origem: true } },
        projeto: { select: { id: true, codigo: true, tipo: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    // Gate por DISCIPLINA (não pelo tipo do projeto): disciplinas de aprovação/laudo
    // anteriores à feature de pastas não têm o template e seguem no fluxo A/B legado —
    // a UI esconde este fluxo para elas, então a ação também precisa recusá-lo.
    if (!disciplinaUsaPastas(disciplina.pastas)) {
      throw new ActionError("Esta disciplina não usa o fluxo de aprovação em 2 etapas.");
    }

    const ehResponsavel = disciplina.responsaveis.some((r) => r.userId === user.id);
    if (
      !podeSolicitarAprovacao({
        ehResponsavel,
        status: disciplina.status,
        aprovacaoSolicitadaEm: disciplina.aprovacaoSolicitadaEm,
      })
    ) {
      if (!ehResponsavel) {
        throw new ActionError("Apenas responsáveis pela disciplina podem solicitar aprovação.");
      }
      if (disciplina.aprovacaoSolicitadaEm) {
        throw new ActionError("Já existe uma solicitação de aprovação aguardando confirmação.");
      }
      throw new ActionError(
        `Não é possível solicitar aprovação com a disciplina "${STATUS_LABEL[disciplina.status]}".`,
      );
    }

    const agora = new Date();
    await prisma.disciplina.update({
      where: { id: disciplina.id },
      data: {
        status: "entregue",
        entregueEm: disciplina.entregueEm ?? agora,
        aprovacaoSolicitadaEm: agora,
        aprovacaoSolicitadaPorId: user.id,
      },
    });

    const href = `/projetos/${disciplina.projeto.id}`;
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    const gestores = await prisma.user.findMany({
      where: whereAudiencia("global"),
      select: { id: true },
    });
    await notificarMuitos(
      gestores.map((g) => g.id),
      {
        titulo: "Projeto aprovado — aguardando confirmação",
        corpo: `${disciplina.disciplinaTextoLegado} (${codigo}) marcada como aprovada pelo responsável.`,
        href,
        tag: `aprovacao-solicitada-${disciplina.id}`,
      },
      { categoria: CATEGORIA },
    );

    revalidatePath(href);
    revalidatePath("/planejamento/cronograma");
    revalidatePath("/");
    return { disciplinaId: disciplina.id };
  },
);

/**
 * Passo 2 (confirmar): quem tem `aprovacoes:disciplina` confirma — disciplina vai a "aprovado"
 * (terminal) e a demanda é liberada ao financeiro, com o pagamento criado normalmente.
 *
 * Até 2026-09-15 exigia `projetos:gerir` E o papel admin/supervisor (`roles`, sem bypass de
 * superusuário). Aprovar e pagar são atos distintos (decisão do dono, Q15): quem aprova não precisa
 * ver o valor, e só quem enxerga financeiro pode reescrevê-lo aqui.
 */
export const confirmarAprovacaoDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "confirmar-aprovacao-disciplina",
    recurso: "aprovacoes",
    permissao: "disciplina",
    entidade: "Disciplina",
    schema: confirmarAprovacaoDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
    // valor entra aqui porque o diálogo de confirmação pode reescrevê-lo — sem isso a
    // edição de valor (dinheiro) ficava fora do diff do AuditLog.
    capturarAntes: (input) =>
      prisma.disciplina.findUnique({
        where: { id: input.disciplinaId },
        select: { status: true, aprovacaoSolicitadaEm: true, valor: true },
      }),
  },
  async (input, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: {
        responsaveis: { include: { user: { select: { id: true, name: true, contratacao: true, pjId: true } } } },
        pagamentos: { select: { id: true } },
        projeto: { select: { id: true, codigo: true, nome: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    if (!disciplina.aprovacaoSolicitadaEm) {
      throw new ActionError("Não há solicitação de aprovação em aberto para esta disciplina.");
    }
    if (disciplina.status === "aprovado") {
      throw new ActionError("Esta disciplina já foi aprovada.");
    }

    // Valor é dado financeiro: aprovar não dá direito a vê-lo nem a reescrevê-lo. O diálogo de quem
    // não vê financeiro nem envia `valor`; chamada direta com valor é recusada, não ignorada.
    if (input.valor != null && !(await podeVerFinanceiro(user))) {
      throw new ActionError("Sem permissão para alterar o valor da disciplina.");
    }

    const agora = new Date();
    // F7.4: "já tem pagamento" vira "já liberou tudo" — por fase, é TODA fase liberada. Sem
    // fase, é exatamente o de sempre (existe qualquer pagamento).
    const jaTemPagamento = (await situacaoPagamento(prisma, disciplina.id)).jaLiberouTudo;
    // Diálogo de confirmação permite ajustar o valor total antes de liberar — só vale
    // quando ainda não há pagamento (reaprovação não recalcula nada).
    const valorFinal =
      !jaTemPagamento && input.valor != null
        ? input.valor
        : disciplina.valor == null
          ? null
          : Number(disciplina.valor);
    // Gate de valor no passo 2 (aqui), nunca no passo 1: quem solicita é o responsável,
    // que roda com `projetos:ver` e não pode definir o valor — barrar lá travaria o fluxo
    // sem saída. Reaprovação (pagamento já liberado) passa direto.
    if (!jaTemPagamento) {
      const bloqueio = bloqueioValorDisciplina(disciplina.responsaveis, valorFinal);
      if (bloqueio) throw new ActionError(bloqueio);
    }
    const { pagaveis, salariados } = await prisma.$transaction(async (tx) => {
      await travarDisciplina(tx, disciplina.id);
      // Relido sob a trava: o ramo de reaprovação aprova as fases sem pagamento; fase nova no meio mudaria isso.
      if (jaTemPagamento && !(await situacaoPagamento(tx, disciplina.id)).jaLiberouTudo) {
        throw new ActionError("A disciplina mudou enquanto a tela estava aberta — atualize e tente de novo.");
      }
      // Condicionado: duas confirmações ao mesmo tempo liberavam o pagamento em dobro (A5). A 2ª
      // espera o lock da linha, relê "aprovado" e não acha nada para atualizar.
      const r = await tx.disciplina.updateMany({
        where: { id: disciplina.id, status: { not: "aprovado" } },
        data: {
          status: "aprovado",
          entregueEm: agora,
          aprovacaoSolicitadaEm: null,
          aprovacaoSolicitadaPorId: null,
          ...(!jaTemPagamento && input.valor != null ? { valor: input.valor } : {}),
        },
      });
      if (r.count !== 1) throw new ActionError("Esta disciplina já foi aprovada.");
      // Reaprovação pós-revisão já tem pagamento liberado — não gera de novo. As fases pendentes vão a
      // aprovado sem pagamento (spec 2026-11-13), para o card não mostrar disciplina aprovada com fase aberta.
      if (jaTemPagamento) {
        await aprovarFasesSemPagamento(tx, disciplina.id, agora);
        await recalcularStatusDisciplina(tx, disciplina.id, { autorId: user.id, motivo: "aprovação reconfirmada", agora });
        return { pagaveis: [], salariados: [] };
      }
      return liberarPagamentosProjetista(
        tx,
        { disciplina: { ...disciplina, valor: valorFinal }, autorId: user.id, agora },
      );
    });

    const href = `/projetos/${disciplina.projeto.id}`;
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    const respIds = disciplina.responsaveis.map((r) => r.userId).filter((id) => id !== user.id);
    if (respIds.length > 0) {
      await notificarMuitos(
        respIds,
        {
          titulo: "Projeto aprovado",
          corpo: `${disciplina.disciplinaTextoLegado} (${codigo}) foi confirmada como aprovada.`,
          href,
          tag: `aprovacao-confirmada-${disciplina.id}`,
        },
        { categoria: CATEGORIA },
      );
    }

    revalidatePath(href);
    // Fase aprovada com card aberto: avisa os responsáveis dos cards (nunca fecha card sozinho). Não derruba a aprovação.
    await avisarCardsAbertosDaFaseAprovada({ disciplinaId: disciplina.id, etapaIds: "todas", autorId: user.id });
    revalidatePath("/planejamento/cronograma");
    revalidatePath("/");
    if (!jaTemPagamento) {
      revalidatePath("/financeiro/lancamentos");
      revalidatePath("/financeiro/contas-a-pagar");
    }
    return { disciplinaId: disciplina.id, pagamentos: pagaveis.length + salariados.length };
  },
);

/** Passo 2 (recusar): quem tem `aprovacoes:disciplina` recusa — volta para "em_andamento", com motivo. */
export const recusarAprovacaoDisciplina = defineAction(
  {
    modulo: "projetos",
    acao: "recusar-aprovacao-disciplina",
    recurso: "aprovacoes",
    permissao: "disciplina",
    entidade: "Disciplina",
    schema: recusarAprovacaoDisciplinaSchema,
    entidadeId: (d, i) => ((d ?? i) as { disciplinaId: string }).disciplinaId,
  },
  async (input, { user }) => {
    const disciplina = await prisma.disciplina.findUnique({
      where: { id: input.disciplinaId },
      include: {
        responsaveis: true,
        projeto: { select: { id: true, codigo: true } },
      },
    });
    if (!disciplina) throw new ActionError("Disciplina não encontrada.");
    if (!disciplina.aprovacaoSolicitadaEm) {
      throw new ActionError("Não há solicitação de aprovação em aberto para esta disciplina.");
    }

    await prisma.disciplina.update({
      where: { id: disciplina.id },
      data: {
        status: "em_andamento",
        aprovacaoSolicitadaEm: null,
        aprovacaoSolicitadaPorId: null,
      },
    });

    const href = `/projetos/${disciplina.projeto.id}`;
    const codigo = formatarCodigo(disciplina.projeto.codigo);
    const respIds = disciplina.responsaveis.map((r) => r.userId).filter((id) => id !== user.id);
    if (respIds.length > 0) {
      await notificarMuitos(
        respIds,
        {
          titulo: "Aprovação recusada",
          corpo: `${disciplina.disciplinaTextoLegado} (${codigo}): ${input.motivo}`,
          href,
          tag: `aprovacao-recusada-${disciplina.id}`,
        },
        { categoria: CATEGORIA },
      );
    }

    revalidatePath(href);
    revalidatePath("/planejamento/cronograma");
    revalidatePath("/");
    return { disciplinaId: disciplina.id };
  },
);
