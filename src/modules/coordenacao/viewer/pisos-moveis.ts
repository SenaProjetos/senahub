/**
 * Pisos móveis do visualizador 3D (puro, sem three): os pavimentos afastados na vertical para ver cada um por inteiro
 * (o "storey slide" de outros visualizadores). Cada elemento sobe `nível × passo`, sendo o nível a ordem do andar dele
 * de baixo para cima (o mais baixo fica parado). Só o desenho se afasta: o modelo continua no lugar.
 *
 * O ANDAR vem da altura de verdade, nunca do nome nem do atributo Elevation: cada disciplina dá nomes próprios aos
 * pavimentos ("PAV. SUP." na arquitetura, "Nível 2" na estrutura) e a unidade do Elevation muda de arquivo para arquivo.
 * Cada pavimento de cada modelo tem o piso medido pelas caixas dos elementos (`pisoDoPavimento` do engine); pisos a
 * menos de `TOLERANCIA_MESMO_ANDAR_M` uns dos outros (a laje da estrutura e o piso acabado da arquitetura) são o mesmo
 * andar. O elemento sem pavimento entra no andar da base da caixa dele.
 */

/** Afastamento máximo entre pavimentos (m) e o passo do controle. */
export const PASSO_MAXIMO_M = 12;
export const PASSO_DO_CONTROLE_M = 0.5;

/** O mapa por item guarda o nível em 1 byte: acima disto os andares dividem o último nível. */
export const NIVEL_MAXIMO = 255;

/** Pisos mais perto que isto (m) são o mesmo andar: a laje estrutural e o piso acabado, um meio-nível de garagem não. */
export const TOLERANCIA_MESMO_ANDAR_M = 0.8;

/** Um pavimento de um modelo: os elementos dele e o piso medido (Y do three; não finito = sem caixa). */
export type PavimentoMedido = { modeloId: string; ids: readonly number[]; pisoY: number };
/** Um elemento sem pavimento: a base da caixa dele (Y do three). */
export type ElementoSolto = { modeloId: string; localId: number; baseY: number };

/** Os andares (pisos agrupados de baixo para cima): o piso mais baixo de cada grupo. */
export function andaresDosPisos(pisos: readonly number[], tolerancia = TOLERANCIA_MESMO_ANDAR_M): number[] {
  const ordem = pisos.filter(Number.isFinite).sort((a, b) => a - b);
  const andares: number[] = [];
  let ultimo = Number.NEGATIVE_INFINITY;
  for (const y of ordem) {
    // Encadeado: cada piso compara com o anterior, não só com o começo do andar.
    if (andares.length === 0 || y - ultimo > tolerancia) andares.push(y);
    ultimo = y;
  }
  return andares;
}

/** O nível (0 = o andar mais baixo) de uma altura: o andar mais alto que começa até ela (com a tolerância). */
export function nivelDaAltura(y: number, andares: readonly number[], tolerancia = TOLERANCIA_MESMO_ANDAR_M): number {
  if (!Number.isFinite(y)) return 0;
  let nivel = 0;
  for (let i = 0; i < andares.length; i++) if (andares[i] <= y + tolerancia) nivel = i;
  return Math.min(nivel, NIVEL_MAXIMO);
}

/**
 * O nível de cada elemento que sobe (nível > 0), por modelo. Pavimento sem piso medido fica parado; elemento solto
 * entra pela base da caixa.
 */
export function niveisPorAltura(
  pavimentos: readonly PavimentoMedido[],
  soltos: readonly ElementoSolto[],
  tolerancia = TOLERANCIA_MESMO_ANDAR_M,
): { andares: number; porModelo: Map<string, Map<number, number>> } {
  const andares = andaresDosPisos(
    pavimentos.map((p) => p.pisoY),
    tolerancia,
  );
  const porModelo = new Map<string, Map<number, number>>();
  const mapaDe = (modeloId: string) => {
    let m = porModelo.get(modeloId);
    if (!m) porModelo.set(modeloId, (m = new Map()));
    return m;
  };
  for (const p of pavimentos) {
    const mapa = mapaDe(p.modeloId);
    const nivel = Number.isFinite(p.pisoY) ? nivelDaAltura(p.pisoY, andares, tolerancia) : 0;
    if (nivel > 0) for (const id of p.ids) mapa.set(id, nivel);
  }
  for (const s of soltos) {
    const mapa = mapaDe(s.modeloId);
    const nivel = nivelDaAltura(s.baseY, andares, tolerancia);
    if (nivel > 0) mapa.set(s.localId, nivel);
  }
  return { andares: andares.length, porModelo };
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
