/**
 * Disciplina da linha da EAP em relação ao agrupamento onde ela está — PURO, sem I/O.
 *
 * A1: linha NOVA nasce com a disciplina do agrupamento-pai, nunca com a da linha vizinha. "Inserir acima" de uma
 * linha de Hidro criava a linha em Hidro, com o responsável de Hidro (D22) e, com o cronograma aprovado, um card
 * para essa pessoa — foi assim que "Visita técnica" apareceu como Hidro no 260035.
 *
 * A2: mover e recuar NÃO trocam uma disciplina já preenchida (trocar mexe em responsável, card e pagamento). Quem
 * aponta a divergência é o verificador de qualidade, e o botão de correção usa esta mesma regra.
 *
 * 2026-11-29 (Ryan): o que está VAZIO segue o lugar. A linha nova, e a linha sem disciplina que entra num agrupamento
 * (recuar, avançar, arrastar), pegam a disciplina e a fase que o agrupamento tem — as dele ou as herdadas de cima
 * (`efetivasDaArvore`). A fase vale sozinha: "Nova tarefa" dentro de "Projeto Executivo" (agrupamento de fase, sem
 * disciplina) nasce EX.
 */

export type PaiDaLinha = { disciplinaId: string | null; etapaId: string | null };

const VAZIA: PaiDaLinha = { disciplinaId: null, etapaId: null };

/**
 * Disciplina e fase de uma linha ao ENTRAR num lugar. `linha` = o que ela já tem (linha nova = nada); `doLugar` = a
 * disciplina e a fase EFETIVAS do agrupamento-pai (`null` = raiz); `fasesDe` = as fases cadastradas da disciplina.
 * - Linha com disciplina: a disciplina fica (A2); só ganha a fase do lugar se não tem nenhuma e a disciplina a tem.
 * - Linha sem disciplina: pega a do lugar (nenhuma, se o lugar não tem). A fase prefere a do lugar e cai na própria —
 *   com disciplina, só uma que ela tem cadastrada (`faseQueAcompanha`); sem disciplina, qualquer uma. A fase própria que
 *   a disciplina nova não tem sai, como na correção e na propagação: fase fora da lista dela fica invisível no editor.
 * Sair para a raiz nunca apaga nada.
 */
export function herancaDoLugar(
  linha: PaiDaLinha | null,
  doLugar: PaiDaLinha | null,
  fasesDe: (disciplinaId: string) => ReadonlySet<string>,
): PaiDaLinha {
  const atual = linha ?? VAZIA;
  const lugar = doLugar ?? VAZIA;
  if (atual.disciplinaId) {
    if (atual.etapaId || !lugar.etapaId) return { disciplinaId: atual.disciplinaId, etapaId: atual.etapaId };
    return { disciplinaId: atual.disciplinaId, etapaId: faseQueAcompanha([lugar.etapaId], fasesDe(atual.disciplinaId)) };
  }
  const candidatas = [lugar.etapaId, atual.etapaId];
  if (!lugar.disciplinaId) return { disciplinaId: null, etapaId: candidatas.find((e) => e != null) ?? null };
  return { disciplinaId: lugar.disciplinaId, etapaId: faseQueAcompanha(candidatas, fasesDe(lugar.disciplinaId)) };
}

export type NoDisciplina = {
  id: string;
  parentId: string | null;
  disciplinaId: string | null;
  etapaId: string | null;
  /** Agrupamento (tem filhas). Não é achado: o conserto é mover o bloco, não trocar a disciplina dele. */
  ehResumo?: boolean;
};

export type Divergencia = {
  tarefaId: string;
  atualId: string;
  /** Disciplina do ancestral mais próximo que tem uma. */
  esperadaId: string;
  /** Fase desse ancestral (pode ser `null`). */
  etapaEsperadaId: string | null;
};

/**
 * Linhas com disciplina diferente da do ancestral mais próximo COM disciplina. Linha sem disciplina nunca é
 * achado (pode ser proposital), nem linha sem ancestral com disciplina, nem agrupamento: "Elétrica" recuada por
 * engano para dentro de "Hidro" tem o BLOCO no lugar errado — trocar a disciplina do agrupamento faria as folhas
 * virarem achado no clique seguinte e a Elétrica inteira acabaria Hidro. Ciclo de `parentId` não acusa; `parentId`
 * que aponta para fora da lista vale como raiz. Ordem de entrada.
 */
export function divergenciasDeDisciplina(nos: readonly NoDisciplina[]): Divergencia[] {
  const porId = new Map(nos.map((n) => [n.id, n]));
  const out: Divergencia[] = [];
  for (const n of nos) {
    if (!n.disciplinaId || n.ehResumo) continue;
    // Sobe até a raiz: ciclo (revisitou alguém) = estrutura inválida, o verificador de ciclos cuida — aqui não acusa.
    const vistos = new Set<string>([n.id]);
    let esperadaId: string | null = null;
    let etapaEsperadaId: string | null = null;
    let ciclo = false;
    for (let atual = n.parentId ? porId.get(n.parentId) : undefined; atual; atual = atual.parentId ? porId.get(atual.parentId) : undefined) {
      if (vistos.has(atual.id)) {
        ciclo = true;
        break;
      }
      vistos.add(atual.id);
      if (!esperadaId && atual.disciplinaId) {
        esperadaId = atual.disciplinaId;
        etapaEsperadaId = atual.etapaId;
      }
    }
    if (ciclo || !esperadaId) continue;
    if (esperadaId !== n.disciplinaId) out.push({ tarefaId: n.id, atualId: n.disciplinaId, esperadaId, etapaEsperadaId });
  }
  return out;
}

/**
 * A fase que acompanha a linha numa disciplina: a primeira candidata que a disciplina TEM cadastrada
 * (`DisciplinaEtapa`), ou nenhuma. Fase fora da lista da disciplina fica invisível no editor e não liga o marco à
 * etapa — é a mesma regra do editor da linha ao trocar de disciplina. Candidatas em ordem de preferência
 * (a fase da própria linha primeiro, depois a do agrupamento).
 */
export function faseQueAcompanha(candidatas: readonly (string | null)[], fasesDaDisciplina: ReadonlySet<string>): string | null {
  return candidatas.find((e): e is string => e != null && fasesDaDisciplina.has(e)) ?? null;
}

export type MudancaDePropagacao = { tarefaId: string; atualId: string | null; etapaId: string | null };

/**
 * Trocar a disciplina de um agrupamento pode levar o bloco junto (A3): devolve as descendentes — qualquer nível,
 * inclusive subagrupamentos e linhas sem disciplina — cuja disciplina é outra que a nova, na ordem de entrada.
 * A fase de cada uma é a própria se a disciplina nova a tem cadastrada, senão a que o agrupamento terá depois de
 * salvar (`nova.etapaId`), senão nenhuma (`faseQueAcompanha`). Ciclo de `parentId` não repete ninguém; `parentId`
 * que aponta para fora da lista simplesmente não chega ao agrupamento.
 */
export function propagacaoDeDisciplina(
  nos: readonly NoDisciplina[],
  agrupamentoId: string,
  nova: { disciplinaId: string; etapaId: string | null },
  fasesDaNova: ReadonlySet<string>,
): MudancaDePropagacao[] {
  const filhosDe = new Map<string, string[]>();
  for (const n of nos) {
    if (!n.parentId) continue;
    const irmaos = filhosDe.get(n.parentId);
    if (irmaos) irmaos.push(n.id);
    else filhosDe.set(n.parentId, [n.id]);
  }
  // Busca em largura a partir do agrupamento; o próprio agrupamento já conta como visitado (ciclo não o devolve).
  const descendentes = new Set<string>();
  const vistos = new Set<string>([agrupamentoId]);
  const fila = [agrupamentoId];
  for (let i = 0; i < fila.length; i++) {
    for (const filho of filhosDe.get(fila[i]) ?? []) {
      if (vistos.has(filho)) continue;
      vistos.add(filho);
      descendentes.add(filho);
      fila.push(filho);
    }
  }
  const out: MudancaDePropagacao[] = [];
  for (const n of nos) {
    if (!descendentes.has(n.id) || n.disciplinaId === nova.disciplinaId) continue;
    out.push({ tarefaId: n.id, atualId: n.disciplinaId, etapaId: faseQueAcompanha([n.etapaId, nova.etapaId], fasesDaNova) });
  }
  return out;
}
