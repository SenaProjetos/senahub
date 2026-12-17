/**
 * Geometria do prédio para o vento (NBR 6123:2023): retângulo envolvente de área mínima,
 * faixas de embasamento e torre, alturas de influência por pavimento.
 * Puro. Comprimentos em m, ângulos em graus. As funções são totais: contorno degenerado
 * não lança, devolve larguras zero (a validação da entrada é de entrada.ts).
 */

export type Ponto2 = [number, number];

export type RetanguloMinimo = {
  /** Ângulo do eixo U em relação ao +X do modelo, em [0, 90). */
  anguloGraus: number;
  /** Largura ao longo de U. */
  larguraU: number;
  /** Largura ao longo de V (perpendicular a U). */
  larguraV: number;
  centro: Ponto2;
};

export type PavimentoGeo = { nome: string; cota: number; contorno: Ponto2[] };

/** `primeiro`/`ultimo`: índices (inclusive) no mesmo array de pavimentos recebido. */
export type Faixa = {
  nome: string;
  primeiro: number;
  ultimo: number;
  larguraU: number;
  larguraV: number;
};

export type Influencia = {
  /** Índice no array de cotas recebido. */
  pavimento: number;
  /** Cota relativa ao terreno (m). */
  z: number;
  abaixo: { faixa: number; altura: number } | null;
  acima: { faixa: number; altura: number } | null;
};

/** Variação de largura, entre pavimentos consecutivos, que abre uma nova faixa. */
const LIMITE_VARIACAO_FAIXA = 0.1;
/** Folga (m) para dizer que dois níveis são o mesmo (pavimentos repetidos, laje na cota do terreno). */
export const FOLGA_DE_COTA = 0.05;
/** A laje está no chão: na cota do terreno ou até `FOLGA_DE_COTA` acima dela. Regra única da proposta, do motor e da tela. */
export const noNivelDoTerreno = (cota: number, cotaTerreno: number) => cota <= cotaTerreno + FOLGA_DE_COTA + EPS;
/** Abaixo disso o ábaco pressupõe planta retangular o bastante. */
export const APROVEITAMENTO_MINIMO = 0.85;
const EPS = 1e-9;

const rad = (graus: number) => (graus * Math.PI) / 180;

/** Fecho convexo (monotone chain), sentido anti-horário, sem pontos repetidos. */
export function fechoConvexo(pontos: Ponto2[]): Ponto2[] {
  const ordenados = [...pontos].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const unicos = ordenados.filter(
    (p, i) => i === 0 || p[0] !== ordenados[i - 1][0] || p[1] !== ordenados[i - 1][1],
  );
  if (unicos.length < 3) return unicos;
  const cruz = (o: Ponto2, a: Ponto2, b: Ponto2) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const meio = (lista: Ponto2[]) => {
    const pilha: Ponto2[] = [];
    for (const p of lista) {
      while (pilha.length >= 2 && cruz(pilha[pilha.length - 2], pilha[pilha.length - 1], p) <= 0) {
        pilha.pop();
      }
      pilha.push(p);
    }
    pilha.pop();
    return pilha;
  };
  return [...meio(unicos), ...meio([...unicos].reverse())];
}

/** Extremos das projeções nos eixos U (a graus do +X) e V (perpendicular). */
function extremos(pontos: Ponto2[], anguloGraus: number) {
  const c = Math.cos(rad(anguloGraus));
  const s = Math.sin(rad(anguloGraus));
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, y] of pontos) {
    const u = x * c + y * s;
    const v = -x * s + y * c;
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }
  return { uMin, uMax, vMin, vMax };
}

/** Leva um ângulo qualquer a [0, 90). */
function para90(graus: number): number {
  const a = ((graus % 90) + 90) % 90;
  return a > 90 - EPS ? 0 : a;
}

/**
 * Retângulo de área mínima que contém o contorno (rotating calipers sobre o fecho convexo).
 * Degenerado: sem ponto → larguras 0 no centro [0, 0]; um ponto → larguras 0; pontos
 * alinhados → larguraU = comprimento, larguraV = 0.
 */
export function retanguloMinimo(pontos: Ponto2[]): RetanguloMinimo {
  const fecho = fechoConvexo(pontos);
  if (fecho.length === 0) return { anguloGraus: 0, larguraU: 0, larguraV: 0, centro: [0, 0] };

  let melhor: { angulo: number; area: number } | null = null;
  if (fecho.length === 1) {
    melhor = { angulo: 0, area: 0 };
  } else {
    for (let i = 0; i < fecho.length; i++) {
      const a = fecho[i];
      const b = fecho[(i + 1) % fecho.length];
      const angulo = para90((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI);
      const e = extremos(fecho, angulo);
      const area = (e.uMax - e.uMin) * (e.vMax - e.vMin);
      if (melhor === null || area < melhor.area - EPS * Math.max(1, melhor.area)) {
        melhor = { angulo, area };
      }
    }
  }

  const angulo = melhor?.angulo ?? 0;
  const e = extremos(fecho, angulo);
  const uC = (e.uMin + e.uMax) / 2;
  const vC = (e.vMin + e.vMax) / 2;
  const c = Math.cos(rad(angulo));
  const s = Math.sin(rad(angulo));
  return {
    anguloGraus: angulo,
    larguraU: e.uMax - e.uMin,
    larguraV: e.vMax - e.vMin,
    centro: [uC * c - vC * s, uC * s + vC * c],
  };
}

/** Área do polígono pela fórmula do cadarço (sempre ≥ 0). */
export function areaDoPoligono(contorno: Ponto2[]): number {
  let soma = 0;
  for (let i = 0; i < contorno.length; i++) {
    const [x1, y1] = contorno[i];
    const [x2, y2] = contorno[(i + 1) % contorno.length];
    soma += x1 * y2 - x2 * y1;
  }
  return Math.abs(soma) / 2;
}

/**
 * Área da planta ÷ área do retângulo envolvente (1 = retangular). Abaixo de
 * `APROVEITAMENTO_MINIMO` a tela e a memória avisam "planta não retangular: usado o
 * retângulo envolvente". Usa a área do contorno, que deve ser um polígono simples e em ordem
 * (um L tem fecho convexo quase cheio e passaria despercebido). Retângulo de área zero (contorno degenerado) devolve 1.
 */
export function aproveitamentoDoRetangulo(contorno: Ponto2[], ret: RetanguloMinimo): number {
  const areaRet = ret.larguraU * ret.larguraV;
  if (!(areaRet > 0)) return 1;
  return Math.min(1, areaDoPoligono(contorno) / areaRet);
}

/** Larguras do contorno nos eixos U/V dados (0 e 0 se não há ponto). */
function largurasNosEixos(contorno: Ponto2[], anguloGraus: number) {
  if (contorno.length === 0) return { larguraU: 0, larguraV: 0 };
  const e = extremos(contorno, anguloGraus);
  return { larguraU: e.uMax - e.uMin, larguraV: e.vMax - e.vMin };
}

const mudouMaisQueOLimite = (anterior: number, atual: number) =>
  Math.abs(atual - anterior) > LIMITE_VARIACAO_FAIXA * anterior + EPS;

type Larguras = { larguraU: number; larguraV: number };

/**
 * Larguras do pavimento que contam para a faixa dele, ou `null`: sem planta não há o que medir, e a laje na cota do
 * terreno não recebe vento (a planta dela não é fachada).
 */
function largurasUteis(pav: PavimentoGeo, anguloGraus: number, cotaTerreno: number): Larguras | null {
  if (pav.contorno.length < 3 || noNivelDoTerreno(pav.cota, cotaTerreno)) return null;
  return largurasNosEixos(pav.contorno, anguloGraus);
}

/**
 * Larguras de uma faixa já definida, medidas nos eixos dados: a maior entre os pavimentos dela que contam. `null`
 * quando nenhum conta (só a laje do terreno ou pavimentos sem planta).
 */
export function largurasDaFaixa(
  pavs: readonly PavimentoGeo[],
  faixa: { primeiro: number; ultimo: number },
  anguloGraus: number,
  cotaTerreno = -Infinity,
): Larguras | null {
  const medidas = pavs
    .slice(faixa.primeiro, faixa.ultimo + 1)
    .map((p) => largurasUteis(p, anguloGraus, cotaTerreno))
    .filter((l): l is Larguras => l !== null);
  if (medidas.length === 0) return null;
  return { larguraU: Math.max(...medidas.map((l) => l.larguraU)), larguraV: Math.max(...medidas.map((l) => l.larguraV)) };
}

/**
 * Propõe as faixas (embasamento, torre) pelas mudanças de largura de um pavimento ao
 * seguinte. `pavs` em ordem crescente de cota; pavimentos com cota < `cotaTerreno`
 * (subsolos) ficam de fora, mas os índices das faixas seguem o array recebido. A largura
 * de cada faixa é a maior entre os seus pavimentos. Sem pavimento acima do terreno: [].
 * O pavimento na cota do terreno (folga de 0,05 m) e o sem planta não abrem faixa nem dão largura: entram na faixa
 * vizinha (a seguinte, no começo; a de baixo, no meio). Se nenhum pavimento conta, vale a planta que houver.
 * Nomes: 1 faixa "Torre"; 2 "Embasamento" e "Torre"; 3+ "Faixa 1", "Faixa 2", …, a de cima "Torre".
 */
export function propostaDeFaixas(
  pavs: PavimentoGeo[],
  anguloGraus: number,
  cotaTerreno = -Infinity,
): Faixa[] {
  const faixas: Faixa[] = [];
  const acima = pavs.map((pav, i) => ({ pav, i })).filter(({ pav }) => pav.cota >= cotaTerreno);
  const medidas = acima.map(({ pav }) => largurasUteis(pav, anguloGraus, cotaTerreno));
  if (acima.length > 0 && medidas.every((m) => m === null)) {
    // Só a laje do terreno (ou nenhuma planta): uma faixa com a maior planta que existir.
    const todas = acima.map(({ pav }) => largurasNosEixos(pav.contorno, anguloGraus));
    return [
      {
        nome: "Torre",
        primeiro: acima[0].i,
        ultimo: acima[acima.length - 1].i,
        larguraU: Math.max(...todas.map((l) => l.larguraU)),
        larguraV: Math.max(...todas.map((l) => l.larguraV)),
      },
    ];
  }
  let anterior: Larguras | null = null;
  acima.forEach(({ i }, k) => {
    const larg = medidas[k];
    const atual = faixas[faixas.length - 1];
    if (larg === null) {
      if (atual) atual.ultimo = i;
      return;
    }
    if (!atual) {
      faixas.push({ nome: "", primeiro: acima[0].i, ultimo: i, ...larg });
    } else if (
      !anterior ||
      mudouMaisQueOLimite(anterior.larguraU, larg.larguraU) ||
      mudouMaisQueOLimite(anterior.larguraV, larg.larguraV)
    ) {
      faixas.push({ nome: "", primeiro: i, ultimo: i, ...larg });
    } else {
      atual.ultimo = i;
      atual.larguraU = Math.max(atual.larguraU, larg.larguraU);
      atual.larguraV = Math.max(atual.larguraV, larg.larguraV);
    }
    anterior = larg;
  });

  return nomearFaixas(faixas);
}

/** Nomes pela posição: a de cima "Torre"; com duas, a de baixo "Embasamento"; com mais, "Faixa 1", "Faixa 2"… */
export function nomearFaixas(faixas: readonly Faixa[]): Faixa[] {
  return faixas.map((f, k) => ({
    ...f,
    nome: k === faixas.length - 1 ? "Torre" : faixas.length === 2 ? "Embasamento" : `Faixa ${k + 1}`,
  }));
}

/**
 * A faixa recebe vento: a de cima (ou única) sempre que há altura, porque vai do terreno ao topo; as outras, só se a
 * última laje delas está acima do nível do terreno (`noNivelDoTerreno`).
 */
export function faixaRecebeVento(k: number, faixas: readonly Faixa[], cotas: readonly number[], cotaTerreno: number, topo: number): boolean {
  if (k === faixas.length - 1) return topo - cotaTerreno > EPS;
  return !noNivelDoTerreno(cotas[faixas[k].ultimo], cotaTerreno);
}

/**
 * Índice da faixa cuja fachada o pavimento recebe, ou -1: a dele; se a dele está no nível do terreno, a primeira acima
 * que recebe vento (o trecho de até 0,05 m não some da conta, entra com a largura e o Ca dela).
 */
export function faixaDoPavimento(indice: number, faixas: readonly Faixa[], cotas: readonly number[], cotaTerreno: number, topo: number): number {
  const k = faixas.findIndex((f) => indice >= f.primeiro && indice <= f.ultimo);
  if (k < 0) return -1;
  for (let i = k; i < faixas.length; i++) if (faixaRecebeVento(i, faixas, cotas, cotaTerreno, topo)) return i;
  return k;
}

/**
 * Altura de influência de cada pavimento acima do terreno. A fachada de `cotaTerreno` a
 * `topo` é dividida nos pontos médios entre pavimentos consecutivos: o primeiro leva do
 * terreno até o meio, o último do meio até o topo. Cada vão entre dois pavimentos é da
 * faixa do pavimento de CIMA (a fachada naquela altura é a dele): `abaixo` é da faixa do
 * próprio pavimento; `acima`, da do pavimento seguinte acima do terreno (o último usa a
 * própria). O trecho do terreno ao meio do 1º vão é da faixa do 1º pavimento.
 * `cotas` em ordem crescente; cota < `cotaTerreno` (subsolo) não gera linha; `pavimento`
 * é o índice no array recebido. Altura ≤ 0 vira null; pavimento fora de qualquer faixa
 * (ou sem faixas) também dá null.
 */
export function influencias(
  cotas: number[],
  cotaTerreno: number,
  topo: number,
  faixas: Faixa[],
): Influencia[] {
  const indices = cotas.map((_, i) => i).filter((i) => cotas[i] >= cotaTerreno);
  return indices.map((i, k) => {
    const cota = cotas[i];
    const inferior = k === 0 ? cotaTerreno : (cotas[indices[k - 1]] + cota) / 2;
    const ultimo = k === indices.length - 1;
    const superior = ultimo ? topo : (cota + cotas[indices[k + 1]]) / 2;

    const propria = faixaDoPavimento(i, faixas, cotas, cotaTerreno, topo);
    const doSeguinte = ultimo ? propria : faixaDoPavimento(indices[k + 1], faixas, cotas, cotaTerreno, topo);

    const alturaAbaixo = cota - inferior;
    const alturaAcima = superior - cota;
    return {
      pavimento: i,
      z: cota - cotaTerreno,
      abaixo: alturaAbaixo > 0 && propria >= 0 ? { faixa: propria, altura: alturaAbaixo } : null,
      acima: alturaAcima > 0 && doSeguinte >= 0 ? { faixa: doSeguinte, altura: alturaAcima } : null,
    };
  });
}

/**
 * Altura da faixa desde o terreno: a de cima vai até `topo`; as outras até a cota do
 * ÚLTIMO pavimento da própria faixa (a laje de cobertura do embasamento). Índice de faixa inexistente devolve 0.
 */
export function alturaDaFaixa(
  faixaIndex: number,
  faixas: Faixa[],
  cotas: number[],
  cotaTerreno: number,
  topo: number,
): number {
  if (faixaIndex < 0 || faixaIndex >= faixas.length) return 0;
  if (faixaIndex === faixas.length - 1) return topo - cotaTerreno;
  return cotas[faixas[faixaIndex].ultimo] - cotaTerreno;
}
