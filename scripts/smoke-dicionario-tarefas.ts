/**
 * Smoke do dicionário de tarefas (spec docs/superpowers/specs/2026-12-03-dicionario-tarefas-design.md) contra o banco de
 * dev. Monta o que precisa, confere e apaga o que criou.
 *
 *   1. Carga: idempotente (duas rodadas, a segunda não cria nada); GEN existe com o id fixo.
 *   2. Gestão: nome repetido recusado, versão velha recusada, GEN intocável, renomear item renomeia as linhas de dois
 *      projetos e o título do card gerado; só conta principal (superusuário ou sócio) passa no gate das actions.
 *   3. Linha da EAP: escolher troca o nome, GEN mantém; disciplina vazia preenchida e preenchida intacta; plano aprovado
 *      aceita sem abrir revisão; corrida pelo item lido; nome travado; linha inserida nasce GEN; aviso do verificador.
 *   4. Pedidos: avisa as contas principais (categoria dicionario_tarefa); atender aplica na linha só se ainda GEN;
 *      atender de novo recusa; recusar exige resposta; dois atendimentos ao mesmo tempo, um vence.
 *   5. Modelos: salvar a EAP como modelo leva o código; aplicar em outro projeto dá o item; item desativado → GEN + aviso.
 *   6. Classificação assistida: concluído fora e recusado; grava só o confirmado, com o nome padrão; linha classificada no
 *      meio vai para puladas; a memória faz a próxima sugestão sair "lembrado".
 *
 * Uso: npm run smoke:dicionario-tarefas
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { carregarDicionario } from "../src/modules/planejamento/dicionario/carga-service";
import { CODIGO_GEN, ID_GEN, MOTIVO_GEN_FIXO, MOTIVO_NOME_REPETIDO, nomeDoItem } from "../src/modules/planejamento/dicionario/regras";
import {
  MOTIVO_ITEM_MUDOU,
  criarItemNoBanco,
  definirAtivoNoBanco,
  editarItemNoBanco,
} from "../src/modules/planejamento/dicionario/service";
import { ehContaPrincipal } from "../src/lib/conta-principal";
import { sincronizarCards } from "../src/modules/planejamento/recursos-service";
import { usoParaExcluir } from "../src/modules/projetos/nomenclatura/catalogo/queries";
import { MOTIVO_LINHA_MUDOU, definirTarefaDaLinha } from "../src/modules/planejamento/dicionario/escolha-service";
import { MOTIVO_NOME_DO_DICIONARIO } from "../src/modules/planejamento/dicionario/regras";
import { editarLinhaNoBanco, salvarLinhaNoBanco } from "../src/modules/planejamento/linha-service";
import { inserirLinhaAcima } from "../src/modules/planejamento/arvore-service";
import { avaliarQualidade } from "../src/modules/planejamento/service";
import type { notificarMuitos } from "../src/lib/notificar";
import {
  MOTIVO_SOLICITACAO_DECIDIDA,
  atenderSolicitacao,
  recusarSolicitacao,
  solicitarItem,
} from "../src/modules/planejamento/dicionario/solicitacao-service";
import { idsDasContasPrincipais } from "../src/lib/conta-principal-queries";
import { salvarEapDoProjetoComoModelo } from "../src/modules/planejamento/modelos/salvar-do-projeto-service";
import { aplicarModeloNoProjeto, previaDaAplicacao } from "../src/modules/planejamento/modelos/service";
import { linhasParaClassificar, projetosParaClassificar } from "../src/modules/planejamento/dicionario/classificacao-queries";
import { MOTIVO_PROJETO_FORA, confirmarClassificacao } from "../src/modules/planejamento/dicionario/classificacao-service";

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
  modelos: string[];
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
  return { pessoa, clienteId: cliente.id, projetos: [], itens: [], modelos: [], tipoMod, estId };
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
  const vinculosAntes = (await usoParaExcluir(prisma, { tipo: "disciplina", id: f.estId }, "Estrutural")).vinculos ?? 0;
  const item = await novoItem(f, "ZZA·MOD·GER", `${tag} Modelagem de teste`);
  const vinculosDepois = (await usoParaExcluir(prisma, { tipo: "disciplina", id: f.estId }, "Estrutural")).vinculos ?? 0;
  check("tarefa do dicionário conta como vínculo da disciplina (excluir a disciplina é recusado com frase)", vinculosDepois === vinculosAntes + 1, { vinculosAntes, vinculosDepois });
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
  // Atividade que virou agrupamento depois de classificada: guarda o item, mas não é renomeada (Review Focus 5).
  const virouGrupo = await novaLinha(P2, "virou grupo", { tarefaDicionarioId: item });
  await novaLinha(P2, "filha", { parentId: virouGrupo.id });
  await sincronizarCards(prisma, P1, f.pessoa.id);

  const v = await versaoDe(item);
  // A tela manda como a pessoa digitou; o serviço grava em maiúsculas (decisão do dono, 2026-12-04).
  const digitado = `  ${tag} Modelagem renomeada `;
  const novoNome = nomeDoItem(digitado);
  const r = await editarItemNoBanco({ id: item, versao: v, nome: digitado, tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null }, f.pessoa.id);
  check("renomear conta as duas linhas de atividade", r.linhasRenomeadas === 2, r);
  const gravado = (await prisma.tarefaDicionario.findUniqueOrThrow({ where: { id: item } })).nome;
  check("o item é gravado em maiúsculas, sem espaço nas pontas", gravado === novoNome && gravado === gravado.toUpperCase(), gravado);
  const nomes = await prisma.eapTarefa.findMany({ where: { id: { in: [l1.id, l2.id, agrupamento.id] } }, select: { id: true, nome: true } });
  check("as linhas passam a ter o nome novo", nomes.filter((x) => x.id !== agrupamento.id).every((x) => x.nome === novoNome), nomes);
  check("o agrupamento não é renomeado", nomes.find((x) => x.id === agrupamento.id)?.nome === "grupo");
  check("atividade que virou agrupamento não é renomeada", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: virouGrupo.id } })).nome === "virou grupo");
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
  // Reativar não pode criar duas tarefas ativas de mesmo nome na disciplina (Review Focus 2).
  const dup = await novoItem(f, "ZZA·MOD·GER-05", `${tag} Duplicada`);
  await definirAtivoNoBanco({ id: dup, versao: await versaoDe(dup), ativo: false });
  await novoItem(f, "ZZA·MOD·GER-06", `${tag} duplicada`);
  check("reativar com nome repetido na disciplina é recusado", (await erroDe(async () => definirAtivoNoBanco({ id: dup, versao: await versaoDe(dup), ativo: true }))) === MOTIVO_NOME_REPETIDO);
  check("desativar não mexe nas linhas", (await prisma.eapTarefa.count({ where: { tarefaDicionarioId: item } })) === 4);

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
  await definirTarefaDaLinha({ linhaId: solta.id, itemId: item, lidoId: ID_GEN });
  const depois = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: solta.id } });
  check("escolher troca o nome pelo do item", depois.nome === nomeDoItem(`${tag} Modelagem padrão`) && depois.tarefaDicionarioId === item, depois.nome);
  check("plano aprovado: disciplina vazia NÃO é preenchida (disciplina é plano)", depois.disciplinaId === null, depois.disciplinaId);
  const PR = await novoProjeto(f, "P3-rascunho");
  const dEstR = await prisma.disciplina.create({ data: { projetoId: PR, disciplinaTextoLegado: "Estrutural", disciplinaId: f.estId } });
  await prisma.disciplinaResponsavel.create({ data: { disciplinaId: dEstR.id, userId: f.pessoa.id } });
  const soltaR = await novaLinha(PR, "linha solta rascunho", { tarefaDicionarioId: ID_GEN });
  await definirTarefaDaLinha({ linhaId: soltaR.id, itemId: item, lidoId: ID_GEN });
  const depoisR = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: soltaR.id }, select: { disciplinaId: true, atribuicoes: { select: { userId: true } } } });
  check("rascunho: disciplina vazia é preenchida e o responsável dela desce para a linha", depoisR.disciplinaId === dEstR.id && depoisR.atribuicoes.some((a) => a.userId === f.pessoa.id), depoisR);
  const cron = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: P } });
  check("plano aprovado aceita sem abrir revisão", cron.aprovado && !cron.emRevisao && !cron.revisaoAlterada);

  const daHid = await novaLinha(P, "linha da hidro", { tarefaDicionarioId: ID_GEN, disciplinaId: dHid.id });
  await definirTarefaDaLinha({ linhaId: daHid.id, itemId: item, lidoId: ID_GEN });
  check("disciplina preenchida não muda", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: daHid.id } })).disciplinaId === dHid.id);
  const achados = (await avaliarQualidade(P))?.achados ?? [];
  check(
    "verificador avisa tarefa de outra disciplina",
    achados.some((a) => a.regra === "disciplina_diferente_dicionario" && a.tarefaId === daHid.id) &&
      !achados.some((a) => a.regra === "disciplina_diferente_dicionario" && a.tarefaId === solta.id),
  );

  const livre = await novaLinha(P, "nome livre", { tarefaDicionarioId: ID_GEN });
  await definirTarefaDaLinha({ linhaId: livre.id, itemId: ID_GEN, lidoId: ID_GEN });
  check("GEN mantém o nome", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: livre.id } })).nome === "nome livre");
  check(
    "escolha com item lido velho é recusada",
    (await erroDe(() => definirTarefaDaLinha({ linhaId: solta.id, itemId: ID_GEN, lidoId: ID_GEN }))) === MOTIVO_LINHA_MUDOU,
  );
  const duas = await Promise.allSettled([
    definirTarefaDaLinha({ linhaId: livre.id, itemId: item, lidoId: ID_GEN }),
    definirTarefaDaLinha({ linhaId: livre.id, itemId: item, lidoId: ID_GEN }),
  ]);
  check("duas escolhas ao mesmo tempo: uma passa", duas.filter((r) => r.status === "fulfilled").length === 1);

  check(
    "renomear linha com item é recusado",
    (await erroDe(() => editarLinhaNoBanco({ id: solta.id, nome: "outro nome", disciplinaId: dEst.id, progresso: 0, marco: false }, f.pessoa.id))) ===
      MOTIVO_NOME_DO_DICIONARIO,
  );
  const comGen = await novaLinha(P, "gen livre", { tarefaDicionarioId: ID_GEN });
  await editarLinhaNoBanco({ id: comGen.id, nome: "gen renomeada", progresso: 0, marco: false }, f.pessoa.id);
  check(
    "Salvar do painel com nome diferente em linha com item é recusado",
    (await erroDe(() => salvarLinhaNoBanco({ id: solta.id, nome: "outro nome", progresso: 0, marco: false }, f.pessoa.id))) === MOTIVO_NOME_DO_DICIONARIO,
  );
  check("renomear linha GEN passa", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: comGen.id } })).nome === "gen renomeada");

  const { novaId } = await inserirLinhaAcima(comGen.id);
  check("linha inserida nasce GEN", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: novaId } })).tarefaDicionarioId === ID_GEN);
}

type Envio = { userIds: string[]; titulo: string; categoria?: string };
const envios: Envio[] = [];
const enviar: typeof notificarMuitos = async (userIds, n, opts) => {
  envios.push({ userIds: [...userIds], titulo: n.titulo, categoria: opts?.categoria });
};

async function pedidos(f: Fixture) {
  console.log("4. Pedidos de item novo");
  const P = await novoProjeto(f, "P4");
  const emGen = await novaLinha(P, "tarefa que falta", { tarefaDicionarioId: ID_GEN });
  const principais = (await idsDasContasPrincipais()).filter((id) => id !== f.pessoa.id);
  const pedido = (base: string, eapTarefaId: string | null) =>
    solicitarItem({ nomeSugerido: `${tag} ${base}`, disciplinaCatalogoId: f.estId, observacao: null, projetoId: P, eapTarefaId }, f.pessoa.id, enviar);
  const a = await pedido("Modelagem de vigas", emGen.id);
  const aviso = envios.at(-1);
  check(
    "o pedido avisa as contas principais na categoria dicionario_tarefa",
    principais.length === 0 || (aviso?.categoria === "dicionario_tarefa" && principais.every((id) => aviso.userIds.includes(id))),
    aviso,
  );
  const novo = (codigo: string, nome: string) => ({ codigo, nome, disciplinaCatalogoId: f.estId, tipoAtividadeId: f.tipoMod, sistemaId: null, maeId: null });
  const r = await atenderSolicitacao({ solicitacaoId: a.id, item: novo("ZZC·MOD·GER", `${tag} Modelagem de vigas`) }, f.pessoa.id, enviar);
  f.itens.push(r.itemId);
  const linha = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: emGen.id } });
  check("atender aplica a tarefa na linha que estava em GEN", r.aplicadaNaLinha && linha.tarefaDicionarioId === r.itemId && linha.nome === nomeDoItem(`${tag} Modelagem de vigas`));
  const jaExiste = await pedido("Código repetido", null);
  check(
    "atender com código que já existe é recusado e o pedido continua aberto",
    ((await erroDe(() => atenderSolicitacao({ solicitacaoId: jaExiste.id, item: novo("ZZC·MOD·GER", `${tag} outro nome`) }, f.pessoa.id, enviar))) ?? "").includes("Já existe") &&
      (await prisma.solicitacaoTarefaDicionario.findUniqueOrThrow({ where: { id: jaExiste.id } })).status === "aberta",
  );
  check(
    "atender de novo é recusado",
    (await erroDe(() => atenderSolicitacao({ solicitacaoId: a.id, item: novo("ZZC·MOD·GER-02", `${tag} outro`) }, f.pessoa.id, enviar))) ===
      MOTIVO_SOLICITACAO_DECIDIDA,
  );

  const outraLinha = await novaLinha(P, "já classificada", { tarefaDicionarioId: r.itemId });
  const b = await pedido("Modelagem de lajes", outraLinha.id);
  const r2 = await atenderSolicitacao({ solicitacaoId: b.id, item: novo("ZZC·MOD·GER-03", `${tag} Modelagem de lajes`) }, f.pessoa.id, enviar);
  f.itens.push(r2.itemId);
  check("linha que já tem outra tarefa não é mexida", !r2.aplicadaNaLinha && (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: outraLinha.id } })).tarefaDicionarioId === r.itemId);

  const c = await pedido("Pedido a recusar", null);
  check("recusar sem resposta é recusado", (await erroDe(() => recusarSolicitacao({ solicitacaoId: c.id, resposta: " " }, f.pessoa.id, enviar))) !== null);
  await recusarSolicitacao({ solicitacaoId: c.id, resposta: "Use a Modelagem de vigas." }, f.pessoa.id, enviar);
  const recusada = await prisma.solicitacaoTarefaDicionario.findUniqueOrThrow({ where: { id: c.id } });
  check("recusa grava a resposta", recusada.status === "recusada" && recusada.resposta === "Use a Modelagem de vigas.");

  const d = await pedido("Corrida", null);
  const duas = await Promise.allSettled([
    atenderSolicitacao({ solicitacaoId: d.id, item: novo("ZZC·MOD·GER-04", `${tag} Corrida A`) }, f.pessoa.id, enviar),
    recusarSolicitacao({ solicitacaoId: d.id, resposta: "Não precisa." }, f.pessoa.id, enviar),
  ]);
  for (const x of duas) if (x.status === "fulfilled" && x.value) f.itens.push(x.value.itemId);
  check("atender e recusar ao mesmo tempo: um vence", duas.filter((x) => x.status === "fulfilled").length === 1);
  const criados = await prisma.tarefaDicionario.findMany({ where: { codigo: { startsWith: "ZZC" } }, select: { id: true } });
  for (const x of criados) if (!f.itens.includes(x.id)) f.itens.push(x.id);
}

async function modelos(f: Fixture) {
  console.log("5. Modelos de EAP");
  const item = await novoItem(f, "ZZD·MOD·GER", `${tag} Modelagem do modelo`);
  const comEst = async (sufixo: string) => {
    const P = await novoProjeto(f, sufixo);
    const d = await prisma.disciplina.create({ data: { projetoId: P, disciplinaTextoLegado: "Estrutural", disciplinaId: f.estId } });
    return { P, d: d.id };
  };
  const A = await comEst("M-A");
  const grupo = await novaLinha(A.P, "Estrutura", { tipoEap: "disc", disciplinaId: A.d, duracaoDias: 0 });
  await novaLinha(A.P, `${tag} Modelagem do modelo`, { parentId: grupo.id, disciplinaId: A.d, tarefaDicionarioId: item });
  await novaLinha(A.P, "Visita técnica", { parentId: grupo.id, disciplinaId: A.d, tarefaDicionarioId: ID_GEN });
  const m = await salvarEapDoProjetoComoModelo({ projetoId: A.P, nome: `${tag} modelo`, descricao: null, tipoEmpreendimentoId: null, autorId: f.pessoa.id });
  f.modelos.push(m.id);
  const gravado = await prisma.modeloEap.findUniqueOrThrow({ where: { id: m.id }, select: { estrutura: true } });
  const codigos = (gravado.estrutura as { linhas: { nome: string; codigoTarefa?: string | null }[] }).linhas.map((l) => [l.nome, l.codigoTarefa ?? null]);
  check("o modelo guarda o código das atividades", JSON.stringify(codigos) === JSON.stringify([["Estrutura", null], [`${tag} Modelagem do modelo`, "ZZD·MOD·GER"], ["Visita técnica", "GEN"]]), codigos);

  const B = await comEst("M-B");
  await aplicarModeloNoProjeto({ projetoId: B.P, modeloId: m.id });
  const deB = await prisma.eapTarefa.findMany({ where: { projetoId: B.P }, select: { nome: true, tarefaDicionarioId: true }, orderBy: { ordem: "asc" } });
  check(
    "aplicar dá o item de cada código",
    deB.find((l) => l.nome === nomeDoItem(`${tag} Modelagem do modelo`))?.tarefaDicionarioId === item &&
      deB.find((l) => l.nome === "Visita técnica")?.tarefaDicionarioId === ID_GEN &&
      deB.find((l) => l.nome === "Estrutura")?.tarefaDicionarioId === null,
    deB,
  );

  await definirAtivoNoBanco({ id: item, versao: await versaoDe(item), ativo: false });
  const C = await comEst("M-C");
  const previa = await previaDaAplicacao({ projetoId: C.P, modeloId: m.id });
  check("a prévia lista o código desativado", JSON.stringify(previa.codigosIgnorados) === JSON.stringify(["ZZD·MOD·GER"]), previa.codigosIgnorados);
  await aplicarModeloNoProjeto({ projetoId: C.P, modeloId: m.id });
  const daC = await prisma.eapTarefa.findFirst({ where: { projetoId: C.P, nome: `${tag} Modelagem do modelo` }, select: { tarefaDicionarioId: true } });
  check("item desativado vira GEN ao aplicar", daC?.tarefaDicionarioId === ID_GEN, daC);
}

async function classificacao(f: Fixture) {
  console.log("6. Classificação assistida");
  const item = await novoItem(f, "ZZE·MOD·GER", `${tag} Lançamento classificado`);
  const P = await novoProjeto(f, "C-1", true);
  const d = await prisma.disciplina.create({ data: { projetoId: P, disciplinaTextoLegado: "Estrutural", disciplinaId: f.estId } });
  const a = await novaLinha(P, `${tag} Lançamento classificado`, { disciplinaId: d.id });
  const b = await novaLinha(P, "outra coisa", { disciplinaId: d.id });
  const c = await novaLinha(P, "terceira", { disciplinaId: d.id });
  const Q = await novoProjeto(f, "C-2");
  await prisma.projeto.update({ where: { id: Q }, data: { situacao: "concluido" } });
  await novaLinha(Q, "linha de concluído");

  const lista = await projetosParaClassificar();
  check("projeto em andamento aparece com as pendentes; concluído não", lista.find((p) => p.projetoId === P)?.pendentes === 3 && !lista.some((p) => p.projetoId === Q));
  check("concluído é recusado", (await erroDe(() => confirmarClassificacao({ projetoId: Q, itens: [{ linhaId: a.id, codigo: "GEN" }] }))) === MOTIVO_PROJETO_FORA);

  const { linhas } = await linhasParaClassificar(P);
  check("sugere pelo nome exato", linhas.find((l) => l.linhaId === a.id)?.sugestao.codigo === "ZZE·MOD·GER", linhas.find((l) => l.linhaId === a.id));

  await prisma.eapTarefa.update({ where: { id: c.id }, data: { tarefaDicionarioId: ID_GEN } }); // alguém classificou no meio
  const r = await confirmarClassificacao({ projetoId: P, itens: [{ linhaId: a.id, codigo: "ZZE·MOD·GER" }, { linhaId: c.id, codigo: "ZZE·MOD·GER" }] });
  check("grava o confirmado e pula a linha já classificada", r.gravadas === 1 && r.puladas.length === 1 && r.puladas[0] === c.id, r);
  const depois = await prisma.eapTarefa.findMany({ where: { id: { in: [a.id, b.id, c.id] } }, select: { id: true, tarefaDicionarioId: true } });
  check(
    "só a linha confirmada mudou",
    depois.find((x) => x.id === a.id)?.tarefaDicionarioId === item &&
      depois.find((x) => x.id === b.id)?.tarefaDicionarioId === null &&
      depois.find((x) => x.id === c.id)?.tarefaDicionarioId === ID_GEN,
  );

  await confirmarClassificacao({ projetoId: P, itens: [{ linhaId: b.id, codigo: "ZZE·MOD·GER" }] });
  check("aplica o nome padrão", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: b.id } })).nome === nomeDoItem(`${tag} Lançamento classificado`));
  const R = await novoProjeto(f, "C-3");
  const dR = await prisma.disciplina.create({ data: { projetoId: R, disciplinaTextoLegado: "Estrutural", disciplinaId: f.estId } });
  const igual = await novaLinha(R, "outra coisa", { disciplinaId: dR.id });
  const sug = (await linhasParaClassificar(R)).linhas.find((l) => l.linhaId === igual.id)?.sugestao;
  check("a memória faz a sugestão sair lembrado", sug?.codigo === "ZZE·MOD·GER" && sug.como === "lembrado", sug);
}

async function limpar(f: Fixture) {
  const todos = f.projetos;
  // A memória das escolhas guarda os códigos de teste (ZZ…): tira só eles.
  const mem = await prisma.configSistema.findUnique({ where: { chave: "planejamento.dicionario.memoria" } });
  if (mem && mem.valor && typeof mem.valor === "object") {
    const valor = Object.fromEntries(Object.entries(mem.valor as Record<string, string>).filter(([, c]) => !String(c).startsWith("ZZ")));
    await prisma.configSistema.update({ where: { chave: mem.chave }, data: { valor } });
  }
  await prisma.modeloEap.deleteMany({ where: { id: { in: f.modelos } } });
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
    await pedidos(f);
    await modelos(f);
    await classificacao(f);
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
