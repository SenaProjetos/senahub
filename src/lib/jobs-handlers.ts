import "server-only";
import { caminhosDosAnexosDosUploads, removerArquivosDosAnexos } from "@/modules/portal/pedido-revisao/service";
import { SEM_TRANSFERENCIA } from "@/modules/financeiro/natureza";
import { avisarContasAPagar, enviarCobrancasAoCliente, reservarAvisoInterno } from "@/modules/financeiro/avisos/service";
import { rodarResumoDiario } from "@/modules/portal/resumo-service";
import { addDays, differenceInCalendarDays, subMonths, getISOWeek } from "date-fns";
import { prisma } from "@/lib/prisma";
import { notificar, notificarMuitos } from "@/lib/notificar";
import { corteCalculoNovo } from "@/modules/rh/rateio/queries";
import { mesesAbertos } from "@/modules/rh/rateio/fechamento/regras";
import { enviarPush } from "@/lib/push";
import { emitParaCanal, emitParaUsuario, usuarioOnline } from "@/lib/socket";
import { textoParaPreview } from "@/modules/chat/formatacao";
import type { MensagemAgendadaJob } from "@/modules/chat/agendamento";
import { origemDoCanal } from "@/modules/chat/service";
import { enviarEmail, smtpConfigurado } from "@/lib/mail";
import { enviarEmailTemplate, resolverTemplate, markdownParaHtml } from "@/lib/email-templates";
import { slugAlertaPonto, labelAlertaPonto } from "@/lib/email-templates-meta";
import { gravarSnapshotQualidade } from "@/modules/qualidade/queries";
import { gravarSnapshotDashboard } from "@/modules/dashboard/queries";
import { gravarSnapshotLicitacaoMensal } from "@/modules/licitacoes/dashboard/queries";
import { cronogramasSemApuracao, fotografarSaudeDeTodos } from "@/modules/planejamento/service";
import { whereAudiencia, wherePermissao } from "@/lib/audiencias";
import { corpoResumoSemanal } from "@/lib/resumo-semanal";
import { formatarCodigo } from "@/modules/projetos/numbering";
import {
  agruparPorDestinatario,
  situacaoPrazo,
  DIAS_ALERTA as DIAS_ALERTA_APONTAMENTO,
} from "@/modules/projetos/pendencias/prazo";
import { formatarData } from "@/lib/utils";
import { filtrarPorCategoria } from "@/modules/usuarios/preferencias/queries";
import { getConfigLicitacoes } from "@/modules/licitacoes/config/queries";
import { ehRecurso, TIPO_EVENTO_LABEL, type TipoEventoLicitacao } from "@/modules/licitacoes/eventos/eventos";
import { eventosParaNotificar } from "@/modules/licitacoes/eventos/alertas";
import {
  habilitacoesParaNotificar,
  vigenciaEfetivaContrato,
  vencimentosContratoParaNotificar,
  verboVencimentoCertidao,
} from "@/modules/licitacoes/alertas";
import {
  entregarBestEffort,
  persistirSinoLicitacaoUmaVez,
} from "@/modules/licitacoes/alertas-dedup";
import { acrescimoAcumuladoPct, somaAcrescimos, proximoDoLimite } from "@/modules/licitacoes/contrato/saldo";
import { ehAniversarioReajuste, valorReajustado } from "@/modules/licitacoes/contrato/reajuste";
import { importarEditaisPNCP } from "@/modules/licitacoes/pncp/import";
import { fecharBancoDoMes } from "@/modules/rh/banco/service";
import { DIAS_PENDENTE_PARADO } from "@/modules/financeiro/folha/status";
import { ehFeriado } from "@/modules/rh/feriados/queries";
import { resolverEscala } from "@/modules/ponto/service";
import { avaliarAlertasDoDia } from "@/modules/ponto/alertas";
import { diaLocalDate, diaLocal, horaLocal, minutosDoDia } from "@/modules/ponto/engine";
import { executarConversao } from "@/modules/coordenacao/conversao";
import { processarGeracao } from "@/modules/coordenacao/federado/service";
import { executarConversaoDwg } from "@/modules/dwg/conversao";
import { removerArquivo } from "@/lib/storage";
import { limitePurga } from "@/modules/uploads/lixeira";
import { removerArquivoDeUploadSemDono } from "@/modules/uploads/arquivo-fisico";
import { apagarCopiasQr } from "@/modules/uploads/qr-prancha/limpeza";
import { devolverRevisoesSemArquivo } from "@/modules/uploads/ciclo/service";
import { executarImportacaoCusto } from "@/modules/custos/composicoes/service";
import { baixarFolha } from "@/modules/estudos/vento/terreno/service";
import { dispatcharAviso } from "@/modules/notificacoes/avisos/service";
import { Prisma } from "@/generated/prisma/client";
import { executarAutomacoesComerciais } from "@/modules/comercial/automacoes";
import { diasAvisoVencimentoContrato } from "@/modules/juridico/config";
import { prazosCertidoes } from "@/modules/certidoes/queries";
import { tituloAvisoCertidao } from "@/modules/certidoes/prazos";
import { vencimentoEfetivo } from "@/modules/juridico/contrato/estado";
import { faixaDoDiaUtc, inicioDoDia, inicioDoDiaLocal, inicioDoDiaUtc, prazoVencido } from "@/lib/data";
import { aplicarDesligamentosVencidos } from "@/modules/usuarios/vinculo/service";
import { aprovarPedidosVencidos, avisarPedidosAguardando } from "@/modules/ponto/pedido-ajuste/service";

/** Rotinas das automações (chamadas pelos jobs do pg-boss em lib/jobs.ts). */

/**
 * Destinatários por AUDIÊNCIA (`lib/audiencias.ts`), que segue o Perfil de acesso — não por lista de
 * papéis (Onda F). `global` = `notificacoes:gestao`, `rh_admin` = `notificacoes:rh`,
 * `gestao_operacional` = `notificacoes:operacional`; superusuário entra em todas.
 */
async function destinatarios(chave: "global" | "rh_admin" | "gestao_operacional") {
  const us = await prisma.user.findMany({ where: whereAudiencia(chave), select: { id: true } });
  return us.map((u) => u.id);
}

/**
 * Quem tem `recurso:acao`. Para alerta que carrega dado da tela gated (ex.: valor em R$ do
 * financeiro): o destinatário é quem abre a tela do `href`, e só ela decide isso.
 */
async function comPermissao(recurso: string, acao: string) {
  const us = await prisma.user.findMany({
    where: { ...wherePermissao(recurso, acao), tipo: "interno" },
    select: { id: true },
  });
  return us.map((u) => u.id);
}

/** Tick diário das seis regras determinísticas do Comercial (F7.3/F7.4). */
/** ADR-0005: PDFs de proposta externa enviados e nunca registrados (carência de 24h). */
export async function limpezaPdfsExternos(): Promise<number> {
  const { limparPdfsExternosOrfaos } = await import("@/modules/comercial/proposta-externa-limpeza");
  const removidos = await limparPdfsExternosOrfaos();
  if (removidos > 0) console.log(`[comercial] PDFs externos órfãos removidos=${removidos}`);
  return removidos;
}

export async function automacoesComerciais(): Promise<number> {
  const resultado = await executarAutomacoesComerciais(new Date());
  console.log(
    `[comercial] automações avaliadas=${resultado.avaliadas} enviadas=${resultado.enviadas} ` +
      `duplicadas=${resultado.duplicadas} sem-responsável=${resultado.semResponsavel} ` +
      `responsável-inativo=${resultado.responsavelInativo} push-falhou=${resultado.pushFalhou}`,
  );
  return resultado.enviadas;
}

/**
 * Persiste exatamente um sino por destinatário/chave, inclusive em retry do
 * pg-boss. Sino + marca de dedup compartilham o mesmo commit; push é best-effort.
 */
async function notificarAlertaLicitacaoUmaVez(
  userIds: string[],
  chave: string,
  notificacao: Parameters<typeof notificarMuitos>[1],
  categoria: string,
): Promise<number> {
  const unicos = [...new Set(userIds)];
  const destinatarios = await filtrarPorCategoria(unicos, categoria);
  let enviados = 0;

  for (const userId of destinatarios) {
    const resultado = await persistirSinoLicitacaoUmaVez(
      (operacao) => prisma.$transaction(async (tx) => operacao(tx)),
      userId,
      chave,
      notificacao,
    );
    if (!resultado.criado) continue;

    enviados++;
    await entregarBestEffort(
      () => enviarPush(userId, {
        title: notificacao.titulo,
        body: notificacao.corpo,
        url: notificacao.href,
        tag: notificacao.tag,
      }),
      (erro) => {
        console.error(
          `[alertas-licitacao] push best-effort falhou (${userId}/${chave}):`,
          erro,
        );
      },
    );
  }

  return enviados;
}

/**
 * O dia "daqui a N dias" (negativo = passado) como faixa de `where`, em UTC — as colunas comparadas
 * são datas (`@db.Date`, ou `Disciplina.prazo` gravado em meia-noite UTC). O antigo, em meia-noite
 * LOCAL, avisava um dia antes (timestamp) ou nos dois dias (`@db.Date`). Regra em `faixaDoDiaUtc`.
 */
const diaAlvo = (dias: number) => faixaDoDiaUtc(dias);

/** D-7/D-3/D-1: prazos de disciplina → responsáveis + gestores. */
export async function alertasPrazoDisciplina(): Promise<number> {
  let enviados = 0;
  for (const dias of [7, 3, 1]) {
    const discs = await prisma.disciplina.findMany({
      where: {
        prazo: diaAlvo(dias),
        status: { notIn: ["aprovado", "entregue"] },
        projeto: { situacao: "em_andamento" },
      },
      include: {
        responsaveis: { select: { userId: true } },
        projeto: { select: { id: true, codigo: true } },
      },
    });
    for (const d of discs) {
      const alvo = [...d.responsaveis.map((r) => r.userId), ...(await destinatarios("global"))];
      await notificarMuitos(
        alvo,
        {
          titulo: `Prazo em ${dias} dia(s): ${d.disciplinaTextoLegado}`,
          corpo: `${formatarCodigo(d.projeto.codigo)} — entrega em ${dias} dia(s).`,
          href: `/projetos/${d.projeto.id}`,
          tag: `prazo-${d.id}-${dias}`,
        },
        { categoria: "prazo_disciplina" },
      );
      enviados++;
    }
  }
  return enviados;
}

/** D+1: receitas previstas vencidas ontem → gestores (inadimplência) + e-mail ao cliente. */
export async function alertaInadimplencia(): Promise<number> {
  const ontem = diaAlvo(-1);
  const vencidos = await prisma.lancamento.findMany({
    where: { tipo: "receita", status: "previsto", vencimento: ontem, ...SEM_TRANSFERENCIA },
    include: { cliente: { select: { nome: true } } },
  });
  if (vencidos.length === 0) return 0;
  // O corpo leva valor e cliente do recebível: só quem vê o financeiro (destino do href).
  const ids = await comPermissao("financeiro", "ver");
  let avisados = 0;
  for (const l of vencidos) {
    // M9: uma vez só por recebível e vencimento — o job que roda de novo (retentativa, duas instâncias) não repete o sino.
    if (!(await reservarAvisoInterno(prisma, l.id, l.vencimento!.toISOString().slice(0, 10)))) continue;
    await notificarMuitos(
      ids,
      {
        titulo: "Recebimento vencido (D+1)",
        corpo: `${l.descricao}${l.cliente ? ` — ${l.cliente.nome}` : ""} · R$ ${Number(l.valor).toLocaleString("pt-BR")}`,
        href: "/financeiro/contas?tab=receita",
        tag: `inad-${l.id}`,
      },
      { categoria: "inadimplencia" },
    );
    avisados += 1;
  }
  // O e-mail ao cliente saiu daqui: é `alertaCobrancaCliente`, que cobre antes, no dia e depois com a mesma garantia.
  return avisados;
}

/**
 * M9: e-mail de cobrança ao cliente — antes, no dia e depois do vencimento, conforme Configurações do
 * financeiro (padrão: só o D+1 que o sistema sempre mandou). Sem SMTP não há o que enviar.
 */
export async function alertaCobrancaCliente(): Promise<number> {
  if (!smtpConfigurado()) return 0;
  const r = await enviarCobrancasAoCliente({ enviar: (para, slug, vars) => enviarEmailTemplate(para, slug, vars) });
  if (r.enviadas + r.duplicadas + r.falhas > 0) {
    console.log(`[avisos] cobrança ao cliente enviadas=${r.enviadas} já-enviadas=${r.duplicadas} sem-email=${r.semEmail} licitação=${r.licitacao} falhas=${r.falhas}`);
  }
  return r.enviadas;
}

/**
 * Resumo diário do portal (spec 2026-11-19-portal-resumo-diario): e-mail + sino às contas do portal do cliente, um por
 * projeto que andou. Sem SMTP, só o sino.
 */
export async function resumoDiarioPortal(): Promise<void> {
  const r = await rodarResumoDiario({
    enviar: smtpConfigurado() ? (para, vars) => enviarEmailTemplate(para, "resumo-andamento-portal", vars) : null,
    enviarObra: smtpConfigurado() ? (para, vars) => enviarEmailTemplate(para, "resumo-obra-portal", vars) : null,
    notificar: (id, n) => notificar(id, n, { push: false }),
  });
  if (r.emails + r.sinos + r.duplicados + r.falhas > 0) {
    console.log(
      `[portal] resumo diário dias=${r.dias.join(",")} obras=${r.obras} e-mails=${r.emails} sinos=${r.sinos} duplicados=${r.duplicados} sem-email=${r.semEmail} opt-out=${r.optOut} falhas=${r.falhas}`,
    );
  }
}

/** M9: sino de contas a pagar vencendo (D-3 e D-1) para quem lançou a conta. */
export async function alertaContasAPagar(): Promise<number> {
  const r = await avisarContasAPagar({
    notificar: (userId, n, categoria) => notificar(userId, n, { categoria }),
  });
  if (r.notificacoes + r.falhas > 0) {
    console.log(`[avisos] contas a pagar contas=${r.contas} notificações=${r.notificacoes} já-avisadas=${r.duplicadas} sem-destino=${r.semDestino} falhas=${r.falhas}`);
  }
  return r.notificacoes;
}

/**
 * Mensal: TODOS os meses terminados desde o corte do cálculo novo (`rh.rateio.calculoNovoDesde`) que
 * ainda não foram fechados (decisão 18 do rateio) — antes olhava só o mês anterior. Um aviso só, com
 * a lista; mesma `tag` para a mesma lista, então não repete no mesmo dia.
 */
export async function alertaRateioAberto(): Promise<number> {
  const ref = subMonths(new Date(), 1);
  const ate = `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, "0")}`;
  const [corte, fechados] = await Promise.all([
    corteCalculoNovo(),
    prisma.fechamentoRateio.findMany({ select: { ano: true, mes: true } }),
  ]);
  const abertos = mesesAbertos({ corte, ate, fechados: fechados.map((f) => `${f.ano}-${String(f.mes).padStart(2, "0")}`) });
  if (abertos.length === 0) return 0;

  const rotulos = abertos.map((m) => `${m.slice(5)}/${m.slice(0, 4)}`);
  const ids = await destinatarios("gestao_operacional");
  await notificarMuitos(ids, {
    titulo: "Rateio de horas em aberto",
    corpo: `Mês(es) sem fechamento: ${rotulos.join(", ")}. Feche o rateio para congelar o custo das horas nas margens.`,
    href: "/rh/rateio",
    tag: `rateio-aberto-${abertos.join("_")}`,
  });
  return abertos.length;
}

/**
 * Semanal: pagamentos de produção pendentes parados (D38) — até aqui só era o rótulo
 * "parado há N dias" na linha (F0a), visto só por quem abre a tela da Produção. Agrega TODOS
 * os parados numa notificação só, nunca uma por pagamento — decisão do dono foi cuidado com
 * ruído de notificação — e fica em silêncio quando não há nenhum, igual ao alerta mais
 * parecido (`alertaRateioAberto`, acima). Sem `categoria`: é lembrete operacional pra quem
 * gerencia Produção, não notificação pessoal do projetista (que é `notif_pagamento`, sobre
 * a própria entrega/pagamento dele — audiência diferente).
 */
export async function alertaPendenteParado(): Promise<number> {
  // Filtra no banco por INSTANTE, sem passar `liberadoEm` pela heurística de `paraData` (que
  // `diasPendenteParado`/`inicioDoDia` usam) — essa heurística existe pra reconstruir campos
  // de DATA gravados como meia-noite UTC (`@db.Date`), e mal-interpretaria um `liberadoEm`
  // (instante real, `@default(now())`) que por acaso caia exatamente em meia-noite UTC,
  // deslocando o dia-calendário em fusos atrás de UTC (ver o comentário no topo de
  // lib/data.ts — já foi bug de produção uma vez). Pra um RÓTULO na tela isso é inofensivo;
  // pra um gate de notificação semanal, o mesmo pagamento poderia entrar/sair do alerta de
  // uma semana pra outra. `inicioDoDiaLocal` não tem essa heurística (é só pra "agora"), então
  // a fronteira sai como comparação de instante puro, sem reler os componentes do `liberadoEm`.
  const agora = new Date();
  const fronteira = addDays(inicioDoDiaLocal(agora), -(DIAS_PENDENTE_PARADO - 1));
  const parados = await prisma.pagamentoProjetista.findMany({
    where: { status: "pendente", liberadoEm: { lt: fronteira } },
    select: { valor: true },
  });
  if (parados.length === 0) return 0;

  const total = parados.reduce((s, p) => s + Number(p.valor), 0);
  const valorFmt = total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  // O corpo leva o total em R$: só quem abre a tela de Produção (destino do href).
  const ids = await comPermissao("financeiro", "folha_pj");
  await notificarMuitos(ids, {
    titulo: parados.length === 1 ? "1 pagamento de produção parado" : `${parados.length} pagamentos de produção parados`,
    corpo: `Sem pagar há mais de ${DIAS_PENDENTE_PARADO} dias, somando ${valorFmt}.`,
    // Direto pra lista dos parados: pendentes, mais antigos primeiro — sem isso o gestor cai
    // na tela inteira (padrão agrupado por projetista) e tem que caçar linha por linha o
    // mesmo rótulo "parado há N dias" que o job existe pra resumir.
    href: "/financeiro/folha-projetistas?aba=pagar&modo=pagamento&status=pendente&sort=liberadoEm&dir=asc",
    tag: `pendente-parado-${agora.getFullYear()}-${getISOWeek(agora)}`,
  });
  return parados.length;
}

/**
 * Certidões que vencem daqui a exatamente N dias, para cada N configurado em
 * `certidoes.prazos` (`prazos.ts`; padrão 30/15/7) → gestores + responsável (se houver).
 *
 * `Certidao.validade` é `@db.Date` (meia-noite UTC): compara com o dia-calendário em UTC. O antigo
 * `diaAlvo` (meia-noite LOCAL) pegava, no servidor em BRT, a certidão do dia SEGUINTE — o aviso
 * "vence em 30 dias" saía para a que vencia em 31.
 */
export async function alertaCertidoes(): Promise<number> {
  const { diasAvisos } = await prazosCertidoes();
  if (diasAvisos.length === 0) return 0;
  let n = 0;
  const hoje0 = inicioDoDiaUtc();
  const idsGestores = await destinatarios("gestao_operacional");
  for (const dias of diasAvisos) {
    const certs = await prisma.certidao.findMany({
      // Soma em milissegundos (não `addDays`, que anda pelo calendário LOCAL): a data fica em UTC.
      where: { validade: new Date(hoje0.getTime() + dias * 86_400_000) },
      include: { tipo: true },
    });
    for (const c of certs) {
      const destinatarios = c.responsavelId ? [...idsGestores, c.responsavelId] : idsGestores;
      await notificarMuitos(
        destinatarios,
        {
          titulo: tituloAvisoCertidao(dias),
          corpo: `${c.tipo.nome}${c.descricao ? ` — ${c.descricao}` : ""}`,
          href: "/certidoes",
          tag: `cert-${c.id}-${dias}`,
        },
        { categoria: "certidao" },
      );
      n++;
    }
  }
  return n;
}

/**
 * Propostas cuja validade venceu e que ainda estão vivas → avisa gestores + responsável (F5.7).
 *
 * ── "Expirar" aqui é AVISAR, não mudar de estado ────────────────────────────────────────────
 * Não existe `StatusProposta.expirada`, de propósito (02-schema §2.8; a ideia de origem, #m9,
 * pede "alerta de validade … ninguém avisa (job)"). Se a proposta expirou é uma pergunta que a
 * própria `validade` responde, via `propostaExpirada()` — mesmo princípio que manteve
 * "visualizada" fora do enum (§8.4). O que este job persiste é só que o AVISO saiu.
 *
 * ── Idempotência: compare-and-swap, igual a `dispararAvisosAgendados` ───────────────────────
 * `updateMany` com `alertaValidadeEm: null` no `where` e a data no `data`: só quem conseguir
 * trocar (count === 1) notifica. Dois ticks simultâneos, ou o retry do pg-boss depois de uma
 * falha no meio, resultam em UMA notificação por proposta — a corrida é resolvida pelo banco,
 * não por checar-antes-de-escrever (que teria janela entre o SELECT e o UPDATE).
 *
 * ── Quais propostas ────────────────────────────────────────────────────────────────────────
 * `aceita` nunca expira: o negócio fechou, a data de validade virou histórico. `recusada`
 * também fica de fora — avisar que expirou algo já perdido é ruído. Sobram `rascunho` e
 * `enviada` (e `em_negociacao` quando a F5.5 a criar, que entra sozinha por não estar na lista
 * de excluídos).
 */
export async function alertaPropostasExpiradas(agora: Date = new Date()): Promise<number> {
  const { propostaExpirada } = await import("@/modules/comercial/validade");

  const candidatas = await prisma.proposta.findMany({
    where: {
      validade: { not: null },
      alertaValidadeEm: null,
      status: { notIn: ["aceita", "recusada"] },
    },
    select: {
      id: true,
      numero: true,
      titulo: true,
      validade: true,
      autorId: true,
      cliente: { select: { nome: true } },
    },
    // `validade` ascendente: com a tabela grande (a carga sintética da F6.2 tem milhares de
    // propostas ainda não vencidas), um `take: 50` sem ordem é um scan arbitrário — a fila
    // "não vencida ainda" pode encher os 50 pra sempre e a mais vencida nunca chega a ser vista.
    // Ordenar garante que a mais atrasada entra primeiro nesta e em toda leva seguinte (achado
    // rodando `smoke-crm-fase5` contra o banco de dev depois da F6.2 existir).
    orderBy: { validade: "asc" },
    take: 50,
  });
  if (candidatas.length === 0) return 0;

  // O filtro fino é em memória de propósito: "expirou" depende do fuso de Recife, e o Postgres
  // compararia `date < now()` no fuso do servidor — exatamente o bug que a F5.6 corrigiu. O
  // `where` acima já reduziu o conjunto ao que pode importar.
  const expiradas = candidatas.filter((p) => propostaExpirada(p.validade, agora));
  if (expiradas.length === 0) return 0;

  const idsGestores = await destinatarios("gestao_operacional");
  let avisadas = 0;

  for (const p of expiradas) {
    const { count } = await prisma.proposta.updateMany({
      where: { id: p.id, alertaValidadeEm: null },
      data: { alertaValidadeEm: agora },
    });
    if (count !== 1) continue; // outro tick chegou primeiro

    const destinatarios = [...new Set([...idsGestores, p.autorId])];
    try {
      await notificarMuitos(
        destinatarios,
        {
          titulo: "Proposta com validade vencida",
          corpo: `${p.numero} — ${p.cliente.nome} (válida até ${formatarData(p.validade)})`,
          href: `/comercial/propostas/${p.id}`,
          tag: `proposta-validade-${p.id}`,
        },
        { categoria: "proposta" },
      );
      avisadas++;
    } catch (err) {
      // Fica marcado como avisado de propósito, igual a `dispararAvisosAgendados`: reenviar
      // arriscaria dobrar o sino, e um alerta perdido incomoda menos que um repetido todo dia.
      console.error(`[propostas] falha ao avisar validade vencida de ${p.numero}:`, err);
    }
  }
  return avisadas;
}

/**
 * Alerta de vencimento de CONTRATO DE EQUIPE (spec `2026-08-26-gerenciador-contratos.md`, Fase A).
 * Mesmo formato de `alertaPropostasExpiradas`: "vencer" é uma pergunta que `dataVencimento`
 * responde sozinha, o job só AVISA — não muda `statusContrato` (nenhum "vencido" automático;
 * quem decide renovar/rescindir é humano). Idempotência por compare-and-swap em
 * `alertaVencimentoEm`, igual a `alertaValidadeEm` — sem isso o tick reavisaria todo dia
 * enquanto a data estiver dentro da janela.
 *
 * Destinatário é sempre RH (audiência `rh_admin`), nunca o dono do vínculo — avisar
 * o funcionário que o próprio contrato está vencendo é feature diferente (self-service, Fase E).
 *
 * ## Aditivo não vence — ele MUDA o vencimento (Fase B2)
 * Só documentos `tipo = "contrato"` são candidatos. O aditivo não é uma coisa que expira; é o que
 * prorroga (ou encurta) o prazo do contrato, e entra aqui através de `vencimentoEfetivo()`.
 * Alertar o aditivo separadamente daria dois avisos para o mesmo prazo. O que ele precisa —
 * assinatura pendente — é sinalizado pelo badge, não por este job.
 */
export async function alertaContratosEquipeVencendo(agora: Date = new Date()): Promise<number> {
  const dias = await diasAvisoVencimentoContrato();
  const limite = addDays(agora, dias);

  const candidatos = await prisma.documentoJuridico.findMany({
    where: {
      vinculoId: { not: null },
      tipo: "contrato",
      dataVencimento: { not: null, lte: limite },
      alertaVencimentoEm: null,
      statusContrato: { notIn: ["rescindido"] },
    },
    select: {
      id: true,
      titulo: true,
      dataVencimento: true,
      vinculo: { select: { user: { select: { name: true } }, contratacao: true } },
      // Aditivos ASSINADOS podem ter prorrogado o prazo — quem manda é o mais recente.
      aditivos: {
        where: { statusContrato: "assinado" },
        select: { assinadoEm: true, aditivoEquipe: { select: { novoVencimento: true } } },
      },
    },
    orderBy: { dataVencimento: "asc" },
    take: 50,
  });
  if (candidatos.length === 0) return 0;

  // Filtro fino em memória (mesmo padrão de `alertaPropostasExpiradas`): o `where` acima reduziu
  // pelo vencimento ORIGINAL, mas quem manda é o efetivo. Contrato já prorrogado por aditivo
  // assinado sai da lista — cobrar um prazo que não vale mais é ruído puro.
  const aVencer = candidatos
    .map((c) => ({
      ...c,
      vencimento: vencimentoEfetivo(
        c.dataVencimento,
        c.aditivos.map((a) => ({ vigenciaNova: a.aditivoEquipe?.novoVencimento ?? null, assinadoEm: a.assinadoEm })),
      ),
    }))
    .filter((c) => c.vencimento !== null && c.vencimento.getTime() <= limite.getTime());
  if (aVencer.length === 0) return 0;

  const idsRh = await destinatarios("rh_admin");
  let avisados = 0;

  for (const c of aVencer) {
    const { count } = await prisma.documentoJuridico.updateMany({
      where: { id: c.id, alertaVencimentoEm: null },
      data: { alertaVencimentoEm: agora },
    });
    if (count !== 1) continue; // outro tick chegou primeiro

    try {
      await notificarMuitos(
        idsRh,
        {
          titulo: "Contrato de equipe vencendo",
          corpo: `${c.vinculo?.user.name ?? c.titulo} (${c.vinculo?.contratacao ?? ""}) — vence em ${formatarData(c.vencimento!)}`,
          href: "/juridico",
          tag: `contrato-equipe-vencendo-${c.id}`,
        },
        { categoria: "contrato_equipe_vencendo" },
      );
      avisados++;
    } catch (err) {
      console.error(`[juridico] falha ao avisar vencimento de contrato ${c.id}:`, err);
    }
  }
  return avisados;
}

/** Prazos de proposta de licitação em 15/7/1 dias → gestores. */
export async function alertaLicitacoes(): Promise<number> {
  let n = 0;
  const ids = await destinatarios("gestao_operacional");
  for (const dias of [15, 7, 1]) {
    const lics = await prisma.licitacao.findMany({
      where: { status: "em_andamento", prazoProposta: diaAlvo(dias) },
    });
    for (const l of lics) {
      await notificarMuitos(
        ids,
        {
          titulo: `Licitação: prazo em ${dias} dia(s)`,
          corpo: l.titulo,
          href: "/licitacoes",
          tag: `lic-${l.id}-${dias}`,
        },
        { categoria: "licitacao" },
      );
      n++;
    }
  }
  return n;
}

/**
 * RFQ `aberta` com prazo de resposta em 3/1 dia(s), e RFQ `aberta` cujo prazo venceu ONTEM com algum
 * convite ainda `convidado` (fornecedor nunca respondeu) → criador da RFQ + gestores de suprimentos.
 * Janela de 1 dia de calendário (como o D-3/D-1 acima) pra não reenviar todo dia enquanto a RFQ ficar aberta.
 */
export async function alertaCotacoesCusto(): Promise<number> {
  let n = 0;
  const ids = await destinatarios("gestao_operacional");

  for (const dias of [3, 1]) {
    const rfqs = await prisma.custoRfq.findMany({
      where: { status: "aberta", prazoResposta: diaAlvo(dias) },
      select: { id: true, titulo: true, criadoPorId: true },
    });
    for (const r of rfqs) {
      const destinatarios = [...new Set([...ids, r.criadoPorId])];
      await notificarMuitos(
        destinatarios,
        {
          titulo: `Cotação: prazo em ${dias} dia(s)`,
          corpo: r.titulo,
          href: `/custos/cotacoes/${r.id}`,
          tag: `rfq-${r.id}-${dias}`,
        },
        { categoria: "custos" },
      );
      n++;
    }
  }

  const semResposta = await prisma.custoRfq.findMany({
    where: { status: "aberta", prazoResposta: diaAlvo(-1), convites: { some: { status: "convidado" } } },
    select: { id: true, titulo: true, criadoPorId: true },
  });
  for (const r of semResposta) {
    const destinatarios = [...new Set([...ids, r.criadoPorId])];
    await notificarMuitos(
      destinatarios,
      {
        titulo: "Cotação com fornecedor sem resposta",
        corpo: `${r.titulo} — prazo vencido, ainda tem convite sem retorno.`,
        href: `/custos/cotacoes/${r.id}`,
        tag: `rfq-${r.id}-sem-resposta`,
      },
      { categoria: "custos" },
    );
    n++;
  }

  return n;
}

/** Dia 1º: grava o snapshot de qualidade do mês anterior. */
export async function snapshotQualidadeMensal() {
  const anterior = subMonths(new Date(), 1);
  return gravarSnapshotQualidade(anterior.getFullYear(), anterior.getMonth() + 1);
}

/** Dia 1º: snapshot do funil de licitações do mês anterior. */
export async function snapshotLicitacaoMensal() {
  const anterior = subMonths(new Date(), 1);
  return gravarSnapshotLicitacaoMensal(anterior.getFullYear(), anterior.getMonth() + 1);
}

/** Rotinas noturnas de RH/comercial: propostas vencidas e férias que iniciam hoje. */
export async function rotinasRhDiarias(): Promise<{ propostas: number; ferias: number; contratosEquipe: number; vinculosEncerrados: number; acessosEncerrados: number; itensCicloAtrasados: number; pedidosDadosFechados: number; umAUmAtrasados: number; documentosVencendo: number; reconfirmacoesAbertas: number }> {
  // Fronteiras em meia-noite UTC: `validade`/`dataInicio` são colunas de data
  // (00:00Z). Com meia-noite local (03:00Z) a proposta vencia um dia antes.
  const hoje = inicioDoDiaUtc();
  const amanha = addDays(hoje, 1);

  const props = await prisma.proposta.findMany({
    where: { status: "enviada", validade: { lt: hoje } },
    select: { id: true, numero: true, titulo: true },
  });
  if (props.length > 0) {
    const ids = await destinatarios("gestao_operacional");
    for (const p of props) {
      await notificarMuitos(ids, {
        titulo: "Proposta vencida (sem retorno)",
        corpo: `${p.numero} — ${p.titulo}`,
        href: "/comercial/propostas",
        tag: `prop-venc-${p.id}`,
      });
    }
  }

  const fer = await prisma.ferias.findMany({
    where: { status: "aprovado", inicio: { gte: hoje, lt: amanha } },
    select: { id: true, userId: true },
  });
  for (const f of fer) {
    const ids = [...(await destinatarios("gestao_operacional")), f.userId];
    await notificarMuitos(ids, {
      titulo: "Férias iniciam hoje",
      corpo: "Período de férias aprovado começa hoje.",
      href: "/rh",
      tag: `ferias-inicio-${f.id}`,
    });
  }
  const contratosEquipe = await alertaContratosEquipeVencendo(hoje);
  // Desligamentos agendados pelo RH cujo último dia (vínculo e/ou login) foi ontem ou antes.
  // `getSession` já recusa o login desde a meia-noite; aqui o encerramento fica gravado.
  const deslig = await prisma.$transaction((tx) => aplicarDesligamentosVencidos(tx));
  // Listas de entrada e saída (F4): item atrasado avisa o dono e o RH, uma vez por dia.
  const { lembrarItensCicloAtrasados } = await import("@/modules/rh/ciclo/lembrete");
  const ciclos = await lembrarItensCicloAtrasados(hoje);
  // "Atualize seus dados": fecha o pedido que ficou atendido por outro caminho (RH editou a
  // ficha, conta bancária aprovada) — a faixa já some sozinha; aqui o status e o aviso a quem pediu.
  const { fecharPedidosAtendidos } = await import("@/modules/rh/cadastro/pedido-service");
  const pedidosDadosFechados = await fecharPedidosAtendidos();
  // Desenvolvimento (F3): 1:1 atrasado avisa a liderança, no máximo a cada 7 dias, sem conteúdo.
  const { lembrarUmAUmAtrasado } = await import("@/modules/rh/desenvolvimento/lembrete");
  const umAUmAtrasados = await lembrarUmAUmAtrasado(hoje);
  // Documentos com validade (F5): 60/30/7 dias antes e no vencimento, uma vez por faixa.
  const { avisarDocumentosVencendo } = await import("@/modules/rh/documentos/lembrete");
  const documentosVencendo = await avisarDocumentosVencendo(hoje);
  // Reconfirmação anual: 12 meses depois da última confirmação (quem nunca confirmou, só pelo RH).
  const { criarReconfirmacoesAnuais } = await import("@/modules/rh/cadastro/pedido-service");
  const reconfirmacoesAbertas = await criarReconfirmacoesAnuais();
  return { propostas: props.length, ferias: fer.length, contratosEquipe, ...deslig, itensCicloAtrasados: ciclos.itens, pedidosDadosFechados, umAUmAtrasados, documentosVencendo, reconfirmacoesAbertas };
}

/** Diário: grava a foto dos KPIs do dashboard (série histórica). */
/**
 * Gera os lançamentos dos compromissos recorrentes que estão perto do vencimento (ADR-0009, D6).
 * Idempotente: o par `(recorrenciaOrigemId, recorrenciaCompetencia)` é único, então rodar de novo —
 * ou junto com o botão "Gerar agora" — não duplica nenhum mês.
 */
export async function gerarRecorrentesDiario(): Promise<number> {
  const { gerarLancamentosRecorrentes } = await import("@/modules/financeiro/recorrencia/service");
  const r = await gerarLancamentosRecorrentes({ autorId: "" });
  return r.criados;
}

export async function snapshotDashboardDiario() {
  await gravarSnapshotDashboard();
}

/**
 * Dias úteis 09:15: CLT/estagiário sem batida de entrada hoje → lembrete.
 * Não dispara em feriado, nem para quem está de folga (escala inativa) ou em
 * férias aprovadas hoje — só faz sentido cobrar ponto em dia útil de trabalho.
 */
export async function lembretePontoNaoBatido(): Promise<number> {
  const agora = new Date();
  const hoje = diaLocalDate(agora);
  const hojeISO = diaLocal(agora);
  if (await ehFeriado(hojeISO)) return 0; // feriado → dia não útil
  const clts = await prisma.user.findMany({
    where: whereAudiencia("clt"),
    select: { id: true, contratacao: true },
  });
  let n = 0;
  for (const u of clts) {
    // Folga (escala do dia inativa) → sem lembrete.
    const grade = await resolverEscala(u.id, u.contratacao, agora);
    if (!grade.ativo) continue;
    // Férias aprovadas cobrindo hoje → sem lembrete.
    const ferias = await prisma.ferias.findFirst({
      where: { userId: u.id, status: "aprovado", inicio: { lte: hoje }, fim: { gte: hoje } },
      select: { id: true },
    });
    if (ferias) continue;
    const entrada = await prisma.batida.findFirst({
      where: { userId: u.id, dia: hoje, tipo: "entrada" },
    });
    if (!entrada) {
      await notificarMuitos(
        [u.id],
        {
          titulo: "Lembrete: bater o ponto",
          corpo: "Você ainda não iniciou a jornada de hoje.",
          href: "/ponto",
          tag: `ponto-${u.id}-${hojeISO}`,
        },
        { categoria: "lembrete_ponto" },
      );
      n++;
    }
  }
  return n;
}

// ── Ponto v2 — alertas de jornada (S1-S8/S10) ───────────────────────────────

type EmailModo = "todos" | "resumo_diario" | "nenhum";

/** Default sem preferência salva: 1 e-mail-resumo no fim do dia, não um a cada evento. */
const EMAIL_MODO_DEFAULT: EmailModo = "resumo_diario";

/**
 * Preferência de e-mail dos alertas de ponto de cada `userId` (sempre resolvida —
 * quem não salvou nada cai no default). Mesma resolução usada pelo tick em tempo
 * real e pelo resumo diário, pra não haver dois defaults divergentes.
 */
async function emailModosPorUsuario(userIds: string[]): Promise<Map<string, EmailModo>> {
  const prefs = await prisma.userPreference.findMany({
    where: { userId: { in: userIds } },
    select: { userId: true, dados: true },
  });
  const salvos = new Map<string, EmailModo>();
  for (const p of prefs) {
    const modo = (p.dados as Record<string, unknown>)?.ponto_email_modo;
    if (modo === "todos" || modo === "resumo_diario" || modo === "nenhum") salvos.set(p.userId, modo);
  }
  return new Map(userIds.map((id) => [id, salvos.get(id) ?? EMAIL_MODO_DEFAULT]));
}

/** Eventos "atingido" (horário já passou) — os únicos com e-mail em tempo real no
 * modo "todos". "prox" (chegando a hora) e "jornada_cumprida" são informativos —
 * já vão no sino/push; e-mail só se acumulam no resumo diário. */
function eventoAtingido(chave: string): boolean {
  return chave.endsWith(":atingido");
}

/**
 * Tick de 5 em 5 minutos (janela 05h–23h): avalia alertas de jornada para
 * CLT/estagiário (entrada/descansos/saída próximos ou atingidos, jornada
 * cumprida). Sino+push sempre; e-mail conforme preferência (`ponto_email_modo`).
 * Dedup via `AlertaPontoEnviado` (unique userId+dia+chave) — cria ANTES de
 * enviar; se a criação falhar (já existe), o alerta já foi mandado nesta tick
 * ou numa anterior e é pulado.
 */
export async function alertasPontoTick(): Promise<number> {
  const agora = new Date();
  const agoraMin = minutosDoDia(horaLocal(agora));
  if (agoraMin < 5 * 60 || agoraMin > 23 * 60) return 0; // fora da janela 05h–23h
  if (await ehFeriado(diaLocal(agora))) return 0; // feriado → sem alerta de ponto

  const usuarios = await prisma.user.findMany({
    where: whereAudiencia("clt"),
    select: { id: true, contratacao: true, name: true, email: true },
  });
  if (usuarios.length === 0) return 0;

  const hoje = diaLocalDate(agora);
  const ids = usuarios.map((u) => u.id);

  const [batidasHoje, emailModos] = await Promise.all([
    prisma.batida.findMany({
      where: { userId: { in: ids }, dia: hoje },
      orderBy: { horario: "asc" },
      select: { userId: true, tipo: true, horario: true },
    }),
    emailModosPorUsuario(ids),
  ]);
  const batidasPorUser = new Map<string, { tipo: (typeof batidasHoje)[number]["tipo"]; horario: Date }[]>();
  for (const b of batidasHoje) {
    const arr = batidasPorUser.get(b.userId) ?? [];
    arr.push({ tipo: b.tipo, horario: b.horario });
    batidasPorUser.set(b.userId, arr);
  }

  let enviados = 0;
  for (const u of usuarios) {
    const grade = await resolverEscala(u.id, u.contratacao, agora);
    const eventos = avaliarAlertasDoDia({ agora, grade, batidasHoje: batidasPorUser.get(u.id) ?? [] });
    if (eventos.length === 0) continue;

    const modo = emailModos.get(u.id) ?? EMAIL_MODO_DEFAULT;
    for (const evento of eventos) {
      try {
        await prisma.alertaPontoEnviado.create({ data: { userId: u.id, dia: hoje, chave: evento.chave } });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue; // já enviado
        console.error(`[alertas-ponto] falha ao registrar dedup (${u.id}/${evento.chave}):`, err);
        continue;
      }

      // Resolve o modelo UMA vez (sorteio entre ativos) e usa o MESMO conteúdo
      // no sino/push e no e-mail — texto editável idêntico nos dois canais.
      const slug = slugAlertaPonto(evento.chave);
      const primeiroNome = u.name.split(" ")[0];
      const modelo = slug ? await resolverTemplate(slug, { hora: evento.hora, nome: primeiroNome }) : null;
      const titulo = modelo?.assunto ?? evento.titulo;
      const corpo = modelo?.corpo ?? evento.corpo;

      await notificar(u.id, {
        titulo,
        corpo,
        href: "/ponto",
        tag: `ponto-${evento.chave}-${diaLocal(agora)}`,
      });
      if (modo === "todos" && eventoAtingido(evento.chave) && u.email && smtpConfigurado()) {
        await enviarEmail({ to: u.email, subject: titulo, html: markdownParaHtml(corpo) });
      }
      enviados++;
    }
  }
  return enviados;
}

/** Rótulo legível de cada tipo de batida (espelha o enum Prisma TipoBatidaPonto). */
const LABEL_TIPO_BATIDA: Record<string, string> = {
  entrada: "Entrada",
  inicio_descanso: "Início do descanso",
  fim_descanso: "Fim do descanso",
  saida: "Saída",
};

/**
 * Dias úteis 19:30: para quem escolheu resumo diário (`ponto_email_modo` =
 * "resumo_diario"), envia 1 e-mail com os alertas E as batidas de ponto do
 * dia (se houve pelo menos um alerta).
 */
export async function resumoPontoEmailDiario(): Promise<number> {
  if (!smtpConfigurado()) return 0;
  if (await ehFeriado(diaLocal(new Date()))) return 0; // feriado → sem resumo de ponto
  const hoje = diaLocalDate(new Date());

  const usuarios = await prisma.user.findMany({
    where: { ...whereAudiencia("clt"), email: { not: "" } },
    select: { id: true, email: true, name: true },
  });
  const modos = await emailModosPorUsuario(usuarios.map((u) => u.id));
  const alvo = usuarios.filter((u) => modos.get(u.id) === "resumo_diario");
  if (alvo.length === 0) return 0;

  let enviados = 0;
  for (const u of alvo) {
    const [alertas, batidasDoDia] = await Promise.all([
      prisma.alertaPontoEnviado.findMany({ where: { userId: u.id, dia: hoje }, orderBy: { enviadoEm: "asc" } }),
      prisma.batida.findMany({ where: { userId: u.id, dia: hoje }, orderBy: { horario: "asc" } }),
    ]);
    if (alertas.length === 0) continue;
    // Rótulo legível (não a chave crua) — o mesmo texto que o admin vê no catálogo.
    const linhas = alertas
      .map((a) => `- ${a.enviadoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — ${labelAlertaPonto(a.chave)}`)
      .join("\n");
    const batidas = batidasDoDia.length
      ? batidasDoDia
          .map((b) => `- ${b.horario.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — ${LABEL_TIPO_BATIDA[b.tipo] ?? b.tipo}`)
          .join("\n")
      : "_Nenhuma batida registrada hoje._";
    const ok = await enviarEmailTemplate(u.email, "resumo-ponto-diario", {
      linhas,
      batidas,
      nome: u.name.split(" ")[0],
    });
    if (ok) enviados++;
  }
  return enviados;
}

/** Jornada aberta há mais de este limite sem batida nova = considerada esquecida. */
const LIMITE_JORNADA_ESQUECIDA_MS = 16 * 60 * 60 * 1000;

/**
 * Diário 03:30: SessaoTrabalho aberta há mais de 16h → fecha com fim=início
 * (contribui 0, coerente com o motor que não extrapola dia incompleto) e avisa
 * o colaborador para corrigir via ajuste. Backstop para quem nunca mais bate
 * ponto depois de esquecer a saída (aplicarBatida só resolve isso reativamente,
 * na PRÓXIMA batida — este job cobre quem não volta a bater).
 */
export async function encerrarJornadasEsquecidas(): Promise<number> {
  const limite = new Date(Date.now() - LIMITE_JORNADA_ESQUECIDA_MS);
  const abertas = await prisma.sessaoTrabalho.findMany({
    where: { fim: null, inicio: { lt: limite } },
  });
  let n = 0;
  for (const s of abertas) {
    await prisma.sessaoTrabalho.update({ where: { id: s.id }, data: { fim: s.inicio } });
    await notificar(s.userId, {
      titulo: "Jornada não encerrada",
      corpo: "Detectamos uma jornada aberta há muito tempo. Corrija os horários em Ponto → Espelho.",
      href: "/ponto/espelho",
      tag: `jornada-esquecida-${s.id}`,
    });
    n++;
  }
  return n;
}

/** Pedidos de ajuste do próprio ponto sem decisão há mais de 7 dias → aprovados (spec 2026-12-21). */
export async function aprovarAjustesPontoVencidos() {
  return aprovarPedidosVencidos();
}

/** Aviso diário a quem decide os pedidos de ajuste de ponto aguardando. */
export async function avisoAjustesPontoAguardando(): Promise<number> {
  return avisarPedidosAguardando();
}

/** Alertas de eventos de licitação (datas-chave e recursos) em D-n → gestores. */
export async function alertaEventosLicitacao(): Promise<number> {
  const cfg = await getConfigLicitacoes();
  const hoje0 = inicioDoDiaUtc();
  const hojeISO = hoje0.toISOString().slice(0, 10);
  const horizonte = addDays(hoje0, 60);

  const evts = await prisma.licitacaoEvento.findMany({
    where: { concluidoEm: null, data: { gte: hoje0, lte: horizonte } },
    include: { licitacao: { select: { titulo: true } } },
  });

  const mapeados = evts.map((e) => ({
    id: e.id,
    tipo: e.tipo,
    dataISO: e.data.toISOString().slice(0, 10),
    alertaDias: e.alertaDias,
    concluido: false,
    titulo: e.licitacao.titulo,
  }));

  const recursoList = mapeados.filter((e) => ehRecurso(e.tipo as TipoEventoLicitacao));
  const datasList = mapeados.filter((e) => !ehRecurso(e.tipo as TipoEventoLicitacao));
  const aNotificar = [
    ...eventosParaNotificar(recursoList, hojeISO, cfg.recurso.alertaDiasPadrao),
    ...eventosParaNotificar(datasList, hojeISO, cfg.datasChave.alertaDiasPadrao),
  ];
  if (aNotificar.length === 0) return 0;

  const ids = await destinatarios("gestao_operacional");
  const byId = new Map(mapeados.map((e) => [e.id, e]));
  let n = 0;
  for (const a of aNotificar) {
    const e = byId.get(a.id)!;
    await notificarMuitos(ids, {
      titulo: `Licitação: ${TIPO_EVENTO_LABEL[a.tipo as TipoEventoLicitacao]} em ${a.dias} dia(s)`,
      corpo: e.titulo,
      href: "/licitacoes",
      tag: `evt-${a.id}-${a.dias}`,
    });
    n++;
  }
  return n;
}

/**
 * Certidões vinculadas à habilitação que vencem antes da sessão.
 * Dispara nos mesmos D-n configurados para datas-chave e ignora itens já
 * atendidos manualmente.
 */
export async function alertaCertidoesAntesDaSessao(): Promise<number> {
  const cfg = await getConfigLicitacoes();
  const diasPadrao = [
    ...new Set(cfg.datasChave.alertaDiasPadrao.filter((dias) => Number.isInteger(dias) && dias >= 0)),
  ];

  // Meia-noite UTC: as colunas comparadas abaixo são datas (00:00Z).
  const hoje0 = inicioDoDiaUtc();
  const hojeISO = hoje0.toISOString().slice(0, 10);

  const sessoes = await prisma.licitacaoEvento.findMany({
    where: {
      tipo: "sessao",
      concluidoEm: null,
      data: { gte: hoje0 },
      licitacao: { status: "em_andamento" },
    },
    select: {
      id: true,
      data: true,
      alertaDias: true,
      licitacao: {
        select: {
          id: true,
          titulo: true,
          habilitacao: {
            where: { certidaoId: { not: null } },
            select: {
              id: true,
              exigencia: true,
              atendido: true,
              certidao: {
                select: {
                  validade: true,
                  descricao: true,
                  tipo: { select: { nome: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const mapeados = sessoes.flatMap((sessao) => {
    const sessaoISO = sessao.data.toISOString().slice(0, 10);
    return sessao.licitacao.habilitacao.flatMap((item) => {
      if (!item.certidao) return [];
      return [{
        itemId: item.id,
        sessaoId: sessao.id,
        sessaoISO,
        alertaDias: sessao.alertaDias,
        certidaoValidadeISO: item.certidao.validade.toISOString().slice(0, 10),
        atendido: item.atendido,
        licitacaoId: sessao.licitacao.id,
        licitacaoTitulo: sessao.licitacao.titulo,
        exigencia: item.exigencia,
        certidaoNome: item.certidao.tipo.nome,
        certidaoDescricao: item.certidao.descricao,
      }];
    });
  });

  const aNotificar = habilitacoesParaNotificar(mapeados, hojeISO, diasPadrao);
  if (aNotificar.length === 0) return 0;

  const ids = await destinatarios("gestao_operacional");
  const porChave = new Map(
    mapeados.map((item) => [`${item.sessaoId}:${item.itemId}`, item]),
  );
  let n = 0;
  for (const alerta of aNotificar) {
    const item = porChave.get(`${alerta.sessaoId}:${alerta.itemId}`);
    if (!item) continue;
    const certidao = `${item.certidaoNome}${item.certidaoDescricao ? ` — ${item.certidaoDescricao}` : ""}`;
    const verbo = verboVencimentoCertidao(item.certidaoValidadeISO, hojeISO);
    const chave = [
      "habil-cert",
      item.itemId,
      item.sessaoId,
      item.sessaoISO,
      item.certidaoValidadeISO,
      `d${alerta.dias}`,
    ].join(":");
    const enviados = await notificarAlertaLicitacaoUmaVez(
      ids,
      chave,
      {
        titulo: "Habilitação: certidão inválida para a sessão",
        corpo: `${item.licitacaoTitulo} — ${item.exigencia}: ${certidao} ${verbo} ${formatarData(item.certidaoValidadeISO)}, antes da sessão de ${formatarData(item.sessaoISO)}.`,
        href: `/licitacoes/${item.licitacaoId}`,
        tag: chave,
      },
      "certidao",
    );
    if (enviados > 0) n++;
  }
  return n;
}

/** Fim da vigência e validade da garantia contratual nos D-n configurados. */
export async function alertaVencimentosContrato(): Promise<number> {
  const cfg = await getConfigLicitacoes();
  const diasPadrao = [
    ...new Set(cfg.datasChave.alertaDiasPadrao.filter((dias) => Number.isInteger(dias) && dias >= 0)),
  ];
  if (diasPadrao.length === 0) return 0;

  // Meia-noite UTC: as colunas comparadas abaixo são datas (00:00Z).
  const hoje0 = inicioDoDiaUtc();
  const hojeISO = hoje0.toISOString().slice(0, 10);

  const contratos = await prisma.contratoLicitacao.findMany({
    where: {
      licitacao: { status: "em_execucao" },
      OR: diasPadrao.flatMap((dias) => [
        { vigenciaFim: diaAlvo(dias) },
        { garantiaValidade: diaAlvo(dias) },
        {
          aditivos: {
            some: {
              tipo: { in: ["prazo", "valor_prazo"] },
              novaVigencia: diaAlvo(dias),
            },
          },
        },
      ]),
    },
    select: {
      id: true,
      numeroContrato: true,
      vigenciaFim: true,
      garantiaValidade: true,
      aditivos: {
        where: {
          tipo: { in: ["prazo", "valor_prazo"] },
          novaVigencia: { not: null },
        },
        orderBy: [{ data: "desc" }, { createdAt: "desc" }],
        take: 1,
        select: {
          tipo: true,
          novaVigencia: true,
          data: true,
          createdAt: true,
        },
      },
      licitacao: { select: { id: true, titulo: true } },
    },
  });

  const mapeados = contratos.map((contrato) => {
    const vigenciaFimBaseISO = contrato.vigenciaFim?.toISOString().slice(0, 10) ?? null;
    const aditivos = contrato.aditivos.map((aditivo) => ({
      tipo: aditivo.tipo,
      novaVigenciaISO: aditivo.novaVigencia?.toISOString().slice(0, 10) ?? null,
      dataISO: aditivo.data.toISOString().slice(0, 10),
      createdAtISO: aditivo.createdAt.toISOString(),
    }));
    return {
      contratoId: contrato.id,
      vigenciaFimISO: vigenciaEfetivaContrato(vigenciaFimBaseISO, aditivos),
      garantiaValidadeISO: contrato.garantiaValidade?.toISOString().slice(0, 10) ?? null,
      licitacaoId: contrato.licitacao.id,
      licitacaoTitulo: contrato.licitacao.titulo,
      numeroContrato: contrato.numeroContrato,
    };
  });
  const aNotificar = vencimentosContratoParaNotificar(mapeados, hojeISO, diasPadrao);
  if (aNotificar.length === 0) return 0;

  const ids = await destinatarios("gestao_operacional");
  const porId = new Map(mapeados.map((contrato) => [contrato.contratoId, contrato]));
  let n = 0;
  for (const alerta of aNotificar) {
    const contrato = porId.get(alerta.contratoId);
    if (!contrato) continue;
    const numero = contrato.numeroContrato ? ` · contrato ${contrato.numeroContrato}` : "";
    const titulo = alerta.tipo === "vigencia"
      ? `Vigência contratual termina em ${alerta.dias} dia(s)`
      : `Garantia contratual vence em ${alerta.dias} dia(s)`;
    const chave = [
      "contrato",
      alerta.tipo,
      alerta.contratoId,
      alerta.dataISO,
      `d${alerta.dias}`,
    ].join(":");
    const enviados = await notificarAlertaLicitacaoUmaVez(
      ids,
      chave,
      {
        titulo,
        corpo: `${contrato.licitacaoTitulo}${numero} · ${formatarData(alerta.dataISO)}`,
        href: `/licitacoes/${contrato.licitacaoId}`,
        tag: chave,
      },
      "licitacao",
    );
    if (enviados > 0) n++;
  }
  return n;
}

/** Segunda 07:00: resumo da semana p/ gestores (e-mail se SMTP; sempre notificação). */
export async function resumoSemanal(): Promise<void> {
  const seteDias = addDays(new Date(), 7);
  const [aReceber, aPagar, entregas] = await Promise.all([
    prisma.lancamento.findMany({
      where: { tipo: "receita", status: "previsto", vencimento: { lte: seteDias }, ...SEM_TRANSFERENCIA },
      select: { valor: true },
    }),
    prisma.lancamento.findMany({
      where: { tipo: "despesa", status: "previsto", vencimento: { lte: seteDias }, ...SEM_TRANSFERENCIA },
      select: { valor: true },
    }),
    prisma.disciplina.count({
      where: {
        prazo: { lte: seteDias },
        status: { notIn: ["aprovado", "entregue"] },
        projeto: { situacao: "em_andamento" },
      },
    }),
  ]);
  const dados = {
    entregas,
    aReceber: aReceber.reduce((s, l) => s + Number(l.valor), 0),
    aPagar: aPagar.reduce((s, l) => s + Number(l.valor), 0),
  };

  // Sino e e-mail usam a MESMA audiência e o mesmo opt-out. `notificacoes:gestao` não dá acesso
  // ao financeiro, então os valores só vão para quem também tem `financeiro:ver`.
  const [audiencia, comFinanceiro] = await Promise.all([
    prisma.user.findMany({ where: whereAudiencia("global"), select: { id: true, email: true } }),
    prisma.user.findMany({ where: wherePermissao("financeiro", "ver"), select: { id: true } }),
  ]);
  const aceitam = new Set(await filtrarPorCategoria(audiencia.map((u) => u.id), "digest_semanal"));
  const veFinanceiro = new Set(comFinanceiro.map((u) => u.id));
  const tag = `resumo-${Date.now()}`;

  for (const u of audiencia) {
    if (!aceitam.has(u.id)) continue;
    const corpo = corpoResumoSemanal(dados, veFinanceiro.has(u.id));
    // Já filtrado por categoria acima — não repassa `categoria` para não refiltrar por id.
    await notificar(u.id, { titulo: "Resumo semanal", corpo, href: "/", tag });
    if (smtpConfigurado() && u.email) {
      await enviarEmailTemplate(u.email, "resumo-semanal", { corpo });
    }
  }
}

/** Contratos cujo acréscimo acumulado de aditivos se aproxima/excede o limite → gestores. */
export async function alertaLimiteAditivo(): Promise<number> {
  const cfg = await getConfigLicitacoes();
  const contratos = await prisma.contratoLicitacao.findMany({
    include: { aditivos: { select: { valorDelta: true } }, licitacao: { select: { titulo: true } } },
  });
  const ids = await destinatarios("gestao_operacional");
  let n = 0;
  for (const c of contratos) {
    const homologado = Number(c.valorHomologado);
    if (homologado <= 0) continue;
    const baseCalc = c.valorHomologadoBase != null ? Number(c.valorHomologadoBase) : homologado;
    const acresc = somaAcrescimos(c.aditivos.map((a) => ({ valorDelta: a.valorDelta != null ? Number(a.valorDelta) : null })));
    const pct = acrescimoAcumuladoPct(baseCalc, acresc);
    const limite = c.limiteAcrescimoPct != null ? Number(c.limiteAcrescimoPct) : cfg.aditivo.limiteAcrescimoPctPadrao;
    if (!proximoDoLimite(pct, limite, cfg.aditivo.fatorAviso)) continue;
    await notificarMuitos(ids, {
      titulo: `Aditivo perto do limite (${pct.toFixed(1)}% de ${limite}%)`,
      corpo: c.licitacao.titulo,
      href: "/licitacoes",
      tag: `aditivo-limite-${c.id}-${Math.floor(pct)}`,
    });
    n++;
  }
  return n;
}

/** Licitações em execução ainda não publicadas no PNCP → gestores (lembrete de publicação). */
export async function alertaPncpNaoPublicado(): Promise<number> {
  const lics = await prisma.licitacao.findMany({
    where: { status: "em_execucao", publicadoPNCPEm: null },
    select: { id: true, titulo: true },
  });
  if (lics.length === 0) return 0;
  const ids = await destinatarios("gestao_operacional");
  for (const l of lics) {
    await notificarMuitos(ids, {
      titulo: "Publicar no PNCP",
      corpo: l.titulo,
      href: `/licitacoes/${l.id}`,
      tag: `pncp-pub-${l.id}`,
    });
  }
  return lics.length;
}

/**
 * Diário: importa editais do PNCP filtrados por palavras-chave configuráveis.
 * No-op quando o modo PNCP != "api" ou sem palavras-chave (seguro agendar sempre).
 */
export async function importarPncpDiario(): Promise<{ importados: number; verificados: number }> {
  const r = await importarEditaisPNCP();
  console.log(`[pncp-import] importados=${r.importados} verificados=${r.verificados}`);
  return r;
}

/** Aniversário de reajuste do contrato (anual, por vigenciaInicio). Manual → notifica; automático → cria reajuste pendente sugerido. */
export async function alertaReajusteContrato(): Promise<number> {
  const cfg = await getConfigLicitacoes();
  // Meia-noite UTC: as colunas comparadas abaixo são datas (00:00Z).
  const hoje0 = inicioDoDiaUtc();
  const hojeISO = hoje0.toISOString().slice(0, 10);
  const contratos = await prisma.contratoLicitacao.findMany({
    where: { vigenciaInicio: { not: null } },
    include: { licitacao: { select: { id: true, titulo: true } }, reajustes: { select: { aniversario: true } } },
  });
  const ids = await destinatarios("gestao_operacional");
  let n = 0;
  for (const c of contratos) {
    if (!c.vigenciaInicio) continue;
    const inicioISO = c.vigenciaInicio.toISOString().slice(0, 10);
    if (!ehAniversarioReajuste(inicioISO, hojeISO)) continue;
    const jaTem = c.reajustes.some((r) => r.aniversario.toISOString().slice(0, 10) === hojeISO);
    if (jaTem) continue;
    if (cfg.reajuste.modo === "automatico") {
      const valorAnterior = Number(c.valorHomologado);
      const pct = cfg.reajuste.percentualPadrao;
      await prisma.reajusteContrato.create({
        data: {
          contratoId: c.id,
          indice: cfg.reajuste.indices[0] ?? "—",
          percentual: pct,
          dataBase: c.vigenciaInicio,
          aniversario: hoje0,
          valorAnterior,
          valorReajustado: valorReajustado(valorAnterior, pct),
          aplicadoEm: null,
        },
      });
      await notificarMuitos(ids, {
        titulo: "Reajuste sugerido (aniversário do contrato)",
        corpo: c.licitacao.titulo,
        href: "/licitacoes",
        tag: `reajuste-sug-${c.id}-${hojeISO}`,
      });
    } else {
      await notificarMuitos(ids, {
        titulo: "Reajuste do contrato no aniversário",
        corpo: c.licitacao.titulo,
        href: "/licitacoes",
        tag: `reajuste-due-${c.id}-${hojeISO}`,
      });
    }
    n++;
  }
  return n;
}

// ── P6: jobs de projeto ──────────────────────────────────────────────────────

/**
 * P-53/N-41: Lembrete semanal ao cliente para preencher inputs pendentes.
 * Dispara para usuários com role "cliente" cujo projeto tem link público ativo e inputs sem resposta.
 */
export async function lembreteInputsCliente(): Promise<number> {
  const projetos = await prisma.projeto.findMany({
    where: {
      situacao: "em_andamento",
      linkInput: { isNot: null },
    },
    select: {
      id: true,
      codigo: true,
      nome: true,
      linkInput: { select: { token: true } },
      cliente: {
        select: {
          usuarios: {
            where: { ativo: true, tipo: "externo" },
            select: { id: true },
          },
        },
      },
      inputs: { where: { resposta: null, removidoEm: null }, select: { id: true } },
    },
  });

  let enviados = 0;
  for (const p of projetos) {
    const pendentes = p.inputs.length;
    if (pendentes === 0) continue;
    const clienteIds = p.cliente.usuarios.map((u) => u.id);
    if (clienteIds.length === 0) continue;

    await notificarMuitos(clienteIds, {
      titulo: "Inputs pendentes no seu projeto",
      corpo: `O projeto ${p.codigo} — ${p.nome} tem ${pendentes} input(s) aguardando resposta.`,
      href: `/inputs/${p.linkInput!.token}`,
      tag: `inputs-${p.id}`,
    });
    enviados += clienteIds.length;
  }
  return enviados;
}

/**
 * P-54: Alerta proativo de risco — projetos em andamento com prazo vencido ou margem negativa.
 * Notifica admin e supervisor.
 */
export async function alertaRiscoProjeto(): Promise<number> {
  const hoje = new Date();
  const gestoresIds = await destinatarios("global");
  if (gestoresIds.length === 0) return 0;

  // Projetos com prazo vencido.
  const atrasados = await prisma.projeto.findMany({
    where: {
      situacao: "em_andamento",
      // Alerta interno → prazo planejado. Fronteira em meia-noite UTC: com
      // meia-noite local o projeto que vence hoje já entraria como atrasado.
      prazoPlanejado: { lt: inicioDoDiaUtc(hoje) },
      disciplinas: { some: { status: { notIn: ["aprovado"] } } },
    },
    select: { id: true, codigo: true, nome: true, prazoPlanejado: true },
  });

  let enviados = 0;
  for (const p of atrasados) {
    const diasAtraso = differenceInCalendarDays(inicioDoDiaLocal(hoje), inicioDoDia(p.prazoPlanejado)!);
    await notificarMuitos(
      gestoresIds,
      {
        titulo: "Projeto em atraso",
        corpo: `${p.codigo} — ${p.nome} está ${diasAtraso} dia(s) acima do prazo.`,
        href: `/projetos/${p.id}`,
        tag: `risco-prazo-${p.id}-${hoje.toISOString().slice(0, 10)}`,
      },
      { categoria: "risco_projeto" },
    );
    enviados++;
  }
  return enviados;
}

/**
 * N-46: Status report semanal por projeto — resumo de disciplinas enviado aos membros da equipe.
 * Corre toda segunda-feira junto com o resumo semanal geral.
 */
export async function statusReportSemanal(): Promise<number> {
  const projetos = await prisma.projeto.findMany({
    where: { situacao: "em_andamento" },
    select: {
      id: true,
      codigo: true,
      nome: true,
      membros: { select: { userId: true } },
      disciplinas: {
        select: {
          disciplinaTextoLegado: true,
          status: true,
          prazo: true,
          responsaveis: { select: { userId: true } },
        },
        orderBy: { ordem: "asc" },
      },
    },
  });

  const hoje = new Date();
  let enviados = 0;

  for (const p of projetos) {
    if (p.disciplinas.length === 0) continue;

    // Coleta todos os usuários envolvidos (membros + responsáveis).
    const uids = new Set<string>();
    p.membros.forEach((m) => uids.add(m.userId));
    p.disciplinas.forEach((d) => d.responsaveis.forEach((r) => uids.add(r.userId)));
    if (uids.size === 0) continue;

    const atrasadas = p.disciplinas.filter(
      (d) => prazoVencido(d.prazo, hoje) && d.status !== "aprovado",
    );
    const aprovadas = p.disciplinas.filter((d) => d.status === "aprovado").length;
    const total = p.disciplinas.length;

    const corpo =
      `${p.codigo} — ${aprovadas}/${total} disciplina(s) aprovada(s).` +
      (atrasadas.length > 0
        ? ` Atrasadas: ${atrasadas.map((d) => d.disciplinaTextoLegado).join(", ")}.`
        : " Sem atrasos.");

    await notificarMuitos(
      [...uids],
      {
        titulo: "Resumo semanal do projeto",
        corpo,
        href: `/projetos/${p.id}`,
        tag: `report-${p.id}-${hoje.toISOString().slice(0, 10)}`,
      },
      { categoria: "digest_semanal" },
    );
    enviados++;
  }
  return enviados;
}

/**
 * Dia 1 às 02:00: fecha o banco de horas do mês anterior para todos os CLT/estagiários.
 * Idempotente (upsert) — seguro rodar múltiplas vezes.
 */
export async function fecharBancoHorasMesAnterior(): Promise<number> {
  const ref = subMonths(new Date(), 1);
  return fecharBancoDoMes(ref.getFullYear(), ref.getMonth() + 1);
}

// ── Coordenação BIM ────────────────────────────────────────────

/**
 * Handler da fila on-demand `converter-ifc` (lib/jobs.ts). Roda a conversão em
 * child process (executarConversao) e notifica autor + responsáveis da disciplina
 * quando conclui ou falha. Erros propagam para o pg-boss registrar a falha do job.
 */
export async function processarConversaoIfc(conversaoId: string): Promise<void> {
  const ctx = await executarConversao(conversaoId);
  const ok = ctx.status === "concluido";
  const alvo = ctx.destinatariosIds;
  if (alvo.length > 0) {
    await notificarMuitos(
      alvo,
      {
        titulo: ok ? "Modelo 3D pronto" : "Falha ao converter modelo 3D",
        corpo: ok
          ? `${ctx.disciplinaNome}: ${ctx.nomeArquivo} já pode ser aberto na maquete federada.`
          : `${ctx.disciplinaNome}: ${ctx.nomeArquivo} — ${ctx.erro ?? "erro na conversão"}.`,
        href: `/projetos/${ctx.projetoId}/coordenacao`,
        tag: `conversao-${ctx.uploadId}`,
      },
      { categoria: "coordenacao" },
    );
  }
  if (!ok) throw new Error(`Conversão ${conversaoId} falhou: ${ctx.erro ?? "erro desconhecido"}`);
}

/** IFC federado (spec 2026-10-04): o trabalho pesado roda em child process; aqui só orquestra. */
export async function processarGeracaoFederado(geracaoId: string): Promise<void> {
  await processarGeracao(geracaoId);
}

// ── Visualizador DWG ───────────────────────────────────────────

/**
 * Handler da fila on-demand `converter-dwg` (lib/jobs.ts). Roda a conversão em
 * child process (executarConversaoDwg, subprocesso ODA File Converter) e notifica
 * autor + responsáveis (Upload) ou autor do documento (DocumentoVersao) quando
 * conclui ou falha. Erros propagam para o pg-boss registrar a falha do job.
 */
export async function processarConversaoDwg(conversaoId: string): Promise<void> {
  const ctx = await executarConversaoDwg(conversaoId);
  const ok = ctx.status === "concluido";
  const alvo = ctx.destinatariosIds;
  if (alvo.length > 0) {
    await notificarMuitos(
      alvo,
      {
        titulo: ok ? "Desenho DWG pronto" : "Falha ao converter DWG",
        corpo: ok
          ? `${ctx.disciplinaNome}: ${ctx.nomeArquivo} já pode ser visualizado.`
          : `${ctx.disciplinaNome}: ${ctx.nomeArquivo} — ${ctx.erro ?? "erro na conversão"}.`,
        href: ctx.href,
        tag: `conversao-dwg-${ctx.desenhoKey}`,
      },
      { categoria: "coordenacao" },
    );
  }
  if (!ok) throw new Error(`Conversão ${conversaoId} falhou: ${ctx.erro ?? "erro desconhecido"}`);
}

/**
 * Diário: remove arquivos .dxf órfãos em disco (upload/DocumentoVersao/
 * ConversaoDesenho já excluídos — a linha some por cascade, mas o .dxf em disco
 * fica). Varre as pastas `DWG` sob STORAGE_BASE_PATH; apaga os .dxf cujo nome
 * (uploadId ou documentoVersaoId) não tem mais ConversaoDesenho. Espelha
 * `limparFragsOrfaos`. Retorna quantos removeu.
 */
export async function limparDxfOrfaos(): Promise<number> {
  const base = process.env.STORAGE_BASE_PATH;
  if (!base) return 0;
  const { readdir, stat, unlink } = await import("node:fs/promises");
  const path = await import("node:path");

  const dxfsNoDisco: { abs: string; chave: string }[] = [];
  async function varrer(dir: string) {
    let entradas;
    try {
      entradas = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entradas) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        await varrer(full);
      } else if (e.name.toLowerCase().endsWith(".dxf") && path.basename(dir) === "DWG") {
        dxfsNoDisco.push({ abs: full, chave: e.name.replace(/\.dxf$/i, "") });
      }
    }
  }
  await varrer(path.resolve(base));
  if (dxfsNoDisco.length === 0) return 0;

  const nomes = dxfsNoDisco.map((f) => f.chave);
  const vivos = await prisma.conversaoDesenho.findMany({
    where: { OR: [{ uploadId: { in: nomes } }, { documentoVersaoId: { in: nomes } }] },
    select: { uploadId: true, documentoVersaoId: true },
  });
  const vivoSet = new Set<string>();
  for (const v of vivos) {
    if (v.uploadId) vivoSet.add(v.uploadId);
    if (v.documentoVersaoId) vivoSet.add(v.documentoVersaoId);
  }

  let removidos = 0;
  const agora = Date.now();
  for (const f of dxfsNoDisco) {
    if (vivoSet.has(f.chave)) continue;
    // Só apaga se o arquivo tem >1h (evita corrida com uma conversão gravando agora).
    try {
      const info = await stat(f.abs);
      if (agora - info.mtimeMs < 60 * 60 * 1000) continue;
      await unlink(f.abs);
      removidos++;
    } catch {
      /* já removido / inacessível */
    }
  }
  return removidos;
}

/**
 * Diário: remove arquivos .frag órfãos em disco (upload/ConversaoModelo já excluídos
 * — a linha some por cascade, mas o .frag em disco fica). Varre as pastas COORDENACAO
 * sob STORAGE_BASE_PATH; apaga os .frag cujo uploadId (nome do arquivo) não tem mais
 * ConversaoModelo. Retorna quantos removeu.
 */
/**
 * Purga a lixeira das Anotações do chat: apaga EM DEFINITIVO os canais `anotacoes` na lixeira
 * há mais de DIAS_LIXEIRA dias — canal, mensagens (cascata) e os arquivos anexados no disco.
 * Idempotente: um canal já apagado simplesmente não volta na consulta. Avisa o dono pelo
 * socket para a lixeira dele se atualizar ao vivo. Devolve quantos canais apagou.
 */
export async function purgarLixeiraAnotacoes(): Promise<number> {
  const vencidos = await prisma.canal.findMany({
    where: { tipo: "anotacoes", excluidoEm: { not: null, lt: limitePurga() } },
    select: {
      id: true,
      criadoPorId: true,
      mensagens: { select: { anexoPath: true, anexos: { select: { path: true } } } },
    },
  });
  let removidos = 0;
  for (const c of vencidos) {
    try {
      await prisma.canal.delete({ where: { id: c.id } });
      for (const m of c.mensagens) {
        if (m.anexoPath) await removerArquivo(m.anexoPath);
        for (const a of m.anexos) await removerArquivo(a.path);
      }
      if (c.criadoPorId) emitParaUsuario(c.criadoPorId, "sair-canal", { canalId: c.id });
      removidos++;
    } catch (err) {
      console.error(`[lixeira] falha ao purgar anotações ${c.id}:`, err);
    }
  }
  return removidos;
}

/**
 * Purga a lixeira do projeto: apaga EM DEFINITIVO os Uploads na lixeira há mais de
 * DIAS_LIXEIRA dias. Bypassa o filtro global via `excluidoEm: { not: null, lt }`.
 * Remove o registro (cascata: Pendencia/AceiteCliente/ConversaoModelo) e os arquivos
 * físicos (o próprio + o `.frag` da conversão IFC). Devolve quantos foram purgados.
 */
export async function purgarLixeiraArquivos(): Promise<number> {
  const vencidos = await prisma.upload.findMany({
    where: { excluidoEm: { not: null, lt: limitePurga() }, substituidoPorId: { not: undefined } },
    select: {
      id: true,
      caminho: true,
      revisaoId: true,
      conversao: { select: { caminhoFrag: true } },
      conversaoDesenho: { select: { caminhoDxf: true } },
    },
  });
  if (vencidos.length === 0) return 0;

  let removidos = 0;
  const revisoesTocadas: (string | null)[] = [];
  for (const u of vencidos) {
    try {
      // Pedidos de revisão do cliente vão em cascata com o PDF; os arquivos dos anexos, não — lidos antes do delete.
      const anexosDePedidos = await caminhosDosAnexosDosUploads([u.id]);
      await prisma.upload.delete({ where: { id: u.id } });
      await removerArquivosDosAnexos(anexosDePedidos);
      revisoesTocadas.push(u.revisaoId);
      // Outra linha pode dividir o caminho (envio antigo sobre arquivo da lixeira): o arquivo fica.
      await removerArquivoDeUploadSemDono(u.caminho);
      // Cópias com o QR do carimbo (por uploadId): o desenho apagado de vez não fica no disco nem no backup.
      await apagarCopiasQr(u);
      if (u.conversao?.caminhoFrag) await removerArquivo(u.conversao.caminhoFrag);
      if (u.conversaoDesenho?.caminhoDxf) await removerArquivo(u.conversaoDesenho.caminhoDxf);
      removidos++;
    } catch (err) {
      console.error(`[lixeira] falha ao purgar upload ${u.id}:`, err);
    }
  }
  // Revisão em análise que ficou sem arquivo nenhum volta para em andamento — senão trava o próximo envio.
  try {
    await devolverRevisoesSemArquivo(revisoesTocadas);
  } catch (err) {
    console.error("[lixeira] falha ao devolver revisões sem arquivo:", err);
  }
  return removidos;
}

/**
 * Dispara os avisos gerais cuja hora agendada já passou.
 *
 * Cada aviso é CLAIMADO (updateMany condicional em `enviadoEm: null`) antes do
 * fan-out: o disparo pode demorar mais que o intervalo do tick (o envio de e-mail
 * é sequencial por destinatário) e um segundo tick não pode reenviar um modal
 * bloqueante para a empresa inteira. Devolve quantos foram disparados.
 */
export async function dispararAvisosAgendados(): Promise<number> {
  const vencidos = await prisma.aviso.findMany({
    where: { agendadoPara: { lte: new Date() }, enviadoEm: null, canceladoEm: null },
    select: { id: true },
    orderBy: { agendadoPara: "asc" },
    take: 20,
  });
  if (vencidos.length === 0) return 0;

  let disparados = 0;
  for (const { id } of vencidos) {
    const { count } = await prisma.aviso.updateMany({
      where: { id, enviadoEm: null, canceladoEm: null },
      data: { enviadoEm: new Date() },
    });
    if (count !== 1) continue; // outro tick pegou primeiro, ou foi cancelado no meio
    try {
      await dispatcharAviso(id);
      disparados++;
    } catch (err) {
      // Fica marcado como enviado de propósito: reenviar arriscaria dobrar o modal.
      console.error(`[avisos] falha ao disparar o aviso agendado ${id}:`, err);
    }
  }
  return disparados;
}

export async function limparFragsOrfaos(): Promise<number> {
  const base = process.env.STORAGE_BASE_PATH;
  if (!base) return 0;
  const { readdir, stat, unlink } = await import("node:fs/promises");
  const path = await import("node:path");

  // Encontra todos os .frag sob pastas chamadas COORDENACAO (varredura recursiva).
  const fragsNoDisco: { abs: string; uploadId: string }[] = [];
  async function varrer(dir: string) {
    let entradas;
    try {
      entradas = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entradas) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        await varrer(full);
      } else if (e.name.toLowerCase().endsWith(".frag") && path.basename(dir) === "COORDENACAO") {
        fragsNoDisco.push({ abs: full, uploadId: e.name.replace(/\.frag$/i, "") });
      }
    }
  }
  await varrer(path.resolve(base));
  if (fragsNoDisco.length === 0) return 0;

  // O nome do .frag é o uploadId (IFC de disciplina) OU o documentoVersaoId (IFC
  // recebido do cliente). Um .frag está "vivo" se casar com QUALQUER dos dois.
  const nomes = fragsNoDisco.map((f) => f.uploadId);
  const vivos = await prisma.conversaoModelo.findMany({
    where: { OR: [{ uploadId: { in: nomes } }, { documentoVersaoId: { in: nomes } }] },
    select: { uploadId: true, documentoVersaoId: true },
  });
  const vivoSet = new Set<string>();
  for (const v of vivos) {
    if (v.uploadId) vivoSet.add(v.uploadId);
    if (v.documentoVersaoId) vivoSet.add(v.documentoVersaoId);
  }

  let removidos = 0;
  const agora = Date.now();
  for (const f of fragsNoDisco) {
    if (vivoSet.has(f.uploadId)) continue;
    // Só apaga se o arquivo tem >1h (evita corrida com uma conversão gravando agora).
    try {
      const info = await stat(f.abs);
      if (agora - info.mtimeMs < 60 * 60 * 1000) continue;
      await unlink(f.abs);
      removidos++;
    } catch {
      /* já removido / inacessível */
    }
  }
  return removidos;
}

/**
 * Envia uma mensagem de chat agendada (fila `chat-mensagem-agendada`). Cria a
 * mensagem, emite ao vivo para o canal e notifica os membros offline. Descarta
 * silenciosamente se o autor não é mais membro do canal.
 */
export async function processarMensagemAgendada(data: unknown): Promise<void> {
  const { canalId, autorId, conteudo } = (data ?? {}) as Partial<MensagemAgendadaJob>;
  if (!canalId || !autorId || !conteudo) return;

  const membro = await prisma.canalMembro.findUnique({
    where: { canalId_userId: { canalId, userId: autorId } },
    select: { canal: { select: { excluidoEm: true } } },
  });
  if (!membro) return; // autor saiu do canal → descarta
  if (membro.canal.excluidoEm) return; // Anotações na lixeira estão congeladas → descarta

  const msg = await prisma.mensagem.create({
    data: { canalId, autorId, conteudo },
    include: { autor: { select: { id: true, name: true, image: true } } },
  });

  emitParaCanal(canalId, "mensagem", {
    id: msg.id,
    canalId,
    conteudo: msg.conteudo,
    fixada: false,
    editedAt: null,
    excluidaEm: null,
    encaminhada: false,
    anexoMime: null,
    anexoNome: null,
    anexos: [],
    autor: { id: msg.autor.id, name: msg.autor.name, image: msg.autor.image },
    createdAt: msg.createdAt,
    reacoes: [],
    respostaA: null,
    origem: await origemDoCanal(canalId),
  });

  // Notifica membros offline (os online já recebem via socket). Silenciados recebem
  // só o sino (sem push), honrando a preferência — igual ao envio ao vivo.
  const membros = await prisma.canalMembro.findMany({
    where: { canalId, userId: { not: autorId } },
    select: { userId: true, silenciado: true },
  });
  const offline = membros.filter((m) => !usuarioOnline(m.userId));
  const notif = {
    titulo: `Mensagem de ${msg.autor.name}`,
    corpo: textoParaPreview(conteudo).slice(0, 120),
    href: `/chat?c=${canalId}`,
    tag: `chat-${canalId}`,
  };
  const comPush = offline.filter((m) => !m.silenciado).map((m) => m.userId);
  const semPush = offline.filter((m) => m.silenciado).map((m) => m.userId);
  if (comPush.length > 0) await notificarMuitos(comPush, notif);
  if (semPush.length > 0) await notificarMuitos(semPush, notif, { push: false });
}

// ── Engenharia de Custos: import SINAPI ─────────────────────────

/**
 * Handler da fila on-demand `importar-base-custos` (lib/jobs.ts). Toda a lógica de
 * leitura/upsert mora em `modules/custos/composicoes/service.ts` (compartilhável se um dia
 * houver um recálculo em lote fora do job); aqui é só o encaixe com o pg-boss.
 */
export async function processarImportacaoCusto(importacaoId: string): Promise<void> {
  await executarImportacaoCusto(importacaoId);
}

// ── Estudo de vento: folha do terreno (ANADEM) ──────────────────

/**
 * Handler da fila on-demand `baixar-folha-terreno` (lib/jobs.ts): o mesmo código do script `terreno:baixar`.
 * Idempotente pela existência do arquivo (folha já em disco não é baixada de novo). Erros propagam para o pg-boss.
 */
export async function processarBaixaFolhaTerreno(folha: string): Promise<void> {
  const r = await baixarFolha(folha);
  console.log(
    r.situacao === "ja_existia"
      ? `[terreno] folha ${r.folha} já estava em disco.`
      : `[terreno] folha ${r.folha} baixada: ${(r.bytes / 1e6).toFixed(1)} MB em ${(r.ms / 1000).toFixed(0)} s.`,
  );
}

// ── Apontamentos: prazo/SLA (item 18) ───────────────────────────

/**
 * Varredura diária dos apontamentos vencidos ou vencendo (item 18).
 *
 * **Uma notificação por PESSOA, não por apontamento.** Uma prancha com 12 apontamentos
 * vencidos viraria 12 pushes — a forma mais rápida de alguém desligar a categoria inteira.
 * Por isso o agrupamento (`agruparPorDestinatario`) é puro e testado à parte.
 *
 * Só entram apontamentos **publicados** (rascunho não tem relógio, item 31) e ainda em aberto
 * ou aguardando verificação; `fechada`/`descartada` saem porque o trabalho acabou. `adiado`
 * entra: adiar tira da fila de trabalho, não do radar de prazo — e o solicitante decidiu que
 * reativar PRESERVA o prazo, então o adiado continua com o relógio dele.
 */
export async function alertasPrazoApontamento(): Promise<number> {
  const limite = addDays(new Date(), DIAS_ALERTA_APONTAMENTO);
  const pendencias = await prisma.pendencia.findMany({
    where: {
      prazo: { not: null, lte: limite },
      publicadoEm: { not: null },
      excluidoEm: null,
      status: { notIn: ["fechada", "descartada"] },
    },
    select: {
      id: true,
      numero: true,
      texto: true,
      prazo: true,
      publicadoEm: true,
      status: true,
      projetoId: true,
      disciplinaId: true,
      uploadId: true,
    },
  });
  if (pendencias.length === 0) return 0;

  const disciplinaIds = [...new Set(pendencias.map((p) => p.disciplinaId))];
  const projetoIds = [...new Set(pendencias.map((p) => p.projetoId))];
  const [responsaveis, projetos] = await Promise.all([
    prisma.disciplinaResponsavel.findMany({
      where: { disciplinaId: { in: disciplinaIds } },
      select: { disciplinaId: true, userId: true },
    }),
    prisma.projeto.findMany({ where: { id: { in: projetoIds } }, select: { id: true, codigo: true, nome: true } }),
  ]);
  const porDisciplina = new Map<string, string[]>();
  for (const r of responsaveis) {
    const lista = porDisciplina.get(r.disciplinaId);
    if (lista) lista.push(r.userId);
    else porDisciplina.set(r.disciplinaId, [r.userId]);
  }
  const nomeProjeto = new Map(projetos.map((p) => [p.id, p]));

  const agrupado = agruparPorDestinatario(
    pendencias.map((p) => ({ item: p, destinatarios: porDisciplina.get(p.disciplinaId) ?? [] })),
  );

  let enviados = 0;
  for (const [userId, itens] of agrupado) {
    const vencidos = itens.filter((p) => situacaoPrazo(p, ["fechada", "descartada"]) === "vencido");
    const proximos = itens.length - vencidos.length;
    const proj = nomeProjeto.get(itens[0].projetoId);
    const partes = [
      vencidos.length > 0 ? `${vencidos.length} vencido(s)` : null,
      proximos > 0 ? `${proximos} vencendo` : null,
    ].filter(Boolean);
    await notificar(
      userId,
      {
        titulo: `Apontamentos com prazo: ${partes.join(" e ")}`,
        corpo:
          `${proj ? `${formatarCodigo(proj.codigo)} — ` : ""}` +
          itens
            .slice(0, 3)
            .map((p) => `#${p.numero} ${p.texto.slice(0, 40)}`)
            .join(" · ") +
          (itens.length > 3 ? ` … +${itens.length - 3}` : ""),
        href: "/pendencias",
        // Uma tag por dia e por pessoa: reexecução do job no mesmo dia não empilha push.
        tag: `prazo-apontamento-${userId}-${new Date().toISOString().slice(0, 10)}`,
      },
      { categoria: "apontamento" },
    );
    enviados++;
  }
  return enviados;
}

/**
 * Alertas do cofre de Acessos (§37/§43) — licença vencendo e credencial sem revisão.
 *
 * ── Para quem vai ─────────────────────────────────────────────────────────────────────────
 * Responsável pelo acesso + quem o alcança por compartilhamento com `podeVerCadastro`. NÃO vai
 * para "todos os gestores" como os outros alertas: o cofre é opt-in por compartilhamento, e
 * avisar gestor que não alcança o registro contaria que ele existe — a mesma fuga de existência
 * que o módulo fecha em toda leitura. Sem ninguém para avisar, o alerta é silencioso de
 * propósito; ele reaparece na tela, na área "Atenção necessária", para quem tem acesso.
 *
 * ── Idempotência ──────────────────────────────────────────────────────────────────────────
 * O job roda uma vez ao dia e `diaAlvo` casa a data exata, então cada marco dispara num dia só.
 * A `tag` (`acesso-<id>-venc-<dias>`) só junta o push no aparelho — não fica no banco, então um
 * retry do pg-boss depois de falha no meio do fan-out repete o sino (igual a `alertaCertidoes`).
 *
 * Não avisa sobre `bloqueado`/`inativo`: são estados declarados por gente, que já sabe.
 */
export async function alertaAcessos(): Promise<number> {
  const { DIAS_REVISAO } = await import("@/modules/acessos/service");
  let enviados = 0;

  async function destinatarios(credencialId: string, responsavelId: string | null) {
    const linhas = await prisma.credencialCompartilhamento.findMany({
      where: { credencialId, podeVerCadastro: true, tipoAlvo: "usuario" },
      select: { alvoId: true },
    });
    const ids = new Set(linhas.map((l) => l.alvoId));
    if (responsavelId) ids.add(responsavelId);
    return [...ids];
  }

  // §37 — marcos de aviso antes do vencimento.
  for (const dias of [90, 30, 7]) {
    const vencendo = await prisma.credencial.findMany({
      where: {
        deletadoEm: null,
        status: { notIn: ["bloqueado", "inativo"] },
        vencimentoEm: diaAlvo(dias),
      },
      select: { id: true, nome: true, responsavelId: true },
    });
    for (const c of vencendo) {
      const alvos = await destinatarios(c.id, c.responsavelId);
      if (alvos.length === 0) continue;
      await notificarMuitos(
        alvos,
        {
          titulo: `Acesso vence em ${dias} dia(s)`,
          corpo: c.nome,
          href: "/acessos",
          tag: `acesso-${c.id}-venc-${dias}`,
        },
        { categoria: "acessos" },
      );
      enviados++;
    }
  }

  // §43 — credencial sem revisão há muito tempo. Avisa uma vez por mês (dia 1) para não
  // repetir todo dia: passado o limite, a condição continua verdadeira indefinidamente.
  if (new Date().getDate() === 1) {
    const limite = addDays(new Date(), -DIAS_REVISAO);
    const semRevisao = await prisma.credencial.findMany({
      where: {
        deletadoEm: null,
        status: { notIn: ["bloqueado", "inativo"] },
        OR: [{ ultimaRevisaoEm: null }, { ultimaRevisaoEm: { lte: limite } }],
      },
      select: { id: true, nome: true, responsavelId: true },
      take: 200,
    });
    for (const c of semRevisao) {
      const alvos = await destinatarios(c.id, c.responsavelId);
      if (alvos.length === 0) continue;
      await notificarMuitos(
        alvos,
        {
          titulo: "Credencial sem revisão",
          corpo: `${c.nome} não é revisada há mais de ${DIAS_REVISAO} dias.`,
          href: "/acessos",
          tag: `acesso-${c.id}-revisao-${new Date().toISOString().slice(0, 7)}`,
        },
        { categoria: "acessos" },
      );
      enviados++;
    }
  }

  return enviados;
}

// ─────────────────────────────────────────────────────────────
// Cronograma (F2 do motor de planejamento)
// ─────────────────────────────────────────────────────────────

/**
 * Foto semanal da Saúde do Cronograma (D42).
 *
 * Roda desde o primeiro dia, mesmo com a nota ainda provisória: este histórico é
 * irrecuperável, e ligar a série seis meses adiante significaria começar do zero.
 * A foto guarda `notaProvisoria` para um gráfico futuro não misturar notas de pesos
 * diferentes como se fossem a mesma medida.
 */
export async function fotoSemanalSaudeCronograma(): Promise<{ projetos: number; fotos: number }> {
  const hoje = new Date().toISOString().slice(0, 10);
  return fotografarSaudeDeTodos(hoje);
}

/**
 * Lembrete de Data de Status vencida (D39).
 *
 * Sem apuração, o relatório de atraso mente por omissão: linha que ninguém atualizou há
 * três semanas aparece como atrasada, quando na verdade é NÃO APURADA — e as duas coisas
 * pedem ações opostas (replanejar × ligar para o coordenador).
 *
 * Só cronograma APROVADO entra: cobrar apuração de rascunho é cobrar disciplina de um
 * plano que ainda não vale. Notifica quem tem `cronograma:executado`, e não um papel fixo,
 * para seguir a customização que o dono fez na tela de Perfis.
 */
export async function lembreteDataStatus(): Promise<number> {
  const hoje = new Date().toISOString().slice(0, 10);
  const pendentes = await cronogramasSemApuracao(hoje);
  if (pendentes.length === 0) return 0;

  const alvo = await comPermissao("cronograma", "executado");
  if (alvo.length === 0) return 0;

  for (const p of pendentes) {
    await notificarMuitos(
      alvo,
      {
        titulo: `Cronograma sem apuração: ${formatarCodigo(p.codigo)}`,
        corpo: p.dataStatus
          ? `Última Data de Status em ${p.dataStatus}. Sem apuração, o relatório de atraso não separa atrasado de não apurado.`
          : "Este cronograma nunca foi apurado. Defina a Data de Status para o relatório de atraso valer.",
        href: `/planejamento/${p.projetoId}`,
        // Semana no tag: o lembrete se repete semanalmente, sem virar notificação diária.
        tag: `data-status-${p.projetoId}-${getISOWeek(new Date())}`,
      },
      { categoria: "risco_projeto" },
    );
  }
  return pendentes.length;
}
