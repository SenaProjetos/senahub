/**
 * Um conjunto novo de predecessoras de UMA linha cria ciclo? (A depende de B que depende de A.)
 *
 * PURO. Recebe as dependências que já existem no projeto, tira as que a linha tinha e põe as novas, e segue as
 * predecessoras a partir de cada nova: se algum caminho volta à linha, o vínculo fecharia um ciclo. Serve à
 * edição da célula Predecessoras, que troca o conjunto inteiro de uma vez: um vínculo que a linha já tinha e vai
 * sair do texto não pode bloquear o novo (`c ← b` trocado por `c ← a`), e checar contra o banco atual o bloquearia.
 */
export type Aresta = { tarefaId: string; predecessoraId: string };

export function criaCiclo(existentes: readonly Aresta[], tarefaId: string, novasPredecessoras: readonly string[]): boolean {
  return caminhoDoCiclo(existentes, tarefaId, novasPredecessoras) != null;
}

/**
 * O CAMINHO do ciclo, para dizer à pessoa onde ele está: `[novaPredecessora, …, tarefaId]`, em que cada linha depende da
 * seguinte (a seguinte é predecessora dela). `null` = não cria ciclo. É o caminho mais curto (busca em largura).
 *
 * Caso típico: "Revisão da hidro" (2.4.5) não aceita "Pranchas da drenagem" (2.5.2) como predecessora porque a drenagem
 * já espera a revisão (2.5.2 ← 2.5.1 ← 2.4.5) — o caminho devolvido é `[2.5.2, 2.5.1, 2.4.5]`.
 */
export function caminhoDoCiclo(existentes: readonly Aresta[], tarefaId: string, novasPredecessoras: readonly string[]): string[] | null {
  // Predecessoras de cada linha, com as da linha editada já trocadas pelas novas.
  const predsDe = new Map<string, string[]>();
  for (const a of existentes) {
    if (a.tarefaId === tarefaId) continue;
    const l = predsDe.get(a.tarefaId);
    if (l) l.push(a.predecessoraId);
    else predsDe.set(a.tarefaId, [a.predecessoraId]);
  }
  predsDe.set(tarefaId, [...novasPredecessoras]);

  // `veioDe.get(x)` = a linha da fronteira anterior que tem `x` como predecessora (`null` = uma das novas).
  const veioDe = new Map<string, string | null>();
  let fronteira: string[] = [];
  for (const id of novasPredecessoras) {
    if (veioDe.has(id)) continue;
    veioDe.set(id, null);
    fronteira.push(id);
  }
  while (fronteira.length > 0) {
    const achou = fronteira.find((id) => id === tarefaId);
    if (achou != null) {
      const caminho: string[] = [];
      for (let atual: string | null = achou; atual != null; atual = veioDe.get(atual) ?? null) caminho.unshift(atual);
      return caminho;
    }
    const proxima: string[] = [];
    for (const id of fronteira) {
      for (const pred of predsDe.get(id) ?? []) {
        if (veioDe.has(pred)) continue;
        veioDe.set(pred, id);
        proxima.push(pred);
      }
    }
    fronteira = proxima;
  }
  return null;
}

/**
 * A frase do ciclo, com o caminho que a pessoa precisa desfazer. `rotulos` = o caminho SEM a linha editada (código na
 * árvore, nome no servidor): `["2.5.2", "2.5.1"]` → "Criaria um ciclo: 2.5.2 depende de 2.5.1, que depende desta tarefa.
 * Para inverter a ordem, tire antes um desses vínculos."
 */
export function textoDoCiclo(rotulos: readonly string[]): string {
  if (rotulos.length === 0) return "Criaria um ciclo.";
  const meio = rotulos.slice(1).map((r, i) => (i === 0 ? ` depende de ${r}` : `, que depende de ${r}`));
  const fim = rotulos.length === 1 ? " depende desta tarefa" : ", que depende desta tarefa";
  return `Criaria um ciclo: ${rotulos[0]}${meio.join("")}${fim}. Para inverter a ordem, tire antes um desses vínculos.`;
}
