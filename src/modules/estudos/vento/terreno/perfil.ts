/**
 * Perfil do terreno numa direção do vento e a SUGESTÃO do S1 (NBR 6123:2023, 5.2) — o engenheiro vê o perfil desenhado
 * e confirma. Puro: roda no servidor (perfis do ANADEM), nos testes e pode chegar ao editor do estudo no navegador.
 *
 * O perfil é amostrado de −3000 m (barlavento, de onde o vento vem) a +1000 m (sotavento) a cada 30 m e suavizado por
 * média móvel de 90 m (`montarPerfil`); é esse perfil suavizado que o estudo guarda e desenha, e `classificarPerfil`
 * não suaviza de novo.
 */

import type { ParametrosS1 } from "@/modules/ferramentas/calc/vento/s1";

/**
 * Uma amostra: distância ao prédio (m; negativa a barlavento, positiva a sotavento) e cota do terreno (m). É também o
 * tipo que o desenho do perfil recebe (`svgPerfil`, `memoria/diagramas/vento-perfil.ts`).
 */
export type AmostraPerfil = { distancia: number; cota: number };

/** Valor de "sem dado" do ANADEM. */
export const SEM_DADO = -9999;
const semDado = (c: number) => !Number.isFinite(c) || c <= SEM_DADO;

const INICIO = -3000;
const FIM = 1000;
const PASSO = 30;
/** Média móvel de 90 m: cada amostra é a média das que ficam a até 45 m dela (três, no passo de 30 m). */
const MEIA_JANELA = 45;

/** Distâncias amostradas (m): −3000, −2970, …, 0, …, 990. */
export const DISTANCIAS_PERFIL: readonly number[] = Array.from(
  { length: Math.floor((FIM - INICIO) / PASSO) + 1 },
  (_, i) => INICIO + i * PASSO,
);

/** Base procurada a barlavento até esta distância (m). */
const ALCANCE_BASE = 2000;
/** Abaixo deste desnível (m) o terreno é plano. */
const DESNIVEL_MINIMO = 10;
/** Até 3° o S1 é 1,0 (5.2). */
const THETA_PLANO = 3;
/** Tolerância (m) para a crista: primeiro ponto a até 0,5 m da maior cota. */
const TOLERANCIA_CRISTA = 0.5;
/** Vale: prédio mais de 20 m abaixo dos dois lados, olhando até 500 m. */
const VALE_DESNIVEL = 20;
const VALE_ALCANCE = 500;

const ordenar = (perfil: readonly AmostraPerfil[]) => [...perfil].sort((a, b) => a.distancia - b.distancia);

/** Média móvel de 90 m centrada em cada amostra (nas pontas, a média das amostras que existem). */
export function suavizarPerfil(perfil: readonly AmostraPerfil[]): AmostraPerfil[] {
  const p = ordenar(perfil);
  return p.map((a) => {
    let soma = 0;
    let n = 0;
    for (const b of p) {
      if (Math.abs(b.distancia - a.distancia) <= MEIA_JANELA + 1e-9) {
        soma += b.cota;
        n += 1;
      }
    }
    return { distancia: a.distancia, cota: soma / n };
  });
}

/**
 * Monta o perfil suavizado a partir das cotas lidas nas distâncias de amostragem. Uma amostra sem dado (−9999 ou NaN)
 * invalida o perfil inteiro: um buraco viraria um morro ou um vale que não existem.
 */
export function montarPerfil(
  cotas: readonly number[],
  distancias: readonly number[] = DISTANCIAS_PERFIL,
): { ok: true; perfil: AmostraPerfil[] } | { ok: false } {
  if (cotas.length !== distancias.length) {
    throw new RangeError(`Perfil com ${cotas.length} cotas para ${distancias.length} distâncias.`);
  }
  if (cotas.some(semDado)) return { ok: false };
  return { ok: true, perfil: suavizarPerfil(distancias.map((distancia, i) => ({ distancia, cota: cotas[i] }))) };
}

/** Aviso da direção cujo perfil tinha trecho sem dado (o ANADEM marca o mar como −9999). */
export const AVISO_MAR = "trecho sem dado tratado como mar (cota 0 m)";

/**
 * Perfil do terreno de uma direção a partir das cotas BRUTAS lidas: o ANADEM marca o mar como −9999, então a amostra
 * sem dado vira cota 0 m (nível do mar) e a direção leva o aviso `AVISO_MAR`. Só vale com o próprio prédio em terra:
 * sem dado na distância 0 (cota bruta, antes da média) → `ok: false`.
 */
export function montarPerfilDoTerreno(
  cotasBrutas: readonly number[],
  distancias: readonly number[] = DISTANCIAS_PERFIL,
): { ok: true; perfil: AmostraPerfil[]; aviso: string | null } | { ok: false } {
  const i0 = distancias.indexOf(0);
  if (i0 < 0) throw new RangeError("Distâncias sem a amostra do prédio (0).");
  if (cotasBrutas.length !== distancias.length) {
    throw new RangeError(`Perfil com ${cotasBrutas.length} cotas para ${distancias.length} distâncias.`);
  }
  if (semDado(cotasBrutas[i0])) return { ok: false };
  const temMar = cotasBrutas.some(semDado);
  const r = montarPerfil(
    cotasBrutas.map((c) => (semDado(c) ? 0 : c)),
    distancias,
  );
  if (!r.ok) return { ok: false };
  return { ok: true, perfil: r.perfil, aviso: temMar ? AVISO_MAR : null };
}

const fmt = (n: number, casas = 1) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const graus = (r: number) => (r * 180) / Math.PI;

/** Primeira distância (interpolada) em que o perfil, subindo de `ini`, alcança `nivel`. */
function cruzamento(p: readonly AmostraPerfil[], ini: number, fim: number, nivel: number): number {
  for (let j = ini; j < fim; j++) {
    const a = p[j];
    const b = p[j + 1];
    if (a.cota < nivel && b.cota >= nivel) {
      return a.distancia + ((nivel - a.cota) / (b.cota - a.cota)) * (b.distancia - a.distancia);
    }
  }
  return p[fim].distancia;
}

/** Primeira distância (interpolada) em que o perfil, descendo de `ini`, chega a `nivel`. */
function descida(p: readonly AmostraPerfil[], ini: number, fim: number, nivel: number): number {
  for (let j = ini; j < fim; j++) {
    const a = p[j];
    const b = p[j + 1];
    if (a.cota > nivel && b.cota <= nivel) {
      return a.distancia + ((a.cota - nivel) / (a.cota - b.cota)) * (b.distancia - a.distancia);
    }
  }
  return p[fim].distancia;
}

/**
 * Até quanto (m por unidade de soma das inclinações) a média de 90 m sobre amostras de 30 m baixa um pico em quina:
 * com o pico entre duas amostras, 25·s de cada lado — metade disso por encosta.
 */
const PERDA_DA_MEDIA = 12.5;

/**
 * Morro: a média de 90 m achata o pico, e o dt medido fica abaixo da altura real (o d da norma). Quando o terreno desce
 * depois do topo pelo menos metade do desnível, o topo é refeito pelo encontro das duas encostas — cada uma pela reta da
 * sua metade central —, sem passar do que a média pode ter tirado. Devolve o dt e a posição de B refeitos, ou `null`.
 */
function picoRefeito(
  p: readonly AmostraPerfil[],
  iTopo: number,
  base: number,
  desnivel: number,
  x50: number,
  meio: number,
): { dt: number; xB: number } | null {
  let iPe = iTopo;
  while (iPe + 1 < p.length && p[iPe + 1].cota < p[iPe].cota) iPe += 1;
  const topo = p[iTopo].cota;
  const pe = p[iPe].cota;
  const queda = topo - pe;
  if (!(meio > 0) || queda < desnivel / 2) return null;
  const xd75 = descida(p, iTopo, iPe, pe + 0.75 * queda);
  const xd50 = descida(p, iTopo, iPe, pe + 0.5 * queda);
  const xd25 = descida(p, iTopo, iPe, pe + 0.25 * queda);
  const meioSotavento = xd25 - xd75;
  if (!(meioSotavento > 0)) return null;
  const s1 = (0.5 * desnivel) / meio;
  const s2 = (0.5 * queda) / meioSotavento;
  // Barlavento: y = base + desnivel/2 + s1·(x − x50); sotavento: y = pe + queda/2 − s2·(x − xd50).
  const x = (pe + 0.5 * queda - base - 0.5 * desnivel + s1 * x50 + s2 * xd50) / (s1 + s2);
  const altura = 0.5 * desnivel + s1 * (x - x50);
  if (!(altura > desnivel)) return null;
  const dt = Math.min(altura, desnivel + PERDA_DA_MEDIA * (s1 + s2));
  return { dt, xB: x50 + (dt - 0.5 * desnivel) / s1 };
}

function maiorCota(p: readonly AmostraPerfil[], filtro: (d: number) => boolean): number | null {
  const cotas = p.filter((a) => filtro(a.distancia)).map((a) => a.cota);
  return cotas.length > 0 ? Math.max(...cotas) : null;
}

/**
 * Sugestão de S1 para o perfil (prédio em 0): plano, talude ou morro, com dt, θ e a posição do prédio.
 *
 * 1. Base = a menor cota a barlavento até −2000 m (a mais próxima do prédio, se repetir).
 * 2. Topo = a maior cota da base até o prédio e, se o terreno continua subindo depois dele (prédio na encosta a
 *    barlavento), até o primeiro máximo a sotavento. dt = topo − base, a diferença de nível da norma (5.2); dt < 10 m →
 *    plano. Crista = primeiro ponto, vindo da base, a até 0,5 m do topo.
 * 3. A encosta é lida pela sua metade central (onde passa por 25% e 75% de dt): a inclinação dessa metade dá o
 *    comprimento A–B, centrado onde ela passa por 50%, sem passar da base nem da crista. Assim a amostragem de 30 m e a
 *    média de 90 m, que arredondam o pé e o topo, não alongam a encosta nem baixam θ. θ = atan(dt / AB); θ ≤ 3° →
 *    plano. O prédio fica antes de B (`distanciaDeB` < 0, na encosta), em B ou depois. Num pico em quina (o terreno
 *    desce ao menos dt/2 depois do topo) a média baixa o topo: dt e B são refeitos pelo encontro das duas encostas
 *    (`picoRefeito`), sem mudar θ.
 * 4. O terreno cai mais de dt/2 depois da crista, até 4·dt dela ou do prédio (o que vier depois) → morro; senão
 *    talude. A sotavento do morro o motor mantém o S1 de B, a favor da segurança.
 * 5. Prédio no fundo (mais de 20 m abaixo dos dois lados, até 500 m) → plano, com a sugestão de conferir vale profundo
 *    (o vale só é escolhido à mão).
 */
export function classificarPerfil(perfil: readonly AmostraPerfil[]): { params: ParametrosS1; descricao: string } {
  const p = ordenar(perfil);
  const i0 = p.findIndex((a) => a.distancia === 0);
  if (i0 < 0) throw new RangeError("Perfil sem a amostra do prédio (distância 0).");
  const cotaPredio = p[i0].cota;
  const plano = (descricao: string) => ({ params: { tipo: "plano" } as const, descricao });

  const acimaBar = maiorCota(p, (d) => d < 0 && d >= -VALE_ALCANCE);
  const acimaSot = maiorCota(p, (d) => d > 0 && d <= VALE_ALCANCE);
  if (
    acimaBar !== null &&
    acimaSot !== null &&
    acimaBar - cotaPredio > VALE_DESNIVEL &&
    acimaSot - cotaPredio > VALE_DESNIVEL
  ) {
    return plano(
      `Prédio no fundo: o terreno sobe mais de ${VALE_DESNIVEL} m dos dois lados em ${VALE_ALCANCE} m. ` +
        "Conferir se é vale profundo (S1 = 0,9, escolha manual); sugestão: terreno plano.",
    );
  }

  let iBase = -1;
  for (let j = 0; j < i0; j++) {
    if (p[j].distancia < -ALCANCE_BASE) continue;
    if (iBase < 0 || p[j].cota <= p[iBase].cota) iBase = j;
  }
  if (iBase < 0) return plano("Terreno plano: perfil sem amostras a barlavento.");
  const base = p[iBase].cota;

  // Prédio na encosta a barlavento: o topo está adiante, enquanto o terreno sobe.
  let iFim = i0;
  while (iFim + 1 < p.length && p[iFim + 1].cota > p[iFim].cota) iFim += 1;
  let topo = -Infinity;
  for (let j = iBase; j <= iFim; j++) topo = Math.max(topo, p[j].cota);
  const desnivel = topo - base;
  if (desnivel < DESNIVEL_MINIMO) {
    return plano(
      `Terreno plano: desnível de ${fmt(Math.max(0, desnivel))} m da base a barlavento (até ${ALCANCE_BASE} m) ao topo, ` +
        `menos de ${DESNIVEL_MINIMO} m.`,
    );
  }
  let iCrista = iFim;
  for (let j = iBase; j <= iFim; j++) {
    if (p[j].cota >= topo - TOLERANCIA_CRISTA) {
      iCrista = j;
      break;
    }
  }
  const x25 = cruzamento(p, iBase, iCrista, base + 0.25 * desnivel);
  const x50 = cruzamento(p, iBase, iCrista, base + 0.5 * desnivel);
  const x75 = cruzamento(p, iBase, iCrista, base + 0.75 * desnivel);
  const meio = x75 - x25;
  let xA = Math.max(x50 - meio, p[iBase].distancia);
  let xB = Math.min(x50 + meio, p[iCrista].distancia);
  if (!(xB > xA)) {
    xA = p[iBase].distancia;
    xB = p[iCrista].distancia;
  }
  let dt = desnivel;
  let iTopo = iBase;
  for (let j = iBase; j <= iFim; j++) if (p[j].cota > p[iTopo].cota) iTopo = j;
  const pico = picoRefeito(p, iTopo, base, desnivel, x50, meio);
  if (pico && pico.xB > xA) {
    dt = pico.dt;
    xB = pico.xB;
  }
  const distanciaAB = xB - xA;
  const thetaGraus = graus(Math.atan(dt / distanciaAB));
  if (thetaGraus <= THETA_PLANO) {
    return plano(
      `Terreno plano: encosta de ${fmt(dt)} m com inclinação de ${fmt(thetaGraus)}° (θ ≤ ${THETA_PLANO}°).`,
    );
  }

  const xCrista = p[iCrista].distancia;
  const fimQueda = Math.max(xCrista, 0) + 4 * dt;
  const morro = p.some((a) => a.distancia > xCrista && a.distancia <= fimQueda && a.cota < topo - desnivel / 2);
  const distanciaDeB = 0 - xB;
  const params: ParametrosS1 = { tipo: morro ? "morro" : "talude", dt, thetaGraus, distanciaAB, distanciaDeB };
  const posicao =
    Math.abs(distanciaDeB) < 1
      ? "prédio no topo (B)"
      : distanciaDeB < 0
        ? `prédio na encosta, a ${fmt(-distanciaDeB, 0)} m a barlavento do topo (B)`
        : `prédio a ${fmt(distanciaDeB, 0)} m a sotavento do topo (B)`;
  const descricao = morro
    ? `Morro: dt = ${fmt(dt)} m, θ = ${fmt(thetaGraus)}°, de A a B ${fmt(distanciaAB, 0)} m; ${posicao}; ` +
      `o terreno cai mais de dt/2 depois do topo.`
    : `Talude: dt = ${fmt(dt)} m, θ = ${fmt(thetaGraus)}°, de A a B ${fmt(distanciaAB, 0)} m; ${posicao}.`;
  return { params, descricao };
}
