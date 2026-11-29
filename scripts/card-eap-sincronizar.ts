/**
 * Carga do card da disciplina × EAP (spec 2026-11-27-card-eap-fases-datas §8): nos projetos com cronograma JÁ aprovado,
 * as fases em execução recebem o combinado da linha de base vigente — a mesma regra que, a partir do deploy, roda dentro
 * da aprovação e de cada nova linha de base (`gravarDatasDosCardsNoTx`). Sem ela, a trava passaria a congelar datas de
 * card que nunca vieram da EAP.
 *
 * PRODUÇÃO: JÁ EXECUTADA com `--gravar` em 29/11/2026, no deploy da 1.36.0. Não rodar de novo em produção.
 * Em outro banco (dev novo, backup restaurado de antes de 29/11/2026) continua valendo o roteiro abaixo.
 *
 * RODAR UMA VEZ NO DEPLOY (simula primeiro):
 *
 *   npm run card-eap:sincronizar                (simula: lista o que mudaria e os avisos)
 *   npm run card-eap:sincronizar -- --gravar    (grava: uma transação por projeto)
 *
 * Linhas = cache `EapTarefa.inicioBaseline/fimBaseline` (a linha de base vigente); a trilha da auditoria leva o rótulo
 * da última `EapBaseline`. Só datas: status, %, pagamento e responsável ficam como estão. Rodar de novo não muda nada.
 * Projeto concluído, arquivado ou cancelado é pulado (listado no fim): não tem card em execução a receber data.
 */
import "dotenv/config";
import type { Prisma, SituacaoProjeto } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { paraDia } from "../src/modules/planejamento/agenda";
import { rotuloBaseline } from "../src/modules/planejamento/baselines";
import { efetivasDaArvore } from "../src/modules/planejamento/card-eap/arvore";
import { entradaDosCards, gravarDatasDosCardsNoTx } from "../src/modules/planejamento/card-eap/sincronizar-service";
import { planejarDatasDosCards, type LinhaComDatas, type MudancaDoCard } from "../src/modules/planejamento/card-eap/sincronizar";

const gravar = process.argv.includes("--gravar");

const SITUACOES_ENCERRADAS = new Set<SituacaoProjeto>(["concluido", "arquivado", "cancelado"]);

type Db = Prisma.TransactionClient | typeof prisma;

const br = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "—");

function descrever(m: MudancaDoCard): string {
  if (m.alvo === "etapa") return `${br(m.antes.inicio)}–${br(m.antes.prazo)} → ${br(m.depois.inicio)}–${br(m.depois.prazo)}`;
  return `prazo ${br(m.antes.prazo)} → ${br(m.depois.prazo)}`;
}

/**
 * As linhas da linha de base vigente, já com a disciplina e a fase EFETIVAS (as da árvore inteira de hoje): uma linha
 * criada depois da última linha de base não entra nas datas, mas um agrupamento dela ainda dá disciplina/fase a quem está
 * dentro — como em `travasDoProjeto`. Leituras planas e em sequência: serve também dentro da transação.
 */
async function linhasDaBase(db: Db, projetoId: string): Promise<LinhaComDatas[]> {
  const todas = await db.eapTarefa.findMany({
    where: { projetoId },
    orderBy: { id: "asc" },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true, inicioBaseline: true, fimBaseline: true },
  });
  const base = todas.filter((t) => t.inicioBaseline && t.fimBaseline);
  const atribuicoes = base.length
    ? await db.eapAtribuicao.findMany({
        where: { tarefaId: { in: base.map((t) => t.id) }, userId: { not: null } },
        select: { tarefaId: true, userId: true },
      })
    : [];
  const pessoas = new Map<string, string[]>();
  for (const a of atribuicoes) pessoas.set(a.tarefaId, [...(pessoas.get(a.tarefaId) ?? []), a.userId!]);
  const efetivas = efetivasDaArvore(todas);
  // O pai fica: é por ele que a regra reconhece a linha resumo (com filhas), que não conta como "linha sem fase".
  return base.map((t) => ({
    id: t.id,
    parentId: t.parentId,
    disciplinaId: efetivas.get(t.id)?.disciplinaId ?? null,
    etapaId: efetivas.get(t.id)?.etapaId ?? null,
    inicio: paraDia(t.inicioBaseline!),
    fim: paraDia(t.fimBaseline!),
    pessoas: pessoas.get(t.id) ?? [],
  }));
}

async function main() {
  const cronogramas = await prisma.cronogramaProjeto.findMany({
    where: { aprovado: true },
    select: { projetoId: true, projeto: { select: { codigo: true, nome: true, situacao: true } } },
    orderBy: { projeto: { codigo: "asc" } },
  });

  const pulados: string[] = [];
  let comMudanca = 0;
  let totalMudancas = 0;
  let gravados = 0;
  for (const c of cronogramas) {
    const nome = `${c.projeto.codigo} ${c.projeto.nome}`;
    // Projeto encerrado (concluído, arquivado ou cancelado) não tem card em execução a receber data.
    if (SITUACOES_ENCERRADAS.has(c.projeto.situacao)) {
      pulados.push(`${nome} [${c.projeto.situacao}]`);
      continue;
    }
    const ultima = await prisma.eapBaseline.findFirst({ where: { projetoId: c.projetoId }, orderBy: { numero: "desc" }, select: { numero: true } });
    if (!ultima) {
      console.log(`\n${nome}: aprovado sem linha de base — pulado.`);
      continue;
    }
    const linhas = await linhasDaBase(prisma, c.projetoId);
    const plano = planejarDatasDosCards(await entradaDosCards(prisma, c.projetoId, linhas));
    console.log(`\n${nome} [${c.projeto.situacao}] (${rotuloBaseline(ultima.numero)}): ${plano.mudancas.length} mudança(s), ${plano.avisos.length} aviso(s)`);
    for (const m of plano.mudancas) console.log(`  ${nome} · ${m.rotulo}: ${descrever(m)}`);
    for (const a of plano.avisos) console.log(`  aviso: ${a.texto}`);
    if (plano.mudancas.length === 0) continue;
    comMudanca++;
    totalMudancas += plano.mudancas.length;

    if (!gravar) continue;
    try {
      const r = await prisma.$transaction(
        async (tx) =>
          gravarDatasDosCardsNoTx(tx, {
            projetoId: c.projetoId,
            linhas: await linhasDaBase(tx, c.projetoId),
            autorId: null,
            baselineNumero: ultima.numero,
          }),
        { timeout: 60_000 },
      );
      gravados += r.alterados.length;
      console.log(`  gravado: ${r.alterados.length} card(s)`);
    } catch (e) {
      console.log(`  ERRO ao gravar ${nome} —`, e instanceof Error ? e.message : e);
      process.exitCode = 1;
    }
  }

  if (pulados.length > 0) {
    console.log(`\nPulado(s) por estar(em) encerrado(s) (concluído, arquivado ou cancelado): ${pulados.length}`);
    for (const p of pulados) console.log(`  ${p}`);
  }
  console.log(`\n${cronogramas.length} projeto(s) aprovado(s), ${pulados.length} pulado(s); ${comMudanca} com mudança no card (${totalMudancas} no total).`);
  if (!gravar) console.log("Simulação: nada gravado. Rode com --gravar para aplicar.");
  else console.log(`Gravado: ${gravados} card(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
