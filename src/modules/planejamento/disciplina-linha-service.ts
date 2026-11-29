import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ActionError } from "@/lib/action-error";
import { efetivasDaArvore, type LinhaArvore } from "./card-eap/arvore";
import {
  divergenciasDeDisciplina,
  faseQueAcompanha,
  herancaDoLugar,
  propagacaoDeDisciplina,
  type PaiDaLinha,
} from "./disciplina-linha";
import { herdarResponsaveisNoProjeto } from "./recursos-service";
import { exigirPlanoEditavel, recusarSePlanoTravado } from "./trava-plano-service";

type Db = Prisma.TransactionClient | typeof prisma;

/** Teto de linhas por chamada (o schema da action usa o mesmo). */
export const MAX_LINHAS = 500;

/**
 * Passa para a disciplina (e a fase) do agrupamento as linhas que divergem dela — o botão do achado
 * `disciplina_diferente_do_agrupamento`. Separado da action para o smoke alcançar a regra sem sessão.
 *
 * A divergência é RECALCULADA aqui, do banco: a lista que a tela mostrava pode estar velha (a linha já foi
 * corrigida, ou alguém mexeu na árvore depois). Só corrige o que ainda diverge, e dentre os ids pedidos.
 * A fase da linha acompanha a disciplina nova só se esta a tem cadastrada (`faseQueAcompanha`). Agrupamento nunca é
 * corrigido (veja `divergenciasDeDisciplina`). Quem já está atribuído à linha continua: tirar gente automaticamente seria destrutivo; a linha que ficou SEM
 * ninguém recebe o responsável da disciplina nova (D22). A guarda do plano só roda quando há o que gravar —
 * ela marca a revisão como alterada, e não pode marcar por uma correção que não aconteceu.
 */
export async function alinharDisciplinasNoBanco(
  projetoId: string,
  tarefaIds: readonly string[],
): Promise<{ corrigidas: string[] }> {
  const pedidas = new Set(tarefaIds);
  const divergentes = async (db: Db) => {
    const linhas = await db.eapTarefa.findMany({ where: { projetoId }, select: { id: true, parentId: true, disciplinaId: true, etapaId: true } });
    const pais = new Set(linhas.map((l) => l.parentId).filter((p): p is string => p != null));
    return {
      proprias: new Map(linhas.map((l) => [l.id, l.etapaId])),
      lista: divergenciasDeDisciplina(linhas.map((l) => ({ ...l, ehResumo: pais.has(l.id) }))).filter((d) => pedidas.has(d.tarefaId)),
    };
  };
  if ((await divergentes(prisma)).lista.length === 0) return { corrigidas: [] };

  await recusarSePlanoTravado(projetoId);
  // Lê DE NOVO dentro da transação e grava só se a linha ainda está na disciplina que se achou errada: edição
  // concorrente (da linha ou do pai) entre a leitura e a gravação não é sobrescrita em silêncio.
  const corrigidas = await prisma.$transaction(
    async (tx) => {
      const feitas: string[] = [];
      const { proprias, lista } = await divergentes(tx);
      if (lista.length === 0) return feitas;
      // A marca da revisão vai na mesma transação: só fica se houver o que gravar.
      await exigirPlanoEditavel(projetoId, tx);
      const fasesDe = new Map<string, Set<string>>();
      for (const d of lista) {
        if (!fasesDe.has(d.esperadaId)) {
          const rows = await tx.disciplinaEtapa.findMany({ where: { disciplinaId: d.esperadaId }, select: { etapaId: true } });
          fasesDe.set(d.esperadaId, new Set(rows.map((r) => r.etapaId)));
        }
        // A fase da própria linha fica se a disciplina nova a tem (o marco continua ligado à etapa); senão, a do
        // agrupamento, se a disciplina a tem; senão nenhuma — como o editor da linha ao trocar de disciplina.
        const etapaId = faseQueAcompanha([proprias.get(d.tarefaId) ?? null, d.etapaEsperadaId], fasesDe.get(d.esperadaId)!);
        const r = await tx.eapTarefa.updateMany({
          where: { id: d.tarefaId, disciplinaId: d.atualId },
          data: { disciplinaId: d.esperadaId, etapaId },
        });
        if (r.count === 1) feitas.push(d.tarefaId);
      }
      return feitas;
    },
    // Até `MAX_LINHAS` updates em sequência: o padrão de 5 s do Prisma não basta para uma EAP grande.
    { timeout: 30_000 },
  );
  if (corrigidas.length > 0) await herdarResponsaveisNoProjeto(prisma, projetoId, corrigidas);
  return { corrigidas };
}

export const MOTIVO_EAP_MUDOU_NA_CONFIRMACAO = "A EAP mudou enquanto você confirmava; confira e tente de novo.";

/**
 * Trocar a disciplina de um agrupamento leva as linhas de dentro junto (6a): grava, DENTRO da transação de quem chama,
 * a disciplina nova (e a fase de `propagacaoDeDisciplina`) em toda descendente que ainda não está nela. A árvore é lida
 * de novo aqui: a tela confirmou `esperadas` linhas e, se o número real for outro (alguém mexeu na árvore entre a
 * confirmação e o salvar), recusa — nunca grava em linha que a pessoa não viu. Cada linha só é gravada se ainda está
 * na disciplina lida (`updateMany` condicionado); `count ≠ 1` recusa com a mesma frase e a transação inteira volta.
 * Responsáveis ficam com quem chama (`herdarResponsaveisNoProjeto` DEPOIS da transação). Devolve os ids gravados.
 */
export async function propagarDisciplinaNoTx(
  tx: Prisma.TransactionClient,
  p: { projetoId: string; agrupamentoId: string; disciplinaId: string; etapaId: string | null; esperadas: number },
): Promise<string[]> {
  // Ordem estável: a mesma árvore grava sempre na mesma sequência (duas propagações concorrentes não se cruzam).
  const linhas = await tx.eapTarefa.findMany({
    where: { projetoId: p.projetoId },
    select: { id: true, parentId: true, disciplinaId: true, etapaId: true },
    orderBy: { id: "asc" },
  });
  const paiDe = new Map(linhas.map((l) => [l.id, l.parentId]));
  const fases = await tx.disciplinaEtapa.findMany({ where: { disciplinaId: p.disciplinaId }, select: { etapaId: true } });
  const mudancas = propagacaoDeDisciplina(
    linhas,
    p.agrupamentoId,
    { disciplinaId: p.disciplinaId, etapaId: p.etapaId },
    new Set(fases.map((f) => f.etapaId)),
  );
  if (mudancas.length > MAX_LINHAS) {
    throw new ActionError(
      `Este agrupamento tem ${mudancas.length} linhas de dentro para mudar de disciplina; o limite é ${MAX_LINHAS} por vez. Divida o agrupamento ou troque a disciplina dos subagrupamentos antes.`,
    );
  }
  if (mudancas.length !== p.esperadas) throw new ActionError(MOTIVO_EAP_MUDOU_NA_CONFIRMACAO);
  const gravadas: string[] = [];
  for (const m of mudancas) {
    // Condicionado também ao pai lido: a linha que saiu do bloco depois da leitura não é gravada.
    const r = await tx.eapTarefa.updateMany({
      where: { id: m.tarefaId, disciplinaId: m.atualId, parentId: paiDe.get(m.tarefaId) ?? null },
      data: { disciplinaId: p.disciplinaId, etapaId: m.etapaId },
    });
    if (r.count !== 1) throw new ActionError(MOTIVO_EAP_MUDOU_NA_CONFIRMACAO);
    gravadas.push(m.tarefaId);
  }
  return gravadas;
}

/** As fases cadastradas de cada disciplina pedida, numa leitura só (plana — serve dentro de transação). */
async function fasesDasDisciplinas(db: Db, disciplinaIds: readonly (string | null)[]): Promise<(disciplinaId: string) => ReadonlySet<string>> {
  const ids = [...new Set(disciplinaIds.filter((d): d is string => d != null))];
  const rows = ids.length === 0 ? [] : await db.disciplinaEtapa.findMany({ where: { disciplinaId: { in: ids } }, select: { disciplinaId: true, etapaId: true } });
  const porDisciplina = new Map<string, Set<string>>();
  for (const r of rows) {
    const fases = porDisciplina.get(r.disciplinaId);
    if (fases) fases.add(r.etapaId);
    else porDisciplina.set(r.disciplinaId, new Set([r.etapaId]));
  }
  const nenhuma: ReadonlySet<string> = new Set();
  return (id) => porDisciplina.get(id) ?? nenhuma;
}

/**
 * Disciplina e fase com que uma linha NOVA nasce sob `parentId` (`null` = raiz): as efetivas do agrupamento
 * (`herancaDoLugar`). `nos` = a árvore do projeto.
 */
export async function herancaDaLinhaNova(db: Db, nos: readonly LinhaArvore[], parentId: string | null): Promise<PaiDaLinha> {
  const doLugar = parentId ? (efetivasDaArvore(nos).get(parentId) ?? null) : null;
  return herancaDoLugar(null, doLugar, await fasesDasDisciplinas(db, [doLugar?.disciplinaId ?? null]));
}

/**
 * Depois de recuar, avançar ou arrastar (DENTRO da transação do movimento): cada linha de `ids` recebe o que o novo lugar
 * lhe dá (`herancaDoLugar` — só preenche o vazio). Relê a árvore já movida; grava condicionado ao que leu. A linha que
 * ganhou disciplina e está sem ninguém recebe o responsável dela (D22), na mesma transação.
 */
export async function herdarDoLugarNoTx(db: Db, projetoId: string, ids: readonly string[]): Promise<void> {
  if (ids.length === 0) return;
  const nos = await db.eapTarefa.findMany({ where: { projetoId }, select: { id: true, parentId: true, disciplinaId: true, etapaId: true } });
  const porId = new Map(nos.map((n) => [n.id, n]));
  const efetivas = efetivasDaArvore(nos);
  const lugarDe = (id: string) => {
    const pai = porId.get(id)?.parentId;
    return pai ? (efetivas.get(pai) ?? null) : null;
  };
  const fasesDe = await fasesDasDisciplinas(db, ids.flatMap((id) => [porId.get(id)?.disciplinaId ?? null, lugarDe(id)?.disciplinaId ?? null]));
  const ganharamDisciplina: string[] = [];
  for (const id of new Set(ids)) {
    const linha = porId.get(id);
    if (!linha) continue;
    const nova = herancaDoLugar(linha, lugarDe(id), fasesDe);
    if (nova.disciplinaId === linha.disciplinaId && nova.etapaId === linha.etapaId) continue;
    const r = await db.eapTarefa.updateMany({
      where: { id, disciplinaId: linha.disciplinaId, etapaId: linha.etapaId },
      data: { disciplinaId: nova.disciplinaId, etapaId: nova.etapaId },
    });
    if (r.count === 1 && !linha.disciplinaId && nova.disciplinaId) ganharamDisciplina.push(id);
  }
  if (ganharamDisciplina.length > 0) await herdarResponsaveisNoProjeto(db, projetoId, ganharamDisciplina);
}
