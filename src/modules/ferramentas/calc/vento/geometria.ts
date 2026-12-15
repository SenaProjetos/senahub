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
/** Abaixo disso o ábaco pressupõe planta retangular o bastante. */
export const APROVEITAMENTO_MINIMO = 0.85;
const EPS = 1e-9;

const rad = (graus: number) => (graus * Math.PI) / 180;

/** Fecho convexo (monotone chain), sentido anti-horário, sem pontos repetidos. */
function fechoConvexo(pontos: Ponto2[]): Ponto2[] {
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
function areaDoPoligono(contorno: Ponto2[]): number {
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
 * retângulo envolvente". Usa a área do contorno (um L tem fecho convexo quase cheio e
 * passaria despercebido). Retângulo de área zero (contorno degenerado) devolve 1.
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

/**
 * Propõe as faixas (embasamento, torre) pelas mudanças de largura de um pavimento ao
 * seguinte. `pavs` em ordem crescente de cota; pavimentos com cota < `cotaTerreno`
 * (subsolos) ficam de fora, mas os índices das faixas seguem o array recebido. A largura
 * de cada faixa é a maior entre os seus pavimentos. Sem pavimento acima do terreno: [].
 * Nomes: 1 faixa "Torre"; 2 "Embasamento" e "Torre"; 3+ "Faixa 1", "Faixa 2", …, a de cima "Torre".
 */
export function propostaDeFaixas(
  pavs: PavimentoGeo[],
  anguloGraus: number,
  cotaTerreno = -Infinity,
): Faixa[] {
  const faixas: Faixa[] = [];
  let anterior: { larguraU: number; larguraV: number } | null = null;
  pavs.forEach((pav, i) => {
    if (pav.cota < cotaTerreno) return;
    const larg = largurasNosEixos(pav.contorno, anguloGraus);
    const atual = faixas[faixas.length - 1];
    if (
      !atual ||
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

  faixas.forEach((f, k) => {
    if (k === faixas.length - 1) f.nome = "Torre";
    else if (faixas.length === 2) f.nome = "Embasamento";
    else f.nome = `Faixa ${k + 1}`;
  });
  return faixas;
}

/** Índice da faixa que contém o pavimento, ou -1. */
function faixaDoPavimento(indice: number, faixas: Faixa[]): number {
  return faixas.findIndex((f) => indice >= f.primeiro && indice <= f.ultimo);
}

/**
 * Altura de influência de cada pavimento acima do terreno. A fachada de `cotaTerreno` a
 * `topo` é dividida nos pontos médios entre pavimentos consecutivos: o primeiro leva do
 * terreno até o meio, o último do meio até o topo. A parte de cima é da faixa do próprio
 * pavimento; a de baixo, da faixa da laje de baixo do vão (no 1º pavimento de uma faixa
 * nova, a faixa anterior — o embasamento vai até a laje da torre, como em `alturaDaFaixa`).
 * `cotas` em ordem crescente; cota < `cotaTerreno` (subsolo) não gera linha; `pavimento`
 * é o índice no array recebido. Altura ≤ 0 vira null; pavimento fora de qualquer faixa
 * (ou sem faixas) também dá null nas duas partes.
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
    const superior = k === indices.length - 1 ? topo : (cota + cotas[indices[k + 1]]) / 2;

    const propria = faixaDoPavimento(i, faixas);
    const daLajeDeBaixo = k === 0 ? propria : faixaDoPavimento(indices[k - 1], faixas);
    // Só o 1º pavimento de uma faixa nova olha para a de baixo; no resto é a própria.
    const faixaAbaixo = daLajeDeBaixo >= 0 && daLajeDeBaixo < propria ? daLajeDeBaixo : propria;

    const alturaAbaixo = cota - inferior;
    const alturaAcima = superior - cota;
    return {
      pavimento: i,
      z: cota - cotaTerreno,
      abaixo: alturaAbaixo > 0 && faixaAbaixo >= 0 ? { faixa: faixaAbaixo, altura: alturaAbaixo } : null,
      acima: alturaAcima > 0 && propria >= 0 ? { faixa: propria, altura: alturaAcima } : null,
    };
  });
}

/**
 * Altura da faixa desde o terreno: a de cima vai até `topo`; as outras até a cota do
 * primeiro pavimento da faixa seguinte. Índice de faixa inexistente devolve 0.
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
  return cotas[faixas[faixaIndex + 1].primeiro] - cotaTerreno;
}
