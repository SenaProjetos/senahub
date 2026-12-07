import "server-only";
import { somarMesesUtc } from "@/lib/data";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { ActionError } from "@/lib/action-error";
import { notificarMuitos } from "@/lib/notificar";
import { prisma } from "@/lib/prisma";
import { brl } from "@/lib/utils";
import { aprovadoresPorPapeis, getNiveisAprovacao } from "@/modules/financeiro/aprovacao/queries";
import { papeisAprovadores, precisaAprovacao, valorDaAlcada } from "@/modules/financeiro/aprovacao/niveis";
import { getConfigFinanceiro } from "@/modules/financeiro/config/queries";
import { obrigatorioFaltando } from "@/modules/financeiro/config/validacao";
import { motivoCategoriaIncompativel } from "@/modules/financeiro/categorias-regras";
import type { CriarLancamentoInput } from "@/modules/financeiro/lancamentos/schemas";
import { motivoChaveDoTipo, normalizarChaveNfe } from "@/modules/financeiro/lancamentos/baixa";
import { exigirPeriodoAberto } from "@/modules/financeiro/fechamento/trava-service";
import { MOTIVO_RETENCAO_RECORRENCIA, motivoRetencoesInvalidas, normalizarRetencoes } from "@/modules/financeiro/lancamentos/retencoes";
import { aplicarRetencoesNaBaixaNoTx, salvarRetencoesNoTx } from "@/modules/financeiro/lancamentos/retencoes-service";

/**
 * Criação de lançamento compartilhada (spec do planejador §7): a action `criarLancamento` e o
 * "aplicar cenário" passam pelas MESMAS regras — campos obrigatórios configuráveis e alçada. Não
 * mora em `actions.ts` porque tudo que um arquivo "use server" exporta vira endpoint.
 */

export type Db = Prisma.TransactionClient | typeof prisma;

function data(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
}

export type LancamentoCriado = {
  ocorrencias: number;
  /** Id do lançamento quando é um só; recorrência devolve `null` aqui — use `primeiroId`. */
  id: string | null;
  /** Id da 1ª ocorrência (também na recorrência): onde o arquivo lido no formulário é anexado. */
  primeiroId: string | null;
  vencimentoOuData: string | null;
  precisaAprovar: boolean;
  status: "previsto" | "confirmado" | "aguardando_aprovacao";
};

/**
 * Valida e cria. Recebe o cliente de banco (a transação do "aplicar cenário" ou o `prisma`) e
 * **lança** `ActionError` quando uma regra recusa — dentro de uma transação, isso desfaz tudo o que
 * ela já tinha gravado. Notificar quem aprova é do chamador, DEPOIS do commit.
 */
export async function criarLancamentoNoTx(db: Db, i: CriarLancamentoInput, autorId: string): Promise<LancamentoCriado> {
  const dataBase = data(i.data);
  if (!dataBase) throw new ActionError("Data inválida.");
  const vencBase = data(i.vencimento || undefined);
  const compBase = data(i.dataCompetencia || undefined);

  // Campos obrigatórios configuráveis (Configurações do módulo financeiro).
  const cfg = await getConfigFinanceiro();
  const faltando = obrigatorioFaltando(cfg.obrigatorios, {
    tipo: i.tipo,
    centroId: i.centroId || undefined,
    formaId: i.formaId || undefined,
    projetoId: i.projetoId || undefined,
    fornecedorId: i.fornecedorId || undefined,
    clienteId: i.clienteId || undefined,
    observacao: i.observacao || undefined,
  });
  if (faltando) throw new ActionError(`Campo obrigatório: ${faltando}.`);

  // N6: a categoria tem que ser do mesmo tipo (a DRE agrupa pela categoria e o DFC pelo lançamento).
  const cat = await db.categoriaFinanceira.findUnique({ where: { id: i.categoriaId }, select: { tipo: true, ativo: true } });
  if (!cat) throw new ActionError("Categoria não encontrada.");
  const incompativel = motivoCategoriaIncompativel(i.tipo, cat.tipo);
  if (incompativel) throw new ActionError(incompativel);
  const chaveRuim = motivoChaveDoTipo(i.tipo, i.chaveNfe);
  if (chaveRuim) throw new ActionError(chaveRuim, { chaveNfe: chaveRuim });

  // Alçada por faixa: despesa em faixa que exige aprovação trava em aguardando_aprovacao. Vale o
  // TOTAL das ocorrências (N3): 60 × R$ 900 não passa como "R$ 900".
  const niveis = await getNiveisAprovacao();
  const precisaAprovar = precisaAprovacao(i.tipo, valorDaAlcada(i.valor, i.ocorrencias), niveis);
  const status = precisaAprovar
    ? ("aguardando_aprovacao" as const)
    : i.confirmado
      ? ("confirmado" as const)
      : ("previsto" as const);

  // Caixinha paga SAÍDA EM ABERTO: receita não sai de caixinha, e o realizado já é uso — o que
  // consome o reservado de verdade é a baixa de uma despesa ligada, nunca um lançamento nascido pago.
  let caixinhaId: string | null = null;
  if (i.caixinhaId) {
    if (i.tipo !== "despesa") throw new ActionError("Só conta a pagar sai de caixinha.");
    if (i.confirmado) throw new ActionError("Para pagar por uma caixinha, lance a conta em aberto e dê baixa nela.");
    const c = await db.caixinha.findUnique({ where: { id: i.caixinhaId }, select: { ativo: true } });
    if (!c?.ativo) throw new ActionError("A caixinha escolhida não existe ou está inativa.");
    caixinhaId = i.caixinhaId;
  }

  // C4: retenção é de UMA nota — não repete nos meses seguintes; valida contra o valor da nota.
  const retencoes = normalizarRetencoes(i.retencoes ?? []);
  if (retencoes.length > 0) {
    if (i.ocorrencias > 1) throw new ActionError(MOTIVO_RETENCAO_RECORRENCIA);
    const motivo = motivoRetencoesInvalidas(Math.round(i.valor * 100), retencoes);
    if (motivo) throw new ActionError(motivo);
  }

  const grupo = i.ocorrencias > 1 ? randomUUID() : null;
  const comum = {
    tipo: i.tipo,
    descricao: i.descricao,
    valor: i.valor,
    categoriaId: i.categoriaId,
    centroId: i.centroId || null,
    contaId: i.contaId || null,
    formaId: i.formaId || null,
    projetoId: i.projetoId || null,
    fornecedorId: i.fornecedorId || null,
    clienteId: i.clienteId || null,
    observacao: i.observacao || null,
    numeroDocumento: i.numeroDocumento || null,
    chaveNfe: i.chaveNfe ? normalizarChaveNfe(i.chaveNfe) : null,
    recorrenciaGrupo: grupo,
    autorId,
    status,
    // Planejador: prioridade só em despesa, confiança só em receita (nula = herda/padrão).
    prioridade: i.tipo === "despesa" ? (i.prioridade ?? null) : null,
    confianca: i.tipo === "receita" ? (i.confianca ?? null) : null,
    caixinhaId,
  };

  // A10: lançar "confirmado" com recorrência confirma só o 1º mês; os seguintes são futuros e nascem em
  // aberto — antes entravam no caixa de hoje e na DRE futura como já pagos.
  const registros = Array.from({ length: i.ocorrencias }, (_, n) => {
    const realizado = status === "confirmado" && n === 0;
    return {
      ...comum,
      status: status === "confirmado" && !realizado ? ("previsto" as const) : status,
      data: somarMesesUtc(dataBase, n),
      vencimento: vencBase ? somarMesesUtc(vencBase, n) : null,
      dataConfirmacao: realizado ? dataBase : null,
      dataCompetencia: compBase ? somarMesesUtc(compBase, n) : null,
    };
  });

  // N5: nenhuma ocorrência nasce (nem é paga) em mês fechado.
  await exigirPeriodoAberto(db, registros.flatMap((r) => [r.dataCompetencia ?? r.data, r.dataConfirmacao]));

  if (registros.length === 1) {
    const gravar = async (tx: Prisma.TransactionClient) => {
      const c = await tx.lancamento.create({
        // Histórico desde o nascimento (N1): a linha do tempo da situação começa aqui.
        data: { ...registros[0], statusHistorico: { create: { de: null, para: status, autorId } } },
        select: { id: true, vencimento: true, data: true },
      });
      if (retencoes.length > 0) {
        await salvarRetencoesNoTx(tx, c.id, retencoes);
        // Nota lançada já paga: a retenção acontece agora (acessórios + contas dos impostos).
        if (registros[0].status === "confirmado") {
          await aplicarRetencoesNaBaixaNoTx(
            tx,
            { ...comum, id: c.id },
            { data: registros[0].dataConfirmacao ?? dataBase, contaId: comum.contaId, formaId: comum.formaId, autorId, parcial: false },
          );
        }
      }
      return c;
    };
    // Dentro do "aplicar cenário" já é transação; da tela, abre uma (lançamento + retenções juntos ou nada).
    const criado = retencoes.length > 0 && "$transaction" in db ? await db.$transaction(gravar) : await gravar(db);
    return {
      ocorrencias: 1,
      id: criado.id,
      primeiroId: criado.id,
      vencimentoOuData: (criado.vencimento ?? criado.data).toISOString().slice(0, 10),
      precisaAprovar,
      status,
    };
  }
  const criados = await db.lancamento.createManyAndReturn({ data: registros, select: { id: true, data: true } });
  const primeiro = criados.reduce<(typeof criados)[number] | null>((m, x) => (!m || x.data < m.data ? x : m), null);
  return { ocorrencias: registros.length, id: null, primeiroId: primeiro?.id ?? null, vencimentoOuData: null, precisaAprovar, status };
}

/** Avisa quem aprova a faixa do valor (fora da transação — notificação não desfaz). */
export async function notificarAprovacaoPendente(descricao: string, valor: number, autorId: string) {
  const niveis = await getNiveisAprovacao();
  const ids = await aprovadoresPorPapeis(papeisAprovadores(valor, niveis));
  await notificarMuitos(
    ids.filter((id) => id !== autorId),
    { titulo: "Despesa aguardando aprovação", corpo: `${descricao} — ${brl(valor)}`, href: "/financeiro/aprovacoes" },
  );
}
