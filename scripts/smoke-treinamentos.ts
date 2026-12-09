/**
 * Smoke dos Treinamentos (E1, spec 2026-11-29-videos-treinamento-design.md) contra o banco de dev. O vitest cobre as
 * regras puras e a prévia do YouTube; aqui vai o SQL de verdade: youtubeId único, rascunho × publicado × arquivado,
 * trava otimista por versão, ordem dentro do setor, disciplina com SetNull e quem pode gerir.
 *
 * Cria vídeos, uma disciplina e usuários throwaway e apaga tudo no final. Usa o setor "sistema" e exige que ele esteja
 * sem vídeos de verdade (a ordem é conferida do primeiro ao último).
 *
 * Uso: npm run smoke:treinamentos
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { usoDoCatalogo } from "../src/modules/projetos/nomenclatura/catalogo/queries";
import {
  MOTIVO_ARQUIVADO_NAO_PUBLICA,
  MOTIVO_EXCLUIR_COM_VISUALIZACAO,
  MOTIVO_EXCLUIR_SO_ARQUIVADO,
  MOTIVO_JA_PRIMEIRO,
  MOTIVO_LINK_COM_VISUALIZACAO,
} from "../src/modules/treinamentos/acoes";
import {
  alcanceDoUsuario,
  contagemPorSetor,
  engajamentoDaPessoa,
  engajamentoDoVideo,
  engajamentoPorPessoa,
  engajamentoPorVideo,
  meuProgresso,
  podeGerirTreinamentos,
  videoParaAssistir,
  videosParaGestao,
  videosPublicados,
} from "../src/modules/treinamentos/queries";
import {
  MOTIVO_DISCIPLINA_INEXISTENTE,
  MOTIVO_EDITADO_POR_OUTRA_PESSOA,
  registrarVisualizacao,
  MOTIVO_JA_NO_CATALOGO,
  arquivarVideo,
  criarVideo,
  editarVideo,
  excluirVideo,
  moverVideo,
  publicarVideo,
  despublicarVideo,
} from "../src/modules/treinamentos/service";
import type { NovoVideo } from "../src/modules/treinamentos/schemas";
import { motivoPermissaoInexistente } from "../src/modules/treinamentos/restricao";

const SETOR = "sistema";

function idFalso(): string {
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return "Sm" + Array.from({ length: 9 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
}

async function main() {
  const tag = `SMKTRE_${Date.now()}`;
  let ok = true;
  const check = (nome: string, cond: boolean, extra?: string) => {
    console.log(`${cond ? "[OK]" : "[FALHA]"} ${nome}${!cond && extra ? ` — ${extra}` : ""}`);
    if (!cond) ok = false;
  };
  const erroDe = async (p: Promise<unknown>) => {
    try {
      await p;
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  };

  const outros = await prisma.videoTreinamento.count({ where: { setor: SETOR } });
  if (outros > 0) throw new Error(`O setor "${SETOR}" já tem ${outros} vídeo(s); o smoke precisa dele vazio.`);

  const adminDb = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true, tipo: "interno" }, select: { id: true } });
  if (!adminDb) throw new Error("Banco de dev sem superusuário interno ativo.");
  const admin = { id: adminDb.id, tipo: "interno", superUsuario: true, ativo: true } as unknown as SessionUser;

  const novoUsuario = (sufixo: string, tipo: "interno" | "externo") =>
    prisma.user.create({
      data: { name: `${tag}_${sufixo}`, email: `${tag.toLowerCase()}_${sufixo}@smoke.local`, tipo, ativo: true },
    });
  const semPermissao = await novoUsuario("sem", "interno");
  const gestor = await novoUsuario("gestor", "interno");
  const externo = await novoUsuario("ext", "externo");
  for (const u of [gestor, externo]) {
    await prisma.permissaoUsuario.create({
      data: { userId: u.id, recurso: "treinamentos", acao: "gerir", permitido: true, motivo: `smoke ${tag}` },
    });
  }
  const extras: string[] = [];
  const disciplina = await prisma.disciplinaCatalogo.create({ data: { nome: `${tag}_disc` } });

  const dados = (over: Partial<NovoVideo> = {}): NovoVideo => ({
    youtubeId: idFalso(),
    titulo: `${tag} vídeo`,
    descricao: null,
    setor: SETOR,
    disciplinaCatalogoId: null,
    duracaoSeg: 600,
    capitulosTexto: "0:00 Abertura\n1:00 Meio",
    permissoes: [],
    publicar: false,
    ...over,
  });

  try {
    // 1) Rascunho não aparece para a equipe
    const a = await criarVideo(admin, dados({ titulo: `${tag} A` }));
    check("rascunho: fora da lista publicada", !(await videosPublicados({})).some((v) => v.id === a.id));
    check("rascunho: link direto de quem não gerencia = nulo", (await videoParaAssistir(a.id, false)) === null);
    const comoGestor = await videoParaAssistir(a.id, true);
    check("rascunho: quem gerencia abre, com os capítulos", comoGestor?.capitulos.length === 2 && comoGestor.publicado === false);

    // 2) Mesmo vídeo duas vezes
    const linhaA = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: a.id } });
    check("youtubeId repetido recusa", (await erroDe(criarVideo(admin, dados({ youtubeId: linhaA.youtubeId })))) === MOTIVO_JA_NO_CATALOGO);

    // 3) Publicar
    const antes = (await contagemPorSetor())[SETOR] ?? 0;
    await publicarVideo(a.id);
    const pub = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: a.id } });
    check("publicar: entra na lista do setor", (await videosPublicados({ setor: SETOR })).some((v) => v.id === a.id));
    check("publicar: contagem do setor sobe", ((await contagemPorSetor())[SETOR] ?? 0) === antes + 1);
    check("publicar: publicadoEm preenchido", pub.publicado && pub.publicadoEm !== null);

    // 4) Trava otimista
    const semPublicar = { ...dados(), youtubeId: pub.youtubeId, id: a.id, versao: pub.versao, titulo: `${tag} A editado` };
    check("editar: 1ª gravação passa", (await erroDe(editarVideo(admin, semPublicar))) === null);
    check("editar: 2ª com a mesma versão recusa", (await erroDe(editarVideo(admin, { ...semPublicar, titulo: "outro" }))) === MOTIVO_EDITADO_POR_OUTRA_PESSOA);
    check("editar: vale o 1º título", (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: a.id } })).titulo === `${tag} A editado`);

    // 5) Ordem dentro do setor
    const b = await criarVideo(admin, dados({ titulo: `${tag} B` }));
    const c = await criarVideo(admin, dados({ titulo: `${tag} C` }));
    const fora = await criarVideo(admin, dados({ titulo: `${tag} fora`, setor: "comunicacao" }));
    const ordemFora = (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: fora.id } })).ordem;
    await moverVideo(c.id, "subir");
    const ordemDoSetor = (await videosParaGestao()).filter((v) => v.setor === SETOR).map((v) => v.id);
    check("mover: C sobe acima de B", JSON.stringify(ordemDoSetor) === JSON.stringify([a.id, c.id, b.id]), JSON.stringify(ordemDoSetor));
    check("mover: o primeiro não sobe", (await erroDe(moverVideo(a.id, "subir"))) === MOTIVO_JA_PRIMEIRO);
    check("mover: outro setor não muda", (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: fora.id } })).ordem === ordemFora);

    // 6) Arquivar e excluir
    check("excluir não arquivado recusa", (await erroDe(excluirVideo(b.id))) === MOTIVO_EXCLUIR_SO_ARQUIVADO);
    await arquivarVideo(a.id);
    check("arquivar: some da lista", !(await videosPublicados({})).some((v) => v.id === a.id));
    check("arquivar: link direto nulo até para quem gerencia", (await videoParaAssistir(a.id, true)) === null);
    check("arquivado não publica", (await erroDe(publicarVideo(a.id))) === MOTIVO_ARQUIVADO_NAO_PUBLICA);
    check("excluir arquivado passa", (await erroDe(excluirVideo(a.id))) === null && (await prisma.videoTreinamento.count({ where: { id: a.id } })) === 0);

    // 7) Disciplina
    const d = await criarVideo(admin, dados({ titulo: `${tag} D`, disciplinaCatalogoId: disciplina.id, publicar: true }));
    check("disciplina: filtro acha", (await videosPublicados({ disciplinaId: disciplina.id })).map((v) => v.id).join() === d.id);
    check("disciplina usada por vídeo conta como vínculo no catálogo (trava Excluir)", ((await usoDoCatalogo()).vinculos[disciplina.id] ?? 0) >= 1);
    await prisma.disciplinaCatalogo.update({ where: { id: disciplina.id }, data: { ativo: false } });
    const linhaD = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: d.id } });
    const editarD = { ...dados(), youtubeId: linhaD.youtubeId, id: d.id, versao: linhaD.versao, titulo: `${tag} D corrigido`, disciplinaCatalogoId: disciplina.id };
    check("disciplina arquivada: o vídeo que já a tem continua editável", (await erroDe(editarVideo(admin, editarD))) === null);
    check("disciplina arquivada: vídeo novo não pode usá-la", (await erroDe(criarVideo(admin, dados({ disciplinaCatalogoId: disciplina.id })))) === MOTIVO_DISCIPLINA_INEXISTENTE);
    await prisma.disciplinaCatalogo.delete({ where: { id: disciplina.id } });
    check("disciplina apagada: vídeo fica sem disciplina", (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: d.id } })).disciplinaCatalogoId === null);

    // 8) Quem gerencia
    const sessao = (u: { id: string; tipo: string }) => ({ ...u, ativo: true, superUsuario: false, perfilId: null }) as unknown as SessionUser;
    check("gerir: interno sem override não", !(await podeGerirTreinamentos(sessao(semPermissao))));
    check("gerir: interno com override sim", await podeGerirTreinamentos(sessao(gestor)));
    check("gerir: externo com o mesmo override não", !(await podeGerirTreinamentos(sessao(externo))));

    // 9) Capítulos inválidos
    const erroCap = await erroDe(criarVideo(admin, dados({ capitulosTexto: "0:00 A\n2:00 B\n1:00 C" })));
    check("capítulos fora de ordem recusam com a linha", erroCap === "Linha 3: 1:00 vem antes do capítulo anterior (2:00).", String(erroCap));

    // 10) Registro do que foi assistido (E2)
    const vis = (userId: string, videoId: string) => prisma.visualizacaoTreinamento.findUnique({ where: { userId_videoId: { userId, videoId } } });
    const quem = sessao(semPermissao);
    const v20 = await criarVideo(admin, dados({ titulo: `${tag} E2`, duracaoSeg: 100, publicar: true, capitulosTexto: "" }));
    check("E2: pular até o fim não conclui", (await registrarVisualizacao(quem, { videoId: v20.id, blocos: [0, 19], duracaoSeg: 100 })).registrado);
    const l1 = await vis(semPermissao.id, v20.id);
    check("E2: 2 blocos e sem concluir", l1?.blocosVistos === 2 && l1.totalBlocos === 20 && l1.concluidoEm === null, JSON.stringify(l1));
    await registrarVisualizacao(quem, { videoId: v20.id, blocos: Array.from({ length: 17 }, (_, i) => i + 1), duracaoSeg: 100 });
    const l2 = await vis(semPermissao.id, v20.id);
    check("E2: soma por OR e conclui em 90%", l2?.blocosVistos === 19 && l2.concluidoEm !== null);
    check("E2: lista vazia não registra", !(await registrarVisualizacao(quem, { videoId: v20.id, blocos: [], duracaoSeg: 100 })).registrado);

    const outro = sessao(gestor);
    await Promise.all([
      registrarVisualizacao(outro, { videoId: v20.id, blocos: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], duracaoSeg: 100 }),
      registrarVisualizacao(outro, { videoId: v20.id, blocos: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19], duracaoSeg: 100 }),
    ]);
    check("E2: duas chamadas ao mesmo tempo não perdem bloco", (await vis(gestor.id, v20.id))?.blocosVistos === 20);

    const rascunho = await criarVideo(admin, dados({ titulo: `${tag} E2 rascunho`, capitulosTexto: "" }));
    check("E2: rascunho não registra, nem para o admin", !(await registrarVisualizacao(admin, { videoId: rascunho.id, blocos: [0], duracaoSeg: 600 })).registrado);

    const semDuracao = await criarVideo(admin, dados({ titulo: `${tag} E2 sem duração`, duracaoSeg: null, publicar: true, capitulosTexto: "" }));
    check("E2: vídeo sem duração aprende pelo player", (await registrarVisualizacao(quem, { videoId: semDuracao.id, blocos: [0], duracaoSeg: 60 })).registrado);
    const semDuracao2 = await criarVideo(admin, dados({ titulo: `${tag} E2 duração forjada`, duracaoSeg: null, publicar: true, capitulosTexto: "" }));
    check("E2: duração implausível do player não entra no catálogo", !(await registrarVisualizacao(quem, { videoId: semDuracao2.id, blocos: [0], duracaoSeg: 1 })).registrado && (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: semDuracao2.id } })).duracaoSeg === null);
    check("E2: duração gravada e 12 blocos", (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: semDuracao.id } })).duracaoSeg === 60 && (await vis(semPermissao.id, semDuracao.id))?.totalBlocos === 12);

    const linhaV20 = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: v20.id } });
    const edicaoV20 = { ...dados(), youtubeId: linhaV20.youtubeId, id: v20.id, versao: linhaV20.versao, duracaoSeg: 100, capitulosTexto: "" };
    check("E2: trocar o link com visualização recusa", (await erroDe(editarVideo(admin, { ...edicaoV20, youtubeId: idFalso() }))) === MOTIVO_LINK_COM_VISUALIZACAO);
    check("E2: mudar só o título passa", (await erroDe(editarVideo(admin, { ...edicaoV20, titulo: `${tag} E2 novo título` }))) === null);
    const v20b = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: v20.id } });
    check("E2: corrigir a duração com visualização passa", (await erroDe(editarVideo(admin, { ...edicaoV20, versao: v20b.versao, titulo: v20b.titulo, duracaoSeg: 200 }))) === null);
    const reescalada = await vis(semPermissao.id, v20.id);
    check("E2: linhas acompanham a nova duração (40 blocos, mesma proporção)", reescalada?.totalBlocos === 40 && reescalada.blocosVistos === 38 && reescalada.concluidoEm !== null, JSON.stringify({ t: reescalada?.totalBlocos, v: reescalada?.blocosVistos }));
    const passageiro = await novoUsuario("passageiro", "interno");
    await registrarVisualizacao(sessao(passageiro), { videoId: v20.id, blocos: [3], duracaoSeg: 100 });
    await prisma.user.delete({ where: { id: passageiro.id } });
    check("E2: usuário apagado leva as visualizações (Cascade)", (await prisma.visualizacaoTreinamento.count({ where: { userId: passageiro.id } })) === 0);
    // 11) Alcance e período do relatório (E2)
    const lider = await novoUsuario("lider", "interno");
    const ninguem = await novoUsuario("ninguem", "interno");
    extras.push(lider.id, ninguem.id);
    await prisma.liderancaPessoa.create({ data: { liderId: lider.id, userId: semPermissao.id, criadoPorId: adminDb.id } });
    await prisma.liderancaPessoa.create({ data: { liderId: lider.id, userId: gestor.id, criadoPorId: adminDb.id, fim: new Date() } });
    const alcLider = await alcanceDoUsuario(sessao(lider));
    check("E2: líder alcança só o liderado ativo", alcLider?.tipo === "equipe" && alcLider.userIds.join() === semPermissao.id, JSON.stringify(alcLider));
    check("E2: sem papel não alcança ninguém", (await alcanceDoUsuario(sessao(ninguem))) === null);
    check("E2: quem gerencia alcança todos", (await alcanceDoUsuario(sessao(gestor)))?.tipo === "todos");
    const doLider = await engajamentoDoVideo(v20.id, alcLider!, "tudo");
    check("E2: líder vê só a equipe no vídeo", doLider?.resumo.abriram === 1 && doLider.resumo.pessoas.map((p) => p.userId).join() === semPermissao.id, JSON.stringify(doLider?.resumo));
    const deTodos = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "tudo");
    check("E2: todos vê os dois", (deTodos?.resumo.abriram ?? 0) >= 2 && deTodos!.curva.length === 10);
    check("E2: pessoa fora da equipe = nulo", (await engajamentoDaPessoa(gestor.id, alcLider!)) === null);
    check("E2: pessoa da equipe aparece", (await engajamentoDaPessoa(semPermissao.id, alcLider!))?.videos.some((v) => v.videoId === v20.id) === true);
    const porPessoaLider = await engajamentoPorPessoa(alcLider!, "tudo");
    check("E2: por pessoa do líder só tem a equipe", porPessoaLider.map((p) => p.userId).join() === semPermissao.id);
    check("E2: por vídeo do líder conta só a equipe", (await engajamentoPorVideo(alcLider!, "tudo")).find((v) => v.videoId === v20.id)?.abriram === 1);
    await prisma.visualizacaoTreinamento.update({ where: { userId_videoId: { userId: gestor.id, videoId: v20.id } }, data: { ultimaVezEm: new Date(Date.now() - 60 * 86400000) } });
    const em30 = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "30");
    check("E2: período deixa de fora quem viu antes", !em30!.resumo.pessoas.some((p) => p.userId === gestor.id) && em30!.resumo.abriram === (deTodos!.resumo.abriram - 1));
    check("E2: em 'tudo' ele volta", (await engajamentoDoVideo(v20.id, { tipo: "todos" }, "tudo"))!.resumo.pessoas.some((p) => p.userId === gestor.id && p.percentual !== null));
    const meu = (await meuProgresso(semPermissao.id))[v20.id];
    check("E2: meu progresso", meu?.percentual === 95 && meu.concluido === true, JSON.stringify(meu));
    check("E2: gestão marca temVisualizacao", (await videosParaGestao()).find((v) => v.id === v20.id)?.temVisualizacao === true);
    await arquivarVideo(v20.id);
    check("E2: arquivado continua no relatório", (await engajamentoPorVideo({ tipo: "todos" }, "tudo")).find((v) => v.videoId === v20.id)?.arquivado === true);
    // Revisão final: período no detalhe de vídeo arquivado e na aba por pessoa
    await prisma.visualizacaoTreinamento.updateMany({ where: { videoId: v20.id }, data: { ultimaVezEm: new Date(Date.now() - 60 * 86400000) } });
    const arquivado30 = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "30");
    check("E2: arquivado com período sem ninguém abre o detalhe (não 404)", arquivado30 !== null && arquivado30.resumo.abriram === 0);
    const pessoas30 = await engajamentoPorPessoa({ tipo: "todos" }, "30");
    const viuAntes = pessoas30.find((p) => p.userId === gestor.id);
    check("E2: por pessoa no período mostra a última vez real de quem viu antes", viuAntes?.abertos === 0 && viuAntes.ultimaVezEm !== null, JSON.stringify(viuAntes));
    check("E2: arquivado não registra", !(await registrarVisualizacao(quem, { videoId: v20.id, blocos: [0], duracaoSeg: 100 })).registrado);
    // Acabamento: linha com 0 blocos não conta como visualização; vídeo que voltou a rascunho sai da lista da pessoa
    const zerado = await criarVideo(admin, dados({ titulo: `${tag} E2 zerado`, duracaoSeg: 60, publicar: true, capitulosTexto: "" }));
    await registrarVisualizacao(quem, { videoId: zerado.id, blocos: [500], duracaoSeg: 60 });
    await arquivarVideo(zerado.id);
    check("acabamento: linha sem bloco não trava excluir", (await erroDe(excluirVideo(zerado.id))) === null, String(await erroDe(excluirVideo(zerado.id))));
    const voltou = await criarVideo(admin, dados({ titulo: `${tag} E2 voltou`, duracaoSeg: 60, publicar: true, capitulosTexto: "" }));
    await registrarVisualizacao(quem, { videoId: voltou.id, blocos: [0], duracaoSeg: 60 });
    await despublicarVideo(voltou.id);
    const daPessoa = await engajamentoDaPessoa(semPermissao.id, { tipo: "todos" });
    check("acabamento: vídeo de volta ao rascunho vem marcado (sem link)", daPessoa?.videos.find((v) => v.videoId === voltou.id)?.disponivel === false);
    check("E2: excluir arquivado com visualização recusa", (await erroDe(excluirVideo(v20.id))) === MOTIVO_EXCLUIR_COM_VISUALIZACAO);

    // 12) Restrição — gravação (spec 2026-12-01)
    const r1 = await criarVideo(admin, dados({ titulo: `${tag} R gravação`, permissoes: ["rh:gerir", "cronograma:gerir", "rh:gerir"] }));
    check(
      "restrição: grava sem repetição e em ordem",
      JSON.stringify((await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: r1.id } })).permissoes) === JSON.stringify(["cronograma:gerir", "rh:gerir"]),
    );
    check(
      "restrição: chave fora do catálogo recusa ao criar",
      (await erroDe(criarVideo(admin, dados({ titulo: `${tag} R xpto`, permissoes: ["xpto:ver"] })))) === motivoPermissaoInexistente("xpto:ver"),
    );
    await prisma.videoTreinamento.update({ where: { id: r1.id }, data: { permissoes: ["xpto:ver"] } });
    const linhaR1 = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: r1.id } });
    const edicaoR1 = { ...dados(), youtubeId: linhaR1.youtubeId, id: r1.id, versao: linhaR1.versao, titulo: `${tag} R novo título`, permissoes: linhaR1.permissoes };
    check("restrição: editar só o título com a chave velha recusa", (await erroDe(editarVideo(admin, edicaoR1))) === motivoPermissaoInexistente("xpto:ver"));
    check("restrição: publicar não olha a lista", (await erroDe(publicarVideo(r1.id))) === null);
    const linhaR1b = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: r1.id } });
    check("restrição: tirando a chave, salva", (await erroDe(editarVideo(admin, { ...edicaoR1, versao: linhaR1b.versao, permissoes: [] }))) === null);
    check("restrição: lista gravada vazia", (await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: r1.id } })).permissoes.length === 0);
  } finally {
    await prisma.visualizacaoTreinamento.deleteMany({ where: { video: { titulo: { startsWith: tag } } } }).catch((e) => console.error("limpeza das visualizações:", e));
    await prisma.videoTreinamento.deleteMany({ where: { titulo: { startsWith: tag } } }).catch((e) => console.error("limpeza dos vídeos:", e));
    await prisma.disciplinaCatalogo.deleteMany({ where: { id: disciplina.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [semPermissao.id, gestor.id, externo.id, ...extras] } } }).catch((e) => console.error("limpeza dos usuários:", e));
  }

  console.log(ok ? "\nTUDO CERTO" : "\nHÁ FALHAS");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
