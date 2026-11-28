// Árvore efetiva da EAP para a ligação card × EAP (puro: sem Prisma, server-only ou Next).
// Disciplina e fase de uma linha são independentes: cada campo vale o da própria linha
// ou, se vazio, o do ancestral mais próximo que o tenha.

export type LinhaArvore = {
  id: string;
  parentId: string | null;
  disciplinaId: string | null;
  etapaId: string | null;
};

export type Efetiva = { disciplinaId: string | null; etapaId: string | null };

export const chaveDoPar = (disciplinaId: string, etapaId: string) => `${disciplinaId}:${etapaId}`;

export function efetivasDaArvore(linhas: readonly LinhaArvore[]): Map<string, Efetiva> {
  const porId = new Map<string, LinhaArvore>();
  for (const l of linhas) porId.set(l.id, l);

  const resultado = new Map<string, Efetiva>();
  for (const l of linhas) {
    let disciplinaId = l.disciplinaId;
    let etapaId = l.etapaId;
    // Sobe pelos ancestrais; `visitados` impede loop em ciclo. Pai ausente da lista = raiz.
    const visitados = new Set<string>([l.id]);
    let atual = l.parentId ? porId.get(l.parentId) : undefined;
    while (atual && !visitados.has(atual.id) && (disciplinaId === null || etapaId === null)) {
      visitados.add(atual.id);
      if (disciplinaId === null) disciplinaId = atual.disciplinaId;
      if (etapaId === null) etapaId = atual.etapaId;
      atual = atual.parentId ? porId.get(atual.parentId) : undefined;
    }
    resultado.set(l.id, { disciplinaId, etapaId });
  }
  return resultado;
}
