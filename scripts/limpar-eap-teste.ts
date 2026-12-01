/**
 * Apaga as EAPs de TESTE dos projetos com código ANTERIOR a um limite (pedido do dono, 2026-12-01): antes de existir
 * servidor de teste, a equipe criou EAPs em projetos reais para experimentar. O botão "Apagar EAP" da tela só aceita
 * rascunho limpo (`apagar-eap.ts`); estas foram aprovadas, tiveram % e geraram cards, então a limpeza é este script.
 *
 * USO (simula primeiro — só lê e lista):
 *
 *   npm run eap:limpar-teste -- --antes-de=260046                          (simula)
 *   npm run eap:limpar-teste -- --antes-de=260046 --exceto=260010,260012   (simula, tirando projetos da lista)
 *   npm run eap:limpar-teste -- --antes-de=260046 --gravar                 (grava: uma transação por projeto)
 *
 * Entra o projeto cujo código tem 6 dígitos e é MENOR que `--antes-de` (o próprio limite fica de fora). Código fora
 * desse formato nunca entra (listado no fim).
 *
 * O QUE SAI, por projeto: as linhas da EAP (vínculos, pessoas atribuídas, histórico de % e de código e nota de marco da
 * agenda do portal vão junto pela cascata do banco), as linhas de base, o cronograma (aprovação, revisão, Data de
 * Status), as apurações de Valor Agregado, as fotos de saúde e a pilha de desfazer. O projeto volta a "sem cronograma".
 *
 * O QUE FICA (decisões do dono, 2026-12-01):
 *  - Card do quadro gerado de uma linha: NÃO é apagado, só desligado da EAP (`Tarefa.eapTarefaId = null`). Horas do
 *    ponto apontadas nele continuam no card.
 *  - Parcela de contrato ligada a um marco: só desligada (`marcoId = null`); depois do commit a previsão de recebimento
 *    do projeto é ressincronizada pela regra de sempre (`sincronizarPrevisoesDepois`).
 *  - Disciplinas, fases dos cards (datas, %, status, pagamento) e o projeto. As datas que a aprovação dessas EAPs
 *    gravou nos cards (`datas-do-card-pelo-cronograma`, inclusive pela carga `card-eap:sincronizar` de 29/11/2026) NÃO
 *    voltam: a simulação lista cada uma com o "antes" e o valor de hoje para a coordenação corrigir na tela.
 *
 * Cada projeto gravado deixa um AuditLog `limpar-eap-teste` com as contagens. Rodar de novo não acha mais nada.
 * Rode fora do expediente: o script não impede que alguém edite a EAP do projeto no mesmo instante.
 */
import "dotenv/config";
import type { Prisma } from "../src/generated/prisma/client";
import { prisma } from "../src/lib/prisma";
import { sincronizarPrevisoesDepois } from "../src/modules/juridico/contrato/previsao-service";

type Db = Prisma.TransactionClient | typeof prisma;

const gravar = process.argv.includes("--gravar");
const arg = (nome: string) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.split("=")[1];

const br = (d: Date | string | null | undefined) => {
  if (!d) return "—";
  const s = typeof d === "string" ? d : d.toISOString();
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
};

/** O que hoje se pendura no planejamento do projeto. Leituras planas e em sequência: serve dentro da transação. */
async function levantamento(db: Db, projetoId: string) {
  const linhas = await db.eapTarefa.findMany({
    where: { projetoId },
    select: { id: true, progresso: true, inicioReal: true, fimReal: true },
  });
  const ids = linhas.map((l) => l.id);
  const cronograma = await db.cronogramaProjeto.findUnique({ where: { projetoId }, select: { aprovado: true, emRevisao: true } });
  const baselines = await db.eapBaseline.count({ where: { projetoId } });
  const apuracoes = await db.valorAgregadoApuracao.count({ where: { projetoId } });
  const saude = await db.cronogramaSaudeSnapshot.count({ where: { projetoId } });
  const passos = await db.eapPassoDesfazer.count({ where: { projetoId } });
  const atribuicoes = ids.length ? await db.eapAtribuicao.count({ where: { tarefaId: { in: ids } } }) : 0;
  const cards = ids.length
    ? await db.tarefa.findMany({ where: { eapTarefaId: { in: ids } }, select: { id: true, titulo: true }, orderBy: { titulo: "asc" } })
    : [];
  const sessoes = cards.length
    ? await db.sessaoTrabalho.findMany({ where: { tarefaId: { in: cards.map((c) => c.id) } }, select: { tarefaId: true, inicio: true, fim: true } })
    : [];
  const parcelas = ids.length
    ? await db.contratoParcelaEntrega.findMany({ where: { marcoId: { in: ids } }, select: { id: true, descricao: true, contratoId: true } })
    : [];
  return {
    ids,
    linhas: linhas.length,
    andamento: linhas.filter((l) => Number(l.progresso) > 0 || l.inicioReal || l.fimReal).length,
    cronograma,
    baselines,
    apuracoes,
    saude,
    passos,
    atribuicoes,
    cards,
    sessoes,
    parcelas,
  };
}

type Levantamento = Awaited<ReturnType<typeof levantamento>>;

const temAlgo = (l: Levantamento) => l.linhas + l.baselines + l.apuracoes + l.saude + l.passos > 0 || l.cronograma != null;

function horasDe(sessoes: Levantamento["sessoes"]): number {
  let ms = 0;
  for (const s of sessoes) if (s.fim) ms += s.fim.getTime() - s.inicio.getTime();
  return Math.round((ms / 3_600_000) * 10) / 10;
}

/** Datas que a aprovação de uma EAP gravou nos cards deste projeto (fases e prazo de disciplina sem fase). */
async function datasGravadasNosCards(projetoId: string) {
  const disciplinas = await prisma.disciplina.findMany({
    where: { projetoId },
    select: { id: true, disciplinaTextoLegado: true, prazo: true, catalogo: { select: { nome: true } } },
  });
  const etapas = await prisma.disciplinaEtapa.findMany({
    where: { disciplinaId: { in: disciplinas.map((d) => d.id) } },
    select: { id: true, disciplinaId: true, inicio: true, prazo: true, etapa: { select: { sigla: true } } },
  });
  const nomeDisc = new Map(disciplinas.map((d) => [d.id, d.catalogo?.nome ?? d.disciplinaTextoLegado]));
  const alvo = new Map<string, { rotulo: string; hoje: string }>();
  for (const e of etapas) alvo.set(e.id, { rotulo: `${nomeDisc.get(e.disciplinaId)} · ${e.etapa.sigla}`, hoje: `${br(e.inicio)}–${br(e.prazo)}` });
  for (const d of disciplinas) alvo.set(d.id, { rotulo: `${nomeDisc.get(d.id)} (prazo da disciplina)`, hoje: `prazo ${br(d.prazo)}` });
  if (alvo.size === 0) return [];

  const logs = await prisma.auditLog.findMany({
    where: { acao: "datas-do-card-pelo-cronograma", entidadeId: { in: [...alvo.keys()] } },
    select: { entidadeId: true, createdAt: true, detalhe: true },
    orderBy: { createdAt: "asc" },
  });
  type Datas = { inicio?: string | null; prazo?: string | null };
  // A primeira gravação guarda o "antes" de verdade (o que o card tinha antes de qualquer EAP); a última, o valor final.
  const porAlvo = new Map<string, { antes: Datas; vezes: number; ultima: Date }>();
  for (const l of logs) {
    const det = (l.detalhe ?? {}) as { antes?: Datas };
    const atual = porAlvo.get(l.entidadeId!);
    if (atual) {
      atual.vezes++;
      atual.ultima = l.createdAt;
    } else porAlvo.set(l.entidadeId!, { antes: det.antes ?? {}, vezes: 1, ultima: l.createdAt });
  }
  return [...porAlvo.entries()].map(([id, v]) => ({
    rotulo: alvo.get(id)!.rotulo,
    antes: v.antes.inicio !== undefined ? `${br(v.antes.inicio)}–${br(v.antes.prazo)}` : `prazo ${br(v.antes.prazo)}`,
    hoje: alvo.get(id)!.hoje,
    vezes: v.vezes,
    ultima: v.ultima,
  }));
}

async function apagarNoBanco(projetoId: string, codigo: string) {
  return prisma.$transaction(
    async (tx) => {
      // Trava o projeto: duas execuções do script ao mesmo tempo fazem um de cada vez.
      await tx.$queryRaw`SELECT id FROM projeto WHERE id = ${projetoId} FOR UPDATE`;
      const l = await levantamento(tx, projetoId);
      if (!temAlgo(l)) return null;

      const cards = l.ids.length ? await tx.tarefa.updateMany({ where: { eapTarefaId: { in: l.ids } }, data: { eapTarefaId: null } }) : { count: 0 };
      const parcelas = l.ids.length
        ? await tx.contratoParcelaEntrega.updateMany({ where: { marcoId: { in: l.ids } }, data: { marcoId: null } })
        : { count: 0 };
      const linhas = await tx.eapTarefa.deleteMany({ where: { projetoId } });
      const baselines = await tx.eapBaseline.deleteMany({ where: { projetoId } });
      const apuracoes = await tx.valorAgregadoApuracao.deleteMany({ where: { projetoId } });
      const saude = await tx.cronogramaSaudeSnapshot.deleteMany({ where: { projetoId } });
      const passos = await tx.eapPassoDesfazer.deleteMany({ where: { projetoId } });
      const cronograma = await tx.cronogramaProjeto.deleteMany({ where: { projetoId } });

      const resumo = {
        codigo,
        linhasApagadas: linhas.count,
        cronogramaApagado: cronograma.count === 1,
        cronogramaEraAprovado: l.cronograma?.aprovado ?? false,
        linhasDeBaseApagadas: baselines.count,
        linhasComAndamento: l.andamento,
        atribuicoes: l.atribuicoes,
        apuracoesValorAgregado: apuracoes.count,
        fotosDeSaude: saude.count,
        passosDesfazer: passos.count,
        cardsDesligados: cards.count,
        sessoesDePontoNosCards: l.sessoes.length,
        parcelasDesligadas: parcelas.count,
        parcelasIds: l.parcelas.map((p) => p.id),
      };
      await tx.auditLog.create({
        data: {
          userId: null,
          modulo: "planejamento",
          acao: "limpar-eap-teste",
          entidade: "Projeto",
          entidadeId: projetoId,
          detalhe: { ...resumo, motivo: "EAP criada para teste antes do servidor de teste (script limpar-eap-teste)" },
        },
      });
      return resumo;
    },
    { timeout: 120_000 },
  );
}

async function main() {
  const limiteTxt = arg("antes-de");
  if (!limiteTxt || !/^\d{6}$/.test(limiteTxt)) {
    console.log("Informe o limite: --antes-de=260046 (código de 6 dígitos; o próprio limite fica de fora).");
    process.exitCode = 1;
    return;
  }
  const limite = Number(limiteTxt);
  const exceto = new Set((arg("exceto") ?? "").split(",").map((s) => s.trim()).filter(Boolean));

  const projetos = await prisma.projeto.findMany({ select: { id: true, codigo: true, nome: true, situacao: true }, orderBy: { codigo: "asc" } });
  const foraDoFormato: string[] = [];
  const excetuados: string[] = [];
  const alvos: typeof projetos = [];
  for (const p of projetos) {
    if (!/^\d{6}$/.test(p.codigo)) {
      foraDoFormato.push(`${p.codigo} ${p.nome}`);
      continue;
    }
    if (Number(p.codigo) >= limite) continue;
    if (exceto.has(p.codigo)) {
      excetuados.push(`${p.codigo} ${p.nome}`);
      continue;
    }
    alvos.push(p);
  }

  const autor = await prisma.user.findFirst({ where: { superUsuario: true, ativo: true }, orderBy: { createdAt: "asc" }, select: { id: true } });

  let comEap = 0;
  let gravados = 0;
  for (const p of alvos) {
    const l = await levantamento(prisma, p.id);
    if (!temAlgo(l)) continue;
    comEap++;
    const nome = `${p.codigo} ${p.nome} [${p.situacao}]`;
    const cron = !l.cronograma ? "sem cronograma" : l.cronograma.aprovado ? (l.cronograma.emRevisao ? "aprovado, em revisão" : "aprovado") : "rascunho";
    console.log(`\n${nome}`);
    console.log(`  EAP: ${l.linhas} linha(s), ${l.andamento} com andamento, ${l.atribuicoes} atribuição(ões) · ${cron === "sem cronograma" ? cron : `cronograma ${cron}`}, ${l.baselines} linha(s) de base`);
    console.log(`  também: ${l.apuracoes} apuração(ões) de Valor Agregado, ${l.saude} foto(s) de saúde, ${l.passos} passo(s) de desfazer`);
    if (l.cards.length) {
      const porCard = new Map<string, number>();
      for (const s of l.sessoes) porCard.set(s.tarefaId!, (porCard.get(s.tarefaId!) ?? 0) + 1);
      console.log(`  ${l.cards.length} card(s) gerado(s) da EAP — ficam, só desligados (${l.sessoes.length} sessão(ões) de ponto, ${horasDe(l.sessoes)} h):`);
      for (const c of l.cards) console.log(`    - ${c.titulo}${porCard.get(c.id) ? ` (${porCard.get(c.id)} sessão(ões) de ponto)` : ""}`);
    }
    if (l.parcelas.length) {
      console.log(`  ${l.parcelas.length} parcela(s) de contrato ligada(s) a marco — ficam, só desligadas (a previsão de recebimento é recalculada):`);
      for (const x of l.parcelas) console.log(`    - ${x.descricao} (contrato ${x.contratoId})`);
    }
    const datas = await datasGravadasNosCards(p.id);
    if (datas.length) {
      console.log(`  ${datas.length} card(s) de disciplina receberam datas da EAP — NÃO voltam sozinhos, conferir na tela:`);
      for (const d of datas) {
        console.log(`    - ${d.rotulo}: antes da 1ª EAP ${d.antes} · hoje ${d.hoje} (${d.vezes} gravação(ões), última ${br(d.ultima)})`);
      }
    }

    if (!gravar) continue;
    try {
      const r = await apagarNoBanco(p.id, p.codigo);
      if (!r) {
        console.log("  nada a apagar (já limpo por outra execução)");
        continue;
      }
      gravados++;
      console.log(`  GRAVADO: ${r.linhasApagadas} linha(s) e ${r.linhasDeBaseApagadas} linha(s) de base apagadas, ${r.cardsDesligados} card(s) e ${r.parcelasDesligadas} parcela(s) desligados`);
      if (r.parcelasDesligadas > 0) {
        if (!autor) console.log("  AVISO: sem superusuário ativo para assinar a ressincronização da previsão — abra o contrato na tela.");
        else {
          const s = await sincronizarPrevisoesDepois({ projetoId: p.id }, autor.id);
          console.log(s ? `  previsão de recebimento: ${s.criadas} criada(s), ${s.atualizadas} atualizada(s), ${s.removidas} removida(s)` : "  ERRO ao ressincronizar a previsão (ver AuditLog sincronizar-previsao-recebimento)");
        }
      }
    } catch (e) {
      console.log(`  ERRO ao gravar ${nome} —`, e instanceof Error ? e.message : e);
      process.exitCode = 1;
    }
  }

  if (excetuados.length) {
    console.log(`\nDeixado(s) de fora por --exceto: ${excetuados.length}`);
    for (const x of excetuados) console.log(`  ${x}`);
  }
  if (foraDoFormato.length) {
    console.log(`\nCódigo fora do formato de 6 dígitos (nunca entra): ${foraDoFormato.length}`);
    for (const x of foraDoFormato) console.log(`  ${x}`);
  }
  console.log(`\n${alvos.length} projeto(s) com código antes de ${limiteTxt}; ${comEap} com EAP/cronograma.`);
  if (!gravar) console.log("Simulação: nada gravado. Rode com --gravar para aplicar.");
  else console.log(`Gravado: ${gravados} projeto(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
