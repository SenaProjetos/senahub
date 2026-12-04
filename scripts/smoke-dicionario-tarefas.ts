/**
 * Smoke do dicionário de tarefas (spec docs/superpowers/specs/2026-12-03-dicionario-tarefas-design.md) contra o banco de
 * dev. Monta o que precisa, confere e apaga o que criou.
 *
 *   1. Carga: idempotente (duas rodadas, a segunda não cria nada); GEN existe com o id fixo.
 *   2. Gestão: nome repetido recusado, versão velha recusada, GEN intocável, renomear item renomeia as linhas de dois
 *      projetos e o título do card gerado; só conta principal (superusuário ou sócio) passa no gate das actions.
 *   3. Linha da EAP: escolher troca o nome, GEN mantém; disciplina vazia preenchida e preenchida intacta; plano aprovado
 *      aceita sem abrir revisão; corrida pelo item lido; nome travado; linha inserida nasce GEN; aviso do verificador.
 *
 * Uso: npm run smoke:dicionario-tarefas
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { carregarDicionario } from "../src/modules/planejamento/dicionario/carga-service";
import { CODIGO_GEN, ID_GEN, MOTIVO_GEN_FIXO, MOTIVO_NOME_REPETIDO } from "../src/modules/planejamento/dicionario/regras";
import {
  MOTIVO_ITEM_MUDOU,
  criarItemNoBanco,
  definirAtivoNoBanco,
  editarItemNoBanco,
} from "../src/modules/planejamento/dicionario/service";
import { ehContaPrincipal } from "../src/lib/conta-principal";
import { sincronizarCards } from "../src/modules/planejamento/recursos-service";
import { MOTIVO_LINHA_MUDOU, definirTarefaDaLinha } from "../src/modules/planejamento/dicionario/escolha-service";
import { MOTIVO_NOME_DO_DICIONARIO } from "../src/modules/planejamento/dicionario/regras";
import { editarLinhaNoBanco } from "../src/modules/planejamento/linha-service";
import { inserirLinhaAcima } from "../src/modules/planejamento/arvore-service";
import { avaliarQualidade } from "../src/modules/planejamento/service";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

export async function erroDe(f: () => Promise<unknown>): Promise<string | null> {
  try {
    await f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function carga() {
  console.log("1. Carga inicial");
  await carregarDicionario(prisma, { gravar: true });
  const antes = await prisma.tarefaDicionario.count();
  const r = await carregarDicionario(prisma, { gravar: true });
  check("a segunda rodada não cria nada", r.itensCriados.length === 0 && r.sistemasCriados.length === 0, r);
  check("a contagem não muda", (await prisma.tarefaDicionario.count()) === antes);
  const gen = await prisma.tarefaDicionario.findUnique({ where: { id: ID_GEN } });
  check("GEN existe com o id fixo", gen?.codigo === CODIGO_GEN && gen.ativo, gen);
}

const tag = `smoke-dic-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
let ordem = 0;

/** O que cada seção usa e o `finally` apaga. */
type Fixture = {
  pessoa: { id: string };
  clienteId: string;
  projetos: string[];
  itens: string[];
  tipoMod: string;
  estId: string;
};

async function montar(): Promise<Fixture> {
  const pessoa = await prisma.user.create({
    data: { name: `${tag}-p`, email: `${tag}-p@teste.local`, tipo: "interno", contratacao: "pj", emailVerified: false },
  });
  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const tipoMod = (await prisma.eapCatalogo.findFirstOrThrow({ where: { categoria: "tipo_atividade", sigla: "MOD", projetoId: null } })).id;
  const estId = (await prisma.disciplinaCatalogo.findFirstOrThrow({ where: { codigo: "EST" } })).id;
  return { pessoa, clienteId: cliente.id, projetos: [], itens: [], tipoMod, estId };
}

async function novoProjeto(f: Fixture, sufixo: string, aprovado = false) {
  const n = f.projetos.length + 1;
  const p = await prisma.projeto.create({
    data: {
      codigo: `${Date.now() + n}`.slice(-6),
      ano: 2026,
      sequencial: Number(`${Date.now() + n}`.slice(-5)),
      nome: `${tag}-${sufixo}`,
      clienteId: f.clienteId,
    },
  });
  f.projetos.push(p.id);
  await prisma.cronogramaProjeto.create({ data: { projetoId: p.id, inicioProjeto: d("2027-01-11"), aprovado } });
  return p.id;
}

async function novaLinha(projetoId: string, nome: string, extra: Record<string, unknown> = {}) {
  return prisma.eapTarefa.create({
    data: { projetoId, nome, tipoEap: "atv", duracaoDias: 2, ordem: ordem++, inicioPrevisto: d("2027-01-11"), fimPrevisto: d("2027-01-11"), ...extra },
  });
}

async function novoItem(f: Fixture, codigo: string, nome: string) {
  const r = await criarItemNoBanco(
    { codigo, nome, disciplinaCatalogoId: f.estId, tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null },
    f.pessoa.id,
  );
  f.itens.push(r.id);
  return r.id;
}

const versaoDe = async (id: string) => (await prisma.tarefaDicionario.findUniqueOrThrow({ where: { id } })).versao;

async function gestao(f: Fixture) {
  console.log("2. Gestão do dicionário");
  const item = await novoItem(f, "ZZA·MOD·GER", `${tag} Modelagem de teste`);
  check(
    "nome repetido na mesma disciplina é recusado",
    (await erroDe(() => novoItem(f, "ZZA·MOD·GER-02", `${tag} MODELAGEM de teste`))) === MOTIVO_NOME_REPETIDO,
  );
  check("código repetido é recusado", ((await erroDe(() => novoItem(f, "ZZA·MOD·GER", `${tag} outro`))) ?? "").includes("Já existe"));

  const P1 = await novoProjeto(f, "P1", true);
  const P2 = await novoProjeto(f, "P2");
  const l1 = await novaLinha(P1, "antigo", { tarefaDicionarioId: item });
  await prisma.eapAtribuicao.create({ data: { tarefaId: l1.id, userId: f.pessoa.id, papel: "pro", principal: true, horasPrevistas: 8 } });
  const l2 = await novaLinha(P2, "antigo 2", { tarefaDicionarioId: item });
  const agrupamento = await novaLinha(P2, "grupo", { tarefaDicionarioId: item, tipoEap: "fas" });
  await sincronizarCards(prisma, P1, f.pessoa.id);

  const v = await versaoDe(item);
  const novoNome = `${tag} Modelagem renomeada`;
  const r = await editarItemNoBanco({ id: item, versao: v, nome: novoNome, tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null }, f.pessoa.id);
  check("renomear conta as duas linhas de atividade", r.linhasRenomeadas === 2, r);
  const nomes = await prisma.eapTarefa.findMany({ where: { id: { in: [l1.id, l2.id, agrupamento.id] } }, select: { id: true, nome: true } });
  check("as linhas passam a ter o nome novo", nomes.filter((x) => x.id !== agrupamento.id).every((x) => x.nome === novoNome), nomes);
  check("o agrupamento não é renomeado", nomes.find((x) => x.id === agrupamento.id)?.nome === "grupo");
  const card = await prisma.tarefa.findFirst({ where: { eapTarefaId: l1.id }, select: { titulo: true } });
  check("o card da linha segue o nome novo", card?.titulo === novoNome, card);

  check(
    "editar com versão velha é recusado",
    (await erroDe(() => editarItemNoBanco({ id: item, versao: v, nome: `${tag} x`, tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null }, f.pessoa.id))) ===
      MOTIVO_ITEM_MUDOU,
  );
  check(
    "GEN não se edita",
    (await erroDe(() => editarItemNoBanco({ id: ID_GEN, versao: 1, nome: "x", tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null }, f.pessoa.id))) ===
      MOTIVO_GEN_FIXO,
  );
  check("GEN não se desativa", (await erroDe(() => definirAtivoNoBanco({ id: ID_GEN, versao: 1, ativo: false }))) === MOTIVO_GEN_FIXO);
  await definirAtivoNoBanco({ id: item, versao: await versaoDe(item), ativo: false });
  check("desativar não mexe nas linhas", (await prisma.eapTarefa.count({ where: { tarefaDicionarioId: item } })) === 3);

  check("superusuário e sócio passam no gate; os demais não", [
    ehContaPrincipal({ superUsuario: true, ehSocio: false }),
    ehContaPrincipal({ superUsuario: false, ehSocio: true }),
    !ehContaPrincipal({ superUsuario: false, ehSocio: false }),
  ].every(Boolean));
}

async function linhaDaEap(f: Fixture) {
  console.log("3. Linha da EAP");
  const item = await novoItem(f, "ZZB·MOD·GER", `${tag} Modelagem padrão`);
  const P = await novoProjeto(f, "P3", true);
  const hidCatalogo = (await prisma.disciplinaCatalogo.findFirstOrThrow({ where: { codigo: "HID" } })).id;
  const dEst = await prisma.disciplina.create({ data: { projetoId: P, disciplinaTextoLegado: "Estrutural", disciplinaId: f.estId } });
  const dHid = await prisma.disciplina.create({ data: { projetoId: P, disciplinaTextoLegado: "Hidro", disciplinaId: hidCatalogo } });

  const solta = await novaLinha(P, "linha solta", { tarefaDicionarioId: ID_GEN });
  await definirTarefaDaLinha({ linhaId: solta.id, itemId: item, lidoId: ID_GEN }, f.pessoa.id);
  const depois = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: solta.id } });
  check("escolher troca o nome pelo do item", depois.nome === `${tag} Modelagem padrão` && depois.tarefaDicionarioId === item, depois.nome);
  check("disciplina vazia é preenchida pela do item", depois.disciplinaId === dEst.id, depois.disciplinaId);
  const cron = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: P } });
  check("plano aprovado aceita sem abrir revisão", cron.aprovado && !cron.emRevisao && !cron.revisaoAlterada);

  const daHid = await novaLinha(P, "linha da hidro", { tarefaDicionarioId: ID_GEN, disciplinaId: dHid.id });
  await definirTarefaDaLinha({ linhaId: daHid.id, itemId: item, lidoId: ID_GEN }, f.pessoa.id);
  check("disciplina preenchida não muda", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: daHid.id } })).disciplinaId === dHid.id);
  const achados = (await avaliarQualidade(P))?.achados ?? [];
  check(
    "verificador avisa tarefa de outra disciplina",
    achados.some((a) => a.regra === "disciplina_diferente_dicionario" && a.tarefaId === daHid.id) &&
      !achados.some((a) => a.regra === "disciplina_diferente_dicionario" && a.tarefaId === solta.id),
  );

  const livre = await novaLinha(P, "nome livre", { tarefaDicionarioId: ID_GEN });
  await definirTarefaDaLinha({ linhaId: livre.id, itemId: ID_GEN, lidoId: ID_GEN }, f.pessoa.id);
  check("GEN mantém o nome", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: livre.id } })).nome === "nome livre");
  check(
    "escolha com item lido velho é recusada",
    (await erroDe(() => definirTarefaDaLinha({ linhaId: solta.id, itemId: ID_GEN, lidoId: ID_GEN }, f.pessoa.id))) === MOTIVO_LINHA_MUDOU,
  );
  const duas = await Promise.allSettled([
    definirTarefaDaLinha({ linhaId: livre.id, itemId: item, lidoId: ID_GEN }, f.pessoa.id),
    definirTarefaDaLinha({ linhaId: livre.id, itemId: item, lidoId: ID_GEN }, f.pessoa.id),
  ]);
  check("duas escolhas ao mesmo tempo: uma passa", duas.filter((r) => r.status === "fulfilled").length === 1);

  check(
    "renomear linha com item é recusado",
    (await erroDe(() => editarLinhaNoBanco({ id: solta.id, nome: "outro nome", disciplinaId: dEst.id, progresso: 0, marco: false }, f.pessoa.id))) ===
      MOTIVO_NOME_DO_DICIONARIO,
  );
  const comGen = await novaLinha(P, "gen livre", { tarefaDicionarioId: ID_GEN });
  await editarLinhaNoBanco({ id: comGen.id, nome: "gen renomeada", progresso: 0, marco: false }, f.pessoa.id);
  check("renomear linha GEN passa", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: comGen.id } })).nome === "gen renomeada");

  const { novaId } = await inserirLinhaAcima(comGen.id);
  check("linha inserida nasce GEN", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: novaId } })).tarefaDicionarioId === ID_GEN);
}

async function limpar(f: Fixture) {
  const todos = f.projetos;
  await prisma.notificacao.deleteMany({ where: { userId: f.pessoa.id } });
  await prisma.solicitacaoTarefaDicionario.deleteMany({ where: { OR: [{ solicitanteId: f.pessoa.id }, { projetoId: { in: todos } }] } });
  await prisma.tarefa.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.eapPassoDesfazer.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.eapBaseline.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.eapAtribuicao.deleteMany({ where: { tarefa: { projetoId: { in: todos } } } });
  await prisma.eapDependencia.deleteMany({ where: { tarefa: { projetoId: { in: todos } } } });
  await prisma.eapTarefa.deleteMany({ where: { projetoId: { in: todos }, parentId: { not: null } } });
  await prisma.eapTarefa.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.cronogramaSaudeSnapshot.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.cronogramaProjeto.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.disciplina.deleteMany({ where: { projetoId: { in: todos } } });
  await prisma.projeto.deleteMany({ where: { id: { in: todos } } });
  await prisma.tarefaDicionario.updateMany({ where: { id: { in: f.itens } }, data: { maeId: null } });
  await prisma.tarefaDicionario.deleteMany({ where: { id: { in: f.itens } } });
  await prisma.cliente.delete({ where: { id: f.clienteId } });
  await prisma.user.delete({ where: { id: f.pessoa.id } });
}

async function main() {
  await carga();
  const f = await montar();
  try {
    await gestao(f);
    await linhaDaEap(f);
  } finally {
    await limpar(f);
  }
  console.log(falhas === 0 ? "\nTudo certo." : `\n${falhas} falha(s).`);
  if (falhas > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
