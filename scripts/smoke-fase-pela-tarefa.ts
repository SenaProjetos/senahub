/**
 * Smoke da fase que começa pela tarefa (`src/modules/projetos/fase-pela-tarefa*.ts`, pedido do dono 2026-12-09) contra o
 * banco de dev: card da EAP movido para Em andamento inicia a fase DA LINHA (herdada do agrupamento) e a disciplina vai a
 * Em andamento; A fazer e Cancelada não iniciam; Concluído direto inicia; segunda vez não grava; fase já entregue não
 * volta; card manual só decide com uma fase; card arquivado não conta; hora no ponto inicia; dois ao mesmo tempo = uma
 * escrita; quem não responde pela disciplina não inicia; disciplina no fluxo de pastas não muda. Limpa o que criou.
 *
 * Uso: npm run smoke:fase-pela-tarefa
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import type { StatusDisciplina } from "../src/generated/prisma/client";
import { iniciarFasePelaTarefa, iniciarFaseSeCardComecou } from "../src/modules/projetos/fase-pela-tarefa-service";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

const tag = `smoke-fase-tarefa-${Date.now()}`;

async function main() {
  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true, ativo: true, superUsuario: true, perfilId: true } });
  if (!admin) throw new Error("Sem usuário admin no banco de dev — rode npm run db:seed.");
  const fasesCat = await prisma.pranchaCatalogo.findMany({
    where: { categoria: "fase", projetoId: null, ativo: true },
    orderBy: [{ ordem: "asc" }, { nome: "asc" }],
    take: 2,
    select: { id: true, sigla: true },
  });
  if (fasesCat.length < 2) throw new Error("O catálogo de fases do dev tem menos de 2 fases ativas.");
  const [faseA, faseB] = fasesCat;
  const colunas = await prisma.tarefaStatus.findMany({ where: { ativo: true }, orderBy: { ordem: "asc" }, select: { id: true, nome: true, concluido: true } });
  const aFazer = colunas[0];
  const andamento = colunas.find((c) => !c.concluido && c.id !== aFazer.id && !/^cancel/i.test(c.nome));
  const concluido = colunas.find((c) => c.concluido);
  const cancelada = colunas.find((c) => /^cancel/i.test(c.nome));
  if (!aFazer || !andamento || !concluido || !cancelada) throw new Error("Colunas de tarefa do seed ausentes — rode npm run db:seed.");

  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const projeto = await prisma.projeto.create({
    data: {
      codigo: `${Date.now()}`.slice(-6),
      ano: new Date().getFullYear(),
      sequencial: Number(`${Date.now()}`.slice(-5)),
      nome: `${tag}-projeto`,
      clienteId: cliente.id,
    },
  });
  const hoje = new Date(Date.UTC(2026, 11, 7));

  async function disciplina(nome: string, fases: StatusDisciplina[]) {
    const d = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: nome, valor: 1000 } });
    const ids: string[] = [];
    for (const [i, status] of fases.entries()) {
      const f = await prisma.disciplinaEtapa.create({
        data: { disciplinaId: d.id, etapaId: fasesCat[i].id, percentual: 100 / fases.length, ordem: i, status },
      });
      ids.push(f.id);
    }
    return { id: d.id, fases: ids };
  }
  /** Fase (agrupamento, só a fase) › linha atv (só a disciplina): a fase da linha é HERDADA. */
  async function linhaNaFase(disciplinaId: string, etapaId: string) {
    // dicionario-ok: smoke, linha de ensaio apagada no fim
    const grupo = await prisma.eapTarefa.create({
      data: { projetoId: projeto.id, nome: `${tag}-fase`, tipoEap: "fas", etapaId, inicioPrevisto: hoje, fimPrevisto: hoje },
    });
    // dicionario-ok: smoke, linha de ensaio apagada no fim
    return prisma.eapTarefa.create({
      data: { projetoId: projeto.id, parentId: grupo.id, nome: `${tag}-atv`, tipoEap: "atv", disciplinaId, inicioPrevisto: hoje, fimPrevisto: hoje },
    });
  }
  const card = (p: { disciplinaId: string; eapTarefaId?: string; arquivada?: boolean }) =>
    prisma.tarefa.create({
      data: {
        titulo: `${tag}-card`,
        statusId: aFazer.id,
        projetoId: projeto.id,
        disciplinaId: p.disciplinaId,
        criadorId: admin.id,
        eapTarefaId: p.eapTarefaId ?? null,
        arquivada: p.arquivada ?? false,
      },
    });
  const faseDe = async (id: string) => (await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;
  const discDe = async (id: string) => (await prisma.disciplina.findUniqueOrThrow({ where: { id }, select: { status: true } })).status;

  // ── A. Card da EAP: a fase é a da linha (herdada), não a outra da disciplina ───────────────────────────
  const A = await disciplina("A", ["aguardando", "aguardando"]);
  const lA = await linhaNaFase(A.id, faseB.id);
  const cA = await card({ disciplinaId: A.id, eapTarefaId: lA.id });
  check("A fazer não inicia", (await iniciarFaseSeCardComecou(cA.id, aFazer, admin)) === null && (await faseDe(A.fases[1])) === "aguardando");
  check("Cancelada não inicia", (await iniciarFaseSeCardComecou(cA.id, cancelada, admin)) === null && (await faseDe(A.fases[1])) === "aguardando");
  const rA = await iniciarFaseSeCardComecou(cA.id, andamento, admin);
  check("Em andamento inicia a fase da linha", rA?.projetoId === projeto.id && (await faseDe(A.fases[1])) === "em_andamento");
  check(`a outra fase (${faseA.sigla}) segue aguardando`, (await faseDe(A.fases[0])) === "aguardando");
  check("disciplina vai a Em andamento", (await discDe(A.id)) === "em_andamento");
  check("segunda vez não grava", (await iniciarFaseSeCardComecou(cA.id, andamento, admin)) === null);
  const auditA = await prisma.auditLog.count({ where: { acao: "fase-iniciada-pela-tarefa", entidadeId: A.fases[1] } });
  check("um AuditLog da fase", auditA === 1, auditA);

  // ── B. Concluído direto inicia; fase já entregue não volta ───────────────────────────────────────────
  const B = await disciplina("B", ["aguardando"]);
  const cB = await card({ disciplinaId: B.id, eapTarefaId: (await linhaNaFase(B.id, faseA.id)).id });
  await iniciarFaseSeCardComecou(cB.id, concluido, admin);
  check("Concluído direto inicia", (await faseDe(B.fases[0])) === "em_andamento");
  const E = await disciplina("E", ["entregue"]);
  const cE = await card({ disciplinaId: E.id, eapTarefaId: (await linhaNaFase(E.id, faseA.id)).id });
  check("fase entregue não volta", (await iniciarFaseSeCardComecou(cE.id, andamento, admin)) === null && (await faseDe(E.fases[0])) === "entregue");

  // ── C. Card manual: só com uma fase ───────────────────────────────────────────────────────────────────
  const C1 = await disciplina("C1", ["aguardando"]);
  await iniciarFaseSeCardComecou((await card({ disciplinaId: C1.id })).id, andamento, admin);
  check("card manual, disciplina com uma fase: inicia", (await faseDe(C1.fases[0])) === "em_andamento");
  const C2 = await disciplina("C2", ["aguardando", "aguardando"]);
  const r2 = await iniciarFaseSeCardComecou((await card({ disciplinaId: C2.id })).id, andamento, admin);
  check("card manual, disciplina com duas fases: não adivinha", r2 === null && (await discDe(C2.id)) === "aguardando");
  const C3 = await disciplina("C3", ["aguardando"]);
  await iniciarFaseSeCardComecou((await card({ disciplinaId: C3.id, arquivada: true })).id, andamento, admin);
  check("card arquivado não inicia", (await faseDe(C3.fases[0])) === "aguardando");

  // ── D. Ponto ─────────────────────────────────────────────────────────────────────────────────────────
  const D = await disciplina("D", ["aguardando"]);
  const cD = await card({ disciplinaId: D.id, eapTarefaId: (await linhaNaFase(D.id, faseA.id)).id });
  await iniciarFasePelaTarefa(cD.id, admin.id, "ponto");
  check("hora no ponto inicia", (await faseDe(D.fases[0])) === "em_andamento" && (await discDe(D.id)) === "em_andamento");

  // ── E. Quem move: sem responder pela disciplina nem atuar em disciplina alheia, não inicia ─────────────
  const estranho = await prisma.user.create({
    data: { name: `${tag}-estranho`, email: `${tag}-estranho@teste.local`, tipo: "interno", emailVerified: false },
    select: { id: true, ativo: true, superUsuario: true, perfilId: true },
  });
  const P = await disciplina("P", ["aguardando"]);
  const cP = await card({ disciplinaId: P.id, eapTarefaId: (await linhaNaFase(P.id, faseA.id)).id });
  check("quem não responde pela disciplina não inicia", (await iniciarFaseSeCardComecou(cP.id, andamento, estranho)) === null && (await faseDe(P.fases[0])) === "aguardando");
  await prisma.tarefaResponsavel.create({ data: { tarefaId: cP.id, userId: estranho.id } });
  check("responsável do card inicia", (await iniciarFaseSeCardComecou(cP.id, andamento, estranho)) !== null && (await faseDe(P.fases[0])) === "em_andamento");
  const P2 = await disciplina("P2", ["aguardando"]);
  await prisma.disciplinaResponsavel.create({ data: { disciplinaId: P2.id, userId: estranho.id } });
  const cP2 = await card({ disciplinaId: P2.id, eapTarefaId: (await linhaNaFase(P2.id, faseA.id)).id });
  check("responsável da disciplina inicia", (await iniciarFaseSeCardComecou(cP2.id, andamento, estranho)) !== null);

  // ── F. Fluxo de pastas: o status não vem das fases, nada muda ───────────────────────────────────────
  const Q = await disciplina("Q", ["aguardando"]);
  await prisma.pastaProjeto.create({ data: { disciplinaId: Q.id, nome: "Aprovação", caminho: `${tag}/aprovacao`, origem: "template" } });
  const cQ = await card({ disciplinaId: Q.id, eapTarefaId: (await linhaNaFase(Q.id, faseA.id)).id });
  check("disciplina no fluxo de pastas não muda", (await iniciarFaseSeCardComecou(cQ.id, andamento, admin)) === null && (await faseDe(Q.fases[0])) === "aguardando");

  // ── G. Corrida: dois ao mesmo tempo, uma escrita ────────────────────────────────────────────────────
  let corridasOk = 0;
  for (let i = 0; i < 5; i++) {
    const G = await disciplina(`G${i}`, ["aguardando"]);
    const cG = await card({ disciplinaId: G.id, eapTarefaId: (await linhaNaFase(G.id, faseA.id)).id });
    const rs = await Promise.all([iniciarFaseSeCardComecou(cG.id, andamento, admin), iniciarFasePelaTarefa(cG.id, admin.id, "ponto")]);
    const audit = await prisma.auditLog.count({ where: { acao: "fase-iniciada-pela-tarefa", entidadeId: G.fases[0] } });
    if (rs.filter(Boolean).length === 1 && audit === 1 && (await faseDe(G.fases[0])) === "em_andamento") corridasOk++;
  }
  check("corrida: 5 de 5 com uma escrita só", corridasOk === 5, corridasOk);

  // Limpeza
  const discIds = (await prisma.disciplina.findMany({ where: { projetoId: projeto.id }, select: { id: true } })).map((d) => d.id);
  const faseIds = (await prisma.disciplinaEtapa.findMany({ where: { disciplinaId: { in: discIds } }, select: { id: true } })).map((f) => f.id);
  await prisma.auditLog.deleteMany({ where: { OR: [{ entidadeId: { in: faseIds } }, { entidadeId: { in: discIds } }] } });
  await prisma.tarefa.deleteMany({ where: { projetoId: projeto.id } });
  await prisma.eapTarefa.deleteMany({ where: { projetoId: projeto.id, parentId: { not: null } } });
  await prisma.eapTarefa.deleteMany({ where: { projetoId: projeto.id } });
  await prisma.disciplinaEtapa.deleteMany({ where: { disciplinaId: { in: discIds } } });
  await prisma.pastaProjeto.deleteMany({ where: { disciplinaId: { in: discIds } } });
  await prisma.disciplinaResponsavel.deleteMany({ where: { disciplinaId: { in: discIds } } });
  await prisma.disciplina.deleteMany({ where: { id: { in: discIds } } });
  await prisma.projeto.delete({ where: { id: projeto.id } });
  await prisma.cliente.delete({ where: { id: cliente.id } });
  await prisma.user.delete({ where: { id: estranho.id } });

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());
