/**
 * Smoke da anotação na linha da EAP (spec `docs/superpowers/specs/2026-12-03-anotacoes-eap-design.md`) contra o banco de
 * dev. Monta os dados, confere e apaga.
 *
 *   1. Grava o texto sem os espaços das pontas (as quebras de dentro ficam); em branco grava nulo.
 *   2. Trava pelo CONTEÚDO: com o texto lido velho, recusa com a frase e não mexe no banco; um reagendamento entre a leitura
 *      e a gravação (que regrava a linha) não recusa. Linha inexistente recusa com "Linha não encontrada.".
 *   3. Corrida: duas gravações simultâneas com o mesmo texto lido → exatamente uma passa.
 *   4. Aprovado (fechado e com a revisão aberta): grava, sem mexer em `emRevisao`/`revisaoAlterada`, sem linha de base nova
 *      e sem passo de desfazer.
 *   5. Rascunho: desfazer a exclusão de uma linha anotada a recria com a mesma anotação e religa a entrada do diário.
 *   6. Diário: a entrada ligada guarda o rótulo `ATV-… · nome`; linha de outro projeto é recusada; apagar a linha zera o
 *      vínculo e deixa o rótulo.
 *   7. Duplicar o projeto não copia anotações.
 *
 * Uso: npm run smoke:anotacoes-eap
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reagendarProjeto } from "../src/modules/planejamento/agenda";
import { MOTIVO_ANOTACAO_MUDOU, MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO } from "../src/modules/planejamento/anotacao";
import { salvarAnotacaoNoBanco } from "../src/modules/planejamento/anotacao-service";
import { comPasso, desfazerUltimoPasso } from "../src/modules/planejamento/desfazer/service";
import { gravarEntradaCoordenacao } from "../src/modules/projetos/diario/service";
import { duplicarProjetoNoBanco } from "../src/modules/projetos/duplicar-service";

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

const tag = `smoke-anotacao-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

async function main() {
  const usuario = (sufixo: string) =>
    prisma.user.create({ data: { name: `${tag}-${sufixo}`, email: `${tag}-${sufixo}@teste.local`, tipo: "interno", contratacao: "pj", emailVerified: false } });
  const coord = await usuario("coord");
  const pessoas = [coord.id];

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
  const projetos = [R.id, A.id];
  const clones: string[] = [];

  const linha = (projetoId: string, nome: string, duracaoDias: number, extra: Record<string, unknown> = {}) =>
    prisma.eapTarefa.create({
      data: { projetoId, nome, tipoEap: "atv", duracaoDias, ordem: n++, inicioPrevisto: d("2027-01-11"), fimPrevisto: d("2027-01-11"), ...extra },
    });
  const anotacaoDe = async (id: string) => (await prisma.eapTarefa.findUniqueOrThrow({ where: { id }, select: { anotacao: true } })).anotacao;

  try {
    // ── 1. Grava normalizado ───────────────────────────────────────────────────────────────────────────────────────
    await prisma.cronogramaProjeto.create({ data: { projetoId: R.id, inicioProjeto: d("2027-01-11") } });
    const M = await linha(R.id, "Modelagem superestrutura", 4);
    const r1 = await salvarAnotacaoNoBanco({ id: M.id, texto: "  pendências\n- a\n- b  ", anotacaoLida: null });
    check(
      "grava sem os espaços das pontas, com as quebras de dentro",
      (await anotacaoDe(M.id)) === "pendências\n- a\n- b" && r1.anotacao === "pendências\n- a\n- b" && r1.projetoId === R.id,
      r1,
    );
    const r1b = await salvarAnotacaoNoBanco({ id: M.id, texto: "   ", anotacaoLida: "pendências\n- a\n- b" });
    check("em branco grava nulo", (await anotacaoDe(M.id)) === null && r1b.anotacao === null, r1b);

    // ── 2. Trava pelo conteúdo ──────────────────────────────────────────────────────────────────────────────────────
    await salvarAnotacaoNoBanco({ id: M.id, texto: "data estimada pelo cliente", anotacaoLida: null });
    const velha = await erroDe(() => salvarAnotacaoNoBanco({ id: M.id, texto: "outra coisa", anotacaoLida: null }));
    check(
      "texto lido velho: recusa com a frase e o banco fica como estava",
      velha === MOTIVO_ANOTACAO_MUDOU && (await anotacaoDe(M.id)) === "data estimada pelo cliente",
      { velha, banco: await anotacaoDe(M.id) },
    );
    await reagendarProjeto(R.id, coord.id);
    const depoisDoReagendamento = await erroDe(() =>
      salvarAnotacaoNoBanco({ id: M.id, texto: "data estimada pelo cliente (confirmar)", anotacaoLida: "data estimada pelo cliente" }),
    );
    check(
      "o reagendamento entre a leitura e a gravação não recusa",
      depoisDoReagendamento === null && (await anotacaoDe(M.id)) === "data estimada pelo cliente (confirmar)",
      depoisDoReagendamento,
    );
    check(
      "linha inexistente: \"Linha não encontrada.\"",
      (await erroDe(() => salvarAnotacaoNoBanco({ id: "nao-existe", texto: "x", anotacaoLida: null }))) === "Linha não encontrada.",
    );

    // ── 3. Corrida ──────────────────────────────────────────────────────────────────────────────────────────────────
    const C = await linha(R.id, "Corrida", 2);
    const resultados = await Promise.all([
      erroDe(() => salvarAnotacaoNoBanco({ id: C.id, texto: "da aba 1", anotacaoLida: null })),
      erroDe(() => salvarAnotacaoNoBanco({ id: C.id, texto: "da aba 2", anotacaoLida: null })),
    ]);
    const passaram = resultados.filter((r) => r === null).length;
    const banco = await anotacaoDe(C.id);
    check(
      "duas gravações ao mesmo tempo com o mesmo texto lido: uma passa, a outra recebe a frase",
      passaram === 1 && resultados.includes(MOTIVO_ANOTACAO_MUDOU) && (banco === "da aba 1" || banco === "da aba 2"),
      { resultados, banco },
    );

    // ── 4. Aprovado ─────────────────────────────────────────────────────────────────────────────────────────────────
    await prisma.cronogramaProjeto.create({ data: { projetoId: A.id, inicioProjeto: d("2027-01-11"), aprovado: true } });
    const L = await linha(A.id, "Detalhamento", 3, { idCorporativo: `${tag}-ATV` });
    await reagendarProjeto(A.id, coord.id);
    const foto = async () => {
      const c = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: A.id }, select: { emRevisao: true, revisaoAlterada: true } });
      return {
        ...c,
        baselines: await prisma.eapBaseline.count({ where: { projetoId: A.id } }),
        passos: await prisma.eapPassoDesfazer.count({ where: { projetoId: A.id } }),
      };
    };
    const antesAprovado = await foto();
    const r4 = await erroDe(() => salvarAnotacaoNoBanco({ id: L.id, texto: "previsão estimada pelo cliente", anotacaoLida: null }));
    const depoisAprovado = await foto();
    check(
      "aprovado fechado: grava sem mexer na revisão, na linha de base e no desfazer",
      r4 === null && (await anotacaoDe(L.id)) === "previsão estimada pelo cliente" && JSON.stringify(antesAprovado) === JSON.stringify(depoisAprovado),
      { r4, antesAprovado, depoisAprovado },
    );
    await prisma.cronogramaProjeto.update({ where: { projetoId: A.id }, data: { emRevisao: true, revisaoAlterada: false } });
    const antesRevisao = await foto();
    const r4b = await erroDe(() =>
      salvarAnotacaoNoBanco({ id: L.id, texto: "previsão confirmada", anotacaoLida: "previsão estimada pelo cliente" }),
    );
    const depoisRevisao = await foto();
    check(
      "revisão aberta: grava e não marca a revisão como alterada",
      r4b === null && JSON.stringify(antesRevisao) === JSON.stringify(depoisRevisao) && !depoisRevisao.revisaoAlterada,
      { r4b, antesRevisao, depoisRevisao },
    );
    await prisma.cronogramaProjeto.update({ where: { projetoId: A.id }, data: { emRevisao: false, revisaoAlterada: false } });

    // ── 5. Desfazer recria a linha com a anotação ───────────────────────────────────────────────────────────────────
    const X = await linha(R.id, "Some e volta", 2);
    await salvarAnotacaoNoBanco({ id: X.id, texto: "não pode sumir", anotacaoLida: null });
    const doX = await gravarEntradaCoordenacao({ projetoId: R.id, autorId: coord.id, data: "2027-01-12", texto: "não pode sumir", eapTarefaId: X.id });
    await comPasso({ projetoId: R.id, userId: coord.id, rotulo: 'Excluir "Some e volta"' }, async () => {
      await prisma.eapTarefa.delete({ where: { id: X.id } });
    });
    check("a linha saiu", (await prisma.eapTarefa.count({ where: { id: X.id } })) === 0);
    await desfazerUltimoPasso(R.id, coord.id);
    check("desfazer recria a linha com a mesma anotação", (await anotacaoDe(X.id)) === "não pode sumir");
    const religada = await prisma.diarioEntrada.findUniqueOrThrow({ where: { id: doX.id }, select: { eapTarefaId: true } });
    check("desfazer religa a entrada do diário à linha recriada", religada.eapTarefaId === X.id, religada);

    // ── 6. Diário ligado à atividade ────────────────────────────────────────────────────────────────────────────────
    const entrada = await gravarEntradaCoordenacao({ projetoId: A.id, autorId: coord.id, data: "2027-01-12", texto: "previsão confirmada", eapTarefaId: L.id });
    const gravada = await prisma.diarioEntrada.findUniqueOrThrow({ where: { id: entrada.id }, select: { disciplinaId: true, eapTarefaId: true, eapTarefaRotulo: true } });
    check(
      "a entrada vai ao diário da coordenação com o rótulo da atividade",
      gravada.disciplinaId === null && gravada.eapTarefaId === L.id && gravada.eapTarefaRotulo === `${tag}-ATV · Detalhamento`,
      gravada,
    );
    const deOutro = await erroDe(() => gravarEntradaCoordenacao({ projetoId: R.id, autorId: coord.id, data: "2027-01-12", texto: "x", eapTarefaId: L.id }));
    check("linha de outro projeto: recusa com a frase", deOutro === MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO, deOutro);
    await prisma.eapTarefa.delete({ where: { id: L.id } });
    const orfa = await prisma.diarioEntrada.findUniqueOrThrow({ where: { id: entrada.id }, select: { eapTarefaId: true, eapTarefaRotulo: true } });
    check(
      "apagar a linha zera o vínculo e deixa o rótulo",
      orfa.eapTarefaId === null && orfa.eapTarefaRotulo === `${tag}-ATV · Detalhamento`,
      orfa,
    );

    // ── 7. Duplicar não copia ───────────────────────────────────────────────────────────────────────────────────────
    const dup = await duplicarProjetoNoBanco(
      { id: R.id, copiarResponsaveis: false, copiarMembros: false, copiarComposicao: false, copiarEap: true, inicioCronograma: "2027-01-11" },
      coord.id,
    );
    clones.push(dup.id);
    const linhasDup = await prisma.eapTarefa.findMany({ where: { projetoId: dup.id }, select: { nome: true, anotacao: true } });
    check(
      "duplicar o projeto copia a EAP sem as anotações",
      linhasDup.some((l) => l.nome === "Some e volta") && linhasDup.every((l) => l.anotacao === null),
      linhasDup,
    );
  } finally {
    const todos = [...projetos, ...clones];
    await prisma.diarioEntrada.deleteMany({ where: { projetoId: { in: todos } } });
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
    await prisma.permissaoUsuario.deleteMany({ where: { userId: { in: pessoas } } });
    await prisma.user.deleteMany({ where: { id: { in: pessoas } } });
  }

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());
