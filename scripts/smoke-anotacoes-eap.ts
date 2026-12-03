/**
 * Smoke da anotação na linha da EAP (spec `docs/superpowers/specs/2026-12-03-anotacoes-eap-design.md`) contra o banco de
 * dev. Monta os dados, confere e apaga.
 *
 *   1. Grava o texto sem os espaços das pontas (as quebras de dentro ficam); em branco grava nulo.
 *   2. Trava pelo CONTEÚDO: com o texto lido velho, recusa com a frase e não mexe no banco; um reagendamento entre a leitura
 *      e a gravação (que regrava a linha) não recusa. Linha inexistente recusa com "Linha não encontrada.".
 *   3. Corrida: duas gravações simultâneas com o mesmo texto lido → exatamente uma passa.
 *
 * Uso: npm run smoke:anotacoes-eap
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reagendarProjeto } from "../src/modules/planejamento/agenda";
import { MOTIVO_ANOTACAO_MUDOU } from "../src/modules/planejamento/anotacao";
import { salvarAnotacaoNoBanco } from "../src/modules/planejamento/anotacao-service";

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
  const projetos = [R.id];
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
