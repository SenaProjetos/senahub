/**
 * Perfil do terreno numa direção do vento e a SUGESTÃO do S1 (NBR 6123:2023, 5.2) — o engenheiro vê o perfil desenhado
 * e confirma. Puro: roda no servidor (perfis do ANADEM), nos testes e pode chegar ao editor do estudo no navegador.
 *
 * O perfil é amostrado de −3000 m (barlavento, de onde o vento vem) a +1000 m (sotavento) a cada 30 m; o estudo guarda e
 * desenha as cotas lidas (`montarPerfil`). `classificarPerfil` lê a forma da encosta na média móvel de 90 m
 * (`suavizarPerfil`) e as cotas do topo e da base nas amostras lidas: a média baixa um pico em quina e encurta uma face
 * íngreme.
 */

import {
  FRASE_ENVOLTORIA,
  type ParametrosS1,
  type ParametrosS1Feicao,
  s1NoPonto,
} from "@/modules/ferramentas/calc/vento/s1";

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
/** Tolerância (m) do topo refeito diante da maior cota lida antes dele. */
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
 * Monta o perfil (as cotas lidas, sem média) nas distâncias de amostragem. Uma amostra sem dado (−9999 ou NaN)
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
  return { ok: true, perfil: distancias.map((distancia, i) => ({ distancia, cota: cotas[i] })) };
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

/** Inclinação de 3° (m por m): abaixo dela a encosta acabou (5.2: θ ≤ 3° é plano). */
const RAMPA_3_GRAUS = Math.tan((THETA_PLANO * Math.PI) / 180);
/** Trecho (m) em que a encosta é conferida: em 90 m, 3° são ≈ 4,7 m. */
const TRECHO_ENCOSTA = 90;
/** Encosta mais curta que isto (m de A a B, até três amostras de 30 m) leva `AVISO_ENCOSTA_CURTA`. */
const ENCOSTA_CURTA = 100;
/** Frase da descrição da encosta curta: θ e B saem de duas ou três amostras. */
export const AVISO_ENCOSTA_CURTA =
  "Encosta curta para a resolução de 30 m do terreno: confira θ e B no perfil";
/** Folga (m) para dizer que a amostra saiu da reta da encosta a barlavento. */
const FOLGA_RETA = 1;

/** Sobe de `j` para `k` (j < k) mais que 3°? */
const subida3 = (p: readonly AmostraPerfil[], j: number, k: number) =>
  p[k].cota - p[j].cota >= RAMPA_3_GRAUS * (p[k].distancia - p[j].distancia);

/**
 * Último índice da subida que começa em `i`, indo a sotavento: anda enquanto o terreno sobe mais que 3° nos 90 m
 * seguintes ou na amostra seguinte. Um platô que ainda sobe de leve (até 3°) não é encosta e fica de fora.
 */
function fimDaSubida(p: readonly AmostraPerfil[], i: number): number {
  while (i + 1 < p.length) {
    let k = i + 1;
    while (k + 1 < p.length && p[k + 1].distancia - p[i].distancia <= TRECHO_ENCOSTA + 1e-9) k += 1;
    if (subida3(p, i, k) || subida3(p, i, i + 1)) i += 1;
    else break;
  }
  return i;
}

/**
 * O que `FRACAO_PATAMAR` mede: a queda da inclinação de um trecho de 30 m em relação à vizinha (a corda do degrau já
 * descido, em `peCurto`; a subida que volta a barlavento, em `patamarAntes`). Abaixo desta fração o trecho é CANDIDATO a
 * patamar: um patamar de 30–60 m pode não ter um trecho de 30 m inteiro nele e só baixar a inclinação de um trecho à
 * metade. A queda sozinha não prova patamar (numa encosta côncava a inclinação também cai a barlavento): quem decide é
 * `patamarAntes`.
 */
const FRACAO_PATAMAR = 0.65;
/**
 * Comprimento mínimo (m) do trecho abaixo de 3° estimado entre o degrau e a subida a barlavento (`patamarAntes`). A conta
 * é um limite inferior (supõe o resto na inclinação mais suave dos dois lados), por isso fica abaixo do passo de 30 m:
 * um terraço de 35 m entre amostras sai com ~13 m.
 */
const PATAMAR_MINIMO = 10;

/**
 * Pé da subida pela amostra vizinha só (janela de 30 m), no perfil LIDO: a partir de `i`, atravessa o topo (até três
 * amostras que não sobem mais que 3°) e desce a barlavento enquanto cada trecho de 30 m sobe mais que 3° e mais que
 * `FRACAO_PATAMAR` da inclinação do que já desceu, até `iMin`. Para no primeiro patamar: a leitura de 90 m
 * (`peDaSubida`) o atravessa quando é mais curto que ~100 m. No patamar visto só pela inclinação, o pé fica na amostra
 * a sotavento dele (a base, a menor cota em volta do pé, `lerFeicao`, alcança a do patamar). Sem subida, devolve `i`.
 */
function peCurto(r: readonly AmostraPerfil[], i: number, iMin: number): number {
  let k = i;
  for (let pulos = 0; pulos < 3 && k - 1 >= iMin && !subida3(r, k - 1, k); pulos++) k -= 1;
  if (!(k - 1 >= iMin && subida3(r, k - 1, k))) return i;
  const topo = k;
  const inclinacao = (j: number, l: number) => (r[l].cota - r[j].cota) / (r[l].distancia - r[j].distancia);
  while (k - 1 >= iMin && subida3(r, k - 1, k)) {
    if (k < topo && inclinacao(k - 1, k) < FRACAO_PATAMAR * inclinacao(k, topo)) break;
    k -= 1;
  }
  return k;
}

/**
 * Há um PATAMAR de verdade (trecho abaixo de 3°) a barlavento do pé `iPe` do degrau (topo `topo`), antes de `iFim` (o
 * pé da leitura de 90 m)?
 * 1. A inclinação, trecho a trecho de 30 m, cai e depois VOLTA a subir mais que 3° e mais que 1/`FRACAO_PATAMAR` do
 *    mínimo (a encosta de trás). Numa encosta côncava ela só cai a barlavento: isso não é degrau (`null`).
 * 2. Algum trecho de 30 m entre o degrau e a subida está abaixo de 3°: o patamar foi VISTO (`"visto"`).
 * 3. Nenhum abaixo de 3°: o patamar pode ter caído entre as amostras só até 60 m entre o degrau e a subida (mais que
 *    isso é um ombro da encosta, mais suave mas ainda inclinado). Aí ele é INFERIDO (`"inferido"`) se o trecho plano
 *    estimado pela queda de cota (o que a inclinação mais suave dos dois lados não explica) tem ao menos
 *    `PATAMAR_MINIMO` m. Senão a queda e a volta existem, mas o patamar não se confirma (`"duvida"`).
 */
function patamarAntes(
  r: readonly AmostraPerfil[],
  iPe: number,
  iFim: number,
  topo: number,
): "visto" | "inferido" | "duvida" | null {
  const inclinacao = (j: number, l: number) => (r[l].cota - r[j].cota) / (r[l].distancia - r[j].distancia);
  // Inclinação do degrau: o maior trecho de 30 m dele (a corda inteira inclui o topo e o pé, mais suaves).
  let degrau = RAMPA_3_GRAUS;
  for (let j = iPe; j < topo; j++) degrau = Math.max(degrau, inclinacao(j, j + 1));
  let minimo = Infinity;
  for (let w = iPe; w - 1 >= iFim; w--) {
    const g = inclinacao(w - 1, w);
    if (g < minimo) {
      minimo = g;
      continue;
    }
    if (g < RAMPA_3_GRAUS || FRACAO_PATAMAR * g < minimo) continue;
    // Volta a subir: a encosta de trás começa em w. A inclinação dela é a maior das duas amostras seguintes.
    if (minimo < RAMPA_3_GRAUS) return "visto";
    const largura = r[iPe].distancia - r[w].distancia;
    if (largura > 2 * PASSO + 1e-9) return "duvida";
    const tras = w - 2 >= iFim ? Math.max(g, inclinacao(w - 2, w - 1)) : g;
    const queda = r[iPe].cota - r[w].cota;
    const plano = largura - Math.max(0, queda) / Math.min(degrau, tras);
    return plano >= PATAMAR_MINIMO - 1e-9 ? "inferido" : "duvida";
  }
  return null;
}

/** Pé da subida que termina em `i`, indo a barlavento até `iMin`: o mesmo critério de 3° em 90 m. */
function peDaSubida(p: readonly AmostraPerfil[], i: number, iMin: number): number {
  while (i - 1 >= iMin) {
    let k = i - 1;
    while (k - 1 >= iMin && p[i].distancia - p[k - 1].distancia <= TRECHO_ENCOSTA + 1e-9) k -= 1;
    if (subida3(p, k, i) || subida3(p, i - 1, i)) i -= 1;
    else break;
  }
  return i;
}

/**
 * Crista da encosta que fica a barlavento de `i` (ou nela): anda a barlavento atravessando o trecho que não sobe mais
 * que 3° (o platô, mesmo em leve subida, ou a outra encosta de um morro) até a primeira amostra que fecha uma subida de
 * mais de 3° — o mesmo critério de `fimDaSubida`/`peDaSubida` —, e devolve a maior cota entre o começo desse trecho de
 * 90 m e o fim da subida (a amostra que fecha a subida pode já estar descendo a outra face), sem passar de `iMax` (na
 * busca de outra encosta a barlavento, o pé da anterior: senão a subida emendaria com a dela). Sem encosta até `iMin`,
 * devolve `iMin`.
 */
function cristaAntes(p: readonly AmostraPerfil[], i: number, iMin: number, iMax = p.length - 1): number {
  let j = i;
  while (j > iMin) {
    let k = j - 1;
    while (k - 1 >= iMin && p[j].distancia - p[k - 1].distancia <= TRECHO_ENCOSTA + 1e-9) k -= 1;
    if (subida3(p, k, j) || subida3(p, j - 1, j)) return indiceDoMaximo(p, k, Math.min(fimDaSubida(p, j), iMax));
    j -= 1;
  }
  return iMin;
}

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

function maiorCota(p: readonly AmostraPerfil[], filtro: (d: number) => boolean): number | null {
  const cotas = p.filter((a) => filtro(a.distancia)).map((a) => a.cota);
  return cotas.length > 0 ? Math.max(...cotas) : null;
}

/** Índice da maior cota de `p` entre `ini` e `fim` (o primeiro, se repetir). */
function indiceDoMaximo(p: readonly AmostraPerfil[], ini: number, fim: number): number {
  let m = ini;
  for (let j = ini + 1; j <= fim; j++) if (p[j].cota > p[m].cota) m = j;
  return m;
}

/**
 * Topo da encosta (cota e posição de B) a partir das amostras BRUTAS, sem a média: ela baixa um pico em quina e encurta
 * uma face íngreme a sotavento. A encosta a barlavento é a reta `w` (da sua metade central); o topo fica onde o terreno
 * sai dela.
 *
 * - Se as duas cordas depois da saída têm a mesma inclinação (platô, platô em leve subida, a outra encosta de um morro), o
 *   topo é o encontro da reta da encosta com a reta delas: exato.
 * - Senão (face íngreme que chega ao pé entre duas amostras, topo arredondado), o topo fica entre a última amostra na reta
 *   e a primeira fora dela: a cota é a maior possível (a da reta na primeira amostra fora, ou a maior cota lida) e B, o
 *   ponto desse intervalo mais perto do prédio — os dois a favor da segurança. θ fica o da reta (`thetaPelaReta`).
 */
function topoPelasAmostras(
  r: readonly AmostraPerfil[],
  w: { cota: (x: number) => number; distancia: (y: number) => number; inclinacao: number },
  x25: number,
  x75: number,
): { topo: number; xB: number; thetaPelaReta: boolean } {
  const n = r.length;
  const i25 = Math.max(0, r.findIndex((a) => a.distancia >= x25));
  let jd = r.findIndex((a) => a.distancia > x75 && a.cota < w.cota(a.distancia) - FOLGA_RETA);
  if (jd < 0) jd = n;
  if (jd < n && jd + 2 < n && jd - 1 >= i25) {
    const dx1 = r[jd + 1].distancia - r[jd].distancia;
    const dx2 = r[jd + 2].distancia - r[jd + 1].distancia;
    const c1 = (r[jd + 1].cota - r[jd].cota) / dx1;
    const c2 = (r[jd + 2].cota - r[jd + 1].cota) / dx2;
    const mesmaReta = Math.abs(c1 - c2) <= 0.02 + 0.15 * Math.max(Math.abs(c1), Math.abs(c2));
    if (mesmaReta && w.inclinacao - c1 > 1e-6 && fimDaSubida(r, jd) === jd) {
      // w(x) = r[jd] + c1·(x − x_jd)
      const xd = r[jd].distancia;
      const x = xd + (r[jd].cota - w.cota(xd)) / (w.inclinacao - c1);
      const topo = w.cota(x);
      let antes = -Infinity;
      for (let j = i25; j < jd; j++) antes = Math.max(antes, r[j].cota);
      // O topo pode cair antes da última amostra "na reta": ela já está no outro lado, mas a menos de 1 m da reta.
      const desde = r[Math.max(i25, jd - 2)].distancia;
      if (x >= desde - 1 && x <= xd + 1 && topo >= antes - TOLERANCIA_CRISTA) {
        return { topo, xB: x, thetaPelaReta: false };
      }
    }
  }
  const kTopo = fimDaSubida(r, Math.max(i25, jd - 1));
  const iMax = indiceDoMaximo(r, i25, Math.min(kTopo + 1, n - 1));
  const lida = r[iMax].cota;
  const topo = jd < n ? Math.max(lida, w.cota(r[jd].distancia)) : lida;
  const xAlto = jd < n ? Math.max(r[jd].distancia, r[iMax].distancia) : r[iMax].distancia;
  const xBaixo = Math.min(w.distancia(lida), xAlto);
  return { topo, xB: Math.min(Math.max(0, xBaixo), xAlto), thetaPelaReta: true };
}

/** Desce de `j` para `k` (j < k) mais que 3°? */
const descida3 = (p: readonly AmostraPerfil[], j: number, k: number) =>
  p[j].cota - p[k].cota >= RAMPA_3_GRAUS * (p[k].distancia - p[j].distancia);

/**
 * Pé a sotavento de um morro (índice), a partir da amostra de B ou da anterior: atravessa o topo que não desce mais que
 * 3° (em 90 m ou na amostra seguinte) e segue a descida de mais de 3° até ela acabar.
 */
function peASotavento(p: readonly AmostraPerfil[], i: number): number {
  const desce = (j: number) => {
    let k = j + 1;
    while (k + 1 < p.length && p[k + 1].distancia - p[j].distancia <= TRECHO_ENCOSTA + 1e-9) k += 1;
    return descida3(p, j, k) || descida3(p, j, j + 1);
  };
  while (i + 1 < p.length && !desce(i)) i += 1;
  while (i + 1 < p.length && desce(i)) i += 1;
  return i;
}

/** Uma elevação lida no perfil, com a sua zona de influência (5.2): de A até C (talude) ou até o pé a sotavento (morro). */
type Feicao = {
  params: ParametrosS1Feicao;
  /** Começo (A) e fim da zona de influência, em m (mesmo eixo do perfil). */
  xA: number;
  fimZona: number;
};
/** Leitura da encosta cuja crista é `iCrista`: a elevação ou o motivo de ser plano, e o pé (onde a busca continua). */
type Leitura = { iBase: number; feicao: Feicao } | { iBase: number; plano: string };

/**
 * Lê a encosta cuja crista (no perfil com média) é `iCrista`, com o pé procurado até `iMin` — passos 2 a 4 da sugestão.
 * `maisPerto`: é a encosta mais perto do prédio (a janela do teste de morro conta do prédio, se ele passou de B).
 * `pe`: o pé já achado (a segunda leitura junto ao prédio, `peCurto`); sem ele, o pé pela janela de 90 m.
 */
function lerFeicao(
  r: readonly AmostraPerfil[],
  s: readonly AmostraPerfil[],
  iCrista: number,
  iMin: number,
  maisPerto: boolean,
  pe?: number,
): Leitura {
  const topoMedio = s[iCrista].cota;
  const iBase = pe ?? peDaSubida(s, iCrista, iMin);
  let base = s[iBase].cota;
  for (let j = Math.max(iMin, iBase - 1); j <= Math.min(iBase + 1, r.length - 1); j++) base = Math.min(base, r[j].cota);
  const xBase = r[iBase].distancia;

  const lidaNoTopo = r[indiceDoMaximo(r, iBase, Math.min(iCrista + 1, r.length - 1))].cota;
  const planoPorDesnivel = (d: number): Leitura => ({
    iBase,
    plano:
      `Terreno plano: desnível de ${fmt(Math.max(0, d))} m do pé da encosta (onde a inclinação passa de ` +
      `${THETA_PLANO}°, até ${ALCANCE_BASE} m a barlavento) ao topo, menos de ${DESNIVEL_MINIMO} m.`,
  });
  const desnivelMedio = topoMedio - base;
  // O limiar de 10 m vale para o dt refeito (um pico agudo lido 15 m ao lado da crista perde metros); aqui só se
  // descarta o que nem com o topo refeito chegaria lá.
  if (lidaNoTopo - base < DESNIVEL_MINIMO / 2 || !(desnivelMedio > 0)) return planoPorDesnivel(lidaNoTopo - base);

  const x25 = cruzamento(r, iBase, iCrista, base + 0.25 * desnivelMedio);
  const x50 = cruzamento(r, iBase, iCrista, base + 0.5 * desnivelMedio);
  const x75 = cruzamento(r, iBase, iCrista, base + 0.75 * desnivelMedio);
  const meio = x75 - x25;

  let dt: number;
  let xA: number;
  let xB: number;
  let thetaGraus: number;
  if (meio > 0) {
    const inclinacao = (0.5 * desnivelMedio) / meio;
    const w = {
      inclinacao,
      cota: (x: number) => base + 0.5 * desnivelMedio + inclinacao * (x - x50),
      distancia: (y: number) => x50 + (y - base - 0.5 * desnivelMedio) / inclinacao,
    };
    const t = topoPelasAmostras(r, w, x25, x75);
    dt = t.topo - base;
    xA = Math.max(x50 - meio, xBase);
    xB = t.xB;
    thetaGraus = t.thetaPelaReta ? graus(Math.atan(inclinacao)) : graus(Math.atan(dt / (xB - xA)));
  } else {
    const iTopo = indiceDoMaximo(r, iBase, Math.min(iCrista + 1, r.length - 1));
    dt = r[iTopo].cota - base;
    xA = xBase;
    xB = r[iTopo].distancia;
    thetaGraus = graus(Math.atan(dt / (xB - xA)));
  }
  if (dt < DESNIVEL_MINIMO) return planoPorDesnivel(dt);
  if (!(xB > xA) || !Number.isFinite(thetaGraus)) {
    return { iBase, plano: "Terreno plano: encosta sem comprimento legível no perfil; conferir o S1 à mão." };
  }
  const distanciaAB = xB - xA;
  if (thetaGraus <= THETA_PLANO) {
    return {
      iBase,
      plano: `Terreno plano: encosta de ${fmt(dt)} m com inclinação de ${fmt(thetaGraus)}° (θ ≤ ${THETA_PLANO}°).`,
    };
  }

  // Na encosta mais perto do prédio, 4·dt a partir de B ou do prédio (o que vier depois: o brief mede do prédio); numa
  // elevação mais a barlavento, a partir do B dela — o terreno além do prédio não decide a forma dela.
  const fimQueda = (maisPerto ? Math.max(xB, 0) : xB) + 4 * dt;
  // Também a cota interpolada no fim do trecho: a amostra seguinte já pode ter passado dele.
  const metade = base + dt / 2;
  const iDepois = r.findIndex((a) => a.distancia > fimQueda);
  const noFim =
    iDepois > 0 && r[iDepois - 1].distancia > xB
      ? r[iDepois - 1].cota +
        ((r[iDepois].cota - r[iDepois - 1].cota) * (fimQueda - r[iDepois - 1].distancia)) /
          (r[iDepois].distancia - r[iDepois - 1].distancia)
      : Infinity;
  const morro = noFim < metade || r.some((a) => a.distancia > xB && a.distancia <= fimQueda && a.cota < metade);
  let fimZona = xB + 4 * dt;
  if (morro) {
    let iB = 0;
    while (iB + 1 < s.length && s[iB + 1].distancia <= xB) iB += 1;
    fimZona = s[peASotavento(s, iB)].distancia;
  }
  return {
    iBase,
    feicao: {
      params: { tipo: morro ? "morro" : "talude", dt, thetaGraus, distanciaAB, distanciaDeB: 0 - xB },
      xA,
      fimZona,
    },
  };
}

/** Altura (m) até onde o S1 médio ordena as elevações, quando o chamador não passa a do prédio (ou passa uma inválida). */
const ALTURA_REF_PADRAO = 90;
/** Passo (m) das cotas z em que o S1 médio é tomado. */
const PASSO_S1_MEDIO = 5;

/** S1 médio no prédio de z = 0 até `alturaRef` (inclusive, se cair no passo), de 5 em 5 m. */
export function s1Medio(params: ParametrosS1, alturaRef: number): number {
  const ate = Number.isFinite(alturaRef) && alturaRef > 0 ? alturaRef : ALTURA_REF_PADRAO;
  let soma = 0;
  let n = 0;
  for (let z = 0; z <= ate + 1e-9; z += PASSO_S1_MEDIO) {
    soma += s1NoPonto(params, z);
    n += 1;
  }
  return soma / n;
}

/**
 * Início da frase do degrau junto ao prédio que a leitura de 90 m funde com a elevação atrás do patamar: lido à parte
 * (`peCurto`) e posto na envoltória.
 */
export const AVISO_DEGRAU_FUNDIDO = "Degrau junto ao prédio lido à parte da elevação de trás";

/** Alturas (m) em que a segunda leitura tem de aumentar o S1 para entrar: de 0 a 200 m, de 5 em 5 m. */
const ALTURAS_AUMENTO = Array.from({ length: 41 }, (_, i) => 5 * i);
/** Ganho mínimo de S1 para a segunda leitura entrar (abaixo disto ela não muda a envoltória). */
const AUMENTO_MINIMO = 0.005;

/**
 * A elevação `f` aumenta o S1 de alguma altura acima do das outras? Um pedaço de uma encosta uniforme (o mesmo θ, dt
 * menor) nunca aumenta: só entra o degrau mais íngreme que a encosta de trás.
 */
function aumentaOS1(f: ParametrosS1Feicao, outras: readonly Feicao[]): boolean {
  return ALTURAS_AUMENTO.some(
    (z) => s1NoPonto(f, z) > outras.reduce((m, o) => Math.max(m, s1NoPonto(o.params, z)), 1) + AUMENTO_MINIMO,
  );
}

/** Posição do prédio em relação ao topo (B) da elevação. */
function posicaoDoPredio(p: ParametrosS1Feicao): string {
  return Math.abs(p.distanciaDeB) < 1
    ? "prédio no topo (B)"
    : p.distanciaDeB < 0
      ? `prédio na encosta, a ${fmt(-p.distanciaDeB, 0)} m a barlavento do topo (B)`
      : `prédio a ${fmt(p.distanciaDeB, 0)} m a sotavento do topo (B)`;
}

/** Descrição de uma elevação (pt-BR). */
function descreverFeicao(p: ParametrosS1Feicao): string {
  const curta = p.distanciaAB < ENCOSTA_CURTA ? ` ${AVISO_ENCOSTA_CURTA}.` : "";
  const forma = `dt = ${fmt(p.dt)} m, θ = ${fmt(p.thetaGraus)}°, de A a B ${fmt(p.distanciaAB, 0)} m; ${posicaoDoPredio(p)}`;
  return p.tipo === "morro"
    ? `Morro: ${forma}; o terreno cai mais de dt/2 depois do topo.${curta}`
    : `Talude: ${forma}.${curta}`;
}

/** Frase do degrau junto ao prédio lido à parte (`AVISO_DEGRAU_FUNDIDO`), pelo patamar visto ou inferido. */
function avisarDegrauFundido(p: ParametrosS1Feicao, patamar: "visto" | "inferido"): string {
  const como =
    patamar === "visto"
      ? "separado dela por um patamar"
      : "com um patamar inferido entre amostras (nenhum trecho de 30 m abaixo de 3°)";
  return (
    ` ${AVISO_DEGRAU_FUNDIDO}, ${como} (dt = ${fmt(p.dt)} m, θ = ${fmt(p.thetaGraus)}°, ${posicaoDoPredio(p)}): a ` +
    "leitura da encosta pelo pé de 90 m junta os dois; confira no perfil."
  );
}

/**
 * Frase do trecho íngreme curto junto ao prédio que a leitura de 30 m achou mas que ficou FORA da sugestão (nenhum
 * patamar confirmado entre ele e a encosta de trás): nenhum degrau achado some sem o aviso de encosta curta.
 */
function avisarDegrauDeFora(p: ParametrosS1Feicao): string {
  return (
    ` Trecho íngreme curto junto ao prédio, fora da sugestão por não haver patamar confirmado atrás dele (dt = ` +
    `${fmt(p.dt)} m, θ = ${fmt(p.thetaGraus)}°, ${posicaoDoPredio(p)}). ${AVISO_ENCOSTA_CURTA}.`
  );
}

/**
 * Sugestão de S1 para o perfil (prédio em 0): plano, talude, morro ou a envoltória de várias elevações, com dt, θ e a
 * posição do prédio. A forma da encosta é lida no perfil com a média de 90 m (`suavizarPerfil`, contra o ruído do
 * modelo de terreno); a cota do topo e a da base, nas amostras brutas.
 *
 * 1. Subida a sotavento: se o terreno continua subindo depois do prédio (prédio na encosta a barlavento), o topo está
 *    adiante, até onde a subida passa de 3° (em 90 m ou na amostra seguinte). Um platô que sobe de leve não é encosta.
 * 2. Crista = do fim dessa subida a barlavento, atravessando o que não sobe mais que 3° (o platô, mesmo subindo de
 *    leve até o prédio), o fim da primeira subida de mais de 3° (`cristaAntes`). Pé = descendo da crista a barlavento
 *    enquanto a encosta passa de 3°, até −2000 m; base = a menor cota lida em volta do pé. Uma aproximação suave (até
 *    3°) antes da encosta não entra no desnível.
 * 3. A encosta é lida pela sua metade central (onde passa por 25% e 75% do desnível): a reta dessa metade dá o ponto A
 *    (onde ela passa pela base, sem passar do pé) e, nas amostras brutas, o topo e B (`topoPelasAmostras`). dt = topo −
 *    base, a diferença de nível da norma (5.2); dt < 10 m (já com o topo refeito) → plano. θ = atan(dt / AB) (ou o da reta, quando o topo cai
 *    entre duas amostras); θ ≤ 3° → plano. O prédio fica antes de B (`distanciaDeB` < 0, na encosta), em B ou depois.
 *    Encosta com AB < 100 m (até três amostras de 30 m) leva na descrição o aviso de conferir θ e B no perfil.
 * 4. O terreno cai mais de dt/2 depois de B, até 4·dt dele (na encosta mais perto, dele ou do prédio, o que vier
 *    depois) → morro; senão talude. A sotavento do morro o motor mantém o S1 de B, a favor da segurança.
 * 5. Terreno em degraus: do pé dessa encosta a busca continua a barlavento (crista, pé, leitura, até −2000 m). E a
 *    encosta junto ao prédio é lida de novo com o pé pela amostra vizinha (`peCurto`, janela de 30 m), que para no
 *    primeiro patamar: o pé de 90 m atravessa patamar de até ~100 m e junta o degrau do prédio com a elevação de trás.
 *    Se essa leitura acha o pé mais de 90 m adiante e entre os dois há um patamar de verdade (`patamarAntes`: abaixo de 3°,
 *    visto ou inferido entre amostras, com a encosta de trás voltando a subir; encosta côncava não é degrau), o degrau é
 *    outra elevação (com o aviso `AVISO_DEGRAU_FUNDIDO`, que diz se o patamar foi visto ou inferido). Sem patamar, o
 *    trecho íngreme curto (AB < 100 m) fica de fora, mas leva o `AVISO_ENCOSTA_CURTA` com o dt e o θ dele.
 * 6. As elevações cuja zona de influência contém o prédio (de A até C = B + 4·dt no talude, até o pé a sotavento no
 *    morro) entram todas: com duas ou mais, o S1 é a ENVOLTÓRIA delas (`FRASE_ENVOLTORIA`: o degrau junto ao prédio
 *    governa os andares baixos, a elevação maior os altos), na ordem do maior S1 médio no prédio de z = 0 a
 *    `alturaRef` (m, a altura do prédio; inválida → 90), de 5 em 5 m (`s1Medio`); com uma, ela. Nenhuma na zona → a
 *    mais perto.
 * 7. Prédio no fundo (mais de 20 m abaixo dos dois lados, até 500 m) → plano, com a sugestão de conferir vale profundo
 *    (o vale só é escolhido à mão).
 */
export function classificarPerfil(
  perfil: readonly AmostraPerfil[],
  alturaRef = ALTURA_REF_PADRAO,
): { params: ParametrosS1; descricao: string } {
  const r = ordenar(perfil);
  const s = suavizarPerfil(r);
  const i0 = r.findIndex((a) => a.distancia === 0);
  if (i0 < 0) throw new RangeError("Perfil sem a amostra do prédio (distância 0).");
  const cotaPredio = s[i0].cota;
  const plano = (descricao: string) => ({ params: { tipo: "plano" } as const, descricao });

  const acimaBar = maiorCota(s, (d) => d < 0 && d >= -VALE_ALCANCE);
  const acimaSot = maiorCota(s, (d) => d > 0 && d <= VALE_ALCANCE);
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

  const iMin = s.findIndex((a) => a.distancia >= -ALCANCE_BASE);
  if (iMin < 0 || iMin >= i0) return plano("Terreno plano: perfil sem amostras a barlavento.");

  // A encosta mais perto do prédio e, do pé de cada uma, a próxima a barlavento (terreno em degraus).
  const leituras: Leitura[] = [];
  const iCristaPerto = cristaAntes(s, fimDaSubida(s, i0), iMin);
  let iCrista = iCristaPerto;
  for (;;) {
    const l = lerFeicao(r, s, iCrista, iMin, leituras.length === 0);
    leituras.push(l);
    if (l.iBase <= iMin) break;
    const proxima = cristaAntes(s, l.iBase, iMin, l.iBase - 1);
    if (proxima <= iMin || proxima >= l.iBase) break;
    iCrista = proxima;
  }

  const naZonaDe = (f: Feicao) => f.xA <= 1e-9 && f.fimZona >= -1e-9;
  const naZona = leituras.flatMap((l) => ("feicao" in l && naZonaDe(l.feicao) ? [l.feicao] : []));

  // Segunda leitura junto ao prédio: o pé pela amostra vizinha, que não atravessa patamar.
  const topoPerto = indiceDoMaximo(r, Math.max(iMin, iCristaPerto - 3), Math.min(iCristaPerto + 1, r.length - 1));
  const iPeCurto = peCurto(r, topoPerto, iMin);
  let fundido: Feicao | null = null;
  let patamar: "visto" | "inferido" | "duvida" | null = null;
  let deFora: Feicao | null = null;
  if (r[iPeCurto].distancia - r[leituras[0].iBase].distancia > TRECHO_ENCOSTA + 1e-9) {
    // O teste de morro conta do B dela (não do prédio): numa encosta longe, o ruído do platô até o prédio não a faz morro.
    const l = lerFeicao(r, s, iCristaPerto, iMin, false, iPeCurto);
    // É a encosta JUNTO ao prédio: ele fica de A até 4·dt depois de B, mesmo num morro (cuja zona iria até o pé a
    // sotavento). A encosta curta (AB < 100 m) entra sempre: o θ dela sai baixo da resolução de 30 m e o aviso tem de
    // chegar; a longa, só se aumenta o S1 de alguma altura.
    const junto = (f: Feicao) => f.xA <= 1e-9 && -f.params.distanciaDeB + 4 * f.params.dt >= -1e-9;
    const entra = (f: Feicao) => f.params.distanciaAB < ENCOSTA_CURTA || aumentaOS1(f.params, naZona);
    if ("feicao" in l && junto(l.feicao)) {
      patamar = patamarAntes(r, iPeCurto, leituras[0].iBase, topoPerto);
      if ((patamar === "visto" || patamar === "inferido") && entra(l.feicao)) fundido = l.feicao;
      // Sem patamar confirmado, o trecho íngreme curto fica fora da sugestão, mas não some sem o aviso.
      else if (l.feicao.params.distanciaAB < ENCOSTA_CURTA) deFora = l.feicao;
    }
  }
  const candidatas = fundido ? [fundido, ...naZona] : naZona;
  const avisoDeFora = deFora ? avisarDegrauDeFora(deFora.params) : "";

  if (candidatas.length === 0) {
    const perto = leituras[0];
    if (!("feicao" in perto)) {
      const p = plano(perto.plano);
      return { ...p, descricao: p.descricao + avisoDeFora };
    }
    return { params: perto.feicao.params, descricao: descreverFeicao(perto.feicao.params) + avisoDeFora };
  }
  const aviso =
    fundido && (patamar === "visto" || patamar === "inferido")
      ? avisarDegrauFundido(fundido.params, patamar)
      : avisoDeFora;
  if (candidatas.length === 1) {
    return { params: candidatas[0].params, descricao: descreverFeicao(candidatas[0].params) + aviso };
  }
  // Envoltória: todas, na ordem do maior S1 médio no prédio (empate fica com a mais perto, a primeira lida).
  const ordem = candidatas
    .map((f, i) => ({ f, i, media: s1Medio(f.params, alturaRef) }))
    .sort((a, b) => b.media - a.media || a.i - b.i)
    .map((x) => x.f.params);
  const descricao =
    `Terreno em degraus: ${ordem.length} elevações alcançam o prédio; ${FRASE_ENVOLTORIA}. ` +
    ordem.map((p, i) => `${i + 1}) ${descreverFeicao(p)}`).join(" ") +
    aviso;
  return { params: { tipo: "envoltoria", feicoes: ordem }, descricao };
}
