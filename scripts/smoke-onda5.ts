/**
 * Smoke da Onda 5 — Planejamento & Recursos:
 * projeto → EAP (tarefa + subtarefa + dependência) → linha de base → desvio →
 * aplicar ao projeto (prazo da disciplina) → recurso (capacidade) + alocação → superalocação.
 * Exercita as queries reais (eapDoProjeto, matrizRecursos, projetosComPlano).
 * Idempotente: limpa o que cria.
 *
 * Uso: npm run smoke:onda5
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { proximoCodigoProjeto } from "../src/modules/projetos/numbering";
import { eapDoProjeto, matrizRecursos, projetosComPlano } from "../src/modules/planejamento/queries";

async function main() {
  const tag = `SMK5_${Date.now()}`;
  let ok = true;
  const check = (nome: string, cond: boolean) => {
    console.log(`${cond ? "[OK]" : "[FALHA]"} ${nome}`);
    if (!cond) ok = false;
  };
  const d = (s: string) => new Date(s + "T00:00:00");

  const admin = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true } });
  if (!admin) throw new Error("Admin não encontrado.");

  // Cliente + projeto throwaway com 1 disciplina
  const cliente = await prisma.cliente.create({ data: { tipo: "PJ", nome: `${tag}_cli` } });
  const projeto = await prisma.$transaction(async (tx) => {
    const { ano, sequencial, codigo } = await proximoCodigoProjeto(tx);
    return tx.projeto.create({
      data: {
        ano,
        sequencial,
        codigo,
        tipo: "particular",
        nome: `${tag}_proj`,
        clienteId: cliente.id,
        disciplinas: { create: [{ disciplinaTextoLegado: "Estrutural", ordem: 0 }] },
      },
      include: { disciplinas: true },
    });
  });
  const disc = projeto.disciplinas[0];

  // 1) EAP: tarefa mãe + subtarefa vinculada à disciplina
  const mae = await prisma.eapTarefa.create({
    data: {
      projetoId: projeto.id,
      nome: `${tag}_mae`,
      inicioPrevisto: d("2026-07-01"),
      fimPrevisto: d("2026-07-10"),
      ordem: 0,
    },
  });
  const filha = await prisma.eapTarefa.create({
    data: {
      projetoId: projeto.id,
      parentId: mae.id,
      disciplinaId: disc.id,
      nome: `${tag}_filha`,
      inicioPrevisto: d("2026-07-03"),
      fimPrevisto: d("2026-07-08"),
      progresso: 40,
      ordem: 1,
    },
  });
  await prisma.eapDependencia.create({ data: { tarefaId: filha.id, predecessoraId: mae.id } });
  check("EAP: 2 tarefas + hierarquia + dependência", true);

  // 2) Linha de base = copia previsto → baseline
  const tarefas = await prisma.eapTarefa.findMany({ where: { projetoId: projeto.id } });
  await prisma.$transaction(
    tarefas.map((t) =>
      prisma.eapTarefa.update({
        where: { id: t.id },
        data: { inicioBaseline: t.inicioPrevisto, fimBaseline: t.fimPrevisto },
      }),
    ),
  );
  const comBase = await prisma.eapTarefa.findFirst({ where: { id: mae.id } });
  check("linha de base gravada (fimBaseline = fimPrevisto)", comBase?.fimBaseline?.toISOString().slice(0, 10) === "2026-07-10");

  // 3) Desvio: atrasa o fim previsto da mãe; baseline permanece
  await prisma.eapTarefa.update({ where: { id: mae.id }, data: { fimPrevisto: d("2026-07-15") } });
  const desviada = await prisma.eapTarefa.findUnique({ where: { id: mae.id } });
  const desvioDias = Math.round(
    (desviada!.fimPrevisto.getTime() - desviada!.fimBaseline!.getTime()) / 86400000,
  );
  check("desvio = +5 dias vs linha de base", desvioDias === 5);

  // 4) Prazo da disciplina pelo fim previsto da tarefa (o antigo "Aplicar ao projeto", que saiu em 2026-11-27;
  //    hoje quem grava é gravarDatasDosCardsNoTx ao aprovar — este passo só simula a escrita direta)
  const comDisc = await prisma.eapTarefa.findMany({
    where: { projetoId: projeto.id, disciplinaId: { not: null } },
  });
  await prisma.$transaction(
    comDisc.map((t) =>
      prisma.disciplina.update({ where: { id: t.disciplinaId! }, data: { prazo: t.fimPrevisto } }),
    ),
  );
  const discAtual = await prisma.disciplina.findUnique({ where: { id: disc.id } });
  check("aplicar ao projeto → prazo da disciplina = fim previsto", discAtual?.prazo?.toISOString().slice(0, 10) === "2026-07-08");

  // 5) query eapDoProjeto
  const eap = await eapDoProjeto(projeto.id, { verDatas: true });
  check("eapDoProjeto: tarefas + baseline + dependência", eap.tarefas.length === 2 && eap.temLinhaBase && eap.tarefas.some((t) => t.predecessoraIds.length === 1));
  // Decisão #3: quem só consulta o planejamento vê a estrutura, sem nenhuma data (tirada no servidor).
  const semDatas = await eapDoProjeto(projeto.id, { verDatas: false });
  check(
    "#3: sem datas — mesma estrutura, nenhuma data, nada de caminho crítico",
    semDatas.tarefas.length === eap.tarefas.length &&
      semDatas.tarefas.every((t) => t.inicioPrevisto === "" && t.fimPrevisto === "" && t.inicioBaseline === null && t.fimBaseline === null && !t.critica) &&
      semDatas.tarefas.some((t) => t.predecessoraIds.length === 1) &&
      !/\d{4}-\d{2}-\d{2}/.test(JSON.stringify(semDatas.tarefas)),
  );

  // 6) projetosComPlano (viewer admin = global)
  const viewerAdmin = { id: admin.id, superUsuario: true, escopoGlobalPerfil: true, tipo: "interno" as const };
  const lista = await projetosComPlano(viewerAdmin, { verDatas: true });
  const naLista = lista.find((p) => p.id === projeto.id);
  check("projetosComPlano inclui o projeto com 2 tarefas", naLista?.totalTarefas === 2);
  const listaSemDatas = (await projetosComPlano(viewerAdmin, { verDatas: false })).find((p) => p.id === projeto.id);
  check("#3: a lista sem datas traz o projeto, o total e o avanço, mas nem início nem fim", listaSemDatas?.totalTarefas === 2 && listaSemDatas.inicio === null && listaSemDatas.fim === null);

  // 7) Meio período (capacidade 0,5): o % é da capacidade DELA (decisão #2) — 60% não é superalocação,
  //    60% + 60% é. E a taxa (custo/hora) só sai para quem vê o financeiro (decisão #15).
  // Usuário descartável: o admin do banco de dev pode já ser um recurso (userId é único).
  const pessoaTeste = await prisma.user.create({
    data: { name: `${tag}_pessoa`, email: `${tag}-pessoa@teste.local`, tipo: "interno", contratacao: "pj", emailVerified: false },
  });
  const recurso = await prisma.recurso.create({ data: { userId: pessoaTeste.id, capacidade: 0.5, custoHora: 55 } });
  const aloc = await prisma.alocacao.create({
    data: { recursoId: recurso.id, projetoId: projeto.id, percentual: 60 },
  });
  const matriz = await matrizRecursos({ verCusto: true });
  const linha = matriz.linhas.find((l) => l.recursoId === recurso.id);
  check("matriz: meio período tem capacidade de 100% (a dela)", linha?.capacidadePct === 100);
  // Lote 2: /recursos é só leitura e lê as EAPs — a alocação digitada não aparece nem soma.
  check("matriz: a alocação digitada não soma (60% gravado, carga 0)", linha?.totalAlocado === 0 && linha?.alocadoHoje === 0);
  check("matriz: o DTO não traz alocações digitadas", linha != null && !("alocacoes" in linha));
  check("quem vê o financeiro recebe o custo/hora", linha?.custoHora === 55);
  const semCusto = await matrizRecursos({ verCusto: false });
  check(
    "quem não vê o financeiro recebe o custo/hora nulo (mascarado no servidor)",
    semCusto.linhas.find((l) => l.recursoId === recurso.id)?.custoHora === null,
  );
  const aloc2 = await prisma.alocacao.create({
    data: { recursoId: recurso.id, projetoId: projeto.id, percentual: 60 },
  });
  const matriz2 = await matrizRecursos({ verCusto: true });
  const linha2 = matriz2.linhas.find((l) => l.recursoId === recurso.id);
  check("120% digitado também não vira superalocação (só as EAPs contam)", linha2?.totalAlocado === 0 && linha2?.superalocado === false);

  // Projeto ativo sem cronograma aprovado: a pessoa ganha o sinal, sem horas somadas.
  const membro = await prisma.projetoMembro.create({ data: { projetoId: projeto.id, userId: pessoaTeste.id } });
  const matriz3 = await matrizRecursos({ verCusto: true });
  const linha3 = matriz3.linhas.find((l) => l.recursoId === recurso.id);
  check(
    "membro de projeto sem cronograma aprovado recebe o sinal, sem somar carga",
    linha3?.projetosSemCronograma.some((p) => p.id === projeto.id) === true && linha3?.totalAlocado === 0,
  );
  await prisma.projetoMembro.delete({ where: { id: membro.id } });

  // Limpeza
  await prisma.alocacao.delete({ where: { id: aloc2.id } });
  await prisma.alocacao.delete({ where: { id: aloc.id } });
  await prisma.recurso.delete({ where: { id: recurso.id } });
  await prisma.user.delete({ where: { id: pessoaTeste.id } });
  await prisma.projeto.delete({ where: { id: projeto.id } }); // cascata: EAP, dependências, disciplina
  await prisma.cliente.delete({ where: { id: cliente.id } });

  console.log(ok ? "\nSMOKE ONDA 5: OK" : "\nSMOKE ONDA 5: FALHOU");
  await prisma.$disconnect();
  process.exit(ok ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
