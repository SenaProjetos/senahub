import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { rotuloContratacao } from "@/modules/usuarios/vinculo/labels";
import { controlaJornada } from "@/modules/ponto/jornada";

/**
 * Preferências (chave-valor) do usuário (E8). `cache`: o layout e a página leem na mesma requisição, e agora
 * cada lista lê o seu "itens por página" — uma ida ao banco só.
 */
export const getPreferencias = cache(async (userId: string): Promise<Record<string, unknown>> => {
  const p = await prisma.userPreference.findUnique({ where: { userId } });
  return (p?.dados as Record<string, unknown> | null) ?? {};
});

/**
 * Bundle pronto para a `PreferenciasView` (perfil + flags de notificação + ponto).
 * Fonte única usada por /preferencias e pela aba Preferências da Minha conta.
 */
export async function carregarPreferenciasDaConta(userId: string) {
  const [prefs, perfilDb] = await Promise.all([
    getPreferencias(userId),
    prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, image: true, telefone: true, cargo: true, departamento: true, dataAdmissao: true, tipo: true, contratacao: true, _count: { select: { vinculos: true } } },
    }),
  ]);
  const modoValido =
    prefs.ponto_email_modo === "todos" ||
    prefs.ponto_email_modo === "resumo_diario" ||
    prefs.ponto_email_modo === "nenhum";
  return {
    perfil: {
      name: perfilDb?.name ?? "",
      email: perfilDb?.email ?? "",
      image: perfilDb?.image ?? null,
      telefone: perfilDb?.telefone ?? "",
      cargo: perfilDb?.cargo ?? null,
      departamento: perfilDb?.departamento ?? null,
      dataAdmissao: perfilDb?.dataAdmissao ? perfilDb.dataAdmissao.toISOString().slice(0, 10) : null,
      papel: rotuloContratacao(perfilDb?.contratacao),
    },
    somChat: prefs.somChat !== false,
    mostrarRecibos: prefs.mostrarRecibos !== false,
    notifPrazoDisciplina: prefs.notif_prazo_disciplina !== false,
    notifInadimplencia: prefs.notif_inadimplencia !== false,
    notifCertidao: prefs.notif_certidao !== false,
    notifLicitacao: prefs.notif_licitacao !== false,
    notifDigestSemanal: prefs.notif_digest_semanal !== false,
    notifRiscoProjeto: prefs.notif_risco_projeto !== false,
    notifLembretePonto: prefs.notif_lembrete_ponto !== false,
    notifCoordenacao: prefs.notif_coordenacao !== false,
    notifApontamento: prefs.notif_apontamento !== false,
    notifAprovacaoArquivo: prefs.notif_aprovacao_arquivo !== false,
    notifAprovacaoDisciplina: prefs.notif_aprovacao_disciplina !== false,
    notifInputCliente: prefs.notif_input_cliente !== false,
    notifComercial: prefs.notif_comercial !== false,
    notifProposta: prefs.notif_proposta !== false,
    notifPagamento: prefs.notif_pagamento !== false,
    notifDespesa: prefs.notif_despesa !== false,
    notifContaAPagar: prefs.notif_conta_a_pagar !== false,
    notifAjustePonto: prefs.notif_ajuste_ponto !== false,
    notifCustos: prefs.notif_custos !== false,
    notifFaturamento: prefs.notif_faturamento !== false,
    notifAcessos: prefs.notif_acessos !== false,
    notifImpactoAusencia: prefs.notif_impacto_ausencia !== false,
    notifLifecycleRh: prefs.notif_lifecycle_rh !== false,
    notifDesenvolvimento: prefs.notif_desenvolvimento !== false,
    notifDocumentoValidade: prefs.notif_documento_validade !== false,
    notifCicloDocumental: prefs.notif_ciclo_documental !== false,
    notifEtapaProxima: prefs.notif_etapa_proxima !== false,
    notifAtividadeConcluida: prefs.notif_atividade_concluida !== false,
    notifConflitoRecurso: prefs.notif_conflito_recurso !== false,
    notifAlteracaoCronograma: prefs.notif_alteracao_cronograma !== false,
    notifDicionarioTarefa: prefs.notif_dicionario_tarefa !== false,
    notifPedidoRevisaoCliente: prefs.notif_pedido_revisao_cliente !== false,
    notifMensagemCliente: prefs.notif_mensagem_cliente !== false,
    notifAprovacaoEntrega: prefs.notif_aprovacao_entrega !== false,
    notifAtaReuniao: prefs.notif_ata_reuniao !== false,
    notifPortalMensagem: prefs.notif_portal_mensagem !== false,
    // Default = resumo diário (1 e-mail/dia). Sino+Push cobrem tempo real sempre;
    // "todos" é opt-in pra quem quer e-mail a cada horário atingido.
    pontoEmailModo: (modoValido ? prefs.ponto_email_modo : "resumo_diario") as "todos" | "resumo_diario" | "nenhum",
    // Mesmo fato da batida: alerta de ponto só para quem bate ponto (pela contratação).
    mostrarAlertasPonto: perfilDb
      ? controlaJornada({ tipo: perfilDb.tipo, contratacao: perfilDb.contratacao })
      : false,
  };
}

/**
 * Filtra `userIds` mantendo apenas os que NÃO optaram por sair da categoria.
 * Por padrão (sem pref salva) o usuário RECEBE a notificação.
 * Chave de pref = `notif_<categoria>`, valor `false` = opt-out.
 */
export async function filtrarPorCategoria(userIds: string[], categoria: string): Promise<string[]> {
  if (userIds.length === 0) return [];
  const chave = `notif_${categoria}`;
  const prefs = await prisma.userPreference.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, dados: true },
  });
  const optOut = new Set(
    prefs
      .filter((p) => (p.dados as Record<string, unknown>)?.[chave] === false)
      .map((p) => p.userId),
  );
  return userIds.filter((id) => !optOut.has(id));
}
