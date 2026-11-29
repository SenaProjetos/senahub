/**
 * Smoke do card da disciplina × EAP (spec 2026-11-27-card-eap-fases-datas) contra o banco de dev. Monta o projeto,
 * confere e apaga. O vitest cobre as regras puras (`card-eap/*.ts`, `modelos/pelas-fases.ts`); aqui vai o I/O:
 *
 *   1. Projeto com Elétrico (BS 27/11–04/12, EX 09/12–16/12), Incêndio (BS 27/11–01/12, EX 02/12–04/12) e Hidráulico
 *      (sem fase), responsáveis distintos, cronograma em rascunho começando em 27/11/2026.
 *   2. Gerar pelas fases: 2 agrupamentos `fas` (BS, EX) em ordem de fase, 4 linhas `atv` com disciplina + fase em ordem
 *      de disciplina, restrição "não iniciar antes de" no início do card, responsável herdado; reagendado, o previsto
 *      é a data do card.
 *   3. Dois "Gerar" simultâneos para um par novo (fase nova no card): um agrupamento e uma linha; um `fas` por fase.
 *   4. Fase acrescentada ao card depois (Incêndio AP) aparece nas opções e entra num agrupamento novo; fase cujo
 *      agrupamento já existe entra nele; disciplina sem fase vira linha única.
 *   5. Rascunho: mudar a duração na EAP não muda o card.
 *   6. Aprovar (dois cliques ao mesmo tempo = uma gravação): as fases recebem o combinado, AuditLog
 *      `datas-do-card-pelo-cronograma`, `cards.alterados` igual à prévia lida antes; disciplina sem fase recebe o prazo.
 *   7. Trava: pares e disciplina marcados; data nova recusada, as mesmas datas passam; excluir a fase recusado;
 *      disciplina sem fase com o prazo travado.
 *   8. Data real e Data de Status movem o previsto, não o card.
 *   9. EX do Elétrico reaberta (em_revisao com prazo X) + revisão + duração nova + nova linha de base: EX fica com X e
 *      destravada; BS recebe o combinado novo; durante a revisão o card não muda.
 *  10. Pessoa fora do card atribuída numa linha: aviso `responsavel_diferente`.
 *  11. P-08 só quando o prazo muda: com o prazo do cronograma depois do prazo planejado do projeto, salvar só o % da fase
 *      travada passa (`salvarEtapaNoBanco`); prazo novo além do planejado é recusado; a disciplina sem fase com esse prazo
 *      passa nas mesmas regras de `editarDisciplina` (renomear reenvia o prazo).
 *  12. Fase acrescentada ao card depois da aprovação para um par que já está na linha de base (Elétrico AP: a linha foi
 *      gerada e a fase saiu do card antes de aprovar): nasce com o combinado da base, não com as datas digitadas, travada,
 *      com AuditLog; fase nova sem linha na base fica com as datas digitadas e livre.
 *
 * Depois de gerar (rascunho) chama `aposMudarEap`, como a action. Com o cronograma aprovado reagenda com
 * `recalcularHorasAutomaticas` + `reagendarProjeto` + `sincronizarCards` — o resto do `aposMudarEap` chama
 * `revalidatePath`, que fora do Next lança.
 *
 * Uso: npm run smoke:card-eap-fases
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { paraDia, reagendarProjeto } from "../src/modules/planejamento/agenda";
import { aposMudarEap } from "../src/modules/planejamento/pos-eap";
import { recalcularHorasAutomaticas } from "../src/modules/planejamento/horas-automaticas-service";
import { sincronizarCards } from "../src/modules/planejamento/recursos-service";
import { aprovarCronograma, replanejar, MOTIVO_JA_APROVADO } from "../src/modules/planejamento/service";
import { abrirRevisao } from "../src/modules/planejamento/trava-plano-service";
import { gerarEapPelasFasesNoProjeto, opcoesPelasFases } from "../src/modules/planejamento/modelos/pelas-fases-service";
import { MOTIVO_JA_GERADA } from "../src/modules/planejamento/modelos/pelas-fases";
import { previaDatasDosCards } from "../src/modules/planejamento/card-eap/sincronizar-service";
import {
  exigirDatasDaEtapaLivres,
  exigirFaseExcluivel,
  motivoDaDisciplina,
  motivoDaEtapa,
  motivoDoPrazoDaDisciplina,
  travasDoProjeto,
} from "../src/modules/planejamento/card-eap/trava-service";
import { salvarEtapaNoBanco } from "../src/modules/projetos/salvar-etapa-service";
import { prazoPassaDoPlanejado } from "../src/modules/projetos/etapas";
import { chaveDoPar } from "../src/modules/planejamento/card-eap/arvore";
import {
  MOTIVO_DATAS_DO_CRONOGRAMA,
  MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA,
  MOTIVO_PRAZO_DO_CRONOGRAMA,
} from "../src/modules/planejamento/card-eap/trava";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

const tag = `smoke-card-eap-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const dia = (x: Date | null) => (x ? paraDia(x) : null);

async function erroDe(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const motivoDe = (r: PromiseSettledResult<unknown>) =>
  r.status === "rejected" ? (r.reason instanceof Error ? r.reason.message : String(r.reason)) : null;

async function main() {
  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true } });
  const fases = await prisma.pranchaCatalogo.findMany({
    where: { categoria: "fase", projetoId: null, ativo: true },
    orderBy: { ordem: "asc" },
    select: { id: true, sigla: true, nome: true, ordem: true },
  });
  const porSigla = (s: string, fora: string[] = []) => fases.find((f) => f.sigla === s && !fora.includes(f.id));
  const BS = porSigla("BS") ?? fases[0];
  const EX = porSigla("EX", [BS?.id ?? ""]) ?? fases.find((f) => f.id !== BS?.id);
  if (!admin || !BS || !EX) {
    console.log("Banco de dev sem superusuário ativo ou sem duas fases no catálogo — rode `npm run db:seed`.");
    process.exitCode = 1;
    return;
  }
  const usadas = [BS.id, EX.id];
  // Check 4 pede uma fase nova no card do Incêndio (AP); check 3, outra para o par da corrida (LG).
  const AP = porSigla("AP", usadas) ?? fases.find((f) => !usadas.includes(f.id));
  const F3 = porSigla("LG", [...usadas, AP?.id ?? ""]) ?? fases.find((f) => ![...usadas, AP?.id].includes(f.id));

  const criarPessoa = (n: string) =>
    prisma.user.create({
      data: { name: `${tag}-${n}`, email: `${tag}-${n}@t.local`, tipo: "interno", contratacao: "clt", perfil: { connect: { chave: "clt" } }, emailVerified: false },
      select: { id: true, name: true },
    });
  const respEle = await criarPessoa("ele");
  const respInc = await criarPessoa("inc");
  const respHid = await criarPessoa("hid");
  const fora = await criarPessoa("fora");
  const pessoas = [respEle.id, respInc.id, respHid.id, fora.id];

  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const n = Number(`${Date.now()}`.slice(-5));
  const projeto = await prisma.projeto.create({
    data: { codigo: `${Date.now()}`.slice(-6), ano: 2026, sequencial: n, nome: `${tag}-projeto`, clienteId: cliente.id, tipo: "particular" },
  });

  try {
    // ── 1. Projeto com os cards ──────────────────────────────────────────────
    const ele = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Elétrico", ordem: 0 } });
    const inc = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Incêndio (PPCI)", ordem: 1 } });
    const hid = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Hidráulico", ordem: 2, prazo: d("2026-12-11") } });
    const etapa = (disciplinaId: string, etapaId: string, inicio: string, prazo: string, ordem: number) =>
      prisma.disciplinaEtapa.create({ data: { disciplinaId, etapaId, inicio: d(inicio), prazo: d(prazo), percentual: 50, ordem } });
    const eleBS = await etapa(ele.id, BS.id, "2026-11-27", "2026-12-04", 0);
    const eleEX = await etapa(ele.id, EX.id, "2026-12-09", "2026-12-16", 1);
    await etapa(inc.id, BS.id, "2026-11-27", "2026-12-01", 0);
    await etapa(inc.id, EX.id, "2026-12-02", "2026-12-04", 1);
    await prisma.disciplinaResponsavel.create({ data: { disciplinaId: ele.id, userId: respEle.id } });
    await prisma.disciplinaResponsavel.create({ data: { disciplinaId: inc.id, userId: respInc.id } });
    await prisma.disciplinaResponsavel.create({ data: { disciplinaId: hid.id, userId: respHid.id } });
    await prisma.cronogramaProjeto.create({ data: { projetoId: projeto.id, inicioProjeto: d("2026-11-27") } });
    check("1 projeto montado: 3 disciplinas, 4 fases no card, cronograma em rascunho", (await prisma.disciplinaEtapa.count({ where: { disciplina: { projetoId: projeto.id } } })) === 4);

    const linhaDo = (disciplinaId: string, etapaId: string | null) =>
      prisma.eapTarefa.findFirstOrThrow({
        where: { projetoId: projeto.id, disciplinaId, etapaId, tipoEap: "atv" },
        select: { id: true, parentId: true, ordem: true, inicioPrevisto: true, fimPrevisto: true, inicioBaseline: true, fimBaseline: true, restricaoTipo: true, restricaoData: true },
      });
    const grupoDa = (etapaId: string) => prisma.eapTarefa.findMany({ where: { projetoId: projeto.id, etapaId, tipoEap: "fas" }, select: { id: true, parentId: true, ordem: true, disciplinaId: true, nome: true } });
    const fotoCards = async () =>
      JSON.stringify({
        etapas: (await prisma.disciplinaEtapa.findMany({ where: { disciplina: { projetoId: projeto.id } }, orderBy: { id: "asc" }, select: { id: true, inicio: true, prazo: true, status: true } })).map((e) => [e.id, dia(e.inicio), dia(e.prazo), e.status]),
        disciplinas: (await prisma.disciplina.findMany({ where: { projetoId: projeto.id }, orderBy: { id: "asc" }, select: { id: true, prazo: true } })).map((x) => [x.id, dia(x.prazo)]),
      });
    const reagendar = async () => {
      await recalcularHorasAutomaticas(prisma, projeto.id);
      await reagendarProjeto(projeto.id, admin.id);
      await sincronizarCards(prisma, projeto.id, admin.id);
    };

    // ── 2. Gerar pelas fases ─────────────────────────────────────────────────
    const g1 = await gerarEapPelasFasesNoProjeto({
      projetoId: projeto.id,
      escolhas: [
        { disciplinaId: ele.id, etapaId: BS.id },
        { disciplinaId: ele.id, etapaId: EX.id },
        { disciplinaId: inc.id, etapaId: BS.id },
        { disciplinaId: inc.id, etapaId: EX.id },
      ],
    });
    await aposMudarEap(projeto.id, admin.id);
    check("2 gerar: 2 agrupamentos e 4 linhas", g1.agrupamentos === 2 && g1.criadas === 4, g1);
    const [gBS] = await grupoDa(BS.id);
    const [gEX] = await grupoDa(EX.id);
    check(
      "2 agrupamentos `fas` na raiz, sem disciplina, com o nome da fase",
      !!gBS && !!gEX && gBS.parentId === null && gEX.parentId === null && gBS.disciplinaId === null && gEX.disciplinaId === null && gBS.nome === BS.nome && gEX.nome === EX.nome,
      { gBS, gEX },
    );
    check(`2 ordem dos agrupamentos pela fase (${BS.sigla} antes de ${EX.sigla})`, !!gBS && !!gEX && gBS.ordem < gEX.ordem, { bs: gBS?.ordem, ex: gEX?.ordem });
    const pares = [
      { nome: "Elétrico BS", disc: ele.id, fase: BS.id, grupo: gBS?.id, inicio: "2026-11-27", fim: "2026-12-04", resp: respEle.id },
      { nome: "Elétrico EX", disc: ele.id, fase: EX.id, grupo: gEX?.id, inicio: "2026-12-09", fim: "2026-12-16", resp: respEle.id },
      { nome: "Incêndio BS", disc: inc.id, fase: BS.id, grupo: gBS?.id, inicio: "2026-11-27", fim: "2026-12-01", resp: respInc.id },
      { nome: "Incêndio EX", disc: inc.id, fase: EX.id, grupo: gEX?.id, inicio: "2026-12-02", fim: "2026-12-04", resp: respInc.id },
    ];
    for (const p of pares) {
      const l = await linhaDo(p.disc, p.fase);
      check(`2 ${p.nome}: dentro do agrupamento da fase`, l.parentId === p.grupo, l.parentId);
      check(
        `2 ${p.nome}: restrição "não iniciar antes de" no início do card`,
        l.restricaoTipo === "iniciar_nao_antes_de" && dia(l.restricaoData) === p.inicio,
        { tipo: l.restricaoTipo, data: dia(l.restricaoData) },
      );
      check(`2 ${p.nome}: reagendado, o previsto é a data do card`, dia(l.inicioPrevisto) === p.inicio && dia(l.fimPrevisto) === p.fim, { inicio: dia(l.inicioPrevisto), fim: dia(l.fimPrevisto) });
      const at = await prisma.eapAtribuicao.findMany({ where: { tarefaId: l.id }, select: { userId: true } });
      check(`2 ${p.nome}: responsável da disciplina herdado`, at.length === 1 && at[0].userId === p.resp, at);
    }
    const ordemNoGrupo = async (grupo: string | undefined) =>
      (await prisma.eapTarefa.findMany({ where: { parentId: grupo }, orderBy: { ordem: "asc" }, select: { disciplinaId: true } })).map((x) => x.disciplinaId);
    check("2 linhas dentro de cada agrupamento na ordem das disciplinas", JSON.stringify(await ordemNoGrupo(gBS?.id)) === JSON.stringify([ele.id, inc.id]) && JSON.stringify(await ordemNoGrupo(gEX?.id)) === JSON.stringify([ele.id, inc.id]));

    // ── 3. Dois "Gerar" ao mesmo tempo para um par novo ──────────────────────
    if (F3) {
      await etapa(ele.id, F3.id, "2026-12-17", "2026-12-18", 2);
      const escolhas = [{ disciplinaId: ele.id, etapaId: F3.id }];
      const corrida = await Promise.allSettled([
        gerarEapPelasFasesNoProjeto({ projetoId: projeto.id, escolhas }),
        gerarEapPelasFasesNoProjeto({ projetoId: projeto.id, escolhas }),
      ]);
      const ok = corrida.filter((r) => r.status === "fulfilled");
      check(`3 dois "Gerar" simultâneos (${F3.sigla}): um grava, o outro recusa com a frase de já gerada`, ok.length === 1 && corrida.some((r) => motivoDe(r) === MOTIVO_JA_GERADA), corrida.map((r) => (r.status === "fulfilled" ? r.value : motivoDe(r))));
      check(`3 um agrupamento ${F3.sigla} e uma linha`, (await grupoDa(F3.id)).length === 1 && (await prisma.eapTarefa.count({ where: { projetoId: projeto.id, disciplinaId: ele.id, etapaId: F3.id, tipoEap: "atv" } })) === 1);
      const porFase = await prisma.eapTarefa.groupBy({ by: ["etapaId"], where: { projetoId: projeto.id, tipoEap: "fas" }, _count: { _all: true } });
      check("3 exatamente um `fas` por fase", porFase.every((x) => x._count._all === 1) && porFase.length === 3, porFase);
      await aposMudarEap(projeto.id, admin.id);
    } else {
      console.log("  --  3 pulado: o catálogo não tem uma terceira fase livre");
    }

    // ── 4. Fase acrescentada ao card depois ──────────────────────────────────
    if (AP) {
      await etapa(inc.id, AP.id, "2026-11-27", "2026-11-30", 2);
      if (F3) await etapa(inc.id, F3.id, "2026-12-17", "2026-12-18", 3);
      const opcoes = await opcoesPelasFases(projeto.id);
      const opInc = opcoes.find((o) => o.disciplinaId === inc.id);
      const opHid = opcoes.find((o) => o.disciplinaId === hid.id);
      check(
        `4 opções: Incêndio oferece só as fases sem linha (${AP.sigla}${F3 ? ` e ${F3.sigla}` : ""})`,
        !!opInc && JSON.stringify(opInc.fases.map((f) => f.etapaId).sort()) === JSON.stringify([AP.id, ...(F3 ? [F3.id] : [])].sort()),
        opInc?.fases.map((f) => f.sigla),
      );
      check(`4 ${AP.sigla} sem agrupamento ainda; ${F3?.sigla ?? "-"} com agrupamento existente`, opInc?.fases.find((f) => f.etapaId === AP.id)?.agrupamentoExiste === false && (!F3 || opInc?.fases.find((f) => f.etapaId === F3.id)?.agrupamentoExiste === true), opInc?.fases);
      check("4 Hidráulico (sem fase) oferecido como linha única; Elétrico sem nada a gerar fica fora", opHid?.linhaUnica === true && !opcoes.some((o) => o.disciplinaId === ele.id), opcoes.map((o) => o.nome));
      const g4 = await gerarEapPelasFasesNoProjeto({
        projetoId: projeto.id,
        escolhas: [{ disciplinaId: inc.id, etapaId: AP.id }, ...(F3 ? [{ disciplinaId: inc.id, etapaId: F3.id }] : [])],
      });
      check(`4 gerar ${AP.sigla}: um agrupamento novo`, g4.agrupamentos === 1 && g4.criadas === (F3 ? 2 : 1), g4);
      const [gAP] = await grupoDa(AP.id);
      check(`4 a linha ${AP.sigla} do Incêndio entra no agrupamento novo`, !!gAP && (await linhaDo(inc.id, AP.id)).parentId === gAP.id);
      if (F3) {
        const [gF3] = await grupoDa(F3.id);
        check(`4 a linha ${F3.sigla} do Incêndio entra no agrupamento que já existia`, (await grupoDa(F3.id)).length === 1 && (await linhaDo(inc.id, F3.id)).parentId === gF3.id);
      }
    } else {
      console.log("  --  4 pulado: o catálogo não tem uma terceira fase");
    }
    const gHid = await gerarEapPelasFasesNoProjeto({ projetoId: projeto.id, escolhas: [{ disciplinaId: hid.id, etapaId: null }] });
    const linhaHid = await linhaDo(hid.id, null);
    check("4 Hidráulico vira linha única na raiz, sem fase", gHid.criadas === 1 && gHid.agrupamentos === 0 && linhaHid.parentId === null, { gHid, pai: linhaHid.parentId });
    await aposMudarEap(projeto.id, admin.id);

    // ── 5. Rascunho: duração na EAP não muda o card ──────────────────────────
    const antesRascunho = await fotoCards();
    const lEleBS = await linhaDo(ele.id, BS.id);
    await prisma.eapTarefa.update({ where: { id: lEleBS.id }, data: { duracaoDias: 8 } });
    await aposMudarEap(projeto.id, admin.id);
    const lEleBS5 = await linhaDo(ele.id, BS.id);
    check("5 a duração nova move o previsto da linha", dia(lEleBS5.fimPrevisto) !== "2026-12-04", dia(lEleBS5.fimPrevisto));
    check("5 e o card não muda (rascunho)", (await fotoCards()) === antesRascunho);

    // ── 5b. Elétrico AP: linha na EAP, fase fora do card (preparo do passo 12) ──
    if (AP) {
      const eleAP = await etapa(ele.id, AP.id, "2026-11-27", "2026-11-30", 3);
      await gerarEapPelasFasesNoProjeto({ projetoId: projeto.id, escolhas: [{ disciplinaId: ele.id, etapaId: AP.id }] });
      // recalculo-ok: o smoke tira a fase do card direto no banco (rascunho), a linha da EAP fica
      await prisma.disciplinaEtapa.delete({ where: { id: eleAP.id } });
      await aposMudarEap(projeto.id, admin.id);
      check(
        "5b Elétrico AP: linha na EAP e fase fora do card",
        (await prisma.disciplinaEtapa.count({ where: { disciplinaId: ele.id, etapaId: AP.id } })) === 0 && !!(await linhaDo(ele.id, AP.id)),
      );
    }

    // ── 6. Aprovar ───────────────────────────────────────────────────────────
    const previa = await previaDatasDosCards(projeto.id);
    check("6 a prévia lista mudanças (Elétrico BS com a duração nova)", previa.alterados.some((m) => m.id === eleBS.id), previa.alterados.map((m) => m.rotulo));
    const aprovacoes = await Promise.allSettled([aprovarCronograma(projeto.id, admin.id), aprovarCronograma(projeto.id, admin.id)]);
    const aprovou = aprovacoes.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    check("6 dois cliques em aprovar: um aprova, o outro recusa com a frase de já aprovado", aprovou.length === 1 && aprovacoes.some((r) => motivoDe(r) === MOTIVO_JA_APROVADO), aprovacoes.map(motivoDe));
    if (aprovou.length !== 1) throw new Error("A aprovação não gravou uma vez só; os checks seguintes dependem dela.");
    const r6 = aprovou[0];
    const resumo = (ms: typeof previa.alterados) => JSON.stringify(ms.map((m) => [m.id, m.depois]).sort());
    check("6 `cards.alterados` igual à prévia lida antes", resumo(r6.cards.alterados) === resumo(previa.alterados), { aprovou: r6.cards.alterados, previa: previa.alterados });
    check("6 uma linha de base só (BL-00)", r6.baselineNumero === 0 && (await prisma.eapBaseline.count({ where: { projetoId: projeto.id } })) === 1);

    const todasEtapas = await prisma.disciplinaEtapa.findMany({ where: { disciplina: { projetoId: projeto.id } }, select: { id: true, disciplinaId: true, etapaId: true, inicio: true, prazo: true } });
    for (const e of todasEtapas) {
      const l = await linhaDo(e.disciplinaId, e.etapaId);
      const nome = `${e.disciplinaId === ele.id ? "Elétrico" : "Incêndio"} ${fases.find((f) => f.id === e.etapaId)?.sigla}`;
      check(`6 ${nome}: o card recebe o combinado (linha de base)`, dia(e.inicio) === dia(l.inicioBaseline) && dia(e.prazo) === dia(l.fimBaseline), { card: [dia(e.inicio), dia(e.prazo)], base: [dia(l.inicioBaseline), dia(l.fimBaseline)] });
    }
    const hidDepois = await prisma.disciplina.findUniqueOrThrow({ where: { id: hid.id }, select: { prazo: true } });
    check("6 Hidráulico (sem fase): prazo = término da linha de base", dia(hidDepois.prazo) === dia((await linhaDo(hid.id, null)).fimBaseline), dia(hidDepois.prazo));
    const eleDepois = await prisma.disciplina.findUniqueOrThrow({ where: { id: ele.id }, select: { prazo: true } });
    const maiorEle = todasEtapas.filter((e) => e.disciplinaId === ele.id).map((e) => dia(e.prazo)!).sort().at(-1);
    check("6 prazo consolidado do Elétrico = maior prazo das fases", dia(eleDepois.prazo) === maiorEle, { prazo: dia(eleDepois.prazo), maiorEle });
    const audit = await prisma.auditLog.count({ where: { acao: "datas-do-card-pelo-cronograma", entidadeId: { in: [...todasEtapas.map((e) => e.id), hid.id] } } });
    check("6 AuditLog `datas-do-card-pelo-cronograma` uma vez por card alterado", audit === r6.cards.alterados.length && audit > 0, { audit, alterados: r6.cards.alterados.length });

    // ── 7. Trava ─────────────────────────────────────────────────────────────
    const travas = await travasDoProjeto(prisma, projeto.id);
    const esperados = todasEtapas.map((e) => chaveDoPar(e.disciplinaId, e.etapaId));
    check("7 travasDoProjeto: aprovado, com todos os pares do card que estão na base", travas.aprovado && esperados.every((k) => travas.pares.has(k)), [...travas.pares]);
    check("7 e as disciplinas (inclusive a sem fase)", [ele.id, inc.id, hid.id].every((x) => travas.disciplinas.has(x)));
    const eleBS7 = todasEtapas.find((e) => e.id === eleBS.id)!;
    const dataNova = await erroDe(() => exigirDatasDaEtapaLivres(prisma, { disciplinaId: ele.id, etapaId: BS.id, inicio: dia(eleBS7.inicio), prazo: "2026-12-31" }));
    check("7 data nova na fase travada: recusa com a frase das datas do cronograma", dataNova === MOTIVO_DATAS_DO_CRONOGRAMA, dataNova);
    const mesmas = await erroDe(() => exigirDatasDaEtapaLivres(prisma, { disciplinaId: ele.id, etapaId: BS.id, inicio: dia(eleBS7.inicio), prazo: dia(eleBS7.prazo) }));
    check("7 as mesmas datas (só o % muda) passam", mesmas === null, mesmas);
    const excluir = await erroDe(() => exigirFaseExcluivel(prisma, eleBS.id));
    check("7 excluir a fase travada: recusa com a frase própria", excluir === MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA, excluir);
    const hidStatus = await prisma.disciplina.findUniqueOrThrow({ where: { id: hid.id }, select: { status: true } });
    check("7 disciplina sem fase com linha na base: prazo travado", motivoDaDisciplina(travas, { id: hid.id, status: hidStatus.status }) === MOTIVO_PRAZO_DO_CRONOGRAMA, hidStatus);

    // ── 8. Data real / Data de Status não movem o card ───────────────────────
    const antesReal = await fotoCards();
    const lIncBS = await linhaDo(inc.id, BS.id);
    const previstoAntes = JSON.stringify((await prisma.eapTarefa.findMany({ where: { projetoId: projeto.id }, orderBy: { id: "asc" }, select: { inicioPrevisto: true, fimPrevisto: true } })).map((x) => [dia(x.inicioPrevisto), dia(x.fimPrevisto)]));
    await prisma.eapTarefa.update({ where: { id: lIncBS.id }, data: { inicioReal: d("2026-11-26"), progresso: 30, status: "and" } });
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { dataStatus: d("2026-11-27") } });
    await reagendar();
    const previstoDepois = JSON.stringify((await prisma.eapTarefa.findMany({ where: { projetoId: projeto.id }, orderBy: { id: "asc" }, select: { inicioPrevisto: true, fimPrevisto: true } })).map((x) => [dia(x.inicioPrevisto), dia(x.fimPrevisto)]));
    check("8 data real e Data de Status movem o previsto", previstoAntes !== previstoDepois);
    check("8 e o card não muda", (await fotoCards()) === antesReal);

    // ── 9. Fase reaberta + nova linha de base ────────────────────────────────
    const X = "2026-12-23";
    // Como o "Reabrir": a fase que define o prazo volta a revisão com o prazo do retrabalho.
    const eleEXAntes = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleEX.id }, select: { inicio: true } });
    // recalculo-ok: o smoke simula o "Reabrir" direto no banco
    await prisma.disciplinaEtapa.update({ where: { id: eleEX.id }, data: { prazo: d(X), status: "em_revisao" } });
    await abrirRevisao(projeto.id);
    const antesRevisao = await fotoCards();
    await prisma.eapTarefa.update({ where: { id: lEleBS.id }, data: { duracaoDias: 5 } });
    const lEleEX = await linhaDo(ele.id, EX.id);
    await prisma.eapTarefa.update({ where: { id: lEleEX.id }, data: { duracaoDias: 4 } });
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { revisaoAlterada: true } });
    await reagendar();
    check("9 revisão aberta, duração nova: o card não muda", (await fotoCards()) === antesRevisao);
    const eleBSAntesBL1 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleBS.id }, select: { inicio: true, prazo: true } });
    const r9 = await replanejar(projeto.id, admin.id, "smoke: revisão do Elétrico");
    check("9 nova linha de base é a BL-01", r9.baselineNumero === 1, r9.baselineNumero);
    const ex9 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleEX.id }, select: { inicio: true, prazo: true, status: true } });
    check("9 EX reaberta mantém o prazo do retrabalho e o status", dia(ex9.prazo) === X && ex9.status === "em_revisao" && dia(ex9.inicio) === dia(eleEXAntes.inicio), { prazo: dia(ex9.prazo), status: ex9.status });
    const bs9 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleBS.id }, select: { inicio: true, prazo: true } });
    const lBS9 = await linhaDo(ele.id, BS.id);
    check(
      "9 BS recebe o combinado novo",
      dia(bs9.inicio) === dia(lBS9.inicioBaseline) && dia(bs9.prazo) === dia(lBS9.fimBaseline) && dia(bs9.prazo) !== dia(eleBSAntesBL1.prazo),
      { card: [dia(bs9.inicio), dia(bs9.prazo)], base: [dia(lBS9.inicioBaseline), dia(lBS9.fimBaseline)], antes: dia(eleBSAntesBL1.prazo) },
    );
    check("9 o resultado lista o BS e não o EX", r9.cards.alterados.some((m) => m.id === eleBS.id) && !r9.cards.alterados.some((m) => m.id === eleEX.id), r9.cards.alterados.map((m) => m.rotulo));
    const travas9 = await travasDoProjeto(prisma, projeto.id);
    check("9 EX reaberta não está travada", motivoDaEtapa(travas9, { disciplinaId: ele.id, etapaId: EX.id, status: "em_revisao" }) === null);
    const ex9Livre = await erroDe(() => exigirDatasDaEtapaLivres(prisma, { disciplinaId: ele.id, etapaId: EX.id, inicio: dia(ex9.inicio), prazo: "2026-12-30" }));
    check("9 e aceita data nova", ex9Livre === null, ex9Livre);
    check("9 BS continua travada", motivoDaEtapa(travas9, { disciplinaId: ele.id, etapaId: BS.id, status: "aguardando" }) === MOTIVO_DATAS_DO_CRONOGRAMA);

    // ── 10. Responsável diferente ────────────────────────────────────────────
    await prisma.eapAtribuicao.create({ data: { tarefaId: lEleBS.id, userId: fora.id, papel: "pro", horasPrevistas: 4 } });
    const previa10 = await previaDatasDosCards(projeto.id);
    const avisos = previa10.avisos.filter((a) => a.tipo === "responsavel_diferente");
    check("10 pessoa fora do card na linha do Elétrico: aviso de responsável diferente", avisos.some((a) => a.texto.includes("Elétrico") && a.texto.includes(fora.name)), previa10.avisos);
    check("10 e os responsáveis do card não avisam", !avisos.some((a) => a.texto.includes(respEle.name) || a.texto.includes(respInc.name) || a.texto.includes(respHid.name)), avisos);

    // ── 11. P-08 só quando o prazo muda ──────────────────────────────────────
    const bs11 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleBS.id }, select: { inicio: true, prazo: true, status: true } });
    const hid11 = await prisma.disciplina.findUniqueOrThrow({ where: { id: hid.id }, select: { prazo: true } });
    // O prazo planejado fica ANTES das datas que o cronograma gravou no card (o cronograma só avisa `passa_prazo_projeto`).
    const planejado = [dia(bs11.inicio)!, dia(hid11.prazo)!].sort()[0];
    await prisma.projeto.update({ where: { id: projeto.id }, data: { prazoPlanejado: d(planejado) } });
    check(
      "11 BS do Elétrico e Hidráulico com prazo do cronograma depois do prazo planejado",
      dia(bs11.prazo)! > planejado && dia(hid11.prazo)! > planejado,
      { planejado, bs: dia(bs11.prazo), hid: dia(hid11.prazo) },
    );
    const so11 = await erroDe(() =>
      salvarEtapaNoBanco(
        { disciplinaId: ele.id, etapaId: BS.id, inicio: dia(bs11.inicio), prazo: dia(bs11.prazo), percentual: 45, status: bs11.status },
        admin.id,
      ),
    );
    const bs11Depois = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleBS.id }, select: { prazo: true, percentual: true } });
    check(
      "11 salvar só o % da fase travada passa",
      so11 === null && Number(bs11Depois.percentual) === 45 && dia(bs11Depois.prazo) === dia(bs11.prazo),
      { so11, pct: Number(bs11Depois.percentual) },
    );
    const ex11 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: eleEX.id }, select: { inicio: true, status: true } });
    const novoAlem = await erroDe(() =>
      salvarEtapaNoBanco(
        { disciplinaId: ele.id, etapaId: EX.id, inicio: dia(ex11.inicio), prazo: "2027-01-15", percentual: 50, status: ex11.status },
        admin.id,
      ),
    );
    check(
      "11 prazo NOVO além do planejado (fase livre) continua recusado pela P-08",
      novoAlem === "O prazo da etapa não pode ultrapassar o prazo planejado do projeto.",
      novoAlem,
    );
    // Disciplina sem fase: o que `editarDisciplina` confere quando o formulário reenvia o prazo (renomear).
    const hidPrazo = dia(hid11.prazo);
    check(
      "11 Hidráulico (sem fase) renomeado reenviando o prazo do cronograma: nem a P-08 nem a trava recusam",
      !prazoPassaDoPlanejado({ novo: hidPrazo, gravado: hidPrazo, planejado: d(planejado) }) &&
        (await motivoDoPrazoDaDisciplina(prisma, { disciplinaId: hid.id, prazo: hidPrazo })) === null,
    );
    check(
      "11 e o prazo novo do Hidráulico segue travado",
      (await motivoDoPrazoDaDisciplina(prisma, { disciplinaId: hid.id, prazo: "2026-12-31" })) === MOTIVO_PRAZO_DO_CRONOGRAMA,
    );
    await prisma.projeto.update({ where: { id: projeto.id }, data: { prazoPlanejado: null } });

    // ── 12. Fase acrescentada depois para um par já na linha de base ─────────
    if (AP) {
      const lAP = await linhaDo(ele.id, AP.id);
      const base12 = { inicio: dia(lAP.inicioBaseline), prazo: dia(lAP.fimBaseline) };
      const r12 = await salvarEtapaNoBanco(
        { disciplinaId: ele.id, etapaId: AP.id, inicio: "2027-02-01", prazo: "2027-02-05", percentual: 0 },
        admin.id,
      );
      const ap12 = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: r12.id }, select: { inicio: true, prazo: true, status: true } });
      check(
        "12 Elétrico AP nasce com o combinado da linha de base, não com as datas digitadas",
        !!base12.prazo && dia(ap12.inicio) === base12.inicio && dia(ap12.prazo) === base12.prazo,
        { card: [dia(ap12.inicio), dia(ap12.prazo)], base: base12 },
      );
      check(
        "12 e devolve as datas para a tela",
        r12.datasDoCronograma?.inicio === base12.inicio && r12.datasDoCronograma?.prazo === base12.prazo,
        r12.datasDoCronograma,
      );
      check(
        "12 a fase nova está travada",
        motivoDaEtapa(await travasDoProjeto(prisma, projeto.id), { disciplinaId: ele.id, etapaId: AP.id, status: ap12.status }) === MOTIVO_DATAS_DO_CRONOGRAMA,
        ap12.status,
      );
      check(
        "12 AuditLog `datas-do-card-pelo-cronograma` da fase nova",
        (await prisma.auditLog.count({ where: { acao: "datas-do-card-pelo-cronograma", entidadeId: r12.id } })) === 1,
      );
      const so12 = await erroDe(() =>
        salvarEtapaNoBanco(
          { disciplinaId: ele.id, etapaId: AP.id, inicio: base12.inicio, prazo: base12.prazo, percentual: 5, status: "aguardando" },
          admin.id,
        ),
      );
      check("12 depois, o % dela salva com as datas do cronograma", so12 === null, so12);
      const livre = fases.find((f) => ![BS.id, EX.id, AP.id, F3?.id].includes(f.id));
      if (livre) {
        const r12b = await salvarEtapaNoBanco(
          { disciplinaId: inc.id, etapaId: livre.id, inicio: "2026-12-07", prazo: "2026-12-08", percentual: 0 },
          admin.id,
        );
        const l12b = await prisma.disciplinaEtapa.findUniqueOrThrow({ where: { id: r12b.id }, select: { inicio: true, prazo: true, status: true } });
        check(
          `12 fase nova sem linha na base (Incêndio ${livre.sigla}): datas digitadas, livre`,
          r12b.datasDoCronograma === null &&
            dia(l12b.inicio) === "2026-12-07" &&
            dia(l12b.prazo) === "2026-12-08" &&
            motivoDaEtapa(await travasDoProjeto(prisma, projeto.id), { disciplinaId: inc.id, etapaId: livre.id, status: l12b.status }) === null,
          { r: r12b.datasDoCronograma, datas: [dia(l12b.inicio), dia(l12b.prazo)] },
        );
      } else {
        console.log("  --  12 (fase sem linha) pulado: o catálogo não tem uma quinta fase");
      }
    } else {
      console.log("  --  12 pulado: o catálogo não tem uma terceira fase");
    }
  } finally {
    const tarefas = (await prisma.eapTarefa.findMany({ where: { projetoId: projeto.id }, select: { id: true } })).map((t) => t.id);
    const disciplinas = (await prisma.disciplina.findMany({ where: { projetoId: projeto.id }, select: { id: true } })).map((x) => x.id);
    const etapas = (await prisma.disciplinaEtapa.findMany({ where: { disciplinaId: { in: disciplinas } }, select: { id: true } })).map((x) => x.id);
    await prisma.auditLog.deleteMany({ where: { entidadeId: { in: [projeto.id, ...tarefas, ...disciplinas, ...etapas] } } });
    await prisma.notificacao.deleteMany({ where: { userId: { in: pessoas } } });
    await prisma.tarefa.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.eapBaseline.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.cronogramaProjeto.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.disciplinaEtapa.deleteMany({ where: { disciplinaId: { in: disciplinas } } });
    await prisma.disciplinaResponsavel.deleteMany({ where: { disciplinaId: { in: disciplinas } } });
    await prisma.disciplina.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.projeto.delete({ where: { id: projeto.id } });
    await prisma.cliente.delete({ where: { id: cliente.id } });
    await prisma.user.deleteMany({ where: { id: { in: pessoas } } });
  }

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
