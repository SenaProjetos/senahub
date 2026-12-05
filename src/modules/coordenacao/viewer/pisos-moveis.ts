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
export const NIVEL_MAXIMO = 254;
/** No mapa por item: o elemento é desenhado em trechos (cópias cortadas por andar) e o original some do desenho. */
export const NIVEL_EM_TRECHOS = 255;

/** Pisos mais perto que isto (m) são o mesmo andar: a laje estrutural e o piso acabado, um meio-nível de garagem não. */
export const TOLERANCIA_MESMO_ANDAR_M = 0.8;

/** Um pavimento de um modelo: os elementos dele e o piso medido (Y do three; não finito = sem caixa). */
export type PavimentoMedido = { modeloId: string; ids: readonly number[]; pisoY: number };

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

/** Um elemento que fica em pé por cima do próximo andar (no máximo isto abaixo dele) sobe para o andar onde está. */
export const TOLERANCIA_SUBIR_M = 0.1;

/** Altura de um elemento no mundo (Y do three): a base e o topo da caixa. */
export type CaixaVertical = { minY: number; maxY: number };

/**
 * Um pedaço de elemento que atravessa andares (o pilar contínuo do Revit, a parede de dois pés-direitos): sobe com o
 * nível dele e é cortado nas alturas `de`/`ate` (Y do mundo; null = sem corte desse lado — a ponta do elemento).
 */
export type Trecho = { nivel: number; de: number | null; ate: number | null };

/**
 * O nível de UM elemento e, se ele atravessa andares, os trechos. O nível vem do pavimento dele no IFC; sem pavimento,
 * da base da caixa. Se a base já está no próximo andar (a janela de cima lançada no pavimento de baixo, a laje
 * "pendurada" no nível errado), ele sobe para o andar onde está de fato. Atravessar = um andar começa dentro da altura
 * dele, com folga da tolerância nas duas pontas (a viga sob a laje e a parede até a laje de cima não contam).
 */
export function nivelEtrechos(
  nivelDoPavimento: number | null,
  caixa: CaixaVertical | null,
  andares: readonly number[],
  tolerancia = TOLERANCIA_MESMO_ANDAR_M,
): { nivel: number; trechos: Trecho[] | null } {
  const valida = caixa && Number.isFinite(caixa.minY) && Number.isFinite(caixa.maxY) && caixa.maxY >= caixa.minY;
  let nivel = nivelDoPavimento ?? (valida ? nivelDaAltura(caixa.minY, andares, tolerancia) : 0);
  if (!valida) return { nivel, trechos: null };
  const proximo = andares[nivel + 1];
  if (proximo !== undefined && caixa.minY >= proximo - TOLERANCIA_SUBIR_M) {
    nivel = Math.max(nivel, nivelDaAltura(caixa.minY, andares, TOLERANCIA_SUBIR_M));
  }
  const cortes: number[] = [];
  for (let j = nivel + 1; j < andares.length; j++) {
    if (andares[j] > caixa.minY + tolerancia && andares[j] < caixa.maxY - tolerancia) cortes.push(j);
  }
  if (cortes.length === 0) return { nivel, trechos: null };
  const trechos: Trecho[] = [{ nivel, de: null, ate: andares[cortes[0]] }];
  cortes.forEach((j, k) => {
    const seguinte = cortes[k + 1];
    trechos.push({ nivel: Math.min(j, NIVEL_MAXIMO), de: andares[j], ate: seguinte === undefined ? null : andares[seguinte] });
  });
  return { nivel, trechos };
}

/**
 * O nível de cada elemento que sobe (nível > 0) e os trechos de quem atravessa andares, por modelo. Os andares vêm do
 * piso medido dos pavimentos; cada elemento entra pelo pavimento dele (ou pela caixa, sem pavimento) — ver
 * `nivelEtrechos`. Pavimento sem piso medido fica parado; elemento sem caixa fica no nível do pavimento.
 */
export function niveisPorAltura(
  pavimentos: readonly PavimentoMedido[],
  caixas: ReadonlyMap<string, ReadonlyMap<number, CaixaVertical>>,
  tolerancia = TOLERANCIA_MESMO_ANDAR_M,
): {
  andares: number;
  porModelo: Map<string, Map<number, number>>;
  trechos: Map<string, Map<number, Trecho[]>>;
} {
  const andares = andaresDosPisos(
    pavimentos.map((p) => p.pisoY),
    tolerancia,
  );
  const porModelo = new Map<string, Map<number, number>>();
  const trechos = new Map<string, Map<number, Trecho[]>>();
  const vistos = new Map<string, Set<number>>();
  const mapaDe = <T>(m: Map<string, Map<number, T>>, modeloId: string) => {
    let mapa = m.get(modeloId);
    if (!mapa) m.set(modeloId, (mapa = new Map()));
    return mapa;
  };
  const anotar = (modeloId: string, localId: number, nivelDoPavimento: number | null) => {
    const r = nivelEtrechos(nivelDoPavimento, caixas.get(modeloId)?.get(localId) ?? null, andares, tolerancia);
    if (r.nivel > 0) mapaDe(porModelo, modeloId).set(localId, r.nivel);
    if (r.trechos) mapaDe(trechos, modeloId).set(localId, r.trechos);
  };
  for (const p of pavimentos) {
    let visto = vistos.get(p.modeloId);
    if (!visto) vistos.set(p.modeloId, (visto = new Set()));
    const nivel = Number.isFinite(p.pisoY) ? nivelDaAltura(p.pisoY, andares, tolerancia) : 0;
    for (const id of p.ids) {
      visto.add(id);
      anotar(p.modeloId, id, nivel);
    }
  }
  // Sem pavimento: pela base da caixa.
  for (const [modeloId, mapa] of caixas) {
    const visto = vistos.get(modeloId);
    for (const localId of mapa.keys()) if (!visto?.has(localId)) anotar(modeloId, localId, null);
  }
  return { andares: andares.length, porModelo, trechos };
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
