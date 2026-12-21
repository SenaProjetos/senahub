import "server-only";
import { prisma } from "@/lib/prisma";
import { horaLocal } from "@/modules/ponto/engine";
import { resumoSnapshot } from "@/modules/ponto/queries";
import { idsDoRh } from "@/modules/rh/gestores-rh";
import { diaMudou, diasParaAprovarSozinho, fotoDasBatidas, motivoParaNaoDecidirPedido } from "./regras";

export type StatusPedidoAjuste =
  | "aguardando"
  | "aprovado"
  | "aprovado_automatico"
  | "recusado"
  | "substituido"
  | "desatualizado";

export type PedidoAjusteLinha = {
  id: string;
  userId: string;
  nome: string;
  diaISO: string;
  justificativa: string;
  antes: string;
  depois: string;
  batidasAntes: string;
  batidasDepois: string;
  criadoEm: string;
  diasParaAprovarSozinho: number;
  desatualizado: boolean;
  status: StatusPedidoAjuste;
  motivoRecusa: string | null;
  decididoPor: string | null;
  decididoEm: string | null;
  bloqueio: string | null;
  hrefEspelho: string;
};

const ROTULO_TIPO: Record<string, string> = {
  entrada: "entrada",
  inicio_descanso: "início do descanso",
  fim_descanso: "fim do descanso",
  saida: "saída",
};

/** "08:07 entrada · 12:32 início do descanso · …" de uma foto/resumo gravado no pedido. */
function listaDeBatidas(snap: unknown): string {
  if (!Array.isArray(snap) || snap.length === 0) return "sem batidas";
  return snap
    .filter((x): x is { tipo: string; horario: string } => !!x && typeof x === "object" && "tipo" in x && "horario" in x)
    .map((b) => `${horaLocal(new Date(b.horario))} ${ROTULO_TIPO[b.tipo] ?? b.tipo}`)
    .join(" · ");
}

const DIAS_DECIDIDOS = 30;

/**
 * Fila da tela "Ajustes a validar". Aguardando: todos, mais antigos primeiro, com "desatualizado"
 * calculado ao vivo e o motivo de quem vê não poder decidir. Decididos: últimos 30 dias.
 */
export async function filaDeAjustes(
  quem: { id: string; superUsuario: boolean },
  filtro: "aguardando" | "decididos",
  agora: Date = new Date(),
): Promise<PedidoAjusteLinha[]> {
  const pedidos = await prisma.pedidoAjustePonto.findMany({
    where:
      filtro === "aguardando"
        ? { status: "aguardando" }
        : {
            status: { notIn: ["aguardando", "substituido"] },
            decididoEm: { gte: new Date(agora.getTime() - DIAS_DECIDIDOS * 24 * 60 * 60 * 1000) },
          },
    orderBy: filtro === "aguardando" ? { createdAt: "asc" } : { decididoEm: "desc" },
    take: 500,
    select: {
      id: true,
      userId: true,
      dia: true,
      justificativa: true,
      fotoAntes: true,
      resumoDepois: true,
      createdAt: true,
      status: true,
      motivoRecusa: true,
      decididoEm: true,
      user: { select: { name: true } },
      decididoPor: { select: { name: true } },
    },
  });
  if (pedidos.length === 0) return [];

  const rh = new Set(await idsDoRh());
  // Batidas atuais dos dias aguardando, para o "desatualizado" ao vivo.
  const atuaisPorChave = new Map<string, ReturnType<typeof fotoDasBatidas>>();
  if (filtro === "aguardando") {
    const batidas = await prisma.batida.findMany({
      where: { OR: pedidos.map((p) => ({ userId: p.userId, dia: p.dia })) },
      select: { userId: true, dia: true, tipo: true, horario: true, projetoId: true, tipoAlocacao: true },
    });
    const grupos = new Map<string, typeof batidas>();
    for (const b of batidas) {
      const k = `${b.userId}|${b.dia.toISOString().slice(0, 10)}`;
      grupos.set(k, [...(grupos.get(k) ?? []), b]);
    }
    for (const [k, l] of grupos) atuaisPorChave.set(k, fotoDasBatidas(l));
  }

  return pedidos.map((p) => {
    const diaISO = p.dia.toISOString().slice(0, 10);
    const [ano, mes] = diaISO.split("-").map(Number);
    const status = p.status as StatusPedidoAjuste;
    return {
      id: p.id,
      userId: p.userId,
      nome: p.user.name,
      diaISO,
      justificativa: p.justificativa,
      antes: resumoSnapshot(p.fotoAntes),
      depois: resumoSnapshot(p.resumoDepois),
      batidasAntes: listaDeBatidas(p.fotoAntes),
      batidasDepois: listaDeBatidas(p.resumoDepois),
      criadoEm: p.createdAt.toISOString(),
      diasParaAprovarSozinho: diasParaAprovarSozinho(p.createdAt, agora),
      desatualizado:
        status === "aguardando" && diaMudou(p.fotoAntes, atuaisPorChave.get(`${p.userId}|${diaISO}`) ?? []),
      status,
      motivoRecusa: p.motivoRecusa,
      decididoPor: p.decididoPor?.name ?? null,
      decididoEm: p.decididoEm?.toISOString() ?? null,
      bloqueio:
        status === "aguardando"
          ? motivoParaNaoDecidirPedido({ status, userId: p.userId, donoEhRh: rh.has(p.userId) }, quem)
          : null,
      hrefEspelho: `/ponto/espelho?u=${p.userId}&a=${ano}&m=${mes}`,
    };
  });
}

export type PedidoDoDia = {
  status: StatusPedidoAjuste;
  justificativa: string;
  depois: string;
  criadoEm: string;
  motivoRecusa: string | null;
};

/**
 * Pedido a mostrar em cada dia do espelho: o aguardando, ou o mais recente recusado/desatualizado
 * decidido nos últimos 30 dias (o aprovado já aparece como ajuste aplicado).
 */
export async function pedidosDoMes(userId: string, ano: number, mes: number, agora: Date = new Date()): Promise<Map<string, PedidoDoDia>> {
  const pedidos = await prisma.pedidoAjustePonto.findMany({
    where: {
      userId,
      dia: { gte: new Date(Date.UTC(ano, mes - 1, 1)), lt: new Date(Date.UTC(ano, mes, 1)) },
      OR: [
        { status: "aguardando" },
        {
          status: { in: ["recusado", "desatualizado"] },
          decididoEm: { gte: new Date(agora.getTime() - DIAS_DECIDIDOS * 24 * 60 * 60 * 1000) },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: { dia: true, status: true, justificativa: true, resumoDepois: true, createdAt: true, motivoRecusa: true },
  });
  const porDia = new Map<string, PedidoDoDia>();
  for (const p of pedidos) {
    const k = p.dia.toISOString().slice(0, 10);
    const atual = porDia.get(k);
    // O aguardando vence; entre decididos, o mais recente (vêm em ordem de criação).
    if (atual?.status === "aguardando") continue;
    porDia.set(k, {
      status: p.status as StatusPedidoAjuste,
      justificativa: p.justificativa,
      depois: resumoSnapshot(p.resumoDepois),
      criadoEm: p.createdAt.toISOString(),
      motivoRecusa: p.motivoRecusa,
    });
  }
  return porDia;
}

/** Quantos pedidos aguardam (para o selo da aba). */
export async function contarPedidosAguardando(): Promise<number> {
  return prisma.pedidoAjustePonto.count({ where: { status: "aguardando" } });
}
