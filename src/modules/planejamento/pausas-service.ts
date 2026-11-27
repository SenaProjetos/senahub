import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { diasOcupados, type Dia } from "@/lib/calendario-trabalho";
import { paraDataUtc, paraDia, planoDoProjeto } from "./agenda";
import { moverRestricoes } from "./datas-linha";
import { agendar, diasFeitos } from "./motor";
import { lerPausas, motivoParaNaoPausarLinha, motivoPausasInvalidas, type Pausa } from "./pausas";
import { seguintesDaLinha } from "./planejador-acoes";
import { seguintesDoProjeto } from "./planejador-service";
import { planoTravado } from "./trava-plano";
import { exigirPlanoEditavel } from "./trava-plano-service";

/**
 * Escritas da pausa na atividade (dividir tarefa). A pausa é ACOMPANHAMENTO (D3 do dono): livre também no aprovado, nunca
 * passa pela trava do plano, nunca marca a revisão como alterada, nunca cria linha de base — o término que anda aparece
 * em "atrasada" e no Valor Agregado, e o rastro é o AuditLog da action. Quem chama confere a permissão e o escopo e
 * reagenda (`aposMudarEap`), que grava os pedaços (`trechosPrevistos`).
 */

type Db = Prisma.TransactionClient | typeof prisma;

export const MOTIVO_PAUSA_MUDOU = "A tarefa mudou enquanto você editava. Recarregue e tente de novo.";

/**
 * O ESCRITOR ÚNICO de `EapTarefa.pausas`: recebe a lista inteira (vazia = sem pausa). Lê a linha (plano, sem relação
 * aninhada — serve dentro de transação), recusa agrupamento/marco/concluída e a lista inválida com a frase da tela, e grava
 * com `updateMany` condicionado ao `updatedAt` lido (`lidoEm`, o que a tela leu; sem ele, o lido aqui): outra gravação no
 * meio → recusa, nunca sobrescreve.
 */
export async function definirPausasDaLinha(
  p: { id: string; pausas: Pausa[]; lidoEm?: Date },
  db: Db = prisma,
): Promise<{ projetoId: string; nome: string; antes: Pausa[] }> {
  const t = await db.eapTarefa.findUnique({
    where: { id: p.id },
    select: { projetoId: true, nome: true, tipoEap: true, status: true, fimReal: true, duracaoDias: true, progresso: true, pausas: true, updatedAt: true },
  });
  if (!t) throw new ActionError("Tarefa não encontrada.");
  const filhas = await db.eapTarefa.count({ where: { parentId: p.id } });
  const motivoLinha = motivoParaNaoPausarLinha({
    ehResumo: filhas > 0,
    tipoEap: t.tipoEap,
    // 100% sem término real também é concluída para o motor (`situacaoDe`).
    status: t.progresso >= 100 ? "con" : t.status,
    fimReal: t.fimReal ? paraDia(t.fimReal) : null,
  });
  if (motivoLinha) throw new ActionError(motivoLinha);

  const antes = lerPausas(t.pausas);
  const duracaoDias = Number(t.duracaoDias);
  const motivo = motivoPausasInvalidas(p.pausas, { duracaoDias, feitos: diasFeitos(diasOcupados(duracaoDias), t.progresso), antes });
  if (motivo) throw new ActionError(motivo);

  const r = await db.eapTarefa.updateMany({
    where: { id: p.id, updatedAt: p.lidoEm ?? t.updatedAt },
    data: { pausas: p.pausas.length > 0 ? (p.pausas as unknown as Prisma.InputJsonValue) : Prisma.DbNull },
  });
  if (r.count !== 1) throw new ActionError(MOTIVO_PAUSA_MUDOU);
  return { projetoId: t.projetoId, nome: t.nome, antes };
}

/**
 * A pausa vinda da tela (tela por pessoa; a EAP usa `definirPausasDaLinha` dentro do "Salvar" do painel). As seguintes
 * pelo vínculo andam sozinhas pelo motor; as com data fixada (alfinete) só andam com `moverSeguintes` E com o plano
 * editável (rascunho ou revisão aberta) — a restrição é PLANO, então mexer nela marca a revisão, como no arrasto. No
 * aprovado fechado elas ficam, e a resposta lista as que ficaram antes do novo término (`fixadasQueFicaram`) para a tela
 * avisar "ficam na data fixada". Tudo numa transação.
 */
export async function gravarPausas(p: { id: string; pausas: Pausa[]; moverSeguintes: boolean; lidoEm?: Date }): Promise<{
  projetoId: string;
  nome: string;
  antes: Pausa[];
  movidas: number;
  fixadasQueFicaram: { id: string; nome: string }[];
}> {
  const t = await prisma.eapTarefa.findUnique({ where: { id: p.id }, select: { projetoId: true } });
  if (!t) throw new ActionError("Tarefa não encontrada.");

  let novas: { id: string; restricaoData: Dia }[] = [];
  let fixadasQueFicaram: { id: string; nome: string }[] = [];
  const { vinculos, linhas } = await seguintesDoProjeto(t.projetoId);
  const { fixadas } = seguintesDaLinha(p.id, vinculos, linhas);
  if (fixadas.length > 0) {
    const plano = await planoDoProjeto(t.projetoId);
    const de = plano?.resultado.linhas.get(p.id)?.fim;
    if (plano && de) {
      // As seguintes andam o que o término ANDA DE FATO: o motor roda em memória com as pausas novas (e a mesma Data de
      // Status). Pausa inválida é recusada na gravação, logo abaixo.
      const simulado = agendar(
        plano.entrada.map((l) => (l.id === p.id ? { ...l, pausas: p.pausas } : l)),
        plano.inicioProjeto,
        plano.calendario,
        { dataStatus: plano.dataStatus },
      );
      const para = simulado.linhas.get(p.id)?.fim ?? de;
      const cronograma = await prisma.cronogramaProjeto.findUnique({ where: { projetoId: t.projetoId }, select: { aprovado: true, emRevisao: true } });
      if (!planoTravado(cronograma)) {
        if (p.moverSeguintes) {
          novas = moverRestricoes(
            fixadas.map((id) => {
              const l = linhas.get(id)!;
              return { id, restricaoTipo: l.restricaoTipo, restricaoData: l.restricaoData };
            }),
            de,
            para,
            plano.calendario,
          );
        }
      } else if (para > de) {
        // Uma seguinte não começa no dia em que a anterior termina: a data fixada até o novo término "ficou para trás".
        fixadasQueFicaram = fixadas
          .map((id) => linhas.get(id)!)
          .filter((l) => l.restricaoData != null && l.restricaoData <= para)
          .map((l) => ({ id: l.id, nome: l.nome }));
      }
    }
  }

  const r = await prisma.$transaction(async (tx) => {
    const gravada = await definirPausasDaLinha({ id: p.id, pausas: p.pausas, lidoEm: p.lidoEm }, tx);
    if (novas.length > 0) {
      // A pausa não passa pela trava; mover o alfinete das seguintes sim (é plano). Recusa aqui desfaz a pausa junto.
      await exigirPlanoEditavel(gravada.projetoId, tx);
      for (const n of novas) await tx.eapTarefa.update({ where: { id: n.id }, data: { restricaoData: paraDataUtc(n.restricaoData) } });
    }
    return gravada;
  });
  return { ...r, movidas: novas.length, fixadasQueFicaram };
}
