/**
 * Smoke da pausa na atividade (dividir tarefa — D1–D3 do dono) contra o banco de dev. Monta os projetos, confere e apaga.
 *
 *   1. Rascunho: a pausa grava, o motor quebra a linha em dois pedaços (`trechosPrevistos`), o término anda e a pessoa não
 *      tem hora nos dias da pausa. A sucessora com data fixada fica onde está quando não se pede "Mover também".
 *   2. Aprovado sem revisão: grava (é acompanhamento), não marca a revisão, não cria linha de base; com a revisão aberta,
 *      também não a marca como alterada.
 *   3. Aprovado: a pausa empurra a Mireli para cima de outro aprovado → aviso em cascata (origem "pausa") à coordenação do
 *      outro; a coordenação do projeto é avisada de quem não coordena ("pausou" / "tirou a pausa de").
 *   4. Recusas com a frase exata: agrupamento, marco, concluída, pausa em trabalho já feito (e `aposDias = feitos` vale).
 *   5. Corrida: duas gravações com a mesma lista lida (`pausasLidas`) → uma é recusada, também ao mesmo tempo; outra
 *      gravação na linha (que muda o `updatedAt`, como o reagendamento) não recusa a pausa.
 *   6. Desfazer no rascunho volta as pausas ao anterior (inclusive ao "sem pausa"); duplicar o projeto não leva pausas.
 *   7. Sucessora com alfinete: rascunho + "Mover também as seguintes" → anda os dias úteis que o término andou; no aprovado
 *      a data fixada não muda: a de "não iniciar antes de" anda pelo vínculo (fora de `fixadasQueFicaram`), a de início
 *      preso ("iniciar em") fica nela, em conflito, e vem em `fixadasQueFicaram`.
 *
 * Reagenda com `reagendarProjeto` (o que `aposMudarEap` faz de essencial aqui): o resto dele chama `revalidatePath`, que
 * fora do Next lança.
 *
 * Uso: npm run smoke:pausa-tarefa
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import type { notificarMuitos } from "../src/lib/notificar";
import { planoDoProjeto, reagendarProjeto } from "../src/modules/planejamento/agenda";
import { distribuirHoras } from "../src/modules/planejamento/recursos";
import {
  MOTIVO_PAUSA_AGRUPAMENTO,
  MOTIVO_PAUSA_CONCLUIDA,
  MOTIVO_PAUSA_FEITO,
  MOTIVO_PAUSA_MARCO,
  type Pausa,
} from "../src/modules/planejamento/pausas";
import {
  lerPausas,
} from "../src/modules/planejamento/pausas-schema";
import { MOTIVO_PAUSA_MUDOU, definirPausasDaLinha, gravarPausas } from "../src/modules/planejamento/pausas-service";
import { avisarCascata, fotoAntesDaPausa } from "../src/modules/planejamento/cascata-service";
import { avisarCoordenacaoDaMudanca } from "../src/modules/planejamento/planejador-service";
import { comPasso, desfazerUltimoPasso } from "../src/modules/planejamento/desfazer/service";
import { duplicarProjetoNoBanco } from "../src/modules/projetos/duplicar-service";
import { coordenadoresDoProjeto } from "../src/modules/projetos/coordenacao-queries";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

async function erroDe(f: () => Promise<unknown>): Promise<string | null> {
  try {
    await f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const tag = `smoke-pausa-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const dia = (x: Date | null) => (x ? x.toISOString().slice(0, 10) : null);
const mesmo = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Envio = { userIds: string[]; titulo: string; corpo?: string; href?: string; categoria?: string };
const envios: Envio[] = [];
const enviar: typeof notificarMuitos = async (userIds, n, opts) => {
  envios.push({ userIds: [...userIds].sort(), titulo: n.titulo, corpo: n.corpo, href: n.href, categoria: opts?.categoria });
};

async function main() {
  const usuario = (sufixo: string) =>
    prisma.user.create({ data: { name: `${tag}-${sufixo}`, email: `${tag}-${sufixo}@teste.local`, tipo: "interno", contratacao: "pj", emailVerified: false } });
  const mireli = await usuario("mireli");
  const coord = await usuario("coord");
  const coordQ = await usuario("coordQ");
  const gerencia = await usuario("gerencia");
  // O rascunho usa outra pessoa: a carga dele (rascunhos entram na foto) não cruza com o conflito do aprovado.
  const joao = await usuario("joao");
  const pessoas = [mireli, coord, coordQ, gerencia, joao].map((u) => u.id);
  await prisma.recurso.createMany({ data: [{ userId: mireli.id, capacidade: 1 }, { userId: joao.id, capacidade: 1 }] });

  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  let n = 0;
  const novoProjeto = async (sufixo: string) => {
    n++;
    return prisma.projeto.create({
      data: { codigo: `${Date.now() + n}`.slice(-6), ano: 2026, sequencial: Number(`${Date.now() + n}`.slice(-5)), nome: `${tag}-${sufixo}`, clienteId: cliente.id },
    });
  };
  const R = await novoProjeto("R");
  const A = await novoProjeto("A");
  const Q = await novoProjeto("Q");
  const projetos = [R.id, A.id, Q.id];
  const clones: string[] = [];
  // Coordenação = perfil Coordenador que enxerga o projeto. Os do smoke não têm escopo global; um Coordenador com escopo
  // global no banco coordena todos os projetos e entra na conta como `globais`.
  const globais = await coordenadoresDoProjeto(A.id);
  const esperados = (...ids: string[]) => JSON.stringify([...new Set([...ids, ...globais])].sort());
  for (const u of [coord, coordQ]) {
    await prisma.user.update({ where: { id: u.id }, data: { perfil: { connect: { chave: "coordenador" } } } });
    await prisma.permissaoUsuario.create({ data: { userId: u.id, recurso: "escopo", acao: "global", permitido: false, motivo: "smoke" } });
  }
  await prisma.projetoMembro.createMany({
    data: [
      { projetoId: R.id, userId: coord.id },
      { projetoId: A.id, userId: coord.id },
      { projetoId: Q.id, userId: coordQ.id },
    ],
  });

  const linha = (projetoId: string, nome: string, duracaoDias: number, extra: Record<string, unknown> = {}) =>
    prisma.eapTarefa.create({
      data: { projetoId, nome, tipoEap: "atv", duracaoDias, ordem: n++, inicioPrevisto: d("2027-01-11"), fimPrevisto: d("2027-01-11"), ...extra },
    });
  const comPessoa = async (tarefaId: string, horas: number, userId = mireli.id) =>
    prisma.eapAtribuicao.create({ data: { tarefaId, userId, papel: "pro", principal: true, horasPrevistas: horas, horasAutomaticas: false } });
  const pausasDe = async (id: string) => (await prisma.eapTarefa.findUniqueOrThrow({ where: { id }, select: { pausas: true } })).pausas;
  const alfineteDe = async (id: string) => dia((await prisma.eapTarefa.findUniqueOrThrow({ where: { id }, select: { restricaoData: true } })).restricaoData);

  try {
    // ── 1. Rascunho: Modelagem (4 dias, 32 h) → Entrega (vínculo + data fixada em 15/01) ──────────────────────────
    await prisma.cronogramaProjeto.create({ data: { projetoId: R.id, inicioProjeto: d("2027-01-11") } });
    const M = await linha(R.id, "Modelagem", 4);
    await comPessoa(M.id, 32, joao.id);
    const E = await linha(R.id, "Entrega", 1, { restricaoTipo: "iniciar_nao_antes_de", restricaoData: d("2027-01-15") });
    await prisma.eapDependencia.create({ data: { tarefaId: E.id, predecessoraId: M.id } });
    await reagendarProjeto(R.id, coord.id);
    const mAntes = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: M.id }, select: { fimPrevisto: true } });

    const p1: Pausa[] = [{ aposDias: 2, retomaEm: "2027-01-18" }];
    const r1 = await gravarPausas({ id: M.id, pausas: p1, moverSeguintes: false });
    await reagendarProjeto(R.id, coord.id);
    const m1 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: M.id }, select: { pausas: true, trechosPrevistos: true, fimPrevisto: true } });
    check("a pausa grava na linha (lista inteira)", mesmo(lerPausas(m1.pausas), p1) && r1.projetoId === R.id && mesmo(r1.antes, []), { m1, r1 });
    check(
      "o motor quebra em dois pedaços (11–12/01 e 18–19/01) e o término anda de 14/01 para 19/01",
      mesmo((m1.trechosPrevistos as { inicio: string; fim: string }[] | null)?.map((t) => ({ inicio: t.inicio, fim: t.fim })), [
        { inicio: "2027-01-11", fim: "2027-01-12" },
        { inicio: "2027-01-18", fim: "2027-01-19" },
      ]) &&
        dia(mAntes.fimPrevisto) === "2027-01-14" &&
        dia(m1.fimPrevisto) === "2027-01-19",
      { antes: dia(mAntes.fimPrevisto), m1 },
    );
    const plano1 = await planoDoProjeto(R.id);
    const ag = plano1?.resultado.linhas.get(M.id);
    const horas = ag && plano1 ? distribuirHoras(ag.inicio, ag.fim, 32, plano1.calendario, ag.trechos) : new Map();
    const total = [...horas.values()].reduce((s, h) => s + h, 0);
    check(
      "o João não tem hora nos dias da pausa (13, 14 e 15/01) e as 32 h continuam todas lá",
      !horas.get("2027-01-13") && !horas.get("2027-01-14") && !horas.get("2027-01-15") && horas.get("2027-01-18") === 8 && Math.abs(total - 32) < 1e-6,
      Object.fromEntries(horas),
    );
    check("\"Só esta tarefa\": a data fixada da Entrega fica em 15/01", (await alfineteDe(E.id)) === "2027-01-15" && r1.movidas === 0);
    check("no rascunho, não há fixadas \"que ficaram\" para avisar", r1.fixadasQueFicaram.length === 0, r1);
    check("rascunho: a foto da cascata não é tirada (só o aprovado avisa)", (await fotoAntesDaPausa(M.id, [{ aposDias: 1, retomaEm: "2027-01-20" }])) === null);

    // ── 7a. Rascunho + "Mover também as seguintes" ──────────────────────────────────────────────────────────────────
    const r7 = await gravarPausas({ id: M.id, pausas: [{ aposDias: 2, retomaEm: "2027-01-20" }], moverSeguintes: true });
    await reagendarProjeto(R.id, coord.id);
    const m7 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: M.id }, select: { fimPrevisto: true } });
    check(
      "rascunho + \"Mover também\": o término andou 2 dias úteis (19 → 21/01) e a data fixada da Entrega também (15 → 19/01)",
      dia(m7.fimPrevisto) === "2027-01-21" && (await alfineteDe(E.id)) === "2027-01-19" && r7.movidas === 1,
      { fim: dia(m7.fimPrevisto), alfinete: await alfineteDe(E.id), r7 },
    );

    // ── 4. Recusas ──────────────────────────────────────────────────────────────────────────────────────────────────
    const pausa = [{ aposDias: 1, retomaEm: "2027-01-20" }];
    const G = await prisma.eapTarefa.create({ data: { projetoId: R.id, nome: "Grupo", tipoEap: "disc", ordem: n++, inicioPrevisto: d("2027-01-11"), fimPrevisto: d("2027-01-11") } });
    await linha(R.id, "Filha", 2, { parentId: G.id });
    const marco = await linha(R.id, "Marco", 0, { tipoEap: "mrc" });
    const concluida = await linha(R.id, "Concluída", 3, { status: "con", progresso: 100 });
    const andando = await linha(R.id, "Em andamento", 4, { status: "and", progresso: 50 });
    check("agrupamento: recusado com a frase", (await erroDe(() => definirPausasDaLinha({ id: G.id, pausas: pausa }))) === MOTIVO_PAUSA_AGRUPAMENTO);
    check("marco: recusado com a frase", (await erroDe(() => definirPausasDaLinha({ id: marco.id, pausas: pausa }))) === MOTIVO_PAUSA_MARCO);
    check("concluída: recusada com a frase", (await erroDe(() => definirPausasDaLinha({ id: concluida.id, pausas: pausa }))) === MOTIVO_PAUSA_CONCLUIDA);
    check(
      "50% de 4 dias = 2 feitos: pausa depois de 1 dia cai em trabalho feito",
      (await erroDe(() => definirPausasDaLinha({ id: andando.id, pausas: pausa }))) === MOTIVO_PAUSA_FEITO,
    );
    check(
      "pausa logo depois do feito (aposDias = feitos) vale",
      (await erroDe(() => definirPausasDaLinha({ id: andando.id, pausas: [{ aposDias: 2, retomaEm: "2027-01-20" }] }))) === null,
    );
    check("as recusas não gravaram nada", (await pausasDe(G.id)) === null && (await pausasDe(marco.id)) === null && (await pausasDe(concluida.id)) === null);

    // ── 5. Corrida ──────────────────────────────────────────────────────────────────────────────────────────────────
    const C = await linha(R.id, "Corrida", 4);
    const lido = lerPausas(await pausasDe(C.id));
    // Outra gravação na linha depois da leitura (o reagendamento faz isso a cada data que anda): não é mudança na pausa.
    await prisma.eapTarefa.update({ where: { id: C.id }, data: { nome: "Corrida (renomeada)" } });
    const primeira = await erroDe(() => definirPausasDaLinha({ id: C.id, pausas: [{ aposDias: 1, retomaEm: "2027-01-20" }], pausasLidas: lido }));
    const segunda = await erroDe(() => definirPausasDaLinha({ id: C.id, pausas: [{ aposDias: 2, retomaEm: "2027-01-21" }], pausasLidas: lido }));
    check(
      "duas gravações com a mesma lista lida: a primeira vale (a renomeação no meio não recusa), a segunda é recusada",
      primeira === null && segunda === MOTIVO_PAUSA_MUDOU && mesmo(lerPausas(await pausasDe(C.id)), [{ aposDias: 1, retomaEm: "2027-01-20" }]),
      { primeira, segunda },
    );
    // Ao mesmo tempo: a linha travada (FOR UPDATE) põe as duas em fila, e a segunda vê a primeira.
    const lido2 = lerPausas(await pausasDe(C.id));
    const juntas = await Promise.all([
      erroDe(() => definirPausasDaLinha({ id: C.id, pausas: [{ aposDias: 2, retomaEm: "2027-01-22" }], pausasLidas: lido2 })),
      erroDe(() => definirPausasDaLinha({ id: C.id, pausas: [{ aposDias: 3, retomaEm: "2027-01-25" }], pausasLidas: lido2 })),
    ]);
    check(
      "duas gravações ao mesmo tempo com a mesma lista lida: uma vale, a outra é recusada",
      juntas.filter((e) => e === null).length === 1 && juntas.filter((e) => e === MOTIVO_PAUSA_MUDOU).length === 1,
      juntas,
    );

    // ── 6. Desfazer e duplicar ──────────────────────────────────────────────────────────────────────────────────────
    const U = await linha(R.id, "Revisão", 3);
    await reagendarProjeto(R.id, coord.id);
    const passo = { projetoId: R.id, userId: coord.id, rotulo: 'Pausar "Revisão"' };
    const pu1 = [{ aposDias: 1, retomaEm: "2027-01-20" }];
    await comPasso(passo, async () => {
      await gravarPausas({ id: U.id, pausas: pu1, moverSeguintes: false });
      await reagendarProjeto(R.id, coord.id);
    });
    await comPasso(passo, async () => {
      await gravarPausas({ id: U.id, pausas: [...pu1, { aposDias: 2, retomaEm: "2027-01-25" }], moverSeguintes: false });
      await reagendarProjeto(R.id, coord.id);
    });
    await desfazerUltimoPasso(R.id, coord.id);
    check("desfazer volta à pausa anterior", mesmo(lerPausas(await pausasDe(U.id)), pu1), await pausasDe(U.id));
    await desfazerUltimoPasso(R.id, coord.id);
    check("desfazer de novo volta a \"sem pausa\" (nulo no banco)", (await pausasDe(U.id)) === null, await pausasDe(U.id));

    const dup = await duplicarProjetoNoBanco(
      { id: R.id, copiarResponsaveis: false, copiarMembros: false, copiarComposicao: false, copiarEap: true, inicioCronograma: "2027-01-11" },
      gerencia.id,
    );
    clones.push(dup.id);
    const linhasDup = await prisma.eapTarefa.findMany({ where: { projetoId: dup.id }, select: { nome: true, pausas: true } });
    check(
      "duplicar o projeto copia a EAP sem as pausas",
      linhasDup.some((l) => l.nome === "Modelagem") && linhasDup.every((l) => l.pausas === null),
      linhasDup,
    );

    // ── 2/3/7b. Aprovado ────────────────────────────────────────────────────────────────────────────────────────────
    // A (aprovado): Detalhamento 11–14/01, 8 h/dia da Mireli → Fixada ("não iniciar antes de" 15/01, sem pessoa) e Presa
    // ("iniciar em" 15/01, sem pessoa), as duas pelo vínculo.
    // Q (aprovado): Compatibilização 15–21/01, 8 h/dia da Mireli. Sem conflito antes da pausa.
    await prisma.cronogramaProjeto.create({ data: { projetoId: A.id, inicioProjeto: d("2027-01-11"), aprovado: true } });
    const L = await linha(A.id, "Detalhamento", 4);
    await comPessoa(L.id, 32);
    const F = await linha(A.id, "Fixada", 1, { restricaoTipo: "iniciar_nao_antes_de", restricaoData: d("2027-01-15") });
    await prisma.eapDependencia.create({ data: { tarefaId: F.id, predecessoraId: L.id } });
    const PR = await linha(A.id, "Presa", 1, { restricaoTipo: "iniciar_em", restricaoData: d("2027-01-15") });
    await prisma.eapDependencia.create({ data: { tarefaId: PR.id, predecessoraId: L.id } });
    await reagendarProjeto(A.id, coord.id);
    await prisma.cronogramaProjeto.create({ data: { projetoId: Q.id, inicioProjeto: d("2027-01-15"), aprovado: true } });
    const LQ = await linha(Q.id, "Compatibilização", 5);
    await comPessoa(LQ.id, 40);
    await reagendarProjeto(Q.id, coordQ.id);
    const inicioQ = (await planoDoProjeto(Q.id))?.resultado.linhas.get(LQ.id)?.inicio;
    const baselinesAntes = await prisma.eapBaseline.count({ where: { projetoId: A.id } });

    const pa: Pausa[] = [{ aposDias: 2, retomaEm: "2027-01-18" }];
    const foto = await fotoAntesDaPausa(L.id, pa);
    check("aprovado: a foto de antes é tirada, sem conflito", foto != null && foto.sobrecargas.length === 0, foto?.sobrecargas);
    const ra = await gravarPausas({ id: L.id, pausas: pa, moverSeguintes: true });
    await reagendarProjeto(A.id, gerencia.id);
    const cronA = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: A.id }, select: { aprovado: true, emRevisao: true, revisaoAlterada: true } });
    const la = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: L.id }, select: { pausas: true, fimPrevisto: true } });
    check(
      "aprovado sem revisão: a pausa grava e o término anda (14 → 19/01)",
      mesmo(lerPausas(la.pausas), pa) && dia(la.fimPrevisto) === "2027-01-19",
      la,
    );
    check(
      "acompanhamento: a revisão não é aberta nem marcada, nenhuma linha de base nova",
      cronA.aprovado && !cronA.emRevisao && !cronA.revisaoAlterada && (await prisma.eapBaseline.count({ where: { projetoId: A.id } })) === baselinesAntes,
      cronA,
    );
    const planoA = await planoDoProjeto(A.id);
    const fA = planoA?.resultado.linhas.get(F.id);
    const prA = planoA?.resultado.linhas.get(PR.id);
    check(
      "aprovado fechado: \"Mover também\" é ignorado, nenhuma data fixada muda",
      (await alfineteDe(F.id)) === "2027-01-15" && (await alfineteDe(PR.id)) === "2027-01-15" && ra.movidas === 0,
      { fixada: await alfineteDe(F.id), presa: await alfineteDe(PR.id), ra },
    );
    check(
      "\"não iniciar antes de\" anda pelo vínculo (15 → 20/01) e não vem em fixadasQueFicaram; a de \"iniciar em\" fica em 15/01, em conflito, e vem",
      fA?.inicio === "2027-01-20" && prA?.inicio === "2027-01-15" && prA.conflitoRestricao && mesmo(ra.fixadasQueFicaram, [{ id: PR.id, nome: "Presa" }]),
      { fixada: fA?.inicio, presa: prA?.inicio, conflito: prA?.conflitoRestricao, ficaram: ra.fixadasQueFicaram },
    );

    const cascata = await avisarCascata({ antes: foto, origem: "pausa", autorId: gerencia.id, verCargaDaEquipe: async () => true, enviar });
    const comQ = cascata?.conflitos.find((c) => c.outro?.codigo === Q.codigo);
    check(
      "a pausa empurra a Mireli para cima do Q: conflito novo em 18 e 19/01, origem pausa",
      cascata?.origem === "pausa" && comQ != null && mesmo(comQ.dias, ["2027-01-18", "2027-01-19"]) && comQ.coordenacaoAvisada,
      cascata,
    );
    check(
      "a coordenação do Q recebe (categoria conflito_recurso), o texto fala da pausa e o Q não muda de data",
      envios.length === 1 &&
        envios[0].userIds.join() === JSON.parse(esperados(coordQ.id)).join() &&
        envios[0].categoria === "conflito_recurso" &&
        /pausa registrada/.test(envios[0].corpo ?? "") &&
        (await planoDoProjeto(Q.id))?.resultado.linhas.get(LQ.id)?.inicio === inicioQ,
      envios,
    );
    check("a mesma lista de pausas de novo não tira foto", (await fotoAntesDaPausa(L.id, pa)) === null);

    envios.length = 0;
    const avisados = await avisarCoordenacaoDaMudanca({ projetoId: A.id, autorId: gerencia.id, mudanca: { tipo: "pausa", tarefa: "Detalhamento", pausas: pa } }, enviar);
    check(
      "quem não coordena pausou: a coordenação do projeto recebe \"pausou\", categoria alteracao_cronograma",
      avisados > 0 &&
        envios.length === 1 &&
        envios[0].userIds.join() === JSON.parse(esperados(coord.id)).join() &&
        envios[0].categoria === "alteracao_cronograma" &&
        (envios[0].corpo ?? "").includes('pausou "Detalhamento"'),
      envios,
    );
    envios.length = 0;
    await avisarCoordenacaoDaMudanca({ projetoId: A.id, autorId: gerencia.id, mudanca: { tipo: "pausa", tarefa: "Detalhamento", pausas: [] } }, enviar);
    check("tirar a pausa: \"tirou a pausa de\"", (envios[0]?.corpo ?? "").includes('tirou a pausa de "Detalhamento"'), envios);

    // Revisão aberta: a pausa também não marca a revisão como alterada (não é plano).
    await prisma.cronogramaProjeto.update({ where: { projetoId: A.id }, data: { emRevisao: true, revisaoAlterada: false } });
    await gravarPausas({ id: L.id, pausas: [], moverSeguintes: false });
    const cronR = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: A.id }, select: { revisaoAlterada: true } });
    check("revisão aberta: tirar a pausa grava e não marca a revisão como alterada", (await pausasDe(L.id)) === null && !cronR.revisaoAlterada, cronR);
    await prisma.cronogramaProjeto.update({ where: { projetoId: A.id }, data: { emRevisao: false, revisaoAlterada: false } });
  } finally {
    const todos = [...projetos, ...clones];
    await prisma.notificacao.deleteMany({ where: { userId: { in: pessoas } } });
    await prisma.tarefa.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.eapPassoDesfazer.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.eapBaseline.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.eapAtribuicao.deleteMany({ where: { tarefa: { projetoId: { in: todos } } } });
    await prisma.eapDependencia.deleteMany({ where: { tarefa: { projetoId: { in: todos } } } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: { in: todos }, parentId: { not: null } } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.cronogramaSaudeSnapshot.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.cronogramaProjeto.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.projetoMembro.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.disciplina.deleteMany({ where: { projetoId: { in: todos } } });
    await prisma.projeto.deleteMany({ where: { id: { in: todos } } });
    await prisma.cliente.delete({ where: { id: cliente.id } });
    await prisma.recurso.deleteMany({ where: { userId: { in: pessoas } } });
    await prisma.permissaoUsuario.deleteMany({ where: { userId: { in: pessoas } } });
    await prisma.user.deleteMany({ where: { id: { in: pessoas } } });
  }

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());
