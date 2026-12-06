/**
 * Smoke dos testes de conflito salvos (spec docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md)
 * contra o banco de dev. O vitest cobre as regras puras (situação, árvore, envio); aqui vai o I/O: criar com nome único,
 * execuções que se juntam pela chave do par (Novo → Ativo, sumiu → Resolvido, Aprovado fica), a numeração que não volta,
 * o teste do modelo com ele mesmo, as recusas que não gravam (versão velha, modelo que falta, revisão que não é a vigente,
 * duas execuções ao mesmo tempo), situação à mão, grupos, responsável de outro projeto e a regra nova que apaga os
 * resultados. Chama o service.ts direto (a action precisa de sessão).
 *
 * Uso: npm run smoke:testes-conflito
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import type { SessionUser } from "../src/lib/session";
import { serieDoModelo } from "../src/modules/coordenacao/modelo-ref";
import {
  atribuir,
  criarGrupo,
  criarTeste,
  excluirGrupo,
  excluirTeste,
  moverParaGrupo,
  MOTIVO_OUTRA_PESSOA,
  mudarSituacao,
  registrarExecucao,
  salvarRegra,
} from "../src/modules/coordenacao/conflitos/service";
import { montarEnvio, type AchadoDaTela, type ModeloVigente } from "../src/modules/coordenacao/conflitos/execucao";

function garantirAmbienteDev() {
  let nome = "";
  try {
    nome = new URL(process.env.DATABASE_URL ?? "").pathname.replace(/^\//, "");
  } catch {
    /* cai na recusa abaixo */
  }
  if (!/(_remake|_dev|_test|_vscode)$/i.test(nome) || process.env.NODE_ENV === "production") {
    throw new Error(`RECUSADO: o banco "${nome}" não parece de DEV. O smoke cria e apaga projeto de teste.`);
  }
}

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}
async function erroDe(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

const tag = `smoke-testes-conflito-${Date.now()}`;

async function main() {
  garantirAmbienteDev();
  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true, name: true, email: true } });
  if (!admin) {
    console.log("Banco de dev sem admin — rode `npm run db:seed`.");
    process.exitCode = 1;
    return;
  }
  const user = {
    id: admin.id, name: admin.name ?? "", email: admin.email, ativo: true, tipo: "interno",
    superUsuario: true, escopoGlobalPerfil: true, perfilId: null, ehSocio: false,
  } as unknown as SessionUser;

  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const seq = Number(`${Date.now()}`.slice(-5));
  const projeto = await prisma.projeto.create({
    data: { codigo: `TC${seq}`, ano: new Date().getFullYear(), sequencial: seq, nome: `${tag}-projeto`, clienteId: cliente.id },
  });
  const outro = await prisma.projeto.create({
    data: { codigo: `TD${seq}`, ano: new Date().getFullYear(), sequencial: seq + 1, nome: `${tag}-outro`, clienteId: cliente.id },
  });

  try {
    const ele = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Elétrica" } });
    const est = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Estrutural" } });
    const alheia = await prisma.disciplina.create({ data: { projetoId: outro.id, disciplinaTextoLegado: "Hidráulica" } });
    const novoIfc = (disciplinaId: string, nome: string, versao: number) =>
      prisma.upload.create({
        data: {
          disciplinaId, pacote: "A", nomeArquivo: nome, caminho: `tmp/${tag}/${versao}-${nome}`, hashSha256: "x", tamanho: 1,
          autorId: admin.id, versao,
        },
      });
    const eleR0 = await novoIfc(ele.id, "ELE.ifc", 1);
    const estR0 = await novoIfc(est.id, "EST.ifc", 1);
    const sEle = serieDoModelo({ tipo: "upload", disciplinaId: ele.id, nomeArquivo: "ELE.ifc" });
    const sEst = serieDoModelo({ tipo: "upload", disciplinaId: est.id, nomeArquivo: "EST.ifc" });
    let modelos: ModeloVigente[] = [
      { serie: sEle, uploadId: eleR0.id },
      { serie: sEst, uploadId: estR0.id },
    ];

    const achado = (guidA: string, guidB: string, p = 0.01, ua = modelos[0].uploadId, ub = modelos[1].uploadId): AchadoDaTela => ({
      guidA, guidB, uploadIdA: ua, uploadIdB: ub, nomeA: `Eletroduto ${guidA}`, nomeB: `Viga ${guidB}`,
      classeA: "IFCFLOWSEGMENT", classeB: "IFCBEAM", pavimento: "Térreo", profundidade: p, soPelaCaixa: false,
    });
    const rodar = (testeId: string, versao: number, achados: AchadoDaTela[], m = modelos) =>
      registrarExecucao(user, { testeId, versao, ...montarEnvio(achados, m) });
    const conflitos = async (testeId: string) =>
      new Map(
        (await prisma.conflitoTeste.findMany({ where: { testeId } })).map((c) => [`${c.guidA}|${c.guidB}`, c] as const),
      );

    // ── 1. criar ──
    const regra = { nome: "ELE × EST", selecaoA: [{ serie: sEle }], selecaoB: [{ serie: sEst }], toleranciaMm: 1, refinarPorMalha: true };
    const teste = await criarTeste(user, projeto.id, regra);
    const repetido = await erroDe(() => criarTeste(user, projeto.id, regra));
    check("1. cria o teste; nome repetido no projeto é recusado", !!teste.id && repetido !== null, repetido);
    // A janela "Novo teste" só pede o nome: a regra nasce vazia e se completa na aba Regra (salvar exige A e B).
    const soNome = await criarTeste(user, projeto.id, { ...regra, nome: "só o nome", selecaoA: [], selecaoB: [] });
    const salvarVazio = await erroDe(() => salvarRegra(user, soNome.id, soNome.versao, { ...regra, nome: "só o nome", selecaoB: [] }));
    check("1b. cria só com o nome; salvar a regra sem a Seleção B é recusado", !!soNome.id && salvarVazio !== null, salvarVazio);
    await prisma.testeConflito.delete({ where: { id: soNome.id } });

    // ── 2. primeira execução: tudo Novo, numerado ──
    const r1 = await rodar(teste.id, 1, [achado("g1", "g2"), achado("g3", "g4")]);
    let c = await conflitos(teste.id);
    check(
      "2. primeira execução: 2 novos, números 1 e 2, versão sobe",
      r1.novos === 2 && r1.versao === 2 && c.get("g1|g2")?.situacao === "novo" && c.get("g1|g2")?.numero === 1 && c.get("g3|g4")?.numero === 2,
      r1,
    );

    // ── 3. recusas que não gravam ──
    const velha = await erroDe(() => rodar(teste.id, 1, [achado("g9", "g8")]));
    const falta = await erroDe(() => rodar(teste.id, 2, [], [modelos[0]]));
    const naoVigente = await erroDe(() => rodar(teste.id, 2, [], [modelos[0], { serie: sEst, uploadId: eleR0.id }]));
    const depois3 = await prisma.conflitoTeste.count({ where: { testeId: teste.id } });
    check(
      "3. versão velha, modelo que falta e revisão que não é a vigente são recusados sem gravar",
      velha === MOTIVO_OUTRA_PESSOA && !!falta && !!naoVigente && depois3 === 2,
      { velha, falta, naoVigente, depois3 },
    );

    // ── 4. situação à mão ──
    await mudarSituacao(user, [c.get("g1|g2")!.id], "aprovado");
    await mudarSituacao(user, [c.get("g3|g4")!.id], "revisado");
    c = await conflitos(teste.id);
    check("4. Aprovado e Revisado à mão, com quem e quando", c.get("g1|g2")?.situacao === "aprovado" && c.get("g1|g2")?.situacaoPorId === admin.id && !!c.get("g1|g2")?.situacaoEm);

    // ── 5. segunda execução: some o aprovado (fica Aprovado), revisado volta visto (fica), par novo ──
    const r2 = await rodar(teste.id, 2, [achado("g3", "g4", 0.05), achado("g5", "g6")]);
    c = await conflitos(teste.id);
    check(
      "5. Aprovado que sumiu fica Aprovado; Revisado visto fica Revisado e pega a penetração nova; par novo é Novo nº 3",
      c.get("g1|g2")?.situacao === "aprovado" && c.get("g3|g4")?.situacao === "revisado" && c.get("g3|g4")?.profundidade === 0.05 &&
        c.get("g5|g6")?.situacao === "novo" && c.get("g5|g6")?.numero === 3 && r2.novos === 1,
      { r2, c: [...c.values()].map((x) => [x.guidA, x.situacao, x.numero]) },
    );

    // ── 6. terceira execução vazia: o que estava em aberto vira Resolvido ──
    const r3 = await rodar(teste.id, 3, []);
    c = await conflitos(teste.id);
    check(
      "6. nada achado: Revisado e Novo viram Resolvido (com data); Aprovado fica",
      c.get("g3|g4")?.situacao === "resolvido" && !!c.get("g3|g4")?.resolvidoEm && c.get("g5|g6")?.situacao === "resolvido" &&
        c.get("g1|g2")?.situacao === "aprovado" && r3.resolvidos === 2 &&
        // A situação que a execução mudou não é de ninguém; a que ficou (Aprovado) segue com quem marcou.
        c.get("g3|g4")?.situacaoPorId === null && c.get("g1|g2")?.situacaoPorId === admin.id,
      { r3, porG34: c.get("g3|g4")?.situacaoPorId, porG12: c.get("g1|g2")?.situacaoPorId },
    );

    // ── 7. volta a aparecer: Resolvido vira Ativo, sem número novo ──
    await rodar(teste.id, 4, [achado("g5", "g6")]);
    c = await conflitos(teste.id);
    check("7. resolvido que volta é Ativo, mesmo número", c.get("g5|g6")?.situacao === "ativo" && c.get("g5|g6")?.numero === 3 && !c.get("g5|g6")?.resolvidoEm);

    // ── 8. duas execuções ao mesmo tempo: uma vence ──
    const corrida = await Promise.allSettled([rodar(teste.id, 5, [achado("g7", "g8")]), rodar(teste.id, 5, [achado("g7", "g8")])]);
    const venceu = corrida.filter((x) => x.status === "fulfilled").length;
    const perdeu = corrida.filter((x) => x.status === "rejected" && x.reason instanceof Error && x.reason.message === MOTIVO_OUTRA_PESSOA).length;
    const g7 = await prisma.conflitoTeste.count({ where: { testeId: teste.id, guidA: "g7" } });
    check("8. duas execuções com a mesma versão: uma grava, a outra é recusada, sem duplicar", venceu === 1 && perdeu === 1 && g7 === 1, { venceu, perdeu, g7 });

    // ── 9. grupos ──
    c = await conflitos(teste.id);
    const ids = [c.get("g5|g6")!.id, c.get("g7|g8")!.id];
    const { grupoId } = await criarGrupo(user, teste.id, "Shaft 1", ids);
    const nomeRepetido = await erroDe(() => criarGrupo(user, teste.id, "Shaft 1", []));
    await moverParaGrupo(user, [ids[0]], null);
    const noGrupo = await prisma.conflitoTeste.count({ where: { grupoId } });
    await excluirGrupo(user, grupoId);
    const soltos = await prisma.conflitoTeste.count({ where: { id: { in: ids }, grupoId: null } });
    check("9. grupo com nome único, tirar do grupo, excluir o grupo solta os conflitos", !!nomeRepetido && noGrupo === 1 && soltos === 2, { nomeRepetido, noGrupo, soltos });

    // ── 10. responsável ──
    await atribuir(user, [ids[0]], ele.id);
    const deOutro = await erroDe(() => atribuir(user, [ids[0]], alheia.id));
    const resp = await prisma.conflitoTeste.findUniqueOrThrow({ where: { id: ids[0] } });
    check("10. responsável do projeto grava; disciplina de outro projeto é recusada", resp.disciplinaId === ele.id && !!deOutro, deOutro);

    // ── 11. modelo com ele mesmo: (x, y) e (y, x) são um conflito só ──
    const proprio = await criarTeste(user, projeto.id, { ...regra, nome: "ELE × ELE", selecaoB: [{ serie: sEle }] });
    const ra = await rodar(proprio.id, 1, [achado("h2", "h1", 0.01, eleR0.id, eleR0.id), achado("h1", "h2", 0.03, eleR0.id, eleR0.id)], [modelos[0]]);
    const proprios = await prisma.conflitoTeste.findMany({ where: { testeId: proprio.id } });
    check(
      "11. ELE × ELE: os dois sentidos viram um conflito, com a maior penetração",
      ra.total === 1 && proprios.length === 1 && proprios[0].chave === "h1|h2" && proprios[0].profundidade === 0.03,
      proprios.map((p) => [p.chave, p.profundidade]),
    );

    // ── 12. revisão nova: a velha é recusada ──
    const eleR1 = await novoIfc(ele.id, "ELE.ifc", 2);
    const velhaRev = await erroDe(() => rodar(teste.id, 6, []));
    modelos = [{ serie: sEle, uploadId: eleR1.id }, modelos[1]];
    const rNova = await rodar(teste.id, 6, [achado("g5", "g6")]);
    const g56 = await prisma.conflitoTeste.findFirstOrThrow({ where: { testeId: teste.id, guidA: "g5" } });
    const tst = await prisma.testeConflito.findUniqueOrThrow({ where: { id: teste.id } });
    check(
      "12. revisão nova do ELE: rodar na velha é recusado; na nova, o par visto passa para o upload novo",
      !!velhaRev && rNova.total === 1 && g56.uploadIdA === eleR1.id &&
        JSON.stringify(tst.modelosExecucao) === JSON.stringify(modelos),
      { velhaRev, g56: g56.uploadIdA },
    );

    // ── 13. regra: só o nome não apaga; seleção nova apaga os resultados ──
    const s1 = await salvarRegra(user, teste.id, tst.versao, { ...regra, nome: "ELE × EST (térreo)" });
    const ainda = await prisma.conflitoTeste.count({ where: { testeId: teste.id } });
    const s2 = await salvarRegra(user, teste.id, s1.versao, { ...regra, nome: "ELE × EST (térreo)", selecaoA: [{ serie: sEle, pavimento: "TÉRREO" }] });
    const depois = await prisma.conflitoTeste.count({ where: { testeId: teste.id } });
    const limpo = await prisma.testeConflito.findUniqueOrThrow({ where: { id: teste.id } });
    check(
      "13. renomear não apaga; mudar a seleção apaga os conflitos e zera a última execução",
      s1.apagados === 0 && ainda > 0 && s2.apagados === ainda && depois === 0 && limpo.ultimaExecucaoEm === null && limpo.modelosExecucao === null,
      { s1, s2, ainda, depois },
    );

    // ── 18. só a tolerância muda: também apaga (com o Aprovado); o grupo fica, vazio; a numeração recomeça ──
    const regraTerreo = { ...regra, nome: "ELE × EST (térreo)", selecaoA: [{ serie: sEle, pavimento: "TÉRREO" }] };
    const r18 = await rodar(teste.id, s2.versao, [achado("k1", "k2"), achado("k3", "k4")]);
    const k = await conflitos(teste.id);
    await mudarSituacao(user, [k.get("k1|k2")!.id], "aprovado");
    const g18 = await criarGrupo(user, teste.id, "Grupo que fica", [k.get("k3|k4")!.id]);
    const s3 = await salvarRegra(user, teste.id, r18.versao, { ...regraTerreo, toleranciaMm: 5 });
    const grupoFica = await prisma.grupoConflito.count({ where: { id: g18.grupoId } });
    const r18b = await rodar(teste.id, s3.versao, [achado("k5", "k6")]);
    const k5 = await prisma.conflitoTeste.findFirstOrThrow({ where: { testeId: teste.id, guidA: "k5" } });
    check(
      "18. mudar só a tolerância apaga os resultados (Aprovado junto); o grupo fica vazio; a numeração recomeça",
      s3.apagados === 2 && grupoFica === 1 && r18b.novos === 1 && k5.numero === 1,
      { apagados: s3.apagados, grupoFica, numero: k5.numero },
    );

    // ── 15. modelo fora da regra: recusado ──
    const pr = await prisma.testeConflito.findUniqueOrThrow({ where: { id: proprio.id } });
    const foraDaRegra = await erroDe(() => rodar(proprio.id, pr.versao, [], modelos));
    const versaoDepois = (await prisma.testeConflito.findUniqueOrThrow({ where: { id: proprio.id } })).versao;
    check("15. execução com um modelo fora da regra é recusada sem gravar", !!foraDaRegra && versaoDepois === pr.versao, foraDaRegra);

    // ── 16. marcar à mão ao mesmo tempo que uma execução: o Aprovado nunca se perde ──
    const h = await prisma.conflitoTeste.findFirstOrThrow({ where: { testeId: proprio.id } });
    const corrida2 = await Promise.allSettled([
      mudarSituacao(user, [h.id], "aprovado"),
      rodar(proprio.id, pr.versao, [], [modelos[0]]),
    ]);
    const hDepois = await prisma.conflitoTeste.findUniqueOrThrow({ where: { id: h.id } });
    check(
      "16. Aprovado marcado durante uma execução que não acha o par: fica Aprovado",
      corrida2.every((x) => x.status === "fulfilled") && hDepois.situacao === "aprovado",
      { corrida2: corrida2.map((x) => x.status), situacao: hDepois.situacao },
    );

    // ── 17. quem não participa do projeto não lê nem escreve nada dele ──
    const estranho = {
      ...user, id: `${tag}-estranho`, superUsuario: false, escopoGlobalPerfil: false,
    } as unknown as SessionUser;
    const NAO_PARTICIPA = "Você não participa deste projeto.";
    const recusas = await Promise.all([
      erroDe(() => criarTeste(estranho, projeto.id, { ...regra, nome: "intruso" })),
      erroDe(() => salvarRegra(estranho, proprio.id, 1, regra)),
      erroDe(() => registrarExecucao(estranho, { testeId: proprio.id, versao: 1, ...montarEnvio([], [modelos[0]]) })),
      erroDe(() => mudarSituacao(estranho, [h.id], "resolvido")),
      erroDe(() => atribuir(estranho, [h.id], null)),
      erroDe(() => moverParaGrupo(estranho, [h.id], null)),
      erroDe(() => criarGrupo(estranho, proprio.id, "intruso", [])),
      erroDe(() => excluirTeste(estranho, proprio.id)),
    ]);
    check(
      "17. quem não participa do projeto é recusado em criar, editar, rodar, marcar, atribuir, agrupar e excluir",
      recusas.every((m) => m === NAO_PARTICIPA),
      recusas,
    );

    // ── 14. excluir leva tudo ──
    await excluirTeste(user, proprio.id);
    const sobrou = await prisma.conflitoTeste.count({ where: { testeId: proprio.id } });
    check("14. excluir o teste leva os conflitos", sobrou === 0);
  } finally {
    const passo = async (nome: string, fn: () => Promise<unknown>) => {
      try {
        await fn();
      } catch (e) {
        console.log(`  (limpeza: ${nome} falhou: ${e instanceof Error ? e.message : e})`);
      }
    };
    const ids = [projeto.id, outro.id];
    await passo("testes", () => prisma.testeConflito.deleteMany({ where: { projetoId: { in: ids } } }));
    await passo("conjuntos", () => prisma.conjuntoSelecaoCoordenacao.deleteMany({ where: { projetoId: { in: ids } } }));
    await passo("uploads", () =>
      prisma.upload.deleteMany({ where: { disciplina: { projetoId: { in: ids } }, excluidoEm: { not: undefined }, substituidoPorId: { not: undefined } } }),
    );
    await passo("disciplinas", () => prisma.disciplina.deleteMany({ where: { projetoId: { in: ids } } }));
    await passo("projetos", () => prisma.projeto.deleteMany({ where: { id: { in: ids } } }));
    await passo("cliente", () => prisma.cliente.delete({ where: { id: cliente.id } }));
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
