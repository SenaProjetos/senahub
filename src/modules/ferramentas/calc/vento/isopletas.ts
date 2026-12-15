/**
 * Velocidade básica V0 sugerida num ponto pelas isopletas da Figura 1 da NBR 6123:2023. Puro: sem I/O.
 * É só a sugestão do mapa: o engenheiro confirma ou corrige o valor no estudo.
 */

import { AREA_HACHURADA, ISOPLETAS } from "./isopletas-dados";
import { distanciaAsCurvas, valorEntreCurvas, type Curva, type Ponto } from "./curvas";

/** Isopletas em [latitude, longitude] (também para o desenho na memória). */
export { ISOPLETAS };

/** Espaçamento entre as isopletas (m/s). */
const PASSO = 5;
const V0_MINIMO = 30;
const V0_MAXIMO = 50;

/** Retângulo do mapa: fora dele o ponto não está no Brasil e a sugestão não vale. */
const LAT_MIN = -34;
const LAT_MAX = 6;
const LON_MIN = -74;
const LON_MAX = -34;

/** km por grau (projeção equiretangular local). */
const KM_POR_GRAU_LAT = 110.57;
const KM_POR_GRAU_LON_NO_EQUADOR = 111.32;

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const ehLaco = (c: Curva) => {
  const pts = c.pontos;
  return pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
};

const LACOS = ISOPLETAS.filter(ehLaco);
const ABERTAS = ISOPLETAS.filter((c) => !ehLaco(c));

/** Ponto dentro do polígono (raio cruzando as arestas), em [lat, lon]. */
function dentroDoPoligono([lat, lon]: Ponto, poligono: Ponto[]): boolean {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [latI, lonI] = poligono[i];
    const [latJ, lonJ] = poligono[j];
    if (latI > lat !== latJ > lat && lon < ((lonJ - lonI) * (lat - latI)) / (latJ - latI) + lonI) dentro = !dentro;
  }
  return dentro;
}

/** Laços dentro de outro laço (o interno da estação 12) e os de fora. */
const lacoDentroDe = (interno: Curva, externo: Curva) =>
  interno !== externo && dentroDoPoligono(interno.pontos[0], externo.pontos);
const LACOS_DE_FORA = LACOS.filter((l) => !LACOS.some((outro) => lacoDentroDe(l, outro)));

/** O segmento ab cruza o segmento cd (os dois em [lat, lon]). */
function segmentosCruzam(a: Ponto, b: Ponto, c: Ponto, d: Ponto): boolean {
  const lado = (p: Ponto, q: Ponto, r: Ponto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = lado(c, d, a);
  const d2 = lado(c, d, b);
  const d3 = lado(a, b, c);
  const d4 = lado(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Alguma curva aberta passa entre `a` e `b` (aí os dois estão em faixas diferentes do mapa). */
function abertaEntre(a: Ponto, b: Ponto): boolean {
  return ABERTAS.some((c) => c.pontos.some((q, i) => i > 0 && segmentosCruzam(a, b, c.pontos[i - 1], q)));
}

/** Ponto do laço mais próximo de `p` (pelos vértices, em km). */
function verticeMaisProximo(laco: Curva, pKm: Ponto, cosLat: number): Ponto {
  let melhor = laco.pontos[0];
  let dMelhor = Infinity;
  for (const q of laco.pontos) {
    const [x, y] = paraKm(q, cosLat);
    const d = Math.hypot(x - pKm[0], y - pKm[1]);
    if (d < dMelhor) {
      dMelhor = d;
      melhor = q;
    }
  }
  return melhor;
}

/** [lat, lon] → [x, y] em km, equiretangular com o cosseno da latitude do ponto consultado. */
function paraKm([lat, lon]: Ponto, cosLat: number): Ponto {
  return [lon * KM_POR_GRAU_LON_NO_EQUADOR * cosLat, lat * KM_POR_GRAU_LAT];
}

/**
 * V0 entre as isopletas, num ponto fora da área hachurada. As curvas abertas vão a `valorEntreCurvas`. Os laços
 * fechados marcam um topo local, então são tratados à parte:
 * - dentro do laço mais interno, o valor dele (nada desenhado acima);
 * - dentro de um laço que contém outro, entre os dois, pela distância a cada um;
 * - fora dos laços, o valor das curvas abertas puxado para o do laço mais próximo da mesma faixa (sem curva aberta
 *   entre o ponto e o laço) na proporção das distâncias: vale o do laço sobre o laço, o das abertas sobre uma curva
 *   aberta, e o laço não alcança as faixas vizinhas.
 */
function v0EntreCurvas(p: Ponto): number {
  const cosLat = Math.cos((p[0] * Math.PI) / 180);
  const km = (c: Curva): Curva => ({ valor: c.valor, pontos: c.pontos.map((q) => paraKm(q, cosLat)) });
  const pKm = paraKm(p, cosLat);
  const distancia = (c: Curva) => distanciaAsCurvas(pKm, [km(c)]);

  const contem = LACOS.filter((l) => dentroDoPoligono(p, l.pontos));
  const maisInterno = contem.find((l) => !contem.some((outro) => lacoDentroDe(outro, l)));
  if (maisInterno) {
    const filhos = LACOS.filter((l) => lacoDentroDe(l, maisInterno));
    if (filhos.length === 0) return maisInterno.valor;
    const dFora = distancia(maisInterno);
    const [dFilho, filho] = filhos.map((f) => [distancia(f), f] as const).sort((a, b) => a[0] - b[0])[0];
    return maisInterno.valor + ((filho.valor - maisInterno.valor) * dFora) / (dFora + dFilho);
  }

  const abertasKm = ABERTAS.map(km);
  const vAbertas = valorEntreCurvas(pKm, abertasKm, PASSO)?.valor ?? V0_MINIMO;
  const dAbertas = distanciaAsCurvas(pKm, abertasKm);
  const naMesmaFaixa = LACOS_DE_FORA.filter((l) => !abertaEntre(p, verticeMaisProximo(l, pKm, cosLat)));
  if (dAbertas === 0 || naMesmaFaixa.length === 0) return vAbertas;
  const [dLaco, laco] = naMesmaFaixa.map((l) => [distancia(l), l] as const).sort((a, b) => a[0] - b[0])[0];
  return (laco.valor * dAbertas + vAbertas * dLaco) / (dAbertas + dLaco);
}

/**
 * V0 no ponto (m/s) e o mesmo valor arredondado a 1 m/s. Área hachurada = 30; entre isopletas, interpolação pela
 * distância em km local (equiretangular); além da isopleta de 30 ou da de 50, o valor dela.
 * `foraDoBrasil` quando o ponto sai do retângulo lat [−34, 6], lon [−74, −34]: aí o valor é o do ponto mais próximo
 * dentro do retângulo e a tela não deve sugeri-lo. Coordenada não finita → NaN e `foraDoBrasil`.
 */
export function v0NoPonto(lat: number, lon: number): { v0: number; arredondado: number; foraDoBrasil: boolean } {
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return { v0: NaN, arredondado: NaN, foraDoBrasil: true };

  const foraDoBrasil = lat < LAT_MIN || lat > LAT_MAX || lon < LON_MIN || lon > LON_MAX;
  const p: Ponto = [limitar(lat, LAT_MIN, LAT_MAX), limitar(lon, LON_MIN, LON_MAX)];
  const v0 = dentroDoPoligono(p, AREA_HACHURADA) ? V0_MINIMO : limitar(v0EntreCurvas(p), V0_MINIMO, V0_MAXIMO);
  return { v0, arredondado: Math.round(v0), foraDoBrasil };
}
