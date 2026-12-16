/**
 * Perfil do terreno numa direção do vento, para o S1 (NBR 6123:2023, 5.2): o terreno amostrado, o prédio na distância
 * 0, o vento chegando da esquerda (distância negativa = barlavento) e, em talude ou morro, os pontos A, B (e C no
 * talude), dt e θ. Puro: devolve o `<svg>` (tela e memória usam o mesmo).
 */

import type { ParametrosS1 } from "../../calc/vento/s1";
import { fmtNum } from "../index";
import { abrirSvg, c, escSvg, PALETA_VENTO } from "./vento-comum";

/** Uma amostra do perfil: distância ao prédio (m; negativa a barlavento) e cota do terreno (m). */
export type AmostraPerfilDesenho = { distancia: number; cota: number };

export type OpcoesPerfil = {
  /** Título (ex.: "Vento a 0° — vem de 270°"). */
  titulo?: string;
  /** Altura do prédio acima do terreno (m), para desenhá-lo em escala. */
  alturaPredio?: number;
};

const L = 560;
const H = 236;
const ESQ = 56;
const DIR = 16;
const TOPO = 34;
const BASE = 178;

/** Passo "redondo" (1, 2 ou 5 × 10^n) para ~`alvo` divisões. */
function passoRedondo(intervalo: number, alvo: number): number {
  if (!(intervalo > 0)) return 1;
  const bruto = intervalo / alvo;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const m = bruto / pot;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * pot;
}

/** Cota do terreno na distância x, por interpolação linear (fora da amostra, a ponta mais próxima). */
function cotaEm(perfil: AmostraPerfilDesenho[], x: number): number {
  if (perfil.length === 0) return 0;
  if (x <= perfil[0].distancia) return perfil[0].cota;
  for (let i = 1; i < perfil.length; i++) {
    const a = perfil[i - 1];
    const b = perfil[i];
    if (x <= b.distancia) {
      const t = b.distancia === a.distancia ? 0 : (x - a.distancia) / (b.distancia - a.distancia);
      return a.cota + t * (b.cota - a.cota);
    }
  }
  return perfil[perfil.length - 1].cota;
}

/** Texto da legenda com os parâmetros do terreno. */
function legendaDoS1(s1: ParametrosS1): string {
  switch (s1.tipo) {
    case "talude":
    case "morro":
      return (
        `${s1.tipo === "talude" ? "Talude" : "Morro"}: dt = ${fmtNum(s1.dt, 1)} m; θ = ${fmtNum(s1.thetaGraus, 1)}°; ` +
        `A–B = ${fmtNum(s1.distanciaAB, 1)} m; prédio a ${fmtNum(Math.abs(s1.distanciaDeB), 1)} m ` +
        `${s1.distanciaDeB < 0 ? "a barlavento de B" : s1.distanciaDeB > 0 ? "a sotavento de B" : "sobre B"}`
      );
    case "plano":
      return "Terreno plano: S1 = 1,0";
    case "vale":
      return "Vale profundo, protegido do vento: S1 = 0,9";
    case "direto":
      return `S1 informado: ${fmtNum(s1.valor, 3)}`;
  }
}

export function svgPerfil(perfil: AmostraPerfilDesenho[], s1: ParametrosS1, opcoes: OpcoesPerfil = {}): string {
  const pts = perfil
    .filter((p) => Number.isFinite(p.distancia) && Number.isFinite(p.cota))
    .sort((a, b) => a.distancia - b.distancia);
  const titulo = opcoes.titulo ?? "Perfil do terreno";

  // Pontos A, B, C da norma, nas distâncias do perfil (o prédio fica em 0, a `distanciaDeB` de B).
  const marcos: { nome: string; x: number }[] = [];
  if (s1.tipo === "talude" || s1.tipo === "morro") {
    const b = -s1.distanciaDeB;
    marcos.push({ nome: "A", x: b - s1.distanciaAB }, { nome: "B", x: b });
    if (s1.tipo === "talude") marcos.push({ nome: "C", x: b + 4 * s1.dt });
  }

  const xs = [...pts.map((p) => p.distancia), 0, ...marcos.map((m) => m.x)];
  let xMin = Math.min(...xs);
  let xMax = Math.max(...xs);
  if (xMax - xMin < 1) {
    xMin -= 50;
    xMax += 50;
  }
  const cotaPredio = cotaEm(pts, 0);
  const altura = opcoes.alturaPredio && opcoes.alturaPredio > 0 ? opcoes.alturaPredio : 0;
  const cotas = [...pts.map((p) => p.cota), cotaPredio, cotaPredio + altura];
  let yMin = Math.min(...cotas);
  let yMax = Math.max(...cotas);
  if (yMax - yMin < 2) {
    yMin -= 1;
    yMax += 1;
  }
  const folga = (yMax - yMin) * 0.12;
  yMin -= folga;
  yMax += folga;

  const px = (x: number) => ESQ + ((x - xMin) / (xMax - xMin)) * (L - ESQ - DIR);
  const py = (y: number) => BASE - ((y - yMin) / (yMax - yMin)) * (BASE - TOPO);

  const partes: string[] = [];
  partes.push(
    `<text x="${ESQ}" y="18" font-size="12" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`,
  );

  // Grade e eixos.
  const passoX = passoRedondo(xMax - xMin, 6);
  const passoY = passoRedondo(yMax - yMin, 4);
  const grade: string[] = [];
  const rotulos: string[] = [];
  for (let x = Math.ceil(xMin / passoX) * passoX; x <= xMax + 1e-9; x += passoX) {
    grade.push(`<line x1="${c(px(x))}" y1="${TOPO}" x2="${c(px(x))}" y2="${BASE}"/>`);
    rotulos.push(`<text x="${c(px(x))}" y="${BASE + 13}" text-anchor="middle">${fmtNum(x, 0)}</text>`);
  }
  for (let y = Math.ceil(yMin / passoY) * passoY; y <= yMax + 1e-9; y += passoY) {
    grade.push(`<line x1="${ESQ}" y1="${c(py(y))}" x2="${L - DIR}" y2="${c(py(y))}"/>`);
    rotulos.push(`<text x="${ESQ - 5}" y="${c(py(y) + 3.5)}" text-anchor="end">${fmtNum(y, 1)}</text>`);
  }
  partes.push(`<g stroke="${PALETA_VENTO.borda}" stroke-width="0.6">${grade.join("")}</g>`);
  partes.push(`<g font-size="9" fill="${PALETA_VENTO.suave}">${rotulos.join("")}</g>`);
  partes.push(
    `<text x="${(ESQ + L - DIR) / 2}" y="${BASE + 28}" text-anchor="middle" font-size="10" fill="${PALETA_VENTO.suave}">distância ao prédio (m) — barlavento à esquerda</text>`,
    `<text x="14" y="${(TOPO + BASE) / 2}" font-size="10" fill="${PALETA_VENTO.suave}" transform="rotate(-90 14 ${(TOPO + BASE) / 2})" text-anchor="middle">cota (m)</text>`,
  );

  // Terreno.
  if (pts.length >= 2) {
    const linha = pts.map((p) => `${c(px(p.distancia))},${c(py(p.cota))}`).join(" ");
    const chao = `${c(px(pts[pts.length - 1].distancia))},${BASE} ${c(px(pts[0].distancia))},${BASE}`;
    partes.push(
      `<polygon points="${linha} ${chao}" fill="${PALETA_VENTO.sucesso}" fill-opacity="0.16" stroke="none"/>`,
      `<polyline points="${linha}" fill="none" stroke="${PALETA_VENTO.sucesso}" stroke-width="1.8"/>`,
    );
  } else {
    partes.push(
      `<text x="${(ESQ + L - DIR) / 2}" y="${(TOPO + BASE) / 2}" text-anchor="middle" font-size="11" fill="${PALETA_VENTO.suave}">Sem amostras do terreno nesta direção.</text>`,
    );
  }

  // A, B, C.
  for (const m of marcos) {
    const x = px(m.x);
    partes.push(
      `<line x1="${c(x)}" y1="${TOPO}" x2="${c(x)}" y2="${BASE}" stroke="${PALETA_VENTO.aviso}" stroke-width="1" stroke-dasharray="4 3"/>`,
      `<text x="${c(x)}" y="${TOPO - 3}" text-anchor="middle" font-size="11" font-weight="700" fill="${PALETA_VENTO.aviso}">${m.nome}</text>`,
    );
  }

  // dt: cota de A até a de B, ao lado de B.
  if ((s1.tipo === "talude" || s1.tipo === "morro") && pts.length >= 2) {
    const xb = px(-s1.distanciaDeB) + 7;
    const ya = py(cotaEm(pts, -s1.distanciaDeB - s1.distanciaAB));
    const yb = py(cotaEm(pts, -s1.distanciaDeB));
    if (Math.abs(ya - yb) > 12) {
      partes.push(
        `<line x1="${c(xb)}" y1="${c(ya)}" x2="${c(xb)}" y2="${c(yb)}" stroke="${PALETA_VENTO.aviso}" stroke-width="1"/>`,
        `<line x1="${c(xb - 3)}" y1="${c(ya)}" x2="${c(xb + 3)}" y2="${c(ya)}" stroke="${PALETA_VENTO.aviso}" stroke-width="1"/>`,
        `<line x1="${c(xb - 3)}" y1="${c(yb)}" x2="${c(xb + 3)}" y2="${c(yb)}" stroke="${PALETA_VENTO.aviso}" stroke-width="1"/>`,
        `<text x="${c(xb + 5)}" y="${c((ya + yb) / 2 + 4)}" font-size="10.5" font-style="italic" fill="${PALETA_VENTO.aviso}">dt</text>`,
      );
    }
  }

  // Prédio em 0.
  const xp = px(0);
  const yChao = py(cotaPredio);
  const yTopo = altura > 0 ? py(cotaPredio + altura) : yChao - 14;
  partes.push(
    `<rect x="${c(xp - 4)}" y="${c(Math.min(yTopo, yChao - 2))}" width="8" height="${c(Math.max(2, yChao - yTopo))}" fill="${PALETA_VENTO.texto}"/>`,
    `<text x="${c(xp + 8)}" y="${c(Math.min(yTopo, yChao - 2) + 9)}" font-size="10" font-weight="600" fill="${PALETA_VENTO.texto}">prédio</text>`,
  );

  // Vento chegando da esquerda.
  partes.push(
    `<line x1="${ESQ + 8}" y1="${TOPO + 12}" x2="${ESQ + 52}" y2="${TOPO + 12}" stroke="${PALETA_VENTO.destaque}" stroke-width="2"/>`,
    `<polygon points="${ESQ + 58},${TOPO + 12} ${ESQ + 50},${TOPO + 8} ${ESQ + 50},${TOPO + 16}" fill="${PALETA_VENTO.destaque}"/>`,
    `<text x="${ESQ + 8}" y="${TOPO + 26}" font-size="10" fill="${PALETA_VENTO.destaque}">vento</text>`,
  );

  // Legenda com os parâmetros.
  const legenda = legendaDoS1(s1);
  partes.push(`<text x="${ESQ}" y="${H - 8}" font-size="10.5" fill="${PALETA_VENTO.texto}">${escSvg(legenda)}</text>`);

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
