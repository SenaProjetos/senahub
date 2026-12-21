/**
 * Smoke do ajuste do próprio ponto com validação do RH (spec
 * `docs/superpowers/specs/2026-12-21-ponto-ajuste-validacao-rh-design.md`) contra o banco de dev.
 *
 * Verifica: o pedido não muda o dia; novo pedido substitui o aguardando; aprovar aplica; dois
 * aprovadores ao mesmo tempo = um aplica; dia corrigido pelo RH depois do pedido → desatualizado
 * (manual e automático), sem apagar a correção; 7 dias (8 aprova, 6 fica); mês fechado no banco de
 * horas é recalculado; quem decide (próprio, de quem é do RH); recusar; aviso uma vez por dia, sem o
 * dono. Cria pessoas throwaway e apaga tudo no final.
 *
 * Uso: npm run smoke:ajuste-ponto-rh
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { editarDia, type ItemEdicaoBatida } from "../src/modules/ponto/service";
import {
  aprovarPedidoAjuste,
  aprovarPedidosVencidos,
  avisarPedidosAguardando,
  pedirAjusteProprio,
  recusarPedidoAjuste,
  TITULO_AVISO_AJUSTES,
} from "../src/modules/ponto/pedido-ajuste/service";
import { MOTIVO_JORNADA_ABERTA, MOTIVO_PEDIDO_DE_RH, MOTIVO_PEDIDO_JA_DECIDIDO, MOTIVO_PEDIDO_PROPRIO } from "../src/modules/ponto/pedido-ajuste/regras";

const tag = `SMKAJP_${Date.now()}`;
let ok = true;
const check = (nome: string, cond: boolean, extra?: unknown) => {
  console.log(`${cond ? "[OK]" : "[FALHA]"} ${nome}${!cond && extra !== undefined ? ` → ${JSON.stringify(extra)}` : ""}`);
  if (!cond) ok = false;
};

const DIA = "2026-12-15";
const DIA2 = "2026-12-16";
const DIA3 = "2026-12-17";
const DIA_NOV = "2026-11-17";

const ITENS: ItemEdicaoBatida[] = [
  { tipo: "entrada", hora: "08:00", projetoId: null },
  { tipo: "inicio_descanso", hora: "12:00" },
  { tipo: "fim_descanso", hora: "13:00", projetoId: null },
  { tipo: "saida", hora: "17:00" },
];
const ITENS_B: ItemEdicaoBatida[] = [
  { tipo: "entrada", hora: "08:30", projetoId: null },
  { tipo: "saida", hora: "17:30" },
];

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const em = (iso: string, hora: string) => new Date(`${iso}T${hora}:00-03:00`);

async function batidasOriginais(userId: string, iso: string) {
  // Esqueceu de voltar do almoço: entrada, saída para o almoço e saída no fim do dia.
  for (const [tipo, hora] of [
    ["entrada", "08:00"],
    ["inicio_descanso", "12:00"],
    ["saida", "17:00"],
  ] as const) {
    await prisma.batida.create({ data: { userId, dia: d(iso), tipo, horario: em(iso, hora) } });
  }
}

const horarios = async (userId: string, iso: string) =>
  (await prisma.batida.findMany({ where: { userId, dia: d(iso) }, orderBy: { horario: "asc" } })).map(
    (b) => `${b.tipo}@${b.horario.toISOString()}`,
  );

async function erroDe(p: Promise<unknown>): Promise<string | null> {
  try {
    await p;
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function main() {
  const mk = (n: string) =>
    prisma.user.create({
      data: { name: `${tag}-${n}`, email: `${tag}-${n}@t.local`, tipo: "interno", contratacao: "clt", emailVerified: false },
    });
  const colab = await mk("colab");
  const rh = await mk("rh");
  const rh2 = await mk("rh2");
  const colabRh = await mk("colabrh");
  for (const u of [rh, rh2, colabRh]) {
    await prisma.permissaoUsuario.create({
      data: { userId: u.id, recurso: "rh", acao: "gerir", permitido: true, motivo: tag },
    });
  }
  const ids = [colab.id, rh.id, rh2.id, colabRh.id];
  const quemRh = { id: rh.id, superUsuario: false };
  const quemRh2 = { id: rh2.id, superUsuario: false };

  try {
    // 1. Pedido não muda o dia.
    await batidasOriginais(colab.id, DIA);
    const antes = await horarios(colab.id, DIA);
    const sessoesAntes = await prisma.sessaoTrabalho.count({ where: { userId: colab.id } });
    const p1 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    check("pedido: batidas intactas", JSON.stringify(await horarios(colab.id, DIA)) === JSON.stringify(antes));
    check("pedido: sessões intactas", (await prisma.sessaoTrabalho.count({ where: { userId: colab.id } })) === sessoesAntes);
    check("pedido: nenhum AjustePonto", (await prisma.ajustePonto.count({ where: { userId: colab.id } })) === 0);

    // 2. Substituição.
    const p2 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA, itens: ITENS_B, justificativa: "Corrigindo o pedido" });
    const st1 = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p1.pedidoId } });
    check("substituição: primeiro substituido", st1.status === "substituido", st1.status);
    check(
      "substituição: um só aguardando",
      (await prisma.pedidoAjustePonto.count({ where: { userId: colab.id, dia: d(DIA), status: "aguardando" } })) === 1,
    );

    // 8. Quem decide: o próprio não decide.
    check(
      "quem decide: próprio recusa",
      (await erroDe(aprovarPedidoAjuste(p2.pedidoId, { id: colab.id, superUsuario: false }))) === MOTIVO_PEDIDO_PROPRIO,
    );

    // 10. Aviso (com p2 aguardando): duas rodadas = um aviso ao RH, nenhum ao dono.
    await avisarPedidosAguardando();
    await avisarPedidosAguardando();
    const avisosRh = await prisma.notificacao.count({ where: { userId: rh.id, titulo: TITULO_AVISO_AJUSTES } });
    const avisosDono = await prisma.notificacao.count({ where: { userId: colab.id, titulo: TITULO_AVISO_AJUSTES } });
    check("aviso: um por pessoa e dia", avisosRh === 1, avisosRh);
    check("aviso: dono não recebe", avisosDono === 0, avisosDono);

    // 4. Corrida: dois aprovadores ao mesmo tempo → um aplica.
    const [a, b] = await Promise.allSettled([aprovarPedidoAjuste(p2.pedidoId, quemRh), aprovarPedidoAjuste(p2.pedidoId, quemRh2)]);
    const ok1 = [a, b].filter((r) => r.status === "fulfilled").length;
    const erro = [a, b].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    check("corrida: um aplica", ok1 === 1, { a: a.status, b: b.status });
    check("corrida: outro recebe 'já decidido'", erro?.reason?.message === MOTIVO_PEDIDO_JA_DECIDIDO, erro?.reason?.message);
    check("corrida: um só AjustePonto", (await prisma.ajustePonto.count({ where: { userId: colab.id, dia: d(DIA) } })) === 1);

    // 3. Aprovar aplica.
    const p2d = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p2.pedidoId } });
    const depois = await horarios(colab.id, DIA);
    check("aprovar: status aprovado com ajusteId", p2d.status === "aprovado" && !!p2d.ajusteId && !!p2d.decididoPorId, p2d.status);
    check(
      "aprovar: batidas = pedido",
      JSON.stringify(depois) ===
        JSON.stringify([`entrada@${em(DIA, "08:30").toISOString()}`, `saida@${em(DIA, "17:30").toISOString()}`]),
      depois,
    );
    const aj = await prisma.ajustePonto.findFirst({ where: { userId: colab.id, dia: d(DIA) } });
    check("aprovar: AjustePonto próprio", aj?.proprio === true && aj.editorId === colab.id);

    // 5. Desatualizado (manual): pedido, RH corrige o dia, aprovar não aplica.
    await batidasOriginais(colab.id, DIA2);
    const p3 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA2, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    await editarDia({ userId: colab.id, editorId: rh.id, diaISO: DIA2, itens: ITENS_B, justificativa: "Correção do RH", proprio: false });
    const doRh = await horarios(colab.id, DIA2);
    const r3 = await aprovarPedidoAjuste(p3.pedidoId, quemRh);
    check("desatualizado (manual): resultado", r3.resultado === "desatualizado", r3);
    check("desatualizado (manual): correção do RH mantida", JSON.stringify(await horarios(colab.id, DIA2)) === JSON.stringify(doRh));
    check(
      "desatualizado (manual): status gravado",
      (await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p3.pedidoId } })).status === "desatualizado",
    );

    // 5b + 6. Automático: desatualizado e 7 dias (8 aprova, 6 fica).
    await batidasOriginais(colab.id, DIA3);
    const p4 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA3, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    const oitoDias = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    await prisma.pedidoAjustePonto.update({ where: { id: p4.pedidoId }, data: { createdAt: oitoDias } });
    await batidasOriginais(colabRh.id, DIA3);
    const p5 = await pedirAjusteProprio({ userId: colabRh.id, diaISO: DIA3, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    await prisma.pedidoAjustePonto.update({ where: { id: p5.pedidoId }, data: { createdAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) } });

    // Dia mudado em outro pedido vencido (DIA2 do colabRh).
    await batidasOriginais(colabRh.id, DIA2);
    const p6 = await pedirAjusteProprio({ userId: colabRh.id, diaISO: DIA2, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    await prisma.pedidoAjustePonto.update({ where: { id: p6.pedidoId }, data: { createdAt: oitoDias } });
    await editarDia({ userId: colabRh.id, editorId: rh.id, diaISO: DIA2, itens: ITENS_B, justificativa: "Correção do RH", proprio: false });

    // Pedido vencido cujos itens não valem mais (sequência quebrada): o job encerra como não aplicado.
    const DIA4 = "2026-12-18";
    await batidasOriginais(colab.id, DIA4);
    const p8 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA4, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    await prisma.pedidoAjustePonto.update({
      where: { id: p8.pedidoId },
      data: { createdAt: oitoDias, itens: [{ tipo: "saida", hora: "17:00" }, { tipo: "entrada", hora: "08:00" }, { tipo: "saida", hora: "18:00" }] },
    });

    await aprovarPedidosVencidos();
    const s8 = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p8.pedidoId } });
    check("job: pedido inválido não fica aguardando para sempre", s8.status === "desatualizado", s8.status);
    const s4 = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p4.pedidoId } });
    const s5 = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p5.pedidoId } });
    const s6 = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p6.pedidoId } });
    check("7 dias: 8 dias aprova sozinho", s4.status === "aprovado_automatico" && s4.decididoPorId === null && !!s4.ajusteId, s4.status);
    check(
      "7 dias: aprovação automática auditada",
      (await prisma.auditLog.count({ where: { acao: "aprovar-ajuste-ponto-automatico", entidadeId: p4.pedidoId } })) === 1,
    );
    check("7 dias: 6 dias fica aguardando", s5.status === "aguardando", s5.status);
    check("desatualizado (automático): não aplica", s6.status === "desatualizado", s6.status);

    // 8b. Pedido de quem é do RH: outro do RH não decide.
    check("quem decide: de RH só admin", (await erroDe(aprovarPedidoAjuste(p5.pedidoId, quemRh))) === MOTIVO_PEDIDO_DE_RH);

    // 9. Recusar.
    const antesRecusa = await horarios(colabRh.id, DIA3);
    await recusarPedidoAjuste(p5.pedidoId, { id: rh.id, superUsuario: true }, "Câmeras mostram outro horário");
    const s5r = await prisma.pedidoAjustePonto.findUniqueOrThrow({ where: { id: p5.pedidoId } });
    check("recusar: status e motivo", s5r.status === "recusado" && s5r.motivoRecusa === "Câmeras mostram outro horário");
    check("recusar: batidas intactas", JSON.stringify(await horarios(colabRh.id, DIA3)) === JSON.stringify(antesRecusa));
    check(
      "recusar: segunda decisão recusa",
      (await erroDe(recusarPedidoAjuste(p5.pedidoId, { id: rh.id, superUsuario: true }, "de novo"))) === MOTIVO_PEDIDO_JA_DECIDIDO,
    );

    // Dia de hoje com a jornada aberta: o pedido viraria desatualizado na próxima batida.
    const hoje = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    await prisma.batida.create({ data: { userId: colabRh.id, dia: d(hoje), tipo: "entrada", horario: new Date(Date.now() - 60 * 60 * 1000) } });
    check(
      "hoje: jornada aberta recusa o pedido",
      (await erroDe(
        pedirAjusteProprio({ userId: colabRh.id, diaISO: hoje, itens: [{ tipo: "entrada", hora: "00:01", projetoId: null }], justificativa: "Esqueci de bater" }),
      )) === MOTIVO_JORNADA_ABERTA,
    );

    // 7. Mês fechado: pedido antes do fechamento, aprovado depois → banco recalculado.
    await batidasOriginais(colab.id, DIA_NOV);
    const p7 = await pedirAjusteProprio({ userId: colab.id, diaISO: DIA_NOV, itens: ITENS, justificativa: "Esqueci de voltar do almoço" });
    await prisma.bancoHorasMensal.create({
      data: { userId: colab.id, ano: 2026, mes: 11, saldoMinutos: 99999, acumuladoMinutos: 99999, fechadoEm: new Date("2026-12-01T05:00:00Z") },
    });
    check(
      "mês fechado: pedir de novo recusa",
      (await erroDe(pedirAjusteProprio({ userId: colab.id, diaISO: DIA_NOV, itens: ITENS, justificativa: "outro pedido" }))) ===
        "Mês já fechado no banco de horas — não pode ser editado.",
    );
    const r7 = await aprovarPedidoAjuste(p7.pedidoId, quemRh);
    const banco = await prisma.bancoHorasMensal.findUniqueOrThrow({ where: { userId_ano_mes: { userId: colab.id, ano: 2026, mes: 11 } } });
    check("mês fechado: aprovado", r7.resultado === "aprovado", r7);
    check("mês fechado: banco recalculado", banco.saldoMinutos !== 99999, banco.saldoMinutos);
  } finally {
    const pedidosIds = (await prisma.pedidoAjustePonto.findMany({ where: { userId: { in: ids } }, select: { id: true } })).map((x) => x.id);
    await prisma.auditLog.deleteMany({ where: { entidade: "PedidoAjustePonto", entidadeId: { in: pedidosIds } } });
    await prisma.pedidoAjustePonto.deleteMany({ where: { userId: { in: ids } } });
    await prisma.ajustePonto.deleteMany({ where: { OR: [{ userId: { in: ids } }, { editorId: { in: ids } }] } });
    await prisma.batida.deleteMany({ where: { userId: { in: ids } } });
    await prisma.sessaoTrabalho.deleteMany({ where: { userId: { in: ids } } });
    await prisma.bancoHorasMensal.deleteMany({ where: { userId: { in: ids } } });
    await prisma.notificacao.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
  console.log(ok ? "\nSmoke OK." : "\nSmoke com FALHAS.");
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
