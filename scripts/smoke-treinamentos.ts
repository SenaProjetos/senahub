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
import { usuariosComAlguma } from "../src/lib/permissao-efetiva";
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
  disciplinasComVideo,
  maisDoSetor,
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
import { chavesDoLeitor } from "../src/modules/treinamentos/leitor";

const SETOR = "sistema";
/** Leitor sem nenhuma permissão: vê só os vídeos abertos (a equipe de antes da restrição). */
const SEM_CHAVE: ReadonlySet<string> = new Set<string>();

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
  const perfisSmoke: string[] = [];
  const disciplinasSmoke: string[] = [];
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
    check("rascunho: fora da lista publicada", !(await videosPublicados({}, SEM_CHAVE)).some((v) => v.id === a.id));
    check("rascunho: link direto de quem não gerencia = nulo", (await videoParaAssistir(a.id, SEM_CHAVE)) === null);
    const comoGestor = await videoParaAssistir(a.id, "tudo");
    check("rascunho: quem gerencia abre, com os capítulos", comoGestor?.capitulos.length === 2 && comoGestor.publicado === false);

    // 2) Mesmo vídeo duas vezes
    const linhaA = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: a.id } });
    check("youtubeId repetido recusa", (await erroDe(criarVideo(admin, dados({ youtubeId: linhaA.youtubeId })))) === MOTIVO_JA_NO_CATALOGO);

    // 3) Publicar
    const antes = (await contagemPorSetor(SEM_CHAVE))[SETOR] ?? 0;
    await publicarVideo(a.id);
    const pub = await prisma.videoTreinamento.findUniqueOrThrow({ where: { id: a.id } });
    check("publicar: entra na lista do setor", (await videosPublicados({ setor: SETOR }, SEM_CHAVE)).some((v) => v.id === a.id));
    check("publicar: contagem do setor sobe", ((await contagemPorSetor(SEM_CHAVE))[SETOR] ?? 0) === antes + 1);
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
    check("arquivar: some da lista", !(await videosPublicados({}, SEM_CHAVE)).some((v) => v.id === a.id));
    check("arquivar: link direto nulo até para quem gerencia", (await videoParaAssistir(a.id, "tudo")) === null);
    check("arquivado não publica", (await erroDe(publicarVideo(a.id))) === MOTIVO_ARQUIVADO_NAO_PUBLICA);
    check("excluir arquivado passa", (await erroDe(excluirVideo(a.id))) === null && (await prisma.videoTreinamento.count({ where: { id: a.id } })) === 0);

    // 7) Disciplina
    const d = await criarVideo(admin, dados({ titulo: `${tag} D`, disciplinaCatalogoId: disciplina.id, publicar: true }));
    check("disciplina: filtro acha", (await videosPublicados({ disciplinaId: disciplina.id }, SEM_CHAVE)).map((v) => v.id).join() === d.id);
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
    const doLider = await engajamentoDoVideo(v20.id, alcLider!, "tudo", "tudo");
    check("E2: líder vê só a equipe no vídeo", doLider?.resumo.abriram === 1 && doLider.resumo.pessoas.map((p) => p.userId).join() === semPermissao.id, JSON.stringify(doLider?.resumo));
    const deTodos = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "tudo", "tudo");
    check("E2: todos vê os dois", (deTodos?.resumo.abriram ?? 0) >= 2 && deTodos!.curva.length === 10);
    check("E2: pessoa fora da equipe = nulo", (await engajamentoDaPessoa(gestor.id, alcLider!, "tudo")) === null);
    check("E2: pessoa da equipe aparece", (await engajamentoDaPessoa(semPermissao.id, alcLider!, "tudo"))?.videos.some((v) => v.videoId === v20.id) === true);
    const porPessoaLider = await engajamentoPorPessoa(alcLider!, "tudo");
    check("E2: por pessoa do líder só tem a equipe", porPessoaLider.map((p) => p.userId).join() === semPermissao.id);
    check("E2: por vídeo do líder conta só a equipe", (await engajamentoPorVideo(alcLider!, "tudo", "tudo")).find((v) => v.videoId === v20.id)?.abriram === 1);
    await prisma.visualizacaoTreinamento.update({ where: { userId_videoId: { userId: gestor.id, videoId: v20.id } }, data: { ultimaVezEm: new Date(Date.now() - 60 * 86400000) } });
    const em30 = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "30", "tudo");
    check("E2: período deixa de fora quem viu antes", !em30!.resumo.pessoas.some((p) => p.userId === gestor.id) && em30!.resumo.abriram === (deTodos!.resumo.abriram - 1));
    check("E2: em 'tudo' ele volta", (await engajamentoDoVideo(v20.id, { tipo: "todos" }, "tudo", "tudo"))!.resumo.pessoas.some((p) => p.userId === gestor.id && p.percentual !== null));
    const meu = (await meuProgresso(semPermissao.id))[v20.id];
    check("E2: meu progresso", meu?.percentual === 95 && meu.concluido === true, JSON.stringify(meu));
    check("E2: gestão marca temVisualizacao", (await videosParaGestao()).find((v) => v.id === v20.id)?.temVisualizacao === true);
    await arquivarVideo(v20.id);
    check("E2: arquivado continua no relatório", (await engajamentoPorVideo({ tipo: "todos" }, "tudo", "tudo")).find((v) => v.videoId === v20.id)?.arquivado === true);
    // Revisão final: período no detalhe de vídeo arquivado e na aba por pessoa
    await prisma.visualizacaoTreinamento.updateMany({ where: { videoId: v20.id }, data: { ultimaVezEm: new Date(Date.now() - 60 * 86400000) } });
    const arquivado30 = await engajamentoDoVideo(v20.id, { tipo: "todos" }, "30", "tudo");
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
    const daPessoa = await engajamentoDaPessoa(semPermissao.id, { tipo: "todos" }, "tudo");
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

    // 13) Restrição — leitura
    const perfilRh = await prisma.perfilAcesso.create({ data: { chave: `${tag.toLowerCase()}_rh`, nome: `${tag} RH` } });
    perfisSmoke.push(perfilRh.id);
    await prisma.permissaoPerfil.create({ data: { perfilId: perfilRh.id, recurso: "rh", acao: "gerir", permitido: true } });
    const comPerfil = async (sufixo: string, perfilId: string | null) => {
      const u = await prisma.user.create({
        data: { name: `${tag}_${sufixo}`, email: `${tag.toLowerCase()}_${sufixo}@smoke.local`, tipo: "interno", ativo: true, perfilId },
      });
      extras.push(u.id);
      return u;
    };
    const ajuste = (userId: string, recurso: string, acao: string, permitido: boolean, expiraEm: Date | null = null) =>
      prisma.permissaoUsuario.create({ data: { userId, recurso, acao, permitido, expiraEm, motivo: `smoke ${tag}` } });
    const rhPerfil = await comPerfil("rhperfil", perfilRh.id);
    const rhAjuste = await comPerfil("rhajuste", null);
    await ajuste(rhAjuste.id, "rh", "gerir", true);
    const rhNegado = await comPerfil("rhnegado", perfilRh.id);
    await ajuste(rhNegado.id, "rh", "gerir", false);
    const rhVencido = await comPerfil("rhvencido", null);
    await ajuste(rhVencido.id, "rh", "gerir", true, new Date(Date.now() - 86400000));
    const crono = await comPerfil("crono", null);
    await ajuste(crono.id, "cronograma", "gerir", true);
    const sessaoDe = (u: { id: string; perfilId: string | null }) =>
      ({ id: u.id, tipo: "interno", ativo: true, superUsuario: false, perfilId: u.perfilId }) as unknown as SessionUser;
    const leitorDe = (u: { id: string; perfilId: string | null }) => chavesDoLeitor(sessaoDe(u));

    const discR = await prisma.disciplinaCatalogo.create({ data: { nome: `${tag}_discR` } });
    disciplinasSmoke.push(discR.id);
    const termo = `zq${Date.now()}`;
    const R = await criarVideo(
      admin,
      dados({ titulo: `${tag} R leitura`, publicar: true, permissoes: ["rh:gerir"], disciplinaCatalogoId: discR.id, capitulosTexto: `0:00 Abertura\n1:00 ${termo}` }),
    );
    const RR = await criarVideo(admin, dados({ titulo: `${tag} R duas`, publicar: true, permissoes: ["rh:gerir", "cronograma:gerir"], capitulosTexto: "" }));

    const lSem = await leitorDe(semPermissao);
    const ids = (l: { id: string }[]) => l.map((v) => v.id);
    const contagemSem = (await contagemPorSetor(lSem))[SETOR] ?? 0;
    const contagemTudo = (await contagemPorSetor("tudo"))[SETOR] ?? 0;
    check("leitura: sem permissão não vê na lista", !ids(await videosPublicados({}, lSem)).includes(R.id));
    check("leitura: busca pelo capítulo não devolve o restrito", !ids(await videosPublicados({ q: termo }, lSem)).includes(R.id));
    check("leitura: quem gere acha pelo capítulo", ids(await videosPublicados({ q: termo }, "tudo")).includes(R.id));
    check("leitura: lista do setor sem o restrito", !ids(await videosPublicados({ setor: SETOR }, lSem)).includes(R.id));
    check("leitura: mais deste setor sem o restrito", !ids(await maisDoSetor(SETOR, "nenhum", lSem, 50)).includes(R.id));
    check("leitura: endereço direto = nulo", (await videoParaAssistir(R.id, lSem)) === null);
    check("leitura: contagem do setor não conta os restritos", contagemTudo - contagemSem === 2, `${contagemTudo} × ${contagemSem}`);
    check("leitura: disciplina só com vídeo restrito fica fora do filtro", !(await disciplinasComVideo(lSem)).some((d) => d.id === discR.id));
    check("leitura: quem pode vê a disciplina no filtro", (await disciplinasComVideo(await leitorDe(rhPerfil))).some((d) => d.id === discR.id));
    check("leitura: vê pelo perfil", ids(await videosPublicados({}, await leitorDe(rhPerfil))).includes(R.id));
    check("leitura: vê só por ajuste na pessoa", ids(await videosPublicados({}, await leitorDe(rhAjuste))).includes(R.id));
    check("leitura: ajuste negando esconde", !ids(await videosPublicados({}, await leitorDe(rhNegado))).includes(R.id));
    check("leitura: ajuste vencido não libera", !ids(await videosPublicados({}, await leitorDe(rhVencido))).includes(R.id));
    check("leitura: basta uma — quem só tem a segunda vê", ids(await videosPublicados({}, await leitorDe(crono))).includes(RR.id));
    const lGestor = await chavesDoLeitor(sessaoDe({ id: gestor.id, perfilId: null }));
    check("leitura: quem gere é 'tudo'", lGestor === "tudo");
    check("leitura: quem gere vê com o selo", (await videosPublicados({}, lGestor)).find((v) => v.id === R.id)?.restrito.join() === "rh:gerir");
    check("leitura: quem pode ver não vê selo", (await videoParaAssistir(R.id, await leitorDe(rhPerfil)))?.restrito.length === 0);
    check("leitura: vídeo aberto continua para todo interno", ids(await videosPublicados({}, lSem)).includes(r1.id));
    check("leitura: registro sem acesso não grava", !(await registrarVisualizacao(sessaoDe(semPermissao), { videoId: R.id, blocos: [0], duracaoSeg: 600 })).registrado);
    check("leitura: nenhuma linha criada", (await vis(semPermissao.id, R.id)) === null);
    check("leitura: registro com acesso grava", (await registrarVisualizacao(sessaoDe(rhPerfil), { videoId: R.id, blocos: [0, 1], duracaoSeg: 600 })).registrado);

    // 14) Restrição — relatório
    const ex = await comPerfil("ex", null);
    const ajusteEx = await ajuste(ex.id, "rh", "gerir", true);
    check("relatório: ex registra enquanto pode", (await registrarVisualizacao(sessaoDe(ex), { videoId: R.id, blocos: [0], duracaoSeg: 600 })).registrado);
    await prisma.permissaoUsuario.delete({ where: { id: ajusteEx.id } });

    const relTodos = await engajamentoDoVideo(R.id, { tipo: "todos" }, "tudo", "tudo");
    check("relatório: quem não pode ver não entra em 'nunca abriu'", relTodos !== null && !relTodos.resumo.pessoas.some((p) => p.userId === semPermissao.id));
    check("relatório: quem pode e não abriu entra", relTodos?.resumo.pessoas.some((p) => p.userId === rhAjuste.id && p.percentual === null) === true);
    check("relatório: visualização de quem perdeu o acesso continua contando", relTodos?.resumo.abriram === 2 && relTodos.resumo.pessoas.some((p) => p.userId === ex.id && p.percentual !== null));
    check("relatório: detalhe traz as permissões do vídeo", relTodos?.video.permissoes.join() === "rh:gerir");
    const internos = (await prisma.user.findMany({ where: { tipo: "interno", ativo: true }, select: { id: true } })).map((u) => u.id);
    const podem = await usuariosComAlguma(internos, ["rh:gerir"]);
    const rel30 = await engajamentoDoVideo(R.id, { tipo: "todos" }, "30", "tudo");
    check("relatório: 'não assistiram' só conta quem pode ver", rel30?.resumo.naoAssistiram === podem.size - 1, `${rel30?.resumo.naoAssistiram} × ${podem.size - 1}`);

    await prisma.liderancaPessoa.create({ data: { liderId: lider.id, userId: rhPerfil.id, criadoPorId: adminDb.id } });
    const alcLider2 = (await alcanceDoUsuario(sessao(lider)))!;
    const lLider = await leitorDe(lider);
    check("relatório: líder sem a permissão não vê o restrito na página do liderado", !(await engajamentoDaPessoa(rhPerfil.id, alcLider2, lLider))?.videos.some((v) => v.videoId === R.id));
    check("relatório: quem gere vê na página do liderado", (await engajamentoDaPessoa(rhPerfil.id, alcLider2, "tudo"))?.videos.some((v) => v.videoId === R.id) === true);
    check("relatório: líder não vê o restrito na lista por vídeo", !(await engajamentoPorVideo(alcLider2, "tudo", lLider)).some((v) => v.videoId === R.id));
    check("relatório: líder não abre o detalhe do restrito", (await engajamentoDoVideo(R.id, alcLider2, "tudo", lLider)) === null);
    const lRh = await leitorDe(rhPerfil);
    check("relatório: RH com rh:gerir vê o restrito", (await engajamentoPorVideo({ tipo: "todos" }, "tudo", lRh)).find((v) => v.videoId === R.id)?.restrito.length === 0);
    check("relatório: quem gere vê o selo na lista", (await engajamentoPorVideo({ tipo: "todos" }, "tudo", "tudo")).find((v) => v.videoId === R.id)?.restrito.join() === "rh:gerir");
    // D9 no relatório: chave que saiu do catálogo não põe ninguém no público, nem quem tem uma linha antiga dela.
    await prisma.videoTreinamento.update({ where: { id: RR.id }, data: { permissoes: ["xpto:ver"] } });
    await ajuste(crono.id, "xpto", "ver", true);
    const relMorto = await engajamentoDoVideo(RR.id, { tipo: "todos" }, "tudo", "tudo");
    check("relatório: só chave fora do catálogo = público vazio", relMorto !== null && relMorto.resumo.naoAssistiram === 0 && !relMorto.resumo.pessoas.some((p) => p.userId === crono.id), `${relMorto?.resumo.naoAssistiram}`);
  } finally {
    await prisma.disciplinaCatalogo.deleteMany({ where: { id: { in: disciplinasSmoke } } }).catch(() => {});
    await prisma.visualizacaoTreinamento.deleteMany({ where: { video: { titulo: { startsWith: tag } } } }).catch((e) => console.error("limpeza das visualizações:", e));
    await prisma.videoTreinamento.deleteMany({ where: { titulo: { startsWith: tag } } }).catch((e) => console.error("limpeza dos vídeos:", e));
    await prisma.disciplinaCatalogo.deleteMany({ where: { id: disciplina.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [semPermissao.id, gestor.id, externo.id, ...extras] } } }).catch((e) => console.error("limpeza dos usuários:", e));
    await prisma.perfilAcesso.deleteMany({ where: { id: { in: perfisSmoke } } }).catch((e) => console.error("limpeza dos perfis:", e));
  }

  console.log(ok ? "\nTUDO CERTO" : "\nHÁ FALHAS");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
