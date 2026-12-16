/**
 * Velocidade básica V0 sugerida num ponto pelas isopletas da Figura 1 da NBR 6123:2023. Puro: sem I/O.
 * É só a sugestão do mapa: o engenheiro confirma ou corrige o valor no estudo.
 */

import { AREA_HACHURADA, ISOPLETAS } from "./isopletas-dados";
import { maisProximoNasCurvas, type Curva, type Ponto } from "./curvas";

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
export function dentroDoPoligono([lat, lon]: Ponto, poligono: Ponto[]): boolean {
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

/** [lat, lon] → [x, y] em km, equiretangular com o cosseno da latitude do ponto consultado. */
function paraKm([lat, lon]: Ponto, cosLat: number): Ponto {
  return [lon * KM_POR_GRAU_LON_NO_EQUADOR * cosLat, lat * KM_POR_GRAU_LAT];
}

/**
 * O segmento ab atravessa o trecho cd da curva: a e b em lados opostos de cd, e c e d em lados opostos de ab. Um
 * vértice exatamente sobre a reta de ab conta como do lado positivo (meio-aberto): a reta que passa por um vértice
 * conta uma travessia, nem zero nem duas, e a que só encosta num bico da curva conta duas.
 */
function segmentosCruzam(a: Ponto, b: Ponto, c: Ponto, d: Ponto): boolean {
  const lado = (p: Ponto, q: Ponto, r: Ponto) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return lado(c, d, a) * lado(c, d, b) < 0 && lado(a, b, c) >= 0 !== lado(a, b, d) >= 0;
}

/**
 * Alguma curva aberta separa `p` de `q`, sendo `q` um ponto sobre uma curva: aí `q` está noutra faixa do mapa.
 * Separa = o segmento atravessa a curva um número ímpar de vezes. Pela paridade, a reta que passa rente a um bico da
 * curva (entra e sai) não troca o resultado de um lado para o outro do bico, o que faria um salto no V0.
 * O segmento para um pouco antes de `q`, para não contar a própria curva em que `q` está.
 */
function abertaEntre(p: Ponto, q: Ponto, abertas: Curva[]): boolean {
  const fim: Ponto = [p[0] + (q[0] - p[0]) * (1 - 1e-7), p[1] + (q[1] - p[1]) * (1 - 1e-7)];
  return abertas.some(
    (c) => c.pontos.filter((r, i) => i > 0 && segmentosCruzam(p, fim, c.pontos[i - 1], r)).length % 2 === 1,
  );
}

/**
 * V0 pelas curvas abertas, com o vizinho decidido pela faixa. c* = nível da curva mais próxima; o vizinho é o nível
 * c* ± passo cuja curva mais próxima se alcança em linha reta sem atravessar outra curva aberta (o mais perto, se os
 * dois). Assim o interior do gancho da isopleta de 45 (RS/SC), aberto para a de 40, fica entre 40 e 45 — a regra só
 * de distância (`valorEntreCurvas`) achava ali o 50 do outro lado da perna do gancho. Sem vizinho alcançável (além da
 * 30 ou da 50, ou entre duas curvas do mesmo nível), devolve c*.
 */
function v0PelasAbertas(pKm: Ponto, abertasKm: Curva[]): { valor: number; d: number } {
  const porNivel = new Map<number, Curva[]>();
  for (const c of abertasKm) porNivel.set(c.valor, [...(porNivel.get(c.valor) ?? []), c]);
  const maisProximo = new Map<number, { d: number; q: Ponto }>();
  for (const [nivel, lista] of porNivel) maisProximo.set(nivel, maisProximoNasCurvas(pKm, lista));

  let cEstrela = V0_MINIMO;
  let dEstrela = Infinity;
  for (const [nivel, { d }] of maisProximo) {
    if (d < dEstrela) {
      cEstrela = nivel;
      dEstrela = d;
    }
  }
  if (dEstrela === 0) return { valor: cEstrela, d: 0 };

  let dVizinho = Infinity;
  let vizinho = cEstrela;
  for (const nivel of [cEstrela - PASSO, cEstrela + PASSO]) {
    const r = maisProximo.get(nivel);
    if (r && r.d < dVizinho && !abertaEntre(pKm, r.q, abertasKm)) {
      vizinho = nivel;
      dVizinho = r.d;
    }
  }
  if (vizinho === cEstrela) return { valor: cEstrela, d: dEstrela };
  return { valor: cEstrela + ((vizinho - cEstrela) * dEstrela) / (dEstrela + dVizinho), d: dEstrela };
}

/**
 * V0 entre as isopletas, num ponto fora da área hachurada. Curvas abertas por `v0PelasAbertas`. Os laços fechados
 * marcam um topo local, então são tratados à parte:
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
  const maisPerto = (c: Curva) => maisProximoNasCurvas(pKm, [km(c)]);

  const contem = LACOS.filter((l) => dentroDoPoligono(p, l.pontos));
  const maisInterno = contem.find((l) => !contem.some((outro) => lacoDentroDe(outro, l)));
  if (maisInterno) {
    const filhos = LACOS.filter((l) => lacoDentroDe(l, maisInterno));
    if (filhos.length === 0) return maisInterno.valor;
    const dFora = maisPerto(maisInterno).d;
    const [dFilho, filho] = filhos.map((f) => [maisPerto(f).d, f] as const).sort((a, b) => a[0] - b[0])[0];
    return maisInterno.valor + ((filho.valor - maisInterno.valor) * dFora) / (dFora + dFilho);
  }

  const abertasKm = ABERTAS.map(km);
  const { valor: vAbertas, d: dAbertas } = v0PelasAbertas(pKm, abertasKm);
  if (dAbertas === 0) return vAbertas;
  const lacos = LACOS_DE_FORA.map((l) => ({ laco: l, ...maisPerto(l) }))
    .filter((l) => !abertaEntre(pKm, l.q, abertasKm))
    .sort((a, b) => a.d - b.d);
  if (lacos.length === 0) return vAbertas;
  const { laco, d: dLaco } = lacos[0];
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
