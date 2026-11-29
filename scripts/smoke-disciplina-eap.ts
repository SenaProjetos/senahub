/**
 * Smoke da disciplina da linha da EAP (Fase A do plano 2026-10-22-eap-fase-a-disciplina) contra o banco de dev.
 * O vitest cobre as regras puras (`disciplina-linha.ts`, `qualidade.ts`); aqui vai o I/O:
 *   - A2 — a correção "Usar a disciplina do agrupamento": só o que ainda diverge, sem tirar quem já está atribuído,
 *     recusada com o plano aprovado.
 *   - A3 — o card gerado da EAP leva a sigla da fase no título, e a segunda sincronização não regrava nada.
 *   - A1 — "Inserir acima" cria a linha com a disciplina do AGRUPAMENTO-pai, não a da vizinha (causa do "Visita técnica
 *     veio como Hidro"), e o responsável da disciplina só desce quando há disciplina.
 *   - O vazio segue o lugar (2026-11-29): linha nova dentro de agrupamento só de fase nasce com a fase; recuar, avançar
 *     e arrastar preenchem a disciplina e a fase vazias pelo novo agrupamento, nunca trocam uma disciplina preenchida.
 *
 * Uso: npm run smoke:disciplina-eap
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reservarIdsParaLinhas } from "../src/modules/planejamento/id-corporativo";
import { avancarLinha, inserirLinhaAcima, moverLinha, moverLinhaNoNivel, recuarLinha } from "../src/modules/planejamento/arvore-service";
import { recuarEmLote } from "../src/modules/planejamento/arvore-lote-service";
import { sincronizarCards } from "../src/modules/planejamento/recursos-service";
import { alinharDisciplinasNoBanco } from "../src/modules/planejamento/disciplina-linha-service";
import { MOTIVO_PLANO_TRAVADO } from "../src/modules/planejamento/trava-plano";
import { editarLinhaNoBanco, salvarLinhaNoBanco, type SalvarLinha } from "../src/modules/planejamento/linha-service";
import { comPasso, desfazerUltimoPasso } from "../src/modules/planejamento/desfazer/service";

let falhas = 0;
function check(nome: string, ok: boolean, detalhe?: unknown) {
  if (ok) console.log(`  ok  ${nome}`);
  else {
    falhas++;
    console.log(`FALHA  ${nome}${detalhe !== undefined ? ` → ${JSON.stringify(detalhe)}` : ""}`);
  }
}

const tag = `smoke-disciplina-eap-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

async function erroDe(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

async function main() {
  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true } });
  const fase = await prisma.pranchaCatalogo.findFirst({ where: { categoria: "fase", projetoId: null, ativo: true }, select: { id: true, sigla: true } });
  const fase2 = await prisma.pranchaCatalogo.findFirst({ where: { categoria: "fase", projetoId: null, ativo: true, id: { not: fase?.id } }, select: { id: true, sigla: true } });
  const fase3 = await prisma.pranchaCatalogo.findFirst({ where: { categoria: "fase", projetoId: null, ativo: true, id: { notIn: [fase?.id ?? "", fase2?.id ?? ""] } }, select: { id: true } });
  const outro = await prisma.user.findFirst({ where: { ativo: true, tipo: "interno", id: { not: admin?.id } }, select: { id: true } });
  if (!admin || !fase || !fase2 || !fase3 || !outro) {
    console.log("Banco de dev sem admin, sem um segundo usuário interno ativo ou sem três fases — rode `npm run db:seed`.");
    process.exitCode = 1;
    return;
  }
  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const projeto = await prisma.projeto.create({
    data: { codigo: `${Date.now()}`.slice(-6), ano: new Date().getFullYear(), sequencial: Number(`${Date.now()}`.slice(-5)), nome: `${tag}-projeto`, clienteId: cliente.id },
  });

  try {
    const hid = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Hidrossanitário" } });
    const ele = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Elétrica" } });
    // Hidro tem a fase cadastrada (como no projeto real); Elétrica não tem nenhuma.
    await prisma.disciplinaEtapa.create({ data: { disciplinaId: hid.id, etapaId: fase.id, percentual: 100, ordem: 0 } });
    await prisma.disciplinaResponsavel.create({ data: { disciplinaId: hid.id, userId: admin.id } });
    await prisma.cronogramaProjeto.create({ data: { projetoId: projeto.id, inicioProjeto: d("2026-10-05") } });

    let ordem = 0;
    const nova = async (nome: string, parentId: string | null, disciplinaId: string | null, etapaId: string | null, tipoEap: "res" | "atv" = "atv") => {
      const [idCorporativo] = await reservarIdsParaLinhas(prisma, [tipoEap]);
      return prisma.eapTarefa.create({
        data: { projetoId: projeto.id, idCorporativo, nome, parentId, disciplinaId, etapaId, tipoEap, duracaoDias: 2, ordem: ordem++, inicioPrevisto: d("2026-10-05"), fimPrevisto: d("2026-10-06") },
      });
    };
    // F (fase, sem disciplina) › H (Hidro, fase) › M ;  F › G (Gestão, sem disciplina) › X
    const F = await nova("Básico", null, null, null, "res");
    const H = await nova("Hidrossanitário", F.id, hid.id, fase.id, "res");
    const M = await nova("Modelagem", H.id, hid.id, fase.id);
    const G = await nova("Gestão", F.id, null, null, "res");
    const X = await nova("Reunião", G.id, null, null);

    // ── A1: linha nova nasce com a disciplina do agrupamento ─────────────────
    const sobHidro = await inserirLinhaAcima(M.id);
    const a = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: sobHidro.novaId }, select: { disciplinaId: true, etapaId: true, parentId: true } });
    check("inserir acima sob Hidro: nasce Hidro, com a fase do agrupamento", a.disciplinaId === hid.id && a.etapaId === fase.id && a.parentId === H.id, a);
    check("o responsável de Hidro desce para ela", (await prisma.eapAtribuicao.count({ where: { tarefaId: sobHidro.novaId, userId: admin.id } })) === 1);

    const sobGestao = await inserirLinhaAcima(X.id);
    const b = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: sobGestao.novaId }, select: { disciplinaId: true, etapaId: true, parentId: true } });
    check("inserir acima sob Gestão (sem disciplina): nasce sem disciplina e sem fase", b.disciplinaId === null && b.etapaId === null && b.parentId === G.id, b);
    check("e sem responsável herdado", (await prisma.eapAtribuicao.count({ where: { tarefaId: sobGestao.novaId } })) === 0);

    const naRaiz = await inserirLinhaAcima(F.id);
    const c = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: naRaiz.novaId }, select: { disciplinaId: true, parentId: true } });
    check("inserir acima na raiz: nasce sem disciplina", c.disciplinaId === null && c.parentId === null, c);

    // a fase só vai se a disciplina a tem cadastrada: pai de Elétrica com fase, e Elétrica não a tem
    const topoEle = await nova("Elétrica topo", F.id, ele.id, fase.id, "res");
    const filhaEle = await nova("Quadros", topoEle.id, ele.id, null);
    const semFase = await inserirLinhaAcima(filhaEle.id);
    const f1 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: semFase.novaId }, select: { disciplinaId: true, etapaId: true } });
    check("a linha nova herda a disciplina, mas a fase só se a disciplina a tem cadastrada", f1.disciplinaId === ele.id && f1.etapaId === null, f1);

    // a vizinha de OUTRA disciplina não vaza: inserir acima de uma linha de Elétrica dentro de Gestão
    const eleSobGestao = await nova("Quadros", G.id, ele.id, null);
    const d1 = await inserirLinhaAcima(eleSobGestao.id);
    const e = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: d1.novaId }, select: { disciplinaId: true } });
    check("a disciplina da vizinha (Elétrica) não passa para a linha nova", e.disciplinaId === null, e);

    // ── O vazio segue o lugar (Ryan, 2026-11-29) ─────────────────────────────
    // PE (Projeto Executivo: só fase) › SUB (Hidro, fase) › S1 ;  PE › K (Elétrica, sem fase) ;  PE › T2 (nada)
    const PE = await nova("Projeto Executivo", null, null, fase.id, "res");
    const SUB = await nova("Subestação", PE.id, hid.id, fase.id, "res");
    const S1 = await nova("Subestação tarefa", SUB.id, hid.id, fase.id);
    const K = await nova("Elétrica fora", PE.id, ele.id, null);
    const T2 = await nova("Depois", PE.id, null, null);
    const linhaDe = (id: string) => prisma.eapTarefa.findUniqueOrThrow({ where: { id }, select: { disciplinaId: true, etapaId: true, parentId: true } });

    const sobPE = await inserirLinhaAcima(T2.id);
    const n1 = await linhaDe(sobPE.novaId);
    check("inserir acima dentro de Projeto Executivo (só fase): nasce com a fase, sem disciplina", n1.parentId === PE.id && n1.disciplinaId === null && n1.etapaId === fase.id, n1);
    check("e sem responsável herdado", (await prisma.eapAtribuicao.count({ where: { tarefaId: sobPE.novaId } })) === 0);
    const editarFaseSo = await erroDe(() => editarLinhaNoBanco({ id: sobPE.novaId, nome: "Nova tarefa", progresso: 0, marco: false, disciplinaId: "", etapaId: fase.id }, admin.id));
    check("salvar a linha com fase e sem disciplina não é recusado", editarFaseSo === null, editarFaseSo);

    await recuarLinha(K.id);
    const k1 = await linhaDe(K.id);
    check("recuar linha que JÁ tem disciplina: a disciplina fica (A2); sem a fase na lista dela, fica sem fase", k1.parentId === SUB.id && k1.disciplinaId === ele.id && k1.etapaId === null, k1);

    // a linha nova está logo depois de SUB (K entrou em SUB): recuar a põe dentro de SUB
    await recuarLinha(sobPE.novaId);
    const n2 = await linhaDe(sobPE.novaId);
    check("recuar a linha sem disciplina para dentro de Subestação · fase: vira Hidro com a fase", n2.parentId === SUB.id && n2.disciplinaId === hid.id && n2.etapaId === fase.id, n2);
    check("e recebe o responsável de Hidro", (await prisma.eapAtribuicao.count({ where: { tarefaId: sobPE.novaId, userId: admin.id } })) === 1);

    await avancarLinha(sobPE.novaId);
    const n3 = await linhaDe(sobPE.novaId);
    check("avançar de volta para Projeto Executivo: nada se apaga", n3.parentId === PE.id && n3.disciplinaId === hid.id && n3.etapaId === fase.id, n3);

    const lote = await nova("Lote", PE.id, null, null);
    const antesLote = await prisma.eapTarefa.findMany({ where: { parentId: PE.id }, orderBy: { ordem: "asc" }, select: { id: true } });
    await recuarEmLote([lote.id]);
    const l1 = await linhaDe(lote.id);
    const paiLote = antesLote[antesLote.findIndex((x) => x.id === lote.id) - 1]?.id;
    const herdadoDoPai = paiLote ? await linhaDe(paiLote) : null;
    check(
      "recuar em lote: a linha sem nada pega a disciplina e a fase do novo pai",
      l1.parentId === paiLote && l1.disciplinaId === (herdadoDoPai?.disciplinaId ?? null) && l1.etapaId === fase.id,
      { l1, herdadoDoPai },
    );

    const solta = await nova("Solta", null, null, null);
    await moverLinha(solta.id, S1.id, "depois");
    const m1 = await linhaDe(solta.id);
    check("arrastar a linha solta para dentro de Subestação: vira Hidro com a fase", m1.parentId === SUB.id && m1.disciplinaId === hid.id && m1.etapaId === fase.id, m1);
    const semPai = await nova("Raiz sem nada", null, null, null);
    await moverLinhaNoNivel(semPai.id, -1);
    const m2 = await linhaDe(semPai.id);
    check("subir entre irmãs (mesmo pai) não mexe em disciplina nem fase", m2.disciplinaId === null && m2.etapaId === null, m2);

    // ── A2: corrigir para a disciplina do agrupamento ────────────────────────
    // H (Hidro) › V (Elétrica) · H › GH (sem disciplina) › Y (Elétrica)
    const V = await nova("Visita técnica", H.id, ele.id, fase.id);
    const W = await nova("Outra", H.id, ele.id, fase2.id);
    const bloco = await nova("Bloco elétrico", H.id, ele.id, null, "res");
    await nova("Quadro do bloco", bloco.id, ele.id, null);
    const GH = await nova("Gestão de Hidro", H.id, null, null, "res");
    const Y = await nova("Quadros de Hidro", GH.id, ele.id, null);
    await prisma.eapAtribuicao.create({ data: { tarefaId: V.id, userId: admin.id, papel: "pro", horasPrevistas: 4, principal: true } });

    const r0 = await alinharDisciplinasNoBanco(projeto.id, [bloco.id]);
    check("agrupamento de outra disciplina não é corrigido (o conserto é mover o bloco)", r0.corrigidas.length === 0 && (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: bloco.id }, select: { disciplinaId: true } })).disciplinaId === ele.id, r0);

    const r1 = await alinharDisciplinasNoBanco(projeto.id, [V.id, W.id, Y.id, M.id]);
    check("corrige só as que divergem (M já estava certa)", [...r1.corrigidas].sort().join() === [V.id, W.id, Y.id].sort().join(), r1);
    const vDepois = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: V.id }, select: { disciplinaId: true, etapaId: true } });
    const yDepois = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: Y.id }, select: { disciplinaId: true, etapaId: true } });
    check("viram Hidro; a linha sem fase ganha a do agrupamento", yDepois.disciplinaId === hid.id && yDepois.etapaId === fase.id && vDepois.disciplinaId === hid.id, { vDepois, yDepois });
    check("a fase da própria linha fica quando a disciplina nova a tem (o marco não perde a etapa)", vDepois.etapaId === fase.id, vDepois);
    const wDepois = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: W.id }, select: { etapaId: true } });
    check("fase que a disciplina nova NÃO tem cadastrada sai; entra a do agrupamento", wDepois.etapaId === fase.id, wDepois);
    check("quem já estava atribuído continua, sem duplicar", (await prisma.eapAtribuicao.count({ where: { tarefaId: V.id } })) === 1);
    check("a linha corrigida que estava sem ninguém ganha o responsável da nova disciplina", (await prisma.eapAtribuicao.count({ where: { tarefaId: Y.id, userId: admin.id } })) === 1);
    const r2 = await alinharDisciplinasNoBanco(projeto.id, [V.id, Y.id]);
    check("lista velha: a segunda chamada não encontra nada a corrigir", r2.corrigidas.length === 0, r2);

    // ── 6a: trocar a disciplina do agrupamento leva as linhas de dentro ──────
    // F › A (Hidro, fase) › a1 (Hidro, fase2, com responsável) · a2 (Elétrica, fase3) · a3 (sem disciplina) ·
    //     A.sub (Hidro, fase) › a4 (Hidro, fase3).   Estrutural tem fase e fase2 cadastradas e outro responsável.
    const est = await prisma.disciplina.create({ data: { projetoId: projeto.id, disciplinaTextoLegado: "Estrutural" } });
    await prisma.disciplinaEtapa.create({ data: { disciplinaId: est.id, etapaId: fase.id, percentual: 50, ordem: 0 } });
    await prisma.disciplinaEtapa.create({ data: { disciplinaId: est.id, etapaId: fase2.id, percentual: 50, ordem: 1 } });
    await prisma.disciplinaResponsavel.create({ data: { disciplinaId: est.id, userId: outro.id } });
    const A = await nova("Agrupamento A", F.id, hid.id, fase.id, "res");
    const a1 = await nova("Linha a1", A.id, hid.id, fase2.id);
    const a2 = await nova("Linha a2", A.id, ele.id, fase3.id);
    const a3 = await nova("Linha a3", A.id, null, null);
    const Asub = await nova("Sub A", A.id, hid.id, fase.id, "res");
    const a4 = await nova("Linha a4", Asub.id, hid.id, fase3.id);
    await prisma.eapAtribuicao.create({ data: { tarefaId: a1.id, userId: admin.id, papel: "pro", horasPrevistas: 4, principal: true } });
    const blocoA = [A.id, a1.id, a2.id, a3.id, Asub.id, a4.id];
    const linhasDe = async (ids: string[]) =>
      new Map((await prisma.eapTarefa.findMany({ where: { id: { in: ids } }, select: { id: true, disciplinaId: true, etapaId: true } })).map((l) => [l.id, l]));
    const fotoBloco = async () => JSON.stringify([...(await linhasDe(blocoA)).values()].sort((x, y) => x.id.localeCompare(y.id)));
    const original = await fotoBloco();
    const salvarGrupo = async (id: string, nome: string, extra: Partial<SalvarLinha>) => {
      const { progresso } = await prisma.eapTarefa.findUniqueOrThrow({ where: { id }, select: { progresso: true } });
      return salvarLinhaNoBanco({ id, nome, progresso, marco: false, ...extra }, admin.id);
    };
    const salvarA = (extra: Partial<SalvarLinha>) => salvarGrupo(A.id, "Agrupamento A", extra);
    const voltarA = () => prisma.eapTarefa.update({ where: { id: A.id }, data: { disciplinaId: hid.id, etapaId: fase.id } });

    // sem o campo: comportamento antigo, só o agrupamento muda
    await salvarA({ disciplinaId: ele.id });
    const semCampo = await linhasDe(blocoA);
    check(
      "6a sem propagarDisciplina: só o agrupamento muda",
      semCampo.get(A.id)?.disciplinaId === ele.id && blocoA.slice(1).every((id) => JSON.parse(original).find((l: { id: string }) => l.id === id).disciplinaId === semCampo.get(id)?.disciplinaId),
      [...semCampo.values()],
    );
    await voltarA();
    check("6a (estado de volta ao original para os próximos cenários)", (await fotoBloco()) === original);

    // contagem confirmada errada: recusa e nada muda
    const errada = await erroDe(() => salvarA({ disciplinaId: est.id, etapaId: fase.id, propagarDisciplina: { esperadas: 4 } }));
    check("6a esperadas errada recusa com a frase da EAP mudada", errada === "A EAP mudou enquanto você confirmava; confira e tente de novo.", errada);
    check("6a e nada mudou (nem o agrupamento, nem as de dentro)", (await fotoBloco()) === original, await fotoBloco());

    // a troca de verdade, como o painel faz (um passo de desfazer)
    await comPasso({ projetoId: projeto.id, userId: admin.id, rotulo: "smoke 6a" }, () =>
      salvarA({ disciplinaId: est.id, etapaId: fase.id, propagarDisciplina: { esperadas: 5 } }),
    );
    const prop = await linhasDe(blocoA);
    check("6a todas as de dentro (qualquer nível, sem disciplina e de outra disciplina) vão para a nova", blocoA.every((id) => prop.get(id)?.disciplinaId === est.id), [...prop.values()]);
    check("6a fase: a própria fica se a nova a tem (a1 fase2)", prop.get(a1.id)?.etapaId === fase2.id, prop.get(a1.id));
    check(
      "6a fase: senão a do agrupamento depois de salvar (a2, a3, A.sub, a4)",
      [a2.id, a3.id, Asub.id, a4.id].every((id) => prop.get(id)?.etapaId === fase.id),
      [a2.id, a3.id, Asub.id, a4.id].map((id) => prop.get(id)),
    );
    const atrib = async (tarefaId: string) => (await prisma.eapAtribuicao.findMany({ where: { tarefaId }, select: { userId: true } })).map((x) => x.userId).sort();
    check("6a a1 mantém o responsável antigo (e não ganha o novo)", JSON.stringify(await atrib(a1.id)) === JSON.stringify([admin.id]), await atrib(a1.id));
    check("6a a3 (sem ninguém) recebe o responsável da disciplina nova", JSON.stringify(await atrib(a3.id)) === JSON.stringify([outro.id]), await atrib(a3.id));
    await desfazerUltimoPasso(projeto.id, admin.id);
    check("6a um Ctrl+Z desfaz o agrupamento e as de dentro juntos (disciplina e fase)", (await fotoBloco()) === original, await fotoBloco());
    check("6a e tira o responsável herdado", (await atrib(a3.id)).length === 0, await atrib(a3.id));

    // agrupamento que fica sem fase: a de dentro mantém a própria se a nova a tem, senão fica sem
    await comPasso({ projetoId: projeto.id, userId: admin.id, rotulo: "smoke 6a sem fase" }, () =>
      salvarA({ disciplinaId: est.id, etapaId: "", propagarDisciplina: { esperadas: 5 } }),
    );
    const semFaseA = await linhasDe(blocoA);
    check(
      "6a agrupamento sem fase: a1 mantém fase2, a2/a3/a4 ficam sem, A.sub mantém a dela",
      semFaseA.get(A.id)?.etapaId === null &&
        semFaseA.get(a1.id)?.etapaId === fase2.id &&
        [a2.id, a3.id, a4.id].every((id) => semFaseA.get(id)?.etapaId === null) &&
        semFaseA.get(Asub.id)?.etapaId === fase.id,
      [...semFaseA.values()],
    );
    await desfazerUltimoPasso(projeto.id, admin.id);
    check("6a (desfeito de novo)", (await fotoBloco()) === original);

    // tirar a disciplina do agrupamento não propaga
    await salvarA({ disciplinaId: "", propagarDisciplina: { esperadas: 0 } });
    const limpo = await linhasDe(blocoA);
    check(
      "6a limpar a disciplina do agrupamento: só ele muda, as de dentro ficam",
      limpo.get(A.id)?.disciplinaId === null && blocoA.slice(1).every((id) => JSON.parse(original).find((l: { id: string }) => l.id === id).disciplinaId === limpo.get(id)?.disciplinaId),
      [...limpo.values()],
    );
    await voltarA();

    // acima do teto: recusa citando 500, nada muda
    const B = await nova("Agrupamento grande", F.id, hid.id, null, "res");
    const idsB = await reservarIdsParaLinhas(prisma, Array.from({ length: 501 }, () => "atv" as const));
    await prisma.eapTarefa.createMany({
      data: idsB.map((idCorporativo, k) => ({
        projetoId: projeto.id, idCorporativo, nome: `Linha ${k}`, parentId: B.id, disciplinaId: hid.id, tipoEap: "atv" as const, duracaoDias: 2, ordem: ordem++, inicioPrevisto: d("2026-10-05"), fimPrevisto: d("2026-10-06"),
      })),
    });
    const teto = await erroDe(() => salvarGrupo(B.id, "Agrupamento grande", { disciplinaId: est.id, propagarDisciplina: { esperadas: 501 } }));
    check("6a mais de 500 de dentro: recusa citando o teto", !!teto && teto.includes("500"), teto);
    check(
      "6a e nada mudou no grupo grande",
      (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: B.id }, select: { disciplinaId: true } })).disciplinaId === hid.id &&
        (await prisma.eapTarefa.count({ where: { parentId: B.id, disciplinaId: hid.id } })) === 501,
    );
    await prisma.eapTarefa.deleteMany({ where: { parentId: B.id } });
    await prisma.eapTarefa.delete({ where: { id: B.id } });

    // a tela confirmou N de dentro, mas o agrupamento ficou sem filhas: recusa, não pula em silêncio
    const vazio = await nova("Agrupamento esvaziado", F.id, hid.id, fase.id);
    const semFilhas = await erroDe(() => salvarGrupo(vazio.id, "Agrupamento esvaziado", { disciplinaId: est.id, propagarDisciplina: { esperadas: 2 } }));
    check("6a propagarDisciplina sem filhas recusa com a frase da EAP mudada", semFilhas === "A EAP mudou enquanto você confirmava; confira e tente de novo.", semFilhas);
    check(
      "6a e a linha não mudou de disciplina",
      (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: vazio.id }, select: { disciplinaId: true } })).disciplinaId === hid.id,
    );
    await prisma.eapTarefa.delete({ where: { id: vazio.id } });

    // o agrupamento JÁ está na disciplina nova e as de dentro não: a confirmação leva as de dentro, e o agrupamento não
    // recebe responsável de novo (não mudou de disciplina)
    await prisma.eapTarefa.update({ where: { id: A.id }, data: { disciplinaId: est.id, etapaId: fase.id } });
    const pessoasA = await atrib(A.id);
    await comPasso({ projetoId: projeto.id, userId: admin.id, rotulo: "smoke 6a já na nova" }, () =>
      salvarA({ disciplinaId: est.id, propagarDisciplina: { esperadas: 5 } }),
    );
    const jaNaNova = await linhasDe(blocoA);
    check("6a agrupamento já na nova: as de dentro vão para ela", blocoA.every((id) => jaNaNova.get(id)?.disciplinaId === est.id), [...jaNaNova.values()]);
    check(
      "6a com a fase do agrupamento como referência (a1 mantém fase2; a2, a3, A.sub, a4 com a do agrupamento)",
      jaNaNova.get(a1.id)?.etapaId === fase2.id && [a2.id, a3.id, Asub.id, a4.id].every((id) => jaNaNova.get(id)?.etapaId === fase.id),
      [...jaNaNova.values()],
    );
    check("6a a3 (sem ninguém) recebe o responsável da disciplina nova", JSON.stringify(await atrib(a3.id)) === JSON.stringify([outro.id]), await atrib(a3.id));
    check("6a as pessoas do agrupamento não mudam", JSON.stringify(await atrib(A.id)) === JSON.stringify(pessoasA), await atrib(A.id));
    await desfazerUltimoPasso(projeto.id, admin.id);
    await voltarA();
    check("6a (desfeito: de volta ao original)", (await fotoBloco()) === original, await fotoBloco());

    // em revisão (aprovado + revisão aberta) a troca vale, e o card aberto da linha acompanha
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { aprovado: true, emRevisao: true, revisaoAlterada: false } });
    await sincronizarCards(prisma, projeto.id, admin.id);
    const cardA1Antes = await prisma.tarefa.findUnique({ where: { eapTarefaId: a1.id }, select: { id: true, disciplinaId: true } });
    check("6a (em revisão: o card de a1 existe, em Hidro)", cardA1Antes?.disciplinaId === hid.id, cardA1Antes);
    // Fora do Next o `revalidatePath` do `aposMudarEap` lança quando um card muda: grava pelo editar da linha (a mesma
    // transação da propagação) e sincroniza os cards como o `aposMudarEap` faz depois.
    const { progresso: progressoA } = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: A.id }, select: { progresso: true } });
    await comPasso({ projetoId: projeto.id, userId: admin.id, rotulo: "smoke 6a em revisão" }, async () => {
      await editarLinhaNoBanco({ id: A.id, nome: "Agrupamento A", progresso: progressoA, marco: false, disciplinaId: est.id, etapaId: fase.id, propagarDisciplina: { esperadas: 5 } }, admin.id);
      await sincronizarCards(prisma, projeto.id, admin.id);
    });
    const cardA1 = await prisma.tarefa.findUnique({ where: { eapTarefaId: a1.id }, select: { id: true, disciplinaId: true, titulo: true, responsaveis: { select: { userId: true } } } });
    check(
      "6a card aberto de a1: mesmo card, vai para a disciplina nova com a fase no título e a mesma pessoa",
      cardA1?.id === cardA1Antes?.id && cardA1?.disciplinaId === est.id && cardA1?.titulo === `${fase2.sigla} · Linha a1` && cardA1?.responsaveis.map((r) => r.userId).join() === admin.id,
      cardA1,
    );
    const cardA3 = await prisma.tarefa.findUnique({ where: { eapTarefaId: a3.id }, select: { disciplinaId: true, responsaveis: { select: { userId: true } } } });
    check("6a a3 ganha card do responsável herdado, na disciplina nova", cardA3?.disciplinaId === est.id && cardA3?.responsaveis.map((r) => r.userId).join() === outro.id, cardA3);
    // Ctrl+Z em revisão: a3 volta sem ninguém e o card que o passo criou para ela some; o card de a1 (que já existia) fica.
    await desfazerUltimoPasso(projeto.id, admin.id);
    check("6a desfazer em revisão apaga o card que o passo criou (a3 sem ninguém)", (await prisma.tarefa.findUnique({ where: { eapTarefaId: a3.id } })) === null);
    check("6a e mantém o card que já existia antes (a1)", (await prisma.tarefa.findUnique({ where: { eapTarefaId: a1.id }, select: { id: true } }))?.id === cardA1Antes?.id);

    // plano aprovado e fechado: recusa antes de gravar qualquer coisa
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { emRevisao: false } });
    const antesTrava = await fotoBloco();
    const trava6a = await erroDe(() => salvarA({ disciplinaId: hid.id, etapaId: fase.id, propagarDisciplina: { esperadas: 5 } }));
    check("6a plano aprovado recusa com a frase da trava", trava6a === MOTIVO_PLANO_TRAVADO, trava6a);
    check("6a e nada mudou", (await fotoBloco()) === antesTrava);
    // o agrupamento JÁ está na disciplina (nenhum campo do plano muda nele), mas a propagação gravaria nas de dentro: a
    // trava vale do mesmo jeito
    await prisma.eapTarefa.update({ where: { id: a2.id }, data: { disciplinaId: ele.id } });
    const antesTravaJa = await fotoBloco();
    const travaJa = await erroDe(() => salvarA({ disciplinaId: est.id, propagarDisciplina: { esperadas: 1 } }));
    check("6a plano aprovado + agrupamento já na disciplina: recusa com a frase da trava", travaJa === MOTIVO_PLANO_TRAVADO, travaJa);
    check("6a e nada mudou (a2 continua em Elétrica)", (await fotoBloco()) === antesTravaJa, await fotoBloco());
    await prisma.eapTarefa.update({ where: { id: a2.id }, data: { disciplinaId: est.id } });

    const Z = await nova("Outra visita", H.id, ele.id, null);
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { aprovado: true } });
    const travado = await erroDe(() => alinharDisciplinasNoBanco(projeto.id, [Z.id]));
    check("cronograma aprovado recusa com a frase da trava", travado === MOTIVO_PLANO_TRAVADO, travado);
    check("e nada foi gravado", (await prisma.eapTarefa.findUniqueOrThrow({ where: { id: Z.id }, select: { disciplinaId: true } })).disciplinaId === ele.id);

    // ── A3: a fase no título do card (cronograma aprovado a esta altura) ─────
    await prisma.eapAtribuicao.create({ data: { tarefaId: M.id, userId: admin.id, papel: "pro", horasPrevistas: 8, principal: true } });
    await sincronizarCards(prisma, projeto.id, admin.id);
    const cardM = await prisma.tarefa.findUnique({ where: { eapTarefaId: M.id }, select: { titulo: true } });
    check("o card nasce com a sigla da fase no título", cardM?.titulo === `${fase.sigla} · Modelagem`, cardM);
    await prisma.eapTarefa.update({ where: { id: M.id }, data: { nome: "Modelagem hidráulica" } });
    await sincronizarCards(prisma, projeto.id, admin.id);
    const renomeado = await prisma.tarefa.findUnique({ where: { eapTarefaId: M.id }, select: { titulo: true } });
    check("renomear a linha leva o título do card junto, com a fase", renomeado?.titulo === `${fase.sigla} · Modelagem hidráulica`, renomeado);
    const de3 = await sincronizarCards(prisma, projeto.id, admin.id);
    check("sincronizar de novo não regrava card nenhum (compara o título composto)", de3.atualizados === 0 && de3.criados === 0, de3);
  } finally {
    await prisma.eapPassoDesfazer.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.tarefa.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.cronogramaProjeto.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.disciplinaEtapa.deleteMany({ where: { disciplina: { projetoId: projeto.id } } });
    await prisma.disciplina.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.projeto.delete({ where: { id: projeto.id } });
    await prisma.cliente.delete({ where: { id: cliente.id } });
  }

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());
