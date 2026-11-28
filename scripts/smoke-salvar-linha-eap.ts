/**
 * Smoke do "Salvar" do painel da linha da EAP (plano 2026-10-23-planejamento-tela-limpa, F4) contra o banco de dev:
 *   - tudo o que mudou na linha numa chamada só vira UM passo de desfazer, e o Ctrl+Z volta tudo;
 *   - o término digitado vence a duração; o início digitado vira "não iniciar antes de"; a restrição escolhida vence o início;
 *   - tudo ou nada: uma etapa recusada depois de outras já gravadas volta o plano inteiro;
 *   - plano aprovado: nome e % passam, duração e predecessoras não;
 *   - pausas (dividir tarefa): entram no tudo ou nada, recusam a lista lida velha (`pausasLidas`) e passam no plano aprovado;
 *     encurtar a duração recusa a pausa gravada que ficaria fora; término + pausa nova contam o vão da pausa nova.
 *
 * Uso: npm run smoke:salvar-linha-eap
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { reagendarProjeto } from "../src/modules/planejamento/agenda";
import { editarLinhaNoBanco, salvarLinhaNoBanco, type SalvarLinha } from "../src/modules/planejamento/linha-service";
import { comPasso, desfazerUltimoPasso } from "../src/modules/planejamento/desfazer/service";
import { reservarIdsParaLinhas } from "../src/modules/planejamento/id-corporativo";
import { MOTIVO_PAUSA_FORA, MOTIVO_TERMINO_NA_PAUSA } from "../src/modules/planejamento/pausas";
import { definirTerminoDaLinha } from "../src/modules/planejamento/datas-linha-service";
import { MOTIVO_PAUSA_MUDOU } from "../src/modules/planejamento/pausas-service";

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

const tag = `smoke-salvar-linha-${Date.now()}`;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const dia = (x: Date | null) => x?.toISOString().slice(0, 10) ?? null;

async function main() {
  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, select: { id: true } });
  if (!admin) {
    console.log("Banco de dev sem admin — rode `npm run db:seed`.");
    process.exitCode = 1;
    return;
  }
  const cliente = await prisma.cliente.create({ data: { nome: `${tag}-cliente` } });
  const projeto = await prisma.projeto.create({
    data: { codigo: `${Date.now()}`.slice(-6), ano: new Date().getFullYear(), sequencial: Number(`${Date.now()}`.slice(-5)), nome: `${tag}-projeto`, clienteId: cliente.id },
  });

  try {
    await prisma.cronogramaProjeto.create({ data: { projetoId: projeto.id, inicioProjeto: d("2026-10-05") } });
    let ordem = 0;
    const nova = async (nome: string, parentId: string | null, tipoEap: "res" | "atv", duracao: number) => {
      const [idCorporativo] = await reservarIdsParaLinhas(prisma, [tipoEap]);
      return prisma.eapTarefa.create({
        data: { projetoId: projeto.id, idCorporativo, nome, parentId, tipoEap, duracaoDias: duracao, ordem: ordem++, inicioPrevisto: d("2026-10-05"), fimPrevisto: d("2026-10-05") },
      });
    };
    // P › A (5d), B (3d), C (2d). 12/10 e 02/11 são feriados no calendário do motor.
    const P = await nova("P", null, "res", 0);
    const A = await nova("A", P.id, "atv", 5);
    const B = await nova("B", P.id, "atv", 3);
    const C = await nova("C", P.id, "atv", 2);
    await reagendarProjeto(projeto.id, admin.id);
    const linha = (id: string) =>
      prisma.eapTarefa.findUniqueOrThrow({
        where: { id },
        select: { nome: true, duracaoDias: true, progresso: true, inicioPrevisto: true, fimPrevisto: true, restricaoTipo: true, restricaoData: true, predecessoras: { select: { predecessoraId: true } } },
      });
    const passos = () => prisma.eapPassoDesfazer.count({ where: { projetoId: projeto.id, userId: admin.id } });
    const base = (t: { id: string; nome: string }, extra: Partial<SalvarLinha> = {}): SalvarLinha => ({ id: t.id, nome: t.nome, progresso: 0, marco: false, ...extra });
    const salvar = (i: SalvarLinha) => comPasso({ projetoId: projeto.id, userId: admin.id, rotulo: `Editar "${i.nome}"` }, () => salvarLinhaNoBanco(i, admin.id));

    // ── várias mudanças, um passo ────────────────────────────────────────────
    const p0 = await passos();
    const r = await salvar(base(B, { nome: "B novo", duracaoDias: 4, progresso: 20, predecessoras: [{ predecessoraId: A.id, tipo: "fs", lagDias: 0 }] }));
    const b1 = await linha(B.id);
    check(
      "nome, duração, % e predecessora numa chamada: B começa depois de A (13/10) e dura 4 dias úteis",
      b1.nome === "B novo" && Number(b1.duracaoDias) === 4 && b1.progresso === 20 && b1.predecessoras.length === 1 && dia(b1.inicioPrevisto) === "2026-10-13" && dia(b1.fimPrevisto) === "2026-10-16",
      { b1, r },
    );
    check("devolve as datas do motor", r.inicio === "2026-10-13" && r.fim === "2026-10-16", r);
    check("um passo de desfazer só", (await passos()) === p0 + 1, { antes: p0, depois: await passos() });

    // ── término vence duração; início vira alfinete ──────────────────────────
    await salvar(base(C, { duracaoDias: 9, termino: "2026-10-07" }));
    const c1 = await linha(C.id);
    check("término vence a duração digitada: 05/10 → 07/10 = 3 dias úteis", Number(c1.duracaoDias) === 3 && c1.restricaoTipo === null, c1);
    await salvar(base(C, { duracaoDias: 3, inicio: "2026-10-20" }));
    const c2 = await linha(C.id);
    check("início digitado vira 'não iniciar antes de' e o motor respeita", c2.restricaoTipo === "iniciar_nao_antes_de" && dia(c2.restricaoData) === "2026-10-20" && dia(c2.inicioPrevisto) === "2026-10-20", c2);
    await salvar(base(C, { duracaoDias: 3, inicio: "2026-10-27", restricao: { tipo: "terminar_nao_depois_de", data: "2026-10-30" } }));
    const c3 = await linha(C.id);
    check("restrição escolhida vence o início digitado", c3.restricaoTipo === "terminar_nao_depois_de" && dia(c3.restricaoData) === "2026-10-30", c3);
    await salvar(base(C, { duracaoDias: 3, restricao: { tipo: null } }));
    check("restrição tirada", (await linha(C.id)).restricaoTipo === null);

    // ── tudo ou nada ─────────────────────────────────────────────────────────
    const antesFalha = await linha(B.id);
    const p1 = await passos();
    const erro = await erroDe(() => salvar(base(B, { nome: "B que não fica", duracaoDias: 4, progresso: 50, predecessoras: [], termino: "2026-09-01" })));
    const depoisFalha = await linha(B.id);
    check("término antes do início é recusado com a frase", erro?.startsWith("O término não pode ser antes do início") === true, erro);
    check(
      "tudo ou nada: nome, % e predecessoras voltaram",
      depoisFalha.nome === antesFalha.nome && depoisFalha.progresso === antesFalha.progresso && depoisFalha.predecessoras.length === 1,
      { antesFalha, depoisFalha },
    );
    check("recusa não gera passo", (await passos()) === p1);

    // ── pausas no "Salvar": tudo ou nada e a linha lida ──────────────────────
    const antesPausa = await linha(A.id);
    const erroPausa = await erroDe(() =>
      salvar(base(A, { nome: "A que não fica", duracaoDias: 5, predecessoras: [{ predecessoraId: C.id, tipo: "fs", lagDias: 0 }], pausas: [{ aposDias: 9, retomaEm: "2026-10-26" }] })),
    );
    const depoisPausa = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: A.id }, select: { nome: true, pausas: true, predecessoras: { select: { predecessoraId: true } } } });
    check("pausa fora da atividade recusada com a frase da tela", erroPausa === MOTIVO_PAUSA_FORA, erroPausa);
    check(
      "tudo ou nada: com a pausa recusada, nome e predecessora voltaram",
      depoisPausa.nome === antesPausa.nome && depoisPausa.predecessoras.length === antesPausa.predecessoras.length && depoisPausa.pausas === null,
      depoisPausa,
    );
    const erroSoNome = await erroDe(() => salvar(base(A, { nome: "A só nome", duracaoDias: 5, pausas: [{ aposDias: 9, retomaEm: "2026-10-26" }] })));
    check("só nome + pausa recusada: recusa antes de gravar, o nome não muda", !!erroSoNome && (await linha(A.id)).nome === antesPausa.nome, { erroSoNome, nome: (await linha(A.id)).nome });
    const erroLido = await erroDe(() =>
      salvar(base(A, { duracaoDias: 5, pausas: [{ aposDias: 2, retomaEm: "2026-10-26" }], pausasLidas: [{ aposDias: 1, retomaEm: "2026-10-19" }] })),
    );
    check("lista lida velha (pausasLidas ≠ a gravada) recusa a pausa", erroLido === MOTIVO_PAUSA_MUDOU, erroLido);

    // ── término digitado numa linha com pausa: a pausa não vira trabalho ─────
    // C (3d, 05/10) pausa depois de 1 dia e retoma 26/10: pedaços 05/10 e 26–27/10.
    await salvar(base(C, { duracaoDias: 3, pausas: [{ aposDias: 1, retomaEm: "2026-10-26" }] }));
    await salvar(base(C, { duracaoDias: 3, termino: "2026-10-28" }));
    const c4 = await linha(C.id);
    check("término 28/10 com a pausa: 4 dias de trabalho (05/10 + 26–28/10), termina em 28/10", Number(c4.duracaoDias) === 4 && dia(c4.fimPrevisto) === "2026-10-28", c4);
    const naPausa = await erroDe(() => salvar(base(C, { duracaoDias: 4, termino: "2026-10-14" })));
    const naPausaCelula = await erroDe(() => definirTerminoDaLinha({ id: C.id, data: "2026-10-16" }));
    check("término dentro da pausa recusado com a frase (painel e célula)", naPausa === MOTIVO_TERMINO_NA_PAUSA && naPausaCelula === MOTIVO_TERMINO_NA_PAUSA, { naPausa, naPausaCelula });
    const antesDaPausa = await erroDe(() => salvar(base(C, { duracaoDias: 4, termino: "2026-10-05" })));
    check("término antes da pausa gravada: ela ficaria fora da atividade, recusado", antesDaPausa === MOTIVO_PAUSA_FORA, antesDaPausa);
    check("as recusas não mexeram na duração", Number((await linha(C.id)).duracaoDias) === 4);
    // Encurtar a duração (sem mexer nas pausas) não pode deixar a pausa gravada (depois de 1 dia) fora da atividade.
    const encurtar = await erroDe(() => salvar(base(C, { duracaoDias: 1 })));
    const encurtarCelula = await erroDe(() => editarLinhaNoBanco({ id: C.id, nome: "C", progresso: 0, marco: false, duracaoDias: 1 }, admin.id));
    check(
      "encurtar a duração com a pausa ficando fora: recusado com a frase (painel e célula), duração intacta",
      encurtar === MOTIVO_PAUSA_FORA && encurtarCelula === MOTIVO_PAUSA_FORA && Number((await linha(C.id)).duracaoDias) === 4,
      { encurtar, encurtarCelula },
    );
    await salvar(base(C, { duracaoDias: 4, termino: "2026-10-07", pausas: [] }));
    const c5 = await linha(C.id);
    check("término e 'tirar a pausa' no mesmo Salvar: conta sem vão (05–07/10 = 3 dias)", Number(c5.duracaoDias) === 3 && dia(c5.fimPrevisto) === "2026-10-07", c5);
    // Término 30/10 + pausa NOVA depois de 4 dias (além do término gravado, 07/10), retomando 26/10: 05–08/10 + 26–30/10 = 9.
    await salvar(base(C, { duracaoDias: 3, termino: "2026-10-30", pausas: [{ aposDias: 4, retomaEm: "2026-10-26" }], pausasLidas: [] }));
    const c6 = await linha(C.id);
    check("término + pausa nova além do término gravado: o vão não vira trabalho (9 dias, termina em 30/10)", Number(c6.duracaoDias) === 9 && dia(c6.fimPrevisto) === "2026-10-30", c6);
    await salvar(base(C, { duracaoDias: 9, termino: "2026-10-07", pausas: [], pausasLidas: [{ aposDias: 4, retomaEm: "2026-10-26" }] }));

    // ── Ctrl+Z volta a gravação inteira ──────────────────────────────────────
    await salvar(base(A, { nome: "A renomeada", duracaoDias: 7, progresso: 10 }));
    const desfeito = await desfazerUltimoPasso(projeto.id, admin.id);
    const a1 = await linha(A.id);
    // O % é acompanhamento: o desfazer não o reverte (regra do desfazer da EAP), só o plano.
    check("Ctrl+Z volta nome e duração de uma vez (o % é acompanhamento e fica)", desfeito.rotulo === 'Editar "A renomeada"' && a1.nome === "A" && Number(a1.duracaoDias) === 5 && a1.progresso === 10, { desfeito, a1 });

    // ── plano aprovado ───────────────────────────────────────────────────────
    await prisma.cronogramaProjeto.update({ where: { projetoId: projeto.id }, data: { aprovado: true, emRevisao: false } });
    const b2 = await linha(B.id);
    await salvar(base(B, { nome: "B acompanhado", duracaoDias: Number(b2.duracaoDias), progresso: 60 }));
    const b3 = await linha(B.id);
    check("aprovado: nome e % passam", b3.nome === "B acompanhado" && b3.progresso === 60, b3);
    const travadoDur = await erroDe(() => salvar(base(B, { nome: "B acompanhado", duracaoDias: 9, progresso: 60 })));
    const travadoPred = await erroDe(() => salvar(base(B, { nome: "B acompanhado", duracaoDias: Number(b2.duracaoDias), progresso: 60, predecessoras: [] })));
    check("aprovado: duração e predecessoras recusadas", !!travadoDur?.includes("aprovado") && !!travadoPred?.includes("aprovado"), { travadoDur, travadoPred });
    check("aprovado: a recusa não mexeu em nada", (await linha(B.id)).predecessoras.length === 1 && Number((await linha(B.id)).duracaoDias) === Number(b2.duracaoDias));

    // Pausa é acompanhamento (D3): passa no aprovado, sem revisão, e o motor grava os pedaços.
    const a2 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: A.id }, select: { nome: true, duracaoDias: true, progresso: true } });
    const pausas = [{ aposDias: 2, retomaEm: "2026-10-26" }];
    const erroAprovado = await erroDe(() =>
      salvar(base(A, { nome: a2.nome, duracaoDias: Number(a2.duracaoDias), progresso: a2.progresso, pausas, pausasLidas: [] })),
    );
    const a3 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: A.id }, select: { pausas: true, trechosPrevistos: true } });
    const crono = await prisma.cronogramaProjeto.findUniqueOrThrow({ where: { projetoId: projeto.id }, select: { aprovado: true, emRevisao: true } });
    check("aprovado: a pausa passa pelo Salvar do painel", erroAprovado === null && JSON.stringify(a3.pausas) === JSON.stringify(pausas), { erroAprovado, a3 });
    check(
      "aprovado: o motor quebra a barra em 2 pedaços (05–06/10 e 26–28/10)",
      JSON.stringify((a3.trechosPrevistos as { inicio: string; fim: string }[] | null)?.map((t) => ({ inicio: t.inicio, fim: t.fim }))) ===
        JSON.stringify([
          { inicio: "2026-10-05", fim: "2026-10-06" },
          { inicio: "2026-10-26", fim: "2026-10-28" },
        ]),
      a3.trechosPrevistos,
    );
    check("aprovado: a pausa não abre revisão", crono.aprovado && !crono.emRevisao, crono);

    // Aprovado: a recusa da pausa vem antes de gravar qualquer coisa (nem o nome) — e sem foto do plano para voltar.
    const nomeA = (await linha(A.id)).nome;
    const lidaVelha = await erroDe(() =>
      salvar(base(A, { nome: "A que não fica", duracaoDias: Number(a2.duracaoDias), progresso: a2.progresso, pausas: [], pausasLidas: [] })),
    );
    const foraAprovado = await erroDe(() =>
      salvar(base(A, { nome: "A que não fica", duracaoDias: Number(a2.duracaoDias), progresso: a2.progresso, pausas: [{ aposDias: 99, retomaEm: "2026-10-26" }], pausasLidas: pausas })),
    );
    const a4 = await prisma.eapTarefa.findUniqueOrThrow({ where: { id: A.id }, select: { nome: true, pausas: true } });
    check(
      "aprovado: pausa recusada (lida velha, fora da atividade) não grava o nome nem mexe nas pausas",
      lidaVelha === MOTIVO_PAUSA_MUDOU && foraAprovado === MOTIVO_PAUSA_FORA && a4.nome === nomeA && JSON.stringify(a4.pausas) === JSON.stringify(pausas),
      { lidaVelha, foraAprovado, a4 },
    );
  } finally {
    await prisma.eapPassoDesfazer.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.eapTarefa.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.cronogramaProjeto.deleteMany({ where: { projetoId: projeto.id } });
    await prisma.projeto.delete({ where: { id: projeto.id } });
    await prisma.cliente.delete({ where: { id: cliente.id } });
  }

  console.log(falhas === 0 ? "\nSmoke OK" : `\n${falhas} falha(s)`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().finally(() => prisma.$disconnect());
