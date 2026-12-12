import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { diasOcupados, type Dia } from "@/lib/calendario-trabalho";
import { paraDataUtc, paraDia, planoDoProjeto } from "./agenda";
import { moverRestricoes } from "./datas-linha";
import { diasFeitos } from "./motor";
import { duracaoPeloTerminoDaLinha, motivoPausasInvalidas, type Pausa } from "./pausas";
import { lerPausas } from "./pausas-schema";

/**
 * Datas digitadas na tabela da EAP (I/O sobre `datas-linha.ts`). O INÍCIO vira a restrição "não iniciar antes de" (o
 * alfinete), o TÉRMINO vira a duração, e o início do PROJETO pode levar as restrições junto ("mover junto"). Quem chama
 * reagenda (`aposMudarEap`); separado da action para o smoke alcançar a regra sem sessão.
 */

export const MOTIVO_DATA_DE_AGRUPAMENTO = "Agrupamento: o início e o término vêm das tarefas de dentro.";
export const MOTIVO_TERMINO_FIXADO = "Esta linha tem o término fixado por uma restrição. Tire a restrição para mudar o término pela duração.";

type Db = Prisma.TransactionClient | typeof prisma;

async function carregarLinha(id: string, db: Db = prisma) {
  const t = await db.eapTarefa.findUnique({
    where: { id },
    select: { projetoId: true, tipoEap: true, restricaoTipo: true, duracaoDias: true, progresso: true, pausas: true, _count: { select: { filhas: true } } },
  });
  if (!t) throw new ActionError("Tarefa não encontrada.");
  if (t._count.filhas > 0) throw new ActionError(MOTIVO_DATA_DE_AGRUPAMENTO);
  return t;
}

/** O início digitado: grava a restrição "não iniciar antes de" (no lugar da que a linha tivesse); a duração se mantém. */
export async function definirInicioDaLinha(p: { id: string; data: Dia }, db: Db = prisma): Promise<{ projetoId: string }> {
  const t = await carregarLinha(p.id, db);
  await db.eapTarefa.update({ where: { id: p.id }, data: { restricaoTipo: "iniciar_nao_antes_de", restricaoData: paraDataUtc(p.data) } });
  return { projetoId: t.projetoId };
}

/**
 * O término digitado: a duração em dias úteis do início do MOTOR até a data; não cria restrição.
 *
 * Marco é uma data só (pedido do planejamento, 2026-11-25: o término não pode ser recusado): o término digitado é a
 * MESMA data do início — vira o alfinete "não iniciar antes de", e a duração segue zero.
 */
export async function definirTerminoDaLinha(p: {
  id: string;
  data: Dia;
  /**
   * A lista de pausas que vai valer (o "Salvar" do painel grava pausas e término juntos; quem grava a lista confere ela
   * depois, contra a duração nova). Ausente = as gravadas, conferidas aqui contra a duração nova.
   */
  pausas?: Pausa[];
}): Promise<{ projetoId: string; duracaoDias: number }> {
  const t = await carregarLinha(p.id);
  if (t.tipoEap === "mrc") {
    const r = await definirInicioDaLinha(p);
    return { projetoId: r.projetoId, duracaoDias: 0 };
  }
  // Restrição de término manda no término (o motor deriva o início dela): mudar a duração não moveria o fim.
  if (t.restricaoTipo?.startsWith("terminar")) throw new ActionError(MOTIVO_TERMINO_FIXADO);
  const plano = await planoDoProjeto(t.projetoId);
  const linha = plano?.resultado.linhas.get(p.id);
  if (!plano || !linha) throw new ActionError("Não foi possível calcular o início desta tarefa. Reagende o projeto e tente de novo.");
  // Dividir tarefa: com pausa, os dias dos vãos não são trabalho (a duração não muda por causa da pausa) e o término não
  // pode cair num vão. Os pedaços são os da lista que vai valer, com a duração que sai do término (ponto fixo: a pausa nova
  // além do término gravado também abre o vão) — a mesma função do painel.
  const gravadas = lerPausas(t.pausas);
  const pausas = p.pausas ?? gravadas;
  const progresso = t.progresso;
  const r = duracaoPeloTerminoDaLinha({ inicio: linha.inicio, fim: p.data, duracaoGravada: Number(t.duracaoDias), progresso, pausas, cal: plano.calendario, dataStatus: plano.dataStatus });
  if (!r.ok) throw new ActionError(r.motivo);
  if (!p.pausas && gravadas.length > 0) {
    // Término antes de uma pausa gravada: ela ficaria fora da atividade.
    const motivo = motivoPausasInvalidas(gravadas, { duracaoDias: r.dias, feitos: diasFeitos(diasOcupados(r.dias), progresso), antes: gravadas });
    if (motivo) throw new ActionError(motivo);
  }
  await prisma.eapTarefa.update({ where: { id: p.id }, data: { duracaoDias: r.dias } });
  return { projetoId: t.projetoId, duracaoDias: r.dias };
}

/**
 * "Mover junto": o início do projeto andou de `de` para `para`; cada `restricaoData` do projeto anda os mesmos dias úteis.
 * `de` nulo (projeto sem início anterior) não tem o que deslocar. Chame DEPOIS de gravar o novo início.
 */
export async function moverRestricoesDoProjeto(
  projetoId: string,
  de: Dia | null,
  para: Dia,
  db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<{ movidas: number }> {
  if (!de) return { movidas: 0 };
  const plano = await planoDoProjeto(projetoId);
  if (!plano) return { movidas: 0 };
  const linhas = await db.eapTarefa.findMany({ where: { projetoId, restricaoData: { not: null } }, select: { id: true, restricaoTipo: true, restricaoData: true } });
  const novas = moverRestricoes(
    linhas.map((l) => ({ id: l.id, restricaoTipo: l.restricaoTipo, restricaoData: l.restricaoData ? paraDia(l.restricaoData) : null })),
    de,
    para,
    plano.calendario,
  );
  if (novas.length === 0) return { movidas: 0 };
  // Com a transação do chamador (início do projeto + restrições juntos), segue nela; senão abre a sua.
  const gravar = async (tx: Prisma.TransactionClient) => {
    for (const n of novas) await tx.eapTarefa.update({ where: { id: n.id }, data: { restricaoData: paraDataUtc(n.restricaoData) } });
  };
  if (db === prisma) await prisma.$transaction(gravar);
  else await gravar(db as Prisma.TransactionClient);
  return { movidas: novas.length };
}
