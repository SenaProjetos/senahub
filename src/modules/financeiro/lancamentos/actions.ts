"use server";

import { hojeParaBanco } from "@/lib/data";
import { revalidatePath } from "next/cache";
import { defineAction, ActionError } from "@/lib/with-action";
import { casarCobrancaManualComPrevisao } from "@/modules/juridico/contrato/previsao-service";
import { prisma } from "@/lib/prisma";
import {
  criarLancamentoSchema,
  editarLancamentoSchema,
  confirmarLancamentoSchema,
  idLancamentoSchema,
  prioridadeLancamentoSchema,
  confiancaLancamentoSchema,
  caixinhaLancamentoSchema,
  salvarRateioSchema,
} from "@/modules/financeiro/lancamentos/schemas";
import { z } from "zod";
import { removerArquivo } from "@/lib/storage";
import { caminhoDeAnexoValido, MOTIVO_CAMINHO_ANEXO, PASTA_ANEXO_LANCAMENTO } from "@/modules/financeiro/lancamentos/anexo-caminho";
import { criarLancamentoNoTx, notificarAprovacaoPendente } from "@/modules/financeiro/lancamentos/service";
import { getNiveisAprovacao, valorParaAlcada } from "@/modules/financeiro/aprovacao/queries";
import { situacaoAposMudarValor } from "@/modules/financeiro/aprovacao/niveis";
import { pagamentoPagoNoFinanceiro } from "@/modules/financeiro/custo/lancamento-custo";
import { exigirOperacao, estornarNoBanco, excluirAcessoriosNoTx, MOTIVO_MUDOU, reabrirNoBanco } from "@/modules/financeiro/lancamentos/situacao-service";
import { paraCentavos } from "@/modules/financeiro/liquidez/dinheiro";
import { datasDoLancamento, exigirPeriodoAberto } from "@/modules/financeiro/fechamento/trava-service";
import { edicaoMexeNoFechado } from "@/modules/financeiro/fechamento/trava";
import { motivoCategoriaIncompativel } from "@/modules/financeiro/categorias-regras";
import { getExclusaoCompleto } from "@/modules/financeiro/config/queries";
import { verificarSenha } from "@/modules/financeiro/config/senha";
import { corrigirPagamentoNoBanco } from "@/modules/financeiro/lancamentos/corrigir-pagamento";
import { baixarNoBanco } from "@/modules/financeiro/lancamentos/baixa-service";
import { exigirComprovanteSeObrigatorio } from "@/modules/financeiro/lancamentos/comprovante-service";
import { lerRateio, salvarRateioNoBanco } from "@/modules/financeiro/lancamentos/rateio-service";
import { motivoChaveDoTipo, normalizarChaveNfe } from "@/modules/financeiro/lancamentos/baixa";
import { corrigirPagamentoSchema } from "@/modules/financeiro/transferencias/schemas";
import {
  MOTIVO_IMPOSTO_SEGUE_NOTA,
  MOTIVO_RETENCAO_CARTAO,
  MOTIVO_RETENCAO_ORIGEM_FORA,
  MOTIVO_RETENCAO_PAGA,
  MOTIVO_RETENCAO_SEM_CONTA,
  MOTIVO_RETENCAO_RECORRENCIA,
  MOTIVO_RETENCAO_VALOR,
  mesmasRetencoes,
  motivoRetencoesInvalidas,
  normalizarRetencoes,
} from "@/modules/financeiro/lancamentos/retencoes";
import {
  aplicarRetencoesNaBaixaNoTx,
  desfazerContasDeImpostoNoTx,
  retencoesDoTitulo,
  salvarRetencoesNoTx,
} from "@/modules/financeiro/lancamentos/retencoes-service";

const base = { modulo: "financeiro", recurso: "financeiro", permissao: "gerir" } as const;

function rev() {
  revalidatePath("/financeiro/lancamentos");
  revalidatePath("/financeiro/contas");
  revalidatePath("/financeiro/contas-a-pagar");
  revalidatePath("/financeiro/contas-a-receber");
  revalidatePath("/financeiro/relatorios");
  revalidatePath("/financeiro/planejador");
}

function data(s?: string): Date | undefined {
  if (!s) return undefined;
  const d = new Date(s);
  return isNaN(d.getTime()) ? undefined : d;
}

/** Snapshot JSON-safe do lançamento p/ auditoria valor-anterior × novo. */
async function snapshotLancamento(id: string) {
  const l = await prisma.lancamento.findUnique({
    where: { id },
    select: {
      valor: true, valorEfetivo: true, status: true, descricao: true, vencimento: true,
      categoriaId: true, centroId: true, projetoId: true, fornecedorId: true, clienteId: true, observacao: true,
      // Campos do planejador: sem eles a auditoria não vê a troca de prioridade/confiança.
      prioridade: true, confianca: true, transferenciaId: true, caixinhaId: true, socioId: true,
      recorrenciaOrigemId: true, recorrenciaCompetencia: true,
      // C4: a auditoria da edição mostra o antes e o depois das retenções.
      retencoes: { select: { imposto: true, valor: true } },
    },
  });
  if (!l) return null;
  return {
    ...l,
    retencoes: l.retencoes.map((r) => ({ imposto: r.imposto, valor: Number(r.valor) })),
    valor: Number(l.valor),
    valorEfetivo: l.valorEfetivo != null ? Number(l.valorEfetivo) : null,
    vencimento: l.vencimento ? l.vencimento.toISOString().slice(0, 10) : null,
  };
}

export const criarLancamento = defineAction(
  { ...base, acao: "criar-lancamento", entidade: "Lancamento", schema: criarLancamentoSchema },
  async (i, { user }) => {
    // Validação (obrigatórios, alçada) e gravação no serviço: o "aplicar cenário" do planejador
    // passa pelas mesmas regras, dentro da transação dele.
    const criado = await criarLancamentoNoTx(prisma, i, user.id);

    // Decisão #12: receita de projeto lançada à mão pode ser a cobrança de uma parcela que o cronograma
    // ainda mostra como PREVISÃO — as duas linhas somariam no caixa. Só lançamento único (com id);
    // recorrência não é parcela de entrega.
    let casamento: {
      casou: boolean;
      parcela: string | null;
      aviso: string | null;
      previsaoRemovidaId: string | null;
    } | null = null;
    if (criado.id && criado.vencimentoOuData && i.tipo === "receita" && i.projetoId && criado.status !== "aguardando_aprovacao") {
      try {
        casamento = await casarCobrancaManualComPrevisao({
          lancamentoId: criado.id,
          projetoId: i.projetoId,
          valor: i.valor,
          vencimento: criado.vencimentoOuData,
          autorId: user.id,
        });
      } catch (e) {
        // O lançamento JÁ existe: falhar aqui faria a tela mostrar erro e a pessoa lançar de novo,
        // duplicando a receita. O casamento é um extra — sem ele, sobra a previsão, que está à vista.
        casamento = {
          casou: false,
          parcela: null,
          aviso: `O lançamento foi criado, mas não foi possível casá-lo com a previsão do cronograma${
            e instanceof Error && e.message.length < 160 ? `: ${e.message}` : "."
          } Confira a previsão na tela do contrato.`,
          previsaoRemovidaId: null,
        };
      }
    }
    if (criado.precisaAprovar) await notificarAprovacaoPendente(i.descricao, i.valor, user.id);
    rev();
    return {
      ocorrencias: criado.ocorrencias,
      /** 1ª ocorrência: o formulário anexa nela o arquivo de onde leu os dados. */
      id: criado.primeiroId,
      aguardandoAprovacao: criado.precisaAprovar,
      /** Decisão #12: a parcela cuja previsão esta cobrança assumiu (`null` = nenhuma). */
      previsaoCasada: casamento?.casou ? casamento.parcela : null,
      /** Por que não casou, quando havia previsão no projeto e vale avisar. */
      avisoPrevisao: casamento?.aviso ?? null,
      /** Id da linha de previsão que saiu do caixa — fica no registro de auditoria desta ação. */
      previsaoRemovidaId: casamento?.previsaoRemovidaId ?? null,
    };
  },
);

export const editarLancamento = defineAction(
  { ...base, acao: "editar-lancamento", entidade: "Lancamento", schema: editarLancamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i, ctx) => {
    // Máquina de situações (N1): excluído, cancelado e previsão do cronograma não se editam aqui.
    const { lancamento: atual, estado } = await exigirOperacao(prisma, i.id, "editar");
    const valorMudou = paraCentavos(i.valor) !== paraCentavos(atual.valor);
    // N6: a categoria nova tem que ser do tipo do lançamento.
    const catNova = await prisma.categoriaFinanceira.findUnique({ where: { id: i.categoriaId }, select: { tipo: true } });
    if (!catNova) throw new ActionError("Categoria não encontrada.");
    const incompativel = motivoCategoriaIncompativel(atual.tipo, catNova.tipo);
    if (incompativel) throw new ActionError(incompativel);
    if (estado.conciliado && valorMudou) {
      throw new ActionError("Conciliado com o extrato: o valor não muda por aqui — desconcilie a transação antes.");
    }
    if (i.caixinhaId !== undefined) await validarCaixinhaDoLancamento(atual, i.caixinhaId);
    // C4: a conta do imposto vale o retido na nota de origem.
    if (estado.origem === "retencao" && valorMudou) throw new ActionError(MOTIVO_RETENCAO_VALOR);
    if (
      estado.origem === "retencao" &&
      (i.categoriaId !== atual.categoriaId ||
        (data(i.data)?.getTime() ?? null) !== atual.data.getTime() ||
        ((data(i.dataCompetencia || undefined) ?? null)?.getTime() ?? null) !== (atual.dataCompetencia?.getTime() ?? null))
    ) {
      throw new ActionError(MOTIVO_IMPOSTO_SEGUE_NOTA);
    }
    const retAtuais = await retencoesDoTitulo(prisma, i.id);
    const retNovas = i.retencoes !== undefined ? normalizarRetencoes(i.retencoes) : retAtuais;
    const retMudou = !mesmasRetencoes(retAtuais, retNovas);
    if (retMudou) {
      // Pago: a retenção já virou acessório e conta de imposto — mexer só estornando.
      if (estado.status === "confirmado") throw new ActionError(MOTIVO_RETENCAO_PAGA);
      if (retNovas.length > 0 && estado.origem !== "manual") throw new ActionError(MOTIVO_RETENCAO_ORIGEM_FORA);
      if (retNovas.length > 0 && atual.recorrenciaGrupo) throw new ActionError(MOTIVO_RETENCAO_RECORRENCIA);
      // Compra no cartão se paga pela fatura, que não passa pela baixa da nota: a retenção nunca aconteceria.
      if (retNovas.length > 0) {
        const c = await prisma.lancamento.findUnique({ where: { id: i.id }, select: { cartaoId: true, faturaId: true } });
        if (c?.cartaoId || c?.faturaId) throw new ActionError(MOTIVO_RETENCAO_CARTAO);
      }
    }
    if (retNovas.length > 0 && (retMudou || valorMudou)) {
      const motivo = motivoRetencoesInvalidas(paraCentavos(i.valor), retNovas);
      if (motivo) throw new ActionError(motivo, { retencoes: motivo });
    }
    // N5: mês fechado congela valor, categoria, datas, centro e projeto — descrição, vencimento,
    // observação, contato e campos do planejador continuam editáveis.
    const travados = await prisma.lancamento.findUniqueOrThrow({
      where: { id: i.id },
      select: { categoriaId: true, centroId: true, projetoId: true, contaId: true, chaveNfe: true },
    });
    // Conta a receber só leva chave de NFS-e. Chave já gravada e não mexida passa (legado).
    if (i.chaveNfe !== undefined && normalizarChaveNfe(i.chaveNfe) !== (travados.chaveNfe ?? "")) {
      const chaveRuim = motivoChaveDoTipo(atual.tipo, i.chaveNfe);
      if (chaveRuim) throw new ActionError(chaveRuim, { chaveNfe: chaveRuim });
    }
    const novaData = data(i.data);
    const novaComp = data(i.dataCompetencia || undefined) ?? null;
    if (
      edicaoMexeNoFechado(
        { ...travados, valor: paraCentavos(atual.valor), data: atual.data, dataCompetencia: atual.dataCompetencia },
        {
          valor: paraCentavos(i.valor),
          categoriaId: i.categoriaId,
          data: novaData,
          dataCompetencia: novaComp,
          centroId: i.centroId || null,
          projetoId: i.projetoId || null,
        },
      )
    ) {
      await exigirPeriodoAberto(prisma, [...datasDoLancamento(atual), novaComp ?? novaData]);
    }
    // Alçada única (N3): despesa em aberto cujo VALOR mudou é reavaliada pelo total do parcelamento —
    // já aprovada volta para a aprovação (aprovaram outro valor); abaixo da faixa, é liberada.
    const novaSituacao = valorMudou
      ? situacaoAposMudarValor({
          tipo: atual.tipo,
          status: estado.status,
          valorAlcada: await valorParaAlcada(prisma, atual, i.valor),
          faixas: await getNiveisAprovacao(),
        })
      : null;
    await prisma.$transaction(async (tx) => {
      await tx.lancamento.update({
        where: { id: i.id },
        data: {
          // Planejador: ausente = não mexe; prioridade só em despesa, confiança só em receita.
          ...(i.prioridade !== undefined ? { prioridade: atual.tipo === "despesa" ? i.prioridade : null } : {}),
          ...(i.confianca !== undefined ? { confianca: atual.tipo === "receita" ? i.confianca : null } : {}),
          ...(i.caixinhaId !== undefined ? { caixinhaId: i.caixinhaId } : {}),
          descricao: i.descricao,
          valor: i.valor,
          data: data(i.data),
          vencimento: data(i.vencimento || undefined) ?? null,
          dataCompetencia: data(i.dataCompetencia || undefined) ?? null,
          categoriaId: i.categoriaId,
          centroId: i.centroId || null,
          projetoId: i.projetoId || null,
          fornecedorId: i.fornecedorId || null,
          clienteId: i.clienteId || null,
          observacao: i.observacao || null,
          // Ausente = não mexe (quem edita por outro caminho não apaga o documento).
          ...(i.numeroDocumento !== undefined ? { numeroDocumento: i.numeroDocumento || null } : {}),
          ...(i.chaveNfe !== undefined ? { chaveNfe: i.chaveNfe ? normalizarChaveNfe(i.chaveNfe) : null } : {}),
          ...(novaSituacao === "aguardando_aprovacao"
            ? { status: novaSituacao, aprovadoPorId: null, aprovadoEm: null, motivoRejeicao: null }
            : novaSituacao
              ? { status: novaSituacao }
              : {}),
          ...(novaSituacao && novaSituacao !== estado.status
            ? { statusHistorico: { create: { de: estado.status, para: novaSituacao, autorId: ctx.user.id } } }
            : {}),
        },
      });
      if (retMudou) {
        // Paga entre a leitura e aqui: a retenção já não aconteceria. A transação desfaz a edição.
        const ainda = await tx.lancamento.count({ where: { id: i.id, status: estado.status, excluidoEm: null } });
        if (ainda !== 1) throw new ActionError(MOTIVO_MUDOU);
        await salvarRetencoesNoTx(tx, i.id, retNovas);
      }
    });
    const foiParaAprovacao = novaSituacao === "aguardando_aprovacao";
    if (foiParaAprovacao) await notificarAprovacaoPendente(i.descricao, i.valor, ctx.user.id);
    rev();
    revalidatePath("/financeiro/aprovacoes");
    return { id: i.id, aguardandoAprovacao: foiParaAprovacao };
  },
);

/**
 * Planejador de caixa: prioridade/confiança mexem só no que ainda vai acontecer. Realizado e
 * cancelado não têm o que planejar (ADR-0007: confiança nunca vira status, e vice-versa).
 */
async function alvoPendente(id: string) {
  const l = await prisma.lancamento.findUnique({ where: { id }, select: { tipo: true, status: true, excluidoEm: true } });
  if (!l || l.excluidoEm) throw new ActionError("Lançamento não encontrado.");
  if (l.status === "confirmado") throw new ActionError("Já foi pago ou recebido: prioridade e confiança valem só para o que está em aberto.");
  if (l.status === "cancelado") throw new ActionError("Lançamento cancelado.");
  return l;
}

/**
 * Caixinha só troca em saída em ABERTO (I9): depois da baixa o uso já foi contado, e mexer na
 * caixinha de um pago reescreveria o reservado do passado — para isso há o movimento de ajuste.
 */
async function validarCaixinhaDoLancamento(l: { tipo: string; status: string }, caixinhaId: string | null) {
  if (caixinhaId === null) {
    if (l.status === "confirmado") throw new ActionError("Já foi pago: para corrigir o reservado, use um ajuste na caixinha.");
    return;
  }
  if (l.tipo !== "despesa") throw new ActionError("Só conta a pagar sai de caixinha.");
  if (l.status === "confirmado") throw new ActionError("Já foi pago: para corrigir o reservado, use um ajuste na caixinha.");
  if (l.status === "cancelado") throw new ActionError("Lançamento cancelado.");
  const c = await prisma.caixinha.findUnique({ where: { id: caixinhaId }, select: { ativo: true } });
  if (!c?.ativo) throw new ActionError("A caixinha escolhida não existe ou está inativa.");
}

export const definirCaixinhaLancamento = defineAction(
  {
    ...base,
    acao: "definir-caixinha-lancamento",
    entidade: "Lancamento",
    schema: caixinhaLancamentoSchema,
    capturarAntes: (i) => snapshotLancamento(i.id),
  },
  async (i) => {
    const l = await prisma.lancamento.findUnique({ where: { id: i.id }, select: { tipo: true, status: true, excluidoEm: true } });
    if (!l || l.excluidoEm) throw new ActionError("Lançamento não encontrado.");
    await validarCaixinhaDoLancamento(l, i.caixinhaId);
    await prisma.lancamento.update({ where: { id: i.id }, data: { caixinhaId: i.caixinhaId } });
    rev();
    revalidatePath("/financeiro/caixinhas");
    return { id: i.id };
  },
);

export const definirPrioridadeLancamento = defineAction(
  {
    ...base,
    acao: "definir-prioridade-lancamento",
    entidade: "Lancamento",
    schema: prioridadeLancamentoSchema,
    capturarAntes: (i) => snapshotLancamento(i.id),
  },
  async (i) => {
    const l = await alvoPendente(i.id);
    if (l.tipo !== "despesa") throw new ActionError("Só conta a pagar tem prioridade.");
    await prisma.lancamento.update({ where: { id: i.id }, data: { prioridade: i.prioridade } });
    rev();
    return { id: i.id };
  },
);

/** "Marcar como confirmada pelo cliente" (D1) e a volta ao padrão. Não recebe nada: só a confiança muda. */
export const definirConfiancaLancamento = defineAction(
  {
    ...base,
    acao: "definir-confianca-lancamento",
    entidade: "Lancamento",
    schema: confiancaLancamentoSchema,
    capturarAntes: (i) => snapshotLancamento(i.id),
  },
  async (i) => {
    const l = await alvoPendente(i.id);
    if (l.tipo !== "receita") throw new ActionError("Só conta a receber tem confiança.");
    await prisma.lancamento.update({ where: { id: i.id }, data: { confianca: i.confianca } });
    rev();
    return { id: i.id };
  },
);

/** Confirma (realiza) um lançamento previsto → entra no caixa/DRE. */
export const confirmarLancamento = defineAction(
  { ...base, acao: "confirmar-lancamento", entidade: "Lancamento", schema: confirmarLancamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i, ctx) => {
    const quando = data(i.dataConfirmacao || undefined) ?? hojeParaBanco();
    // Legado: `valorEfetivo` sozinho. Menor que o título = principal (parcial); maior = o excedente é juros (M7).
    let principal = i.principal ?? null;
    let juros = i.juros ?? 0;
    if (principal == null && i.valorEfetivo != null) {
      const titulo = await prisma.lancamento.findUnique({ where: { id: i.id }, select: { valor: true } });
      const valor = titulo ? Number(titulo.valor) : i.valorEfetivo;
      if (i.valorEfetivo > valor) juros += Math.round((i.valorEfetivo - valor) * 100) / 100;
      else principal = i.valorEfetivo;
    }
    const r = await baixarNoBanco(
      { id: i.id, contaId: i.contaId, formaId: i.formaId, data: quando, principal, juros, multa: i.multa, desconto: i.desconto },
      ctx.user.id,
    );
    rev();
    return { id: i.id, restante: r.restante, acessorios: r.acessorios, caixa: r.caixa, impostosARecolher: r.impostosARecolher };
  },
);

/** Baixa (confirma) vários lançamentos de uma vez. Ignora os já confirmados/aguardando. */
export const baixarEmLote = defineAction(
  {
    ...base,
    acao: "baixar-lancamentos-lote",
    entidade: "Lancamento",
    schema: z.object({
      ids: z.array(z.string().min(1)).min(1).max(500),
      contaId: z.string().optional().or(z.literal("")),
      formaId: z.string().optional().or(z.literal("")),
      dataConfirmacao: z.string().optional().or(z.literal("")),
    }),
  },
  async (i, ctx) => {
    const quando = data(i.dataConfirmacao || undefined) ?? hojeParaBanco();
    const alvos = await prisma.lancamento.findMany({
      where: { id: { in: i.ids }, status: "previsto" },
      select: {
        id: true, tipo: true, descricao: true, contaId: true, formaId: true, pagamentoProjetistaId: true,
        numeroDocumento: true, chaveNfe: true, fornecedorId: true, clienteId: true, centroId: true, projetoId: true,
      },
    });
    if (alvos.length === 0) throw new ActionError("Nenhum lançamento elegível (previsto) selecionado.");

    await exigirPeriodoAberto(prisma, [quando]);
    // M10: comprovante obrigatório, se a config exigir.
    await exigirComprovanteSeObrigatorio(prisma, alvos.map((a) => a.id));
    // C4: nota com retenção precisa da conta do pagamento — diz quais, antes de mexer em qualquer uma.
    if (!i.contaId) {
      const semConta = await prisma.lancamento.findMany({
        where: { id: { in: alvos.filter((a) => !a.contaId).map((a) => a.id) }, retencoes: { some: {} } },
        select: { descricao: true },
      });
      if (semConta.length > 0) throw new ActionError(`${MOTIVO_RETENCAO_SEM_CONTA} (${semConta.map((s) => s.descricao).join("; ")})`);
    }
    // Um a um e condicionado ao previsto: o que mudou desde a leitura fica de fora, não é pago por cima.
    const confirmados = await prisma.$transaction(async (tx) => {
      let n = 0;
      for (const l of alvos) {
        const r = await tx.lancamento.updateMany({
          where: { id: l.id, status: "previsto", excluidoEm: null },
          data: { status: "confirmado", dataConfirmacao: quando, contaId: i.contaId || l.contaId, formaId: i.formaId || l.formaId },
        });
        if (r.count !== 1) continue;
        n++;
        await tx.lancamentoStatusHistorico.create({ data: { lancamentoId: l.id, de: "previsto", para: "confirmado", autorId: ctx.user.id } });
        // C4: nota com retenção paga o líquido e gera as contas dos impostos, como na baixa de uma por uma.
        await aplicarRetencoesNaBaixaNoTx(tx, l, {
          data: quando,
          contaId: i.contaId || l.contaId,
          formaId: i.formaId || l.formaId,
          autorId: ctx.user.id,
          parcial: false,
        });
        if (l.pagamentoProjetistaId) await tx.pagamentoProjetista.updateMany(pagamentoPagoNoFinanceiro(l.pagamentoProjetistaId, quando));
      }
      return n;
    });
    rev();
    return { confirmados, ignorados: i.ids.length - confirmados };
  },
);

// ── Tags e anexos do lançamento (A6) ──────────────────────────
export const salvarTagsLancamento = defineAction(
  { ...base, acao: "salvar-tags-lancamento", entidade: "Lancamento", schema: z.object({ id: z.string().min(1), tags: z.array(z.string().min(1)).max(20) }) },
  async (i) => {
    const tags = [...new Set(i.tags.map((t) => t.trim()).filter(Boolean))];
    await prisma.lancamento.update({ where: { id: i.id }, data: { tags } });
    rev();
    return { id: i.id };
  },
);

export const adicionarAnexoLancamento = defineAction(
  {
    ...base,
    acao: "add-anexo-lancamento",
    entidade: "LancamentoAnexo",
    schema: z.object({
      lancamentoId: z.string().min(1),
      meta: z.object({ caminho: z.string().min(1), nome: z.string().min(1), mime: z.string().min(1), tamanho: z.number().int().nonnegative() }),
    }),
  },
  async (i, ctx) => {
    // O caminho vem do cliente: só vale o que a rota de upload gravou, ainda sem dono (senão seria ligar — e depois
    // baixar ou apagar — arquivo de outra área do storage).
    if (!caminhoDeAnexoValido(i.meta.caminho, PASTA_ANEXO_LANCAMENTO)) throw new ActionError(MOTIVO_CAMINHO_ANEXO);
    if (await prisma.lancamentoAnexo.findFirst({ where: { caminho: i.meta.caminho }, select: { id: true } })) {
      throw new ActionError(MOTIVO_CAMINHO_ANEXO);
    }
    if (!(await prisma.lancamento.findUnique({ where: { id: i.lancamentoId }, select: { id: true } }))) {
      throw new ActionError("Lançamento não encontrado.");
    }
    const a = await prisma.lancamentoAnexo.create({
      data: { lancamentoId: i.lancamentoId, caminho: i.meta.caminho, nome: i.meta.nome, mime: i.meta.mime, tamanho: i.meta.tamanho, autorId: ctx.user.id },
    });
    rev();
    return { id: a.id };
  },
);

export const removerAnexoLancamento = defineAction(
  { ...base, acao: "rm-anexo-lancamento", entidade: "LancamentoAnexo", schema: z.object({ id: z.string().min(1) }) },
  async (i) => {
    const a = await prisma.lancamentoAnexo.findUnique({ where: { id: i.id }, select: { caminho: true } });
    if (!a) throw new ActionError("Anexo não encontrado.");
    await prisma.lancamentoAnexo.delete({ where: { id: i.id } });
    await removerArquivo(a.caminho);
    rev();
    return { id: i.id };
  },
);

// ── Rateio entre centros/projetos (M10) ────────────────────────
export const salvarRateioLancamento = defineAction(
  {
    ...base,
    acao: "salvar-rateio-lancamento",
    entidade: "Lancamento",
    schema: salvarRateioSchema,
    capturarAntes: async (i) => ({ rateio: await lerRateio(i.id) }),
  },
  async (i) => {
    await salvarRateioNoBanco(i.id, i.itens);
    rev();
    revalidatePath("/financeiro/relatorio-dimensao");
    return { id: i.id };
  },
);

export const cancelarLancamento = defineAction(
  { ...base, acao: "cancelar-lancamento", entidade: "Lancamento", schema: idLancamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i, ctx) => {
    // Máquina de situações (N1): produção e ART pela origem (G1b/D31), pago só depois de estornado,
    // conciliado nunca — a transação do banco ficaria "conciliada" com nada (A2).
    const { lancamento: l, estado } = await exigirOperacao(prisma, i.id, "cancelar");
    await exigirPeriodoAberto(prisma, datasDoLancamento(l));
    await prisma.$transaction(async (tx) => {
      const r = await tx.lancamento.updateMany({ where: { id: i.id, status: estado.status, excluidoEm: null }, data: { status: "cancelado" } });
      if (r.count !== 1) throw new ActionError(MOTIVO_MUDOU);
      await tx.lancamentoStatusHistorico.create({ data: { lancamentoId: i.id, de: estado.status, para: "cancelado", autorId: ctx.user.id } });
    });
    rev();
    return { id: i.id };
  },
);

/**
 * Estorna um pagamento ou recebimento (N1): volta a em aberto. Baixa parcial leva junto o saldo
 * restante ainda em aberto; receita distribuída tem a distribuição entre caixinhas desfeita.
 * Conciliado não estorna (desconcilie antes) e produção estorna pela tela de Produção.
 */
export const estornarLancamento = defineAction(
  { ...base, acao: "estornar-lancamento", entidade: "Lancamento", schema: idLancamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i, ctx) => {
    const r = await estornarNoBanco(i.id, ctx.user.id);
    rev();
    revalidatePath("/financeiro/caixinhas");
    return { id: i.id, ...r };
  },
);

/** Reabre um cancelado (N1): volta a em aberto, ou à fila de aprovação se tinha sido rejeitado. */
export const reabrirLancamento = defineAction(
  { ...base, acao: "reabrir-lancamento", entidade: "Lancamento", schema: idLancamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i, ctx) => {
    const r = await reabrirNoBanco(i.id, ctx.user.id);
    rev();
    revalidatePath("/financeiro/aprovacoes");
    return { id: i.id, ...r };
  },
);

export const excluirLancamento = defineAction(
  {
    ...base,
    acao: "excluir-lancamento",
    entidade: "Lancamento",
    schema: z.object({ id: z.string().min(1), senha: z.string().optional() }),
    capturarAntes: (i) => snapshotLancamento(i.id),
    redact: ["senha"],
  },
  async (i, ctx) => {
    const exclusao = await getExclusaoCompleto();
    if (exclusao.exigir && !verificarSenha(i.senha ?? "", exclusao.hash)) {
      throw new ActionError("Senha de exclusão incorreta.");
    }
    // Máquina de situações (N1): produção, ART, previsão, conciliado e receita distribuída não saem
    // por aqui; excluído de novo é recusado (A12).
    const { lancamento: l, estado } = await exigirOperacao(prisma, i.id, "excluir");
    await exigirPeriodoAberto(prisma, datasDoLancamento(l));
    // Soft delete: marca excluidoEm; some das listagens/relatórios (filtro global no prisma).
    await prisma.$transaction(async (tx) => {
      const r = await tx.lancamento.updateMany({ where: { id: i.id, excluidoEm: null }, data: { excluidoEm: new Date() } });
      if (r.count !== 1) throw new ActionError(MOTIVO_MUDOU);
      await tx.lancamentoStatusHistorico.create({ data: { lancamentoId: i.id, de: estado.status, para: "excluido", autorId: ctx.user.id } });
      // M7: juros/multa/desconto da baixa saem junto — sem o principal eles seriam caixa e DRE soltos.
      await excluirAcessoriosNoTx(tx, i.id, ctx.user.id);
      // C4: e as contas dos impostos retidos em aberto (recolhido recusa: estorne o recolhimento antes).
      await desfazerContasDeImpostoNoTx(tx, i.id, ctx.user.id);
    });
    rev();
    return { id: i.id };
  },
);

/**
 * Corrigir conta, forma ou data de um lançamento JÁ pago, sem estornar (M8). Valor, categoria e projeto
 * continuam no formulário de edição. Regras em `corrigir-pagamento.ts`.
 */
export const corrigirPagamento = defineAction(
  { ...base, acao: "corrigir-pagamento", entidade: "Lancamento", schema: corrigirPagamentoSchema, capturarAntes: (i) => snapshotLancamento(i.id) },
  async (i) => {
    const r = await corrigirPagamentoNoBanco({ id: i.id, contaId: i.contaId, formaId: i.formaId || null, dataConfirmacao: i.dataConfirmacao });
    rev();
    revalidatePath("/financeiro/extrato");
    return { id: i.id, mudou: r.mudou };
  },
);
