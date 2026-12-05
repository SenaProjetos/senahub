/**
 * Smoke dos relatórios de horas por tarefa (spec 2026-12-04, §9) contra o banco de dev. Monta o ensaio do anexo A do
 * plano (números calculados À MÃO, nunca pelo motor), confere pela leitura real (`relatorioDaTela`) e apaga tudo.
 *
 *   1. Números do anexo A com o sócio (horas, custo real × estimado, fases, projetos, pessoas, P4–P13, concluídas BL-00 ×
 *      atual, em andamento, Ranking).
 *   2. Visibilidade: projetista (Caio) não recebe ninguém além dele nem custo; quem não está nos projetos vê zero.
 *   3. Visão compartilhada pelo sócio e aberta pelo Caio dá os números do Caio.
 *   4. Excel = tela.
 *   5. Tempo de 12 meses da empresa inteira (meta ≤ 1 s, spec §8).
 *
 * Ano do ensaio: 2031 (longe dos meses reais). Out/2031 fechado no rateio; nov/2031 aberto — aborta se nov/2031 estiver
 * fechado no banco. Uso: npm run smoke:relatorios-horas
 */
import "dotenv/config";
import ExcelJS from "exceljs";
import type { SessionUser } from "../src/lib/session";
import { diaDeSaoPaulo } from "../src/lib/data";
import { prisma } from "../src/lib/prisma";
import { planilhaDoRelatorio } from "../src/modules/planejamento/relatorios/excel";
import { faixaDaArea } from "../src/modules/planejamento/relatorios/faixas-area";
import { lerFaixasArea } from "../src/modules/planejamento/relatorios/faixas-service";
import type { LinhaComparacao } from "../src/modules/planejamento/relatorios/motor-concluidas";
import type { LinhaHoras } from "../src/modules/planejamento/relatorios/motor-horas";
import { lerParametros } from "../src/modules/planejamento/relatorios/parametros";
import { planilhaDosDados } from "../src/modules/planejamento/relatorios/planilha";
import { alcanceDe, relatorioDaTela } from "../src/modules/planejamento/relatorios/queries";
import { criarVisao } from "../src/modules/planejamento/relatorios/visoes/service";
import { visoesDoUsuario } from "../src/modules/planejamento/relatorios/visoes/queries";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}
const perto = (a: number | null | undefined, b: number, eps = 1e-3) => a !== null && a !== undefined && Math.abs(a - b) < eps;
const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const ts = Date.now();
const tag = `smoke-rel-${ts}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const ID_GEN = "dicionario-gen";
const HOJE_PARAMS = "2031-12-15";
const PERIODO = { de: "2031-10-01", ate: "2031-11-30" };

function viewer(u: { id: string; name: string; email: string }, extra: Partial<SessionUser> = {}): SessionUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    ativo: true,
    mustChangePassword: false,
    ehSocio: false,
    perfilId: null,
    perfilChave: null,
    escopoGlobalPerfil: false,
    gereTodasTarefas: false,
    gereRh: false,
    superUsuario: false,
    setor: null,
    tipo: "interno",
    contratacao: null,
    jaTeveVinculo: false,
    ...extra,
  } as SessionUser;
}

async function main() {
  // ── Pré-condições do banco ────────────────────────────────────────────────────────────────────────────────────────
  if (await prisma.fechamentoRateio.findUnique({ where: { ano_mes: { ano: 2031, mes: 11 } } })) {
    throw new Error("O rateio de nov/2031 está fechado neste banco; o ensaio precisa dele aberto. Reabra o mês ou use outro banco.");
  }
  const [M, D, R] = await Promise.all(["EST·MOD·SUP", "EST·DOC·SUP", "EST·REV·GER"].map((codigo) => prisma.tarefaDicionario.findUnique({ where: { codigo } })));
  if (!M || !D || !R || !(await prisma.tarefaDicionario.findUnique({ where: { id: ID_GEN } }))) {
    throw new Error("Faltam itens do dicionário (EST·MOD·SUP, EST·DOC·SUP, EST·REV·GER, GEN). Rode `npm run dicionario:carregar -- --gravar`.");
  }
  if (!M.disciplinaCatalogoId) throw new Error("EST·MOD·SUP sem disciplina do catálogo.");
  const estId = M.disciplinaCatalogoId;
  const bs = await prisma.pranchaCatalogo.findFirst({ where: { categoria: "fase", sigla: "BS", projetoId: null } });
  const ex = await prisma.pranchaCatalogo.findFirst({ where: { categoria: "fase", sigla: "EX", projetoId: null } });
  if (!bs || !ex) throw new Error("Faltam as fases BS e EX no catálogo geral. Rode `npm run db:seed`.");
  const statusCard = await prisma.tarefaStatus.findFirst({ where: { ativo: true }, orderBy: { ordem: "asc" } });
  if (!statusCard) throw new Error("Nenhum status de tarefa ativo.");
  const outubroExistia = !!(await prisma.fechamentoRateio.findUnique({ where: { ano_mes: { ano: 2031, mes: 10 } } }));

  // ── Ensaio ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  const mk = (n: string) => prisma.user.create({ data: { name: `${tag}-${n}`, email: `${tag}-${n}@t.local`, tipo: "interno", emailVerified: false } });
  const ana = await mk("ana");
  const beto = await mk("beto");
  const caio = await mk("caio");
  const socio = await mk("socio");
  const dani = await mk("dani");
  const ids = [ana.id, beto.id, caio.id, socio.id, dani.id];
  const c1 = await prisma.cliente.create({ data: { nome: `${tag}-C1` } });
  const c2 = await prisma.cliente.create({ data: { nome: `${tag}-C2` } });
  const res = await prisma.tipoEmpreendimento.create({ data: { nome: `${tag}-Residencial` } });
  const com = await prisma.tipoEmpreendimento.create({ data: { nome: `${tag}-Comercial` } });
  const seq = Number(`${ts}`.slice(-5));
  const p1 = await prisma.projeto.create({
    data: { codigo: `${seq}1`, ano: 2031, sequencial: seq * 10 + 1, nome: `${tag}-P1`, clienteId: c1.id, tipoEmpreendimentoId: res.id, areaM2: 200 },
  });
  const p2 = await prisma.projeto.create({ data: { codigo: `${seq}2`, ano: 2031, sequencial: seq * 10 + 2, nome: `${tag}-P2`, clienteId: c2.id, tipoEmpreendimentoId: com.id } });
  const projetoIds = [p1.id, p2.id];
  let V: { id: string } | null = null;

  try {
    if (!outubroExistia) await prisma.fechamentoRateio.create({ data: { ano: 2031, mes: 10, calculo: "v2" } });
    V = await prisma.tarefaDicionario.create({
      data: { codigo: `EST·MOD·SUP-SMK${ts}`, nome: `${tag.toUpperCase()} VARIANTE`, disciplinaCatalogoId: estId, tipoAtividadeId: M.tipoAtividadeId, sistemaId: M.sistemaId, maeId: M.id },
    });
    await prisma.projetoMembro.createMany({ data: projetoIds.map((projetoId) => ({ projetoId, userId: caio.id })) });
    const e1 = await prisma.disciplina.create({ data: { projetoId: p1.id, disciplinaId: estId, disciplinaTextoLegado: "Estrutura", status: "em_andamento" } });
    const e2 = await prisma.disciplina.create({ data: { projetoId: p2.id, disciplinaId: estId, disciplinaTextoLegado: "Estrutura", status: "em_andamento" } });

    type DefLinha = { proj: typeof p1; disc: string; item: string | null; fase: string; status: "con" | "and"; ini?: string; fim?: string; planejado: number };
    const def: Record<string, DefLinha> = {
      L1: { proj: p1, disc: e1.id, item: M.id, fase: bs.id, status: "con", ini: "2031-10-05", fim: "2031-10-20", planejado: 4 },
      L2: { proj: p1, disc: e1.id, item: V.id, fase: ex.id, status: "con", ini: "2031-10-06", fim: "2031-10-25", planejado: 2 },
      L3: { proj: p1, disc: e1.id, item: D.id, fase: ex.id, status: "and", ini: "2031-11-03", planejado: 4 },
      L4: { proj: p1, disc: e1.id, item: ID_GEN, fase: ex.id, status: "and", planejado: 0 },
      L5: { proj: p1, disc: e1.id, item: null, fase: ex.id, status: "and", planejado: 0 },
      L8: { proj: p1, disc: e1.id, item: R.id, fase: ex.id, status: "and", ini: "2031-11-12", planejado: 0 },
      L6: { proj: p2, disc: e2.id, item: M.id, fase: bs.id, status: "con", ini: "2031-10-07", fim: "2031-10-30", planejado: 6 },
      L7: { proj: p2, disc: e2.id, item: D.id, fase: bs.id, status: "con", ini: "2031-11-10", fim: "2031-11-19", planejado: 2 },
    };
    const linha: Record<string, string> = {};
    const card: Record<string, string> = {};
    for (const [nome, l] of Object.entries(def)) {
      const t = await prisma.eapTarefa.create({
        data: {
          projetoId: l.proj.id,
          nome: `${tag}-${nome}`,
          tipoEap: "atv",
          disciplinaId: l.disc,
          etapaId: l.fase,
          tarefaDicionarioId: l.item,
          status: l.status,
          inicioPrevisto: d(l.ini ?? "2031-10-01"),
          fimPrevisto: d(l.fim ?? "2031-11-30"),
          inicioReal: l.ini ? d(l.ini) : null,
          fimReal: l.fim ? d(l.fim) : null,
          progresso: l.status === "con" ? 100 : 0,
        },
      });
      linha[nome] = t.id;
      if (l.planejado > 0) await prisma.eapAtribuicao.create({ data: { tarefaId: t.id, userId: ana.id, horasPrevistas: l.planejado } });
      const c = await prisma.tarefa.create({ data: { titulo: `${tag}-${nome}`, statusId: statusCard.id, criadorId: socio.id, projetoId: l.proj.id, disciplinaId: l.disc, eapTarefaId: t.id } });
      card[nome] = c.id;
    }

    // Linhas de base: P1 BL-00 e BL-01 (atual); P2 só BL-00.
    const bl = async (projetoId: string, numero: number, linhas: [string, string, number][]) => {
      const b = await prisma.eapBaseline.create({ data: { projetoId, numero } });
      for (const [l, fim, h] of linhas)
        await prisma.eapBaselineLinha.create({
          data: { baselineId: b.id, tarefaId: linha[l], nome: `${tag}-${l}`, inicio: d("2031-10-01"), fim: d(fim), duracaoDias: 5, trabalhoHoras: h },
        });
    };
    await bl(p1.id, 0, [["L1", "2031-10-15", 3], ["L2", "2031-10-20", 2], ["L3", "2031-11-10", 4]]);
    await bl(p1.id, 1, [["L1", "2031-10-18", 4], ["L2", "2031-10-25", 2], ["L3", "2031-11-12", 4]]);
    await bl(p2.id, 0, [["L6", "2031-10-28", 6], ["L7", "2031-11-15", 1]]);

    // Sessões (início 12:00Z = 09:00 em São Paulo).
    const sessao = (u: { id: string }, proj: typeof p1, l: string | null, dia: string, min: number, extra: Record<string, unknown> = {}) => {
      const inicio = new Date(`${dia}T12:00:00.000Z`);
      return {
        userId: u.id,
        projetoId: proj.id,
        tipoAlocacao: "projeto" as const,
        disciplinaId: proj.id === p1.id ? e1.id : e2.id,
        tarefaId: l ? card[l] : null,
        inicio,
        fim: new Date(inicio.getTime() + min * 60_000),
        ...extra,
      };
    };
    // inicio-pelo-ponto: smoke — a leitura dos relatórios não depende do início real gravado pelo ponto.
    await prisma.sessaoTrabalho.createMany({
      data: [
        sessao(ana, p1, "L1", "2031-10-05", 240),
        sessao(beto, p1, "L2", "2031-10-06", 120),
        sessao(ana, p1, "L3", "2031-11-03", 180),
        sessao(beto, p1, "L4", "2031-11-04", 60),
        sessao(caio, p1, "L5", "2031-11-05", 60),
        sessao(ana, p1, null, "2031-11-06", 30),
        sessao(beto, p1, "L8", "2031-11-12", 90),
        sessao(beto, p2, "L6", "2031-10-07", 300),
        sessao(caio, p2, "L7", "2031-11-10", 120),
        sessao(ana, p2, null, "2031-11-11", 60, { tipoAlocacao: "reuniao_interna", disciplinaId: null }),
      ],
    });

    // Rateio de out/2031: Ana R$ 50/h; Beto R$ 40/h (duas linhas); Caio (PJ) sem rateio.
    await prisma.rateioHora.createMany({
      data: [
        { userId: ana.id, projetoId: p1.id, natureza: "projeto", ano: 2031, mes: 10, minutos: 240, custoHora: 50, custo: 200 },
        { userId: beto.id, projetoId: p1.id, natureza: "projeto", ano: 2031, mes: 10, minutos: 120, custoHora: 40, custo: 80 },
        { userId: beto.id, projetoId: p2.id, natureza: "projeto", ano: 2031, mes: 10, minutos: 300, custoHora: 40, custo: 200 },
      ],
    });

    // ── 1. Números do anexo A (sócio) ────────────────────────────────────────────────────────────────────────────────
    const vSocio = viewer(socio, { ehSocio: true });
    const vCaio = viewer(caio);
    const vDani = viewer(dani);
    const params = (extra: Record<string, string | string[]> = {}) => lerParametros({ ...PERIODO, projeto: projetoIds, visao: "tabela", ...extra }, HOJE_PARAMS);
    const horas = async (extra: Record<string, string | string[]> = {}, v = vSocio) => (await relatorioDaTela(v, params(extra))).horas;
    const conc = async (extra: Record<string, string | string[]> = {}) => (await relatorioDaTela(vSocio, params({ criterio: "concluidas", ...extra }))).concluidas;
    const porChave = <T extends { chave: string }>(xs: T[]) => Object.fromEntries(xs.map((x) => [x.chave, x])) as Record<string, T>;
    const minutos = (xs: LinhaHoras[]) => Object.fromEntries(xs.map((l) => [l.chave, l.minutos]));

    console.log("\nCritério horas (P1, P3, custo)");
    const t = await horas();
    check("tarefas: M 660 (variante soma na mãe), D 300, R 90", igual(t.linhas.map((l) => [l.chave, l.minutos]), [[M.id, 660], [D.id, 300], [R.id, 90]]), t.linhas.map((l) => [l.rotulo, l.minutos]));
    check("GEN 60, sem tarefa 150 (sem código 60, sem card 30, reunião 60), total 1.260", t.gen?.minutos === 60 && t.semTarefa.minutos === 150 && t.totalMin === 1260, { gen: t.gen?.minutos, sem: t.semTarefa, total: t.totalMin });
    check("motivos do sem tarefa", igual(t.semTarefa.porMotivo, { sem_card: 30, card_manual: 0, linha_sem_codigo: 60, reuniao: 60 }), t.semTarefa.porMotivo);
    const tm = porChave(t.linhas);
    check("M 52,38%, 2 projetos", perto(tm[M.id].pct, 52.381) && tm[M.id].projetos === 2, tm[M.id]);
    check("sem tarefa 11,90%", perto(t.semTarefa.pct, 11.9048), t.semTarefa.pct);
    check("custo M R$ 480,00 real", tm[M.id].custoCent === 48000 && !tm[M.id].estimado, tm[M.id]);
    check("custo D R$ 150,00 estimado + 2 h sem custo", tm[D.id].custoCent === 15000 && tm[D.id].estimado && tm[D.id].minSemCusto === 120, tm[D.id]);
    check("custo R R$ 60,00 estimado; GEN R$ 40,00 estimado", tm[R.id].custoCent === 6000 && tm[R.id].estimado && t.gen?.custoCent === 4000 && !!t.gen?.estimado, { r: tm[R.id], gen: t.gen });
    check("por mês", igual(tm[M.id].porPeriodo, { "2031-10": 660 }) && igual(tm[D.id].porPeriodo, { "2031-11": 300 }), { m: tm[M.id].porPeriodo, d: tm[D.id].porPeriodo });

    const fase = minutos((await horas({ agrupar: "fase" })).linhas);
    check("por fase: BS 660, EX 510, sem fase 90", fase[bs.id] === 660 && fase[ex.id] === 510 && fase.__sem === 90, fase);
    const proj = minutos((await horas({ agrupar: "projeto" })).linhas);
    check("por projeto: P1 780, P2 480", proj[p1.id] === 780 && proj[p2.id] === 480, proj);
    const pess = minutos((await horas({ agrupar: "pessoa" })).linhas);
    check("por pessoa: Ana 510, Beto 570, Caio 180", pess[ana.id] === 510 && pess[beto.id] === 570 && pess[caio.id] === 180, pess);

    console.log("\nP4, P5, P6, P9");
    const p4 = await horas({ agrupar: "fase", disciplina: estId });
    const p4m = minutos(p4.linhas);
    check("P4: Estrutura por fase BS 660, EX 510, sem fase 30 → 1.200", p4m[bs.id] === 660 && p4m[ex.id] === 510 && p4m.__sem === 30 && p4.totalMin === 1200, { p4m, total: p4.totalMin });
    const p5 = await horas({ disciplina: estId, fase: ex.id, projeto: p1.id });
    check("P5: Estrutura + EX + P1 = D 180, M 120, R 90, GEN 60, sem tarefa 60", igual(p5.linhas.map((l) => [l.chave, l.minutos]), [[D.id, 180], [M.id, 120], [R.id, 90]]) && p5.gen?.minutos === 60 && p5.semTarefa.minutos === 60 && p5.totalMin === 510, { linhas: p5.linhas.map((l) => [l.rotulo, l.minutos]), gen: p5.gen?.minutos, sem: p5.semTarefa.minutos });
    const p6 = minutos((await horas({ tarefa: D.id, agrupar: "fase" })).linhas);
    check("P6: D por fase — EX 180, BS 120", p6[ex.id] === 180 && p6[bs.id] === 120, p6);
    const p9 = porChave((await horas({ agrupar: "disciplina" })).linhas);
    check("P9: Estrutura 1.200, Rev+Cor 90 = 7,5%; sem disciplina 60", p9[estId]?.minutos === 1200 && p9[estId].minRevCor === 90 && perto(p9[estId].pctRevCor, 7.5) && p9.__sem?.minutos === 60, { est: p9[estId], sem: p9.__sem });

    console.log("\nCritério concluídas (P2, P7, P8, P11, P12, P13)");
    const c0 = porChave((await conc({ comparar: "original" })).linhas);
    check("só M e D (GEN e sem item nunca)", igual(Object.keys(c0).sort(), [M.id, D.id].sort()), Object.keys(c0));
    check("M: orçado 11 h, planejado 12 h, realizado 11 h, desvio 0", c0[M.id]?.pares === 2 && c0[M.id].orcadoMin === 660 && c0[M.id].planejadoMin === 720 && c0[M.id].realizadoMin === 660 && c0[M.id].desvioMin === 0, c0[M.id]);
    check("M: atraso média 3,5 / mediana 3,5 (n 2); horas por projeto 5,5 h", igual(c0[M.id]?.atraso, { media: 3.5, mediana: 3.5, n: 2 }) && igual(c0[M.id]?.horas, { media: 330, mediana: 330, n: 2 }), { atraso: c0[M.id]?.atraso, horas: c0[M.id]?.horas });
    check("M: h/m² 0,03 só no P1 (P2 sem área à parte)", c0[M.id]?.hm2.n === 1 && perto(c0[M.id].hm2.media, 0.03, 1e-6) && c0[M.id].hm2.semArea === 1, c0[M.id]?.hm2);
    check("D: orçado 1 h, realizado 2 h, +100%, atraso 4", c0[D.id]?.orcadoMin === 60 && c0[D.id].realizadoMin === 120 && perto(c0[D.id].desvioPct, 100) && c0[D.id].atraso.media === 4, c0[D.id]);
    check("custo da tarefa inteira: M R$ 480,00; D R$ 0 (Caio sem custo)", c0[M.id]?.custoCent === 48000 && c0[D.id]?.custoCent === 0, { m: c0[M.id]?.custoCent, d: c0[D.id]?.custoCent });

    const ca = porChave((await conc({ comparar: "atual" })).linhas);
    check("atual: M orçado 12 h, −1 h (−8,33%), atraso médio 2", ca[M.id]?.orcadoMin === 720 && ca[M.id].desvioMin === -60 && perto(ca[M.id].desvioPct, -8.3333) && ca[M.id].atraso.media === 2, ca[M.id]);
    const rk = (await relatorioDaTela(vSocio, params({ visao: "ranking", ordem: "atraso" }))).concluidas.linhas;
    check("Ranking por atraso: D antes de M", igual(rk.map((l) => l.chave), [D.id, M.id]), rk.map((l) => l.rotulo));

    const and = porChave((await conc({ andamento: "1" })).linhas);
    check("em andamento: D pares 2 (1 parcial), orçado 5 h, realizado 5 h, 0%, atraso n 1", and[D.id]?.pares === 2 && and[D.id].parciais === 1 && and[D.id].orcadoMin === 300 && and[D.id].realizadoMin === 300 && perto(and[D.id].desvioPct, 0) && and[D.id].atraso.n === 1, and[D.id]);

    const p7 = porChave((await conc({ agrupar: "disciplina" })).linhas);
    check("P7: Estrutura orçado 12 h, planejado 14 h, realizado 13 h, +8,33%", p7[estId]?.orcadoMin === 720 && p7[estId].planejadoMin === 840 && p7[estId].realizadoMin === 780 && perto(p7[estId].desvioPct, 8.3333), p7[estId]);
    check("P12: Estrutura por projeto só onde está toda concluída (P2: 7 h)", igual(p7[estId]?.disciplinaProjeto?.horas, { media: 420, mediana: 420, n: 1 }), p7[estId]?.disciplinaProjeto);

    const p8 = porChave((await conc({ agrupar: "tipoEmpreendimento", tarefa: M.id })).linhas);
    check("P8: Residencial M 6 h; Comercial M 5 h", p8[res.id]?.horas.media === 360 && p8[com.id]?.horas.media === 300, { res: p8[res.id]?.horas, com: p8[com.id]?.horas });
    const faixaP1 = faixaDaArea(200, await lerFaixasArea()) as string;
    const p8f = porChave((await conc({ agrupar: "faixaArea", tarefa: M.id })).linhas);
    check(`P8: faixa ${faixaP1}: h/m² 0,03`, perto(p8f[faixaP1]?.hm2.media, 0.03, 1e-6), p8f[faixaP1]?.hm2);

    const p11 = porChave((await conc({ tarefa: M.id })).linhas);
    check("P11: M por mês de conclusão — out/2031 média 5,5 h (n 2)", igual(p11[M.id]?.porPeriodo, { "2031-10": { media: 330, mediana: 330, n: 2 } }), p11[M.id]?.porPeriodo);
    const p13 = porChave((await conc({ agrupar: "pessoa", tarefa: M.id })).linhas);
    check("P13: Ana 4 h (n 1); Beto média 3,5 h (n 2)", igual(p13[ana.id]?.horas, { media: 240, mediana: 240, n: 1 }) && igual(p13[beto.id]?.horas, { media: 210, mediana: 210, n: 2 }), { ana: p13[ana.id]?.horas, beto: p13[beto.id]?.horas });

    const painel = (await relatorioDaTela(vSocio, params({ visao: "painel" }))).painel;
    check("Painel: realizado 21 h, custo do período presente", painel?.kpis.realizadoMin === 1260 && painel.kpis.custoCent !== null, painel?.kpis);

    // ── 2. Visibilidade ──────────────────────────────────────────────────────────────────────────────────────────────
    console.log("\nVisibilidade");
    const doCaio = await relatorioDaTela(vCaio, params({ agrupar: "pessoa" }));
    const json = JSON.stringify(doCaio);
    check("Caio (projetista): nenhum id de Ana nem de Beto sai do servidor", !json.includes(ana.id) && !json.includes(beto.id));
    const todasHoras = [...doCaio.horas.linhas, ...(doCaio.horas.gen ? [doCaio.horas.gen] : [])];
    check("Caio: custo nulo em tudo", doCaio.alcance.custo === false && todasHoras.every((l) => l.custoCent === null), todasHoras.map((l) => l.custoCent));
    const rotulosCaio = doCaio.horas.linhas.map((l) => [l.rotulo, l.minutos]);
    check("Caio, agrupar pessoa: ele (180) + Outras pessoas (1.080)", doCaio.horas.linhas.length === 2 && minutos(doCaio.horas.linhas)[caio.id] === 180 && doCaio.horas.linhas.some((l) => l.rotulo === "Outras pessoas" && l.minutos === 1080), rotulosCaio);
    const caioConc = (await relatorioDaTela(vCaio, params({ criterio: "concluidas" }))).concluidas.linhas as LinhaComparacao[];
    check("Caio sem permissão de datas: sem atraso", caioConc.every((l) => l.atraso.n === 0), caioConc.map((l) => l.atraso));
    const daDani = await horas({}, vDani);
    check("quem não está nos projetos: total 0", daDani.totalMin === 0, daDani.totalMin);

    // ── 3. Visão compartilhada aberta por alcance menor ─────────────────────────────────────────────────────────────
    console.log("\nVisão compartilhada");
    const pVisao = params({ agrupar: "pessoa" });
    const visao = await criarVisao({ nome: `${tag} pessoas`, compartilhada: true, parametros: pVisao }, socio.id);
    const listaCaio = await visoesDoUsuario(vCaio, await alcanceDe(vCaio));
    const vista = listaCaio.compartilhadas.find((v) => v.id === visao.id);
    check("Caio vê a visão compartilhada do sócio, com o autor", !!vista && vista.autor === socio.name && !listaCaio.minhas.some((v) => v.id === visao.id), vista);
    if (vista?.parametros) {
      const aberta = await relatorioDaTela(vCaio, vista.parametros);
      check("aberta pelo Caio = os números do Caio", igual(aberta.horas, doCaio.horas) && !JSON.stringify(aberta).includes(ana.id), aberta.horas.linhas.map((l) => [l.rotulo, l.minutos]));
    } else check("a visão compartilhada volta com parâmetros válidos", false, vista);
    // Filtro de pessoa de outra pessoa não sai do servidor para quem só vê as próprias horas.
    const comAna = await criarVisao({ nome: `${tag} ana`, compartilhada: true, parametros: params({ pessoa: [ana.id] }) }, socio.id);
    const vistaAna = (await visoesDoUsuario(vCaio, await alcanceDe(vCaio))).compartilhadas.find((v) => v.id === comAna.id);
    check("Caio recebe a visão sem o id da Ana, com o aviso", !!vistaAna && vistaAna.filtrosOcultos && !JSON.stringify(vistaAna).includes(ana.id), vistaAna);

    // ── 4. Excel = tela ─────────────────────────────────────────────────────────────────────────────────────────────
    console.log("\nExcel");
    for (const extra of [{}, { criterio: "concluidas" }] as Record<string, string>[]) {
      const p = params(extra);
      const r = await relatorioDaTela(vSocio, p);
      const esperado = planilhaDosDados(r, p);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load((await planilhaDoRelatorio(r, p)) as unknown as ArrayBuffer);
      const ws = wb.getWorksheet("Relatório");
      const lidas = esperado.linhas.map((l, i) => l.map((_, c) => ws?.getRow(i + 3).getCell(c + 1).value ?? null));
      const cab = esperado.cabecalho.map((_, c) => ws?.getRow(2).getCell(c + 1).value ?? null);
      check(`planilha (${extra.criterio ?? "horas"}) = linhas da tela`, igual(lidas, esperado.linhas) && igual(cab, esperado.cabecalho), { lidas: lidas.slice(0, 2), esperado: esperado.linhas.slice(0, 2) });
    }

    // ── 5. Tempo ────────────────────────────────────────────────────────────────────────────────────────────────────
    console.log("\nTempo (12 meses, empresa inteira, sem filtro de projeto)");
    const hoje = diaDeSaoPaulo();
    for (const [rotulo, busca] of [
      ["tabela, horas", { visao: "tabela" }],
      ["tabela, concluídas", { visao: "tabela", criterio: "concluidas" }],
      ["painel", { visao: "painel" }],
    ] as [string, Record<string, string>][]) {
      const p = lerParametros(busca, hoje);
      await relatorioDaTela(vSocio, p); // aquece
      const t0 = performance.now();
      const r = await relatorioDaTela(vSocio, p);
      const ms = Math.round(performance.now() - t0);
      console.log(`  ${ms <= 1000 ? "ok " : "LENTO"} ${rotulo}: ${ms} ms (${r.horas.totalMin / 60} h, ${p.de} a ${p.ate})`);
    }
  } finally {
    await prisma.sessaoTrabalho.deleteMany({ where: { userId: { in: ids } } });
    await prisma.rateioHora.deleteMany({ where: { userId: { in: ids } } });
    await prisma.tarefa.deleteMany({ where: { projetoId: { in: projetoIds } } });
    await prisma.eapBaseline.deleteMany({ where: { projetoId: { in: projetoIds } } });
    await prisma.eapAtribuicao.deleteMany({ where: { tarefa: { projetoId: { in: projetoIds } } } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: { in: projetoIds } } });
    if (V) await prisma.tarefaDicionario.delete({ where: { id: V.id } });
    await prisma.projetoMembro.deleteMany({ where: { projetoId: { in: projetoIds } } });
    await prisma.disciplina.deleteMany({ where: { projetoId: { in: projetoIds } } });
    await prisma.projeto.deleteMany({ where: { id: { in: projetoIds } } });
    await prisma.cliente.deleteMany({ where: { id: { in: [c1.id, c2.id] } } });
    await prisma.tipoEmpreendimento.deleteMany({ where: { id: { in: [res.id, com.id] } } });
    await prisma.visaoRelatorioHoras.deleteMany({ where: { donoId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    if (!outubroExistia) await prisma.fechamentoRateio.deleteMany({ where: { ano: 2031, mes: 10 } });
  }
  console.log(falhas === 0 ? "\nOK — tudo certo." : `\n${falhas} falha(s).`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
