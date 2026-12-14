/**
 * Quem deve estar em cada canal de projeto e de disciplina, e a diferença para quem está (puro).
 *
 * Uma regra só para os dois caminhos que reconciliam esses canais: `ensureCanaisProjeto` (um
 * projeto, chamado pelas ações que mudam equipe ou responsáveis) e `sincronizarCanaisDosProjetos`
 * (todos os projetos de uma vez, na abertura do chat). Antes a abertura do chat chamava o primeiro
 * para cada projeto do sistema, um depois do outro: cerca de 15 consultas por projeto a cada
 * visita.
 */

export type NovoMembroCanal = { canalId: string; userId: string };

export type ProjetoDosCanais = {
  membros: string[];
  disciplinas: { id: string; responsaveis: string[] }[];
};

/**
 * - projeto = membros do projeto + responsáveis de qualquer disciplina + perfis globais;
 * - disciplina = responsáveis daquela disciplina + perfis globais.
 */
export function membrosDesejadosDoProjeto(
  projeto: ProjetoDosCanais,
  globais: string[],
): { projeto: Set<string>; disciplinas: Map<string, Set<string>> } {
  const todosResponsaveis = projeto.disciplinas.flatMap((d) => d.responsaveis);
  return {
    projeto: new Set([...projeto.membros, ...todosResponsaveis, ...globais]),
    disciplinas: new Map(projeto.disciplinas.map((d) => [d.id, new Set([...d.responsaveis, ...globais])])),
  };
}

/**
 * Diferença entre o desejado (por canal) e os membros atuais. Só os canais de `desejados` entram:
 * membro de qualquer outro canal em `atuais` é ignorado, nunca removido.
 */
export function diferencaDeMembros(
  desejados: Map<string, Set<string>>,
  atuais: NovoMembroCanal[],
): { adicionados: NovoMembroCanal[]; removidos: NovoMembroCanal[] } {
  const atuaisPorCanal = new Map<string, Set<string>>();
  for (const { canalId, userId } of atuais) {
    if (!desejados.has(canalId)) continue;
    let s = atuaisPorCanal.get(canalId);
    if (!s) atuaisPorCanal.set(canalId, (s = new Set()));
    s.add(userId);
  }
  const adicionados: NovoMembroCanal[] = [];
  const removidos: NovoMembroCanal[] = [];
  for (const [canalId, quer] of desejados) {
    const tem = atuaisPorCanal.get(canalId) ?? new Set<string>();
    for (const userId of quer) if (!tem.has(userId)) adicionados.push({ canalId, userId });
    for (const userId of tem) if (!quer.has(userId)) removidos.push({ canalId, userId });
  }
  return { adicionados, removidos };
}
