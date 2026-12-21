import "server-only";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { notificar } from "@/lib/notificar";
import { logAudit } from "@/lib/audit";
import { diaLocal } from "@/modules/ponto/engine";
import {
  aplicarEdicaoDiaNoTx,
  validarEdicaoDia,
  type ItemEdicaoBatida,
} from "@/modules/ponto/service";
import { ehDoRh, idsDoRh } from "@/modules/rh/gestores-rh";
import { recalcularBancoDaPessoaSemFalhar } from "@/modules/rh/banco/service";
import {
  MOTIVO_JORNADA_ABERTA,
  MOTIVO_PEDIDO_JA_DECIDIDO,
  diaMudou,
  jornadaAberta,
  fotoDasBatidas,
  motivoParaNaoDecidirPedido,
  pedidoVencido,
} from "./regras";

/**
 * Pedido de ajuste do PRÓPRIO ponto (spec `docs/superpowers/specs/2026-12-21-ponto-ajuste-validacao-rh-design.md`).
 * Único escritor de `PedidoAjustePonto`. Enquanto o pedido aguarda, nada no dia muda: aprovar é que
 * aplica, pelo mesmo `aplicarEdicaoDiaNoTx` da edição feita pelo RH.
 */

export const CATEGORIA_AJUSTE_PONTO = "ajuste_ponto";
export const MSG_PEDIDO_EM_CORRIDA = "Já existe um pedido aguardando para este dia; tente de novo.";

type Quem = { id: string; superUsuario: boolean };

const diaDoISO = (diaISO: string) => new Date(`${diaISO}T00:00:00.000Z`);
const isoDoDia = (dia: Date) => dia.toISOString().slice(0, 10);

function hrefDoEspelho(diaISO: string): string {
  const [ano, mes] = diaISO.split("-").map(Number);
  return `/ponto/espelho?a=${ano}&m=${mes}`;
}

function dataBr(diaISO: string): string {
  const [a, m, d] = diaISO.split("-");
  return `${d}/${m}/${a}`;
}

function ehViolacaoUnica(e: unknown): boolean {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: unknown }).code === "P2002";
}

async function avisarSemFalhar(userId: string, titulo: string, corpo: string, href: string, tag: string) {
  try {
    await notificar(userId, { titulo, corpo, href, tag }, { categoria: CATEGORIA_AJUSTE_PONTO });
  } catch (e) {
    console.error("[ponto] falha ao avisar sobre pedido de ajuste", userId, e);
  }
}

/**
 * O colaborador pede o ajuste do próprio dia. Valida como a edição (dia futuro, mês fechado,
 * sequência, 20 h, acesso aos projetos), substitui o pedido que ainda aguarda no mesmo dia e grava
 * a foto das batidas atuais. Não mexe em batida, sessão, banco de horas nem AjustePonto.
 */
export async function pedirAjusteProprio(params: {
  userId: string;
  diaISO: string;
  itens: ItemEdicaoBatida[];
  justificativa: string;
}): Promise<{ pedidoId: string }> {
  const { userId, diaISO, itens, justificativa } = params;
  const novas = await validarEdicaoDia({ userId, diaISO, itens, proprio: true, checarMesFechado: true });
  const dia = diaDoISO(diaISO);
  if (diaISO === diaLocal(new Date())) {
    const hoje = await prisma.batida.findMany({ where: { userId, dia }, orderBy: { horario: "asc" }, select: { tipo: true } });
    if (jornadaAberta(hoje.map((b) => b.tipo))) throw new ActionError(MOTIVO_JORNADA_ABERTA);
  }
  try {
    const pedidoId = await prisma.$transaction(async (tx) => {
      await tx.pedidoAjustePonto.updateMany({
        where: { userId, dia, status: "aguardando" },
        data: { status: "substituido", decididoEm: new Date() },
      });
      const atuais = await tx.batida.findMany({
        where: { userId, dia },
        select: { tipo: true, horario: true, projetoId: true, tipoAlocacao: true },
      });
      const pedido = await tx.pedidoAjustePonto.create({
        data: {
          userId,
          dia,
          justificativa,
          itens,
          fotoAntes: fotoDasBatidas(atuais),
          resumoDepois: novas.map((b) => ({ tipo: b.tipo, horario: b.horario.toISOString(), projetoId: b.projetoId })),
        },
        select: { id: true },
      });
      return pedido.id;
    });
    return { pedidoId };
  } catch (e) {
    if (ehViolacaoUnica(e)) throw new ActionError(MSG_PEDIDO_EM_CORRIDA);
    throw e;
  }
}

/**
 * Aprova um pedido (RH ou o job, `"automatico"`). Trava a linha do pedido; se ele já foi decidido,
 * recusa; se o dia mudou desde a foto (ex.: o RH corrigiu), grava `desatualizado` e não aplica —
 * aprovar apagaria a correção. Senão aplica pelo `aplicarEdicaoDiaNoTx` na mesma transação. Mês já
 * fechado no banco de horas é recalculado depois.
 */
export async function aprovarPedidoAjuste(
  pedidoId: string,
  quem: Quem | "automatico",
): Promise<{ resultado: "aprovado" | "desatualizado" }> {
  const pedido = await prisma.pedidoAjustePonto.findUnique({
    where: { id: pedidoId },
    select: { id: true, userId: true, dia: true, status: true, itens: true, justificativa: true },
  });
  if (!pedido) throw new ActionError("Pedido não encontrado.");
  if (quem !== "automatico") {
    const motivo = motivoParaNaoDecidirPedido(
      { status: pedido.status, userId: pedido.userId, donoEhRh: await ehDoRh(pedido.userId) },
      quem,
    );
    if (motivo) throw new ActionError(motivo);
  } else if (pedido.status !== "aguardando") {
    throw new ActionError(MOTIVO_PEDIDO_JA_DECIDIDO);
  }

  const diaISO = isoDoDia(pedido.dia);
  const automatico = quem === "automatico";
  // O projeto (R2) foi conferido no pedido e o mês fechado não impede: só a forma do dia é revista.
  let novas: Awaited<ReturnType<typeof validarEdicaoDia>>;
  try {
    novas = await validarEdicaoDia({
      userId: pedido.userId,
      diaISO,
      itens: pedido.itens as ItemEdicaoBatida[],
      proprio: false,
      checarMesFechado: false,
    });
  } catch (e) {
    // O job não pode deixar um pedido que nunca valida aguardando para sempre: encerra como não aplicado.
    if (!automatico || !(e instanceof ActionError)) throw e;
    const r = await prisma.pedidoAjustePonto.updateMany({
      where: { id: pedidoId, status: "aguardando" },
      data: { status: "desatualizado", decididoEm: new Date() },
    });
    if (r.count === 1) {
      await avisarSemFalhar(
        pedido.userId,
        "Ajuste de ponto não aplicado",
        `O ajuste de ${dataBr(diaISO)} não foi aplicado: ${e.message} Peça de novo, se ainda precisar.`,
        hrefDoEspelho(diaISO),
        `pedido-ajuste-${pedidoId}`,
      );
    }
    return { resultado: "desatualizado" };
  }

  const resultado = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM pedido_ajuste_ponto WHERE id = ${pedidoId} FOR UPDATE`;
    const atual = await tx.pedidoAjustePonto.findUnique({ where: { id: pedidoId }, select: { status: true, fotoAntes: true } });
    if (!atual || atual.status !== "aguardando") throw new ActionError(MOTIVO_PEDIDO_JA_DECIDIDO);

    const batidas = await tx.batida.findMany({
      where: { userId: pedido.userId, dia: pedido.dia },
      select: { tipo: true, horario: true, projetoId: true, tipoAlocacao: true },
    });
    if (diaMudou(atual.fotoAntes, fotoDasBatidas(batidas))) {
      await tx.pedidoAjustePonto.update({
        where: { id: pedidoId },
        data: { status: "desatualizado", decididoEm: new Date(), decididoPorId: automatico ? null : (quem as Quem).id },
      });
      return "desatualizado" as const;
    }

    const ajusteId = await aplicarEdicaoDiaNoTx(tx, {
      userId: pedido.userId,
      editorId: pedido.userId,
      dia: pedido.dia,
      novas,
      justificativa: pedido.justificativa,
      proprio: true,
      status: null,
    });
    await tx.pedidoAjustePonto.update({
      where: { id: pedidoId },
      data: {
        status: automatico ? "aprovado_automatico" : "aprovado",
        decididoPorId: automatico ? null : (quem as Quem).id,
        decididoEm: new Date(),
        ajusteId,
      },
    });
    return "aprovado" as const;
  });

  if (resultado === "aprovado") {
    const [ano, mes] = diaISO.split("-").map(Number);
    const fechado = await prisma.bancoHorasMensal.findUnique({
      where: { userId_ano_mes: { userId: pedido.userId, ano, mes } },
      select: { id: true },
    });
    // Melhor esforço: o ajuste já está gravado; uma falha aqui não pode virar erro da aprovação.
    if (fechado) await recalcularBancoDaPessoaSemFalhar(pedido.userId, pedido.dia);
  }
  if (automatico) {
    // Aprovação sem pessoa (job): fora do defineAction, então a auditoria é gravada aqui.
    await logAudit({
      userId: null,
      modulo: "rh",
      acao: "aprovar-ajuste-ponto-automatico",
      entidade: "PedidoAjustePonto",
      entidadeId: pedidoId,
      resultado: resultado === "aprovado" ? "sucesso" : "rejeitado",
      detalhe: { userId: pedido.userId, dia: diaISO, resultado },
      ip: null,
    });
  }

  const href = hrefDoEspelho(diaISO);
  if (resultado === "desatualizado") {
    await avisarSemFalhar(
      pedido.userId,
      "Ajuste de ponto não aplicado",
      `O ajuste de ${dataBr(diaISO)} não foi aplicado: o dia mudou depois do pedido. Peça de novo, se ainda precisar.`,
      href,
      `pedido-ajuste-${pedidoId}`,
    );
  } else {
    await avisarSemFalhar(
      pedido.userId,
      automatico ? "Ajuste de ponto aprovado automaticamente" : "Ajuste de ponto aprovado",
      automatico
        ? `O ajuste de ${dataBr(diaISO)} foi aplicado: passaram 7 dias sem decisão do RH.`
        : `O RH aprovou o ajuste de ${dataBr(diaISO)}.`,
      href,
      `pedido-ajuste-${pedidoId}`,
    );
  }
  return { resultado };
}

/** O RH recusa o pedido com motivo. Nada muda no dia; o colaborador é avisado. */
export async function recusarPedidoAjuste(pedidoId: string, quem: Quem, motivo: string): Promise<void> {
  const pedido = await prisma.pedidoAjustePonto.findUnique({
    where: { id: pedidoId },
    select: { userId: true, dia: true, status: true },
  });
  if (!pedido) throw new ActionError("Pedido não encontrado.");
  const bloqueio = motivoParaNaoDecidirPedido(
    { status: pedido.status, userId: pedido.userId, donoEhRh: await ehDoRh(pedido.userId) },
    quem,
  );
  if (bloqueio) throw new ActionError(bloqueio);
  const r = await prisma.pedidoAjustePonto.updateMany({
    where: { id: pedidoId, status: "aguardando" },
    data: { status: "recusado", motivoRecusa: motivo, decididoPorId: quem.id, decididoEm: new Date() },
  });
  if (r.count !== 1) throw new ActionError(MOTIVO_PEDIDO_JA_DECIDIDO);
  const diaISO = isoDoDia(pedido.dia);
  await avisarSemFalhar(
    pedido.userId,
    "Ajuste de ponto recusado",
    `O RH recusou o ajuste de ${dataBr(diaISO)}: ${motivo}`,
    hrefDoEspelho(diaISO),
    `pedido-ajuste-${pedidoId}`,
  );
}

/** Job diário: aprova os pedidos aguardando há mais de 7 dias. Um pedido que falha não para os outros. */
export async function aprovarPedidosVencidos(
  agora: Date = new Date(),
): Promise<{ aprovados: number; desatualizados: number; falhas: number }> {
  const aguardando = await prisma.pedidoAjustePonto.findMany({
    where: { status: "aguardando" },
    select: { id: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const r = { aprovados: 0, desatualizados: 0, falhas: 0 };
  for (const p of aguardando) {
    if (!pedidoVencido(p.createdAt, agora)) continue;
    try {
      const { resultado } = await aprovarPedidoAjuste(p.id, "automatico");
      if (resultado === "aprovado") r.aprovados++;
      else r.desatualizados++;
    } catch (e) {
      // Outro caminho decidiu antes (corrida com o RH) ou o dia ficou inválido: segue para o próximo.
      r.falhas++;
      console.error("[ponto] aprovação automática do pedido falhou", p.id, e);
    }
  }
  return r;
}

export const TITULO_AVISO_AJUSTES = "Ajustes de ponto aguardando validação";

/**
 * Aviso diário a quem pode decidir os pedidos aguardando: o RH para pedidos de quem não é do RH, os
 * administradores para os de quem é; nunca o próprio dono. Uma notificação por pessoa e dia: quem
 * já recebeu o aviso hoje (dia de São Paulo) não recebe de novo, mesmo que o job rode outra vez.
 */
export async function avisarPedidosAguardando(agora: Date = new Date()): Promise<number> {
  const pedidos = await prisma.pedidoAjustePonto.findMany({
    where: { status: "aguardando" },
    select: { userId: true },
  });
  if (pedidos.length === 0) return 0;

  const rh = new Set(await idsDoRh());
  const admins = (
    await prisma.user.findMany({ where: { ativo: true, superUsuario: true }, select: { id: true } })
  ).map((u) => u.id);

  const contagem = new Map<string, number>();
  for (const p of pedidos) {
    const destinos = rh.has(p.userId) ? admins : [...rh];
    for (const d of destinos) {
      if (d === p.userId) continue;
      contagem.set(d, (contagem.get(d) ?? 0) + 1);
    }
  }

  const hojeISO = diaLocal(agora);
  const inicioDoDia = new Date(`${hojeISO}T00:00:00-03:00`);
  let enviados = 0;
  for (const [userId, n] of contagem) {
    const jaAvisado = await prisma.notificacao.count({
      where: { userId, titulo: TITULO_AVISO_AJUSTES, createdAt: { gte: inicioDoDia } },
    });
    if (jaAvisado > 0) continue;
    await avisarSemFalhar(
      userId,
      TITULO_AVISO_AJUSTES,
      n === 1 ? "1 ajuste de ponto aguardando a sua validação." : `${n} ajustes de ponto aguardando a sua validação.`,
      "/ponto/ajustes",
      `ajustes-ponto-${hojeISO}`,
    );
    enviados++;
  }
  return enviados;
}
