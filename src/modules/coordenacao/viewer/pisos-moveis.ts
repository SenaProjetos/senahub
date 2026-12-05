/**
 * Pisos móveis do visualizador 3D (puro, sem three): os pavimentos afastados na vertical para ver cada um por inteiro
 * (o "storey slide" de outros visualizadores). Cada elemento sobe `nível × passo`, sendo o nível a ordem do pavimento
 * dele de baixo para cima (o mais baixo fica parado). Só o desenho se afasta: o modelo continua no lugar.
 */

export type PavimentoDoItem = { localId: number; pavimentoNome: string | null; pavimentoElevacao?: number | null };

/** Afastamento máximo entre pavimentos (m) e o passo do controle. */
export const PASSO_MAXIMO_M = 12;
export const PASSO_DO_CONTROLE_M = 0.5;

/** O mapa por item guarda o nível em 1 byte: acima disto os pavimentos dividem o último nível. */
export const NIVEL_MAXIMO = 255;

/** Pavimentos com o mesmo nome são o mesmo andar em todos os modelos (a regra do filtro de pavimentos). */
function chaveDoPavimento(nome: string): string {
  return nome.trim().toLocaleLowerCase("pt-BR");
}

/**
 * O nível (0 = o mais baixo) de cada elemento com pavimento, em todos os modelos abertos. A ordem é pela menor cota
 * (Elevation) que o pavimento tem em algum modelo; sem cota, depois dos que têm, pelo nome. Elemento sem pavimento fica
 * fora do mapa (não se move).
 */
export function niveisDosPavimentos(porModelo: ReadonlyMap<string, readonly PavimentoDoItem[]>): {
  niveis: number;
  porModelo: Map<string, Map<number, number>>;
} {
  const cotas = new Map<string, { nome: string; cota: number | null }>();
  for (const itens of porModelo.values()) {
    for (const item of itens) {
      if (!item.pavimentoNome?.trim()) continue;
      const chave = chaveDoPavimento(item.pavimentoNome);
      const cota = typeof item.pavimentoElevacao === "number" && Number.isFinite(item.pavimentoElevacao) ? item.pavimentoElevacao : null;
      const atual = cotas.get(chave);
      if (!atual) cotas.set(chave, { nome: item.pavimentoNome.trim(), cota });
      else if (cota !== null && (atual.cota === null || cota < atual.cota)) atual.cota = cota;
    }
  }
  const ordem = [...cotas.entries()].sort(([, a], [, b]) => {
    if (a.cota !== null && b.cota !== null && a.cota !== b.cota) return a.cota - b.cota;
    if (a.cota === null && b.cota !== null) return 1;
    if (a.cota !== null && b.cota === null) return -1;
    return a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });
  });
  const nivelDaChave = new Map(ordem.map(([chave], i) => [chave, Math.min(i, NIVEL_MAXIMO)]));
  const resultado = new Map<string, Map<number, number>>();
  for (const [modeloId, itens] of porModelo) {
    const mapa = new Map<number, number>();
    for (const item of itens) {
      if (!item.pavimentoNome?.trim()) continue;
      const nivel = nivelDaChave.get(chaveDoPavimento(item.pavimentoNome)) ?? 0;
      if (nivel > 0) mapa.set(item.localId, nivel);
    }
    resultado.set(modeloId, mapa);
  }
  return { niveis: ordem.length, porModelo: resultado };
}

/** Os ids locais agrupados por nível (só os que se movem), para o mapa por item de geometria. */
export function idsPorNivel(niveis: ReadonlyMap<number, number>): Map<number, number[]> {
  const grupos = new Map<number, number[]>();
  for (const [localId, nivel] of niveis) {
    if (nivel <= 0) continue;
    const lista = grupos.get(nivel) ?? [];
    lista.push(localId);
    grupos.set(nivel, lista);
  }
  return grupos;
}

/** O passo pedido dentro dos limites (m); inválido = 0 (pisos juntos). */
export function passoValido(passo: number): number {
  if (!Number.isFinite(passo) || passo <= 0) return 0;
  return Math.min(passo, PASSO_MAXIMO_M);
}
