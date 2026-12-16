/**
 * Leitura de ábacos de curvas de nível (Ca das Figuras 4 e 5, isopletas de V0). Puro: sem I/O.
 * As coordenadas são as do ábaco já linearizado (no Ca, log10 dos dois eixos).
 */

export type Ponto = [number, number];

/** Uma polilinha de nível; um mesmo `valor` pode ter várias curvas. */
export type Curva = { valor: number; pontos: Ponto[] };

type MaisProximo = { d: number; q: Ponto };

function noSegmento(p: Ponto, a: Ponto, b: Ponto): MaisProximo {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const comprimento2 = dx * dx + dy * dy;
  let t = comprimento2 === 0 ? 0 : ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / comprimento2;
  t = Math.min(1, Math.max(0, t));
  const q: Ponto = [a[0] + t * dx, a[1] + t * dy];
  return { d: Math.hypot(p[0] - q[0], p[1] - q[1]), q };
}

/** Ponto mais próximo de `p` entre todas as polilinhas de um nível. */
function noNivel(p: Ponto, curvas: Curva[]): MaisProximo {
  let melhor: MaisProximo = { d: Infinity, q: p };
  for (const curva of curvas) {
    const pts = curva.pontos;
    if (pts.length === 1) {
      const d = Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]);
      if (d < melhor.d) melhor = { d, q: pts[0] };
    }
    for (let i = 1; i < pts.length; i++) {
      const r = noSegmento(p, pts[i - 1], pts[i]);
      if (r.d < melhor.d) melhor = r;
    }
  }
  return melhor;
}

/** Ponto das polilinhas dadas mais próximo de `p` e a distância até ele (d = Infinity se não houver nenhuma). */
export function maisProximoNasCurvas(p: Ponto, curvas: Curva[]): { d: number; q: Ponto } {
  return noNivel(p, curvas);
}

/**
 * Valor no ponto `p` interpolado entre curvas de nível espaçadas de `passo`.
 * c* = nível mais próximo; vizinho = nível c* ± passo do lado em que `p` está (afastar-se de c* na
 * direção de `p` aproxima do vizinho); valor = c* + (vizinho − c*)·d(c*)/(d(c*) + d(vizinho)).
 * Sem vizinho desse lado (nível extremo) devolve c*. Quem chama decide o que fazer fora do domínio.
 */
export function valorEntreCurvas(
  p: Ponto,
  curvas: Curva[],
  passo: number,
): { valor: number; curvaMaisProxima: number; vizinha: number } | null {
  if (curvas.length === 0) return null;

  const porNivel = new Map<number, Curva[]>();
  for (const curva of curvas) {
    const lista = porNivel.get(curva.valor);
    if (lista) lista.push(curva);
    else porNivel.set(curva.valor, [curva]);
  }

  const distancias = new Map<number, MaisProximo>();
  for (const [nivel, lista] of porNivel) distancias.set(nivel, noNivel(p, lista));

  let cEstrela = NaN;
  let maisProximo: MaisProximo = { d: Infinity, q: p };
  for (const [nivel, r] of distancias) {
    if (r.d < maisProximo.d) {
      cEstrela = nivel;
      maisProximo = r;
    }
  }
  if (Number.isNaN(cEstrela)) return null;
  if (maisProximo.d === 0) return { valor: cEstrela, curvaMaisProxima: cEstrela, vizinha: cEstrela };

  const tolerancia = Math.abs(passo) / 1000;
  let vizinha = cEstrela;
  let dVizinha = Infinity;
  for (const [nivel, lista] of porNivel) {
    const alvoAcima = Math.abs(nivel - (cEstrela + passo)) <= tolerancia;
    const alvoAbaixo = Math.abs(nivel - (cEstrela - passo)) <= tolerancia;
    if (!alvoAcima && !alvoAbaixo) continue;
    const dp = distancias.get(nivel)!.d;
    // `p` está entre c* e este nível só se ficou mais perto dele que o pé em c*
    const entre = dp < noNivel(maisProximo.q, lista).d;
    if (entre && dp < dVizinha) {
      vizinha = nivel;
      dVizinha = dp;
    }
  }
  if (vizinha === cEstrela) return { valor: cEstrela, curvaMaisProxima: cEstrela, vizinha: cEstrela };

  const valor = cEstrela + ((vizinha - cEstrela) * maisProximo.d) / (maisProximo.d + dVizinha);
  return { valor, curvaMaisProxima: cEstrela, vizinha };
}
