/**
 * Elevação do prédio com as forças do vento numa direção: silhueta das faixas (largura = ℓ1 da faixa na direção, uma
 * escala só), os pavimentos com nome e cota, uma seta por laje com comprimento proporcional à força e o valor em kN;
 * à direita, q(z), a cortante e o momento acumulados até a base. Puro: devolve o `<svg>` (tela e memória usam o mesmo).
 * Cada seta é um `<g data-pavimento="i">` (índice do pavimento na entrada) para a tela destacar a linha da tabela.
 */

import { alturasDasFaixas, eixoDaDirecao, ladosDaDirecao, type EntradaEdificio, type LinhaPavimento, type ResultadoEdificio } from "../../calc/vento/edificio";
import { esforcosAcumulados } from "../../calc/vento/esforcos";
import type { Direcao } from "../../calc/vento/tipos";
import { fmtFixo, fmtNum } from "../index";
import { abrirSvg, c, corDaSerie, escSvg, larguraDoTexto, PALETA_VENTO, quebrarTexto, textoEmLinhas } from "./vento-comum";

export type OpcoesElevacao = { destacar?: number };

/** Largura do desenho (o teste confere que os cabeçalhos cabem nela). */
export const LARGURA_ELEVACAO = 880;
const L = LARGURA_ELEVACAO;
const Y_TOPO = 62;
const Y_BASE = 452;
/** Centro da silhueta e meia-largura máxima na tela. */
const X_PREDIO = 318;
const MEIA_LARGURA_MAX = 82;
const SETA_MAX = 150;
const X_GRAFICOS = 584;
const LARG_GRAFICO = 84;
const VAO_GRAFICOS = 18;

/** Texto de uma linha na altura y: centrado nela, ou logo acima quando ela é a do terreno. */
const yTexto = (y: number) => (Math.abs(y - Y_BASE) < 6 ? y - 5 : y + 3.5);
/** A seta da laje no terreno sobe um pouco, para a ponta não entrar na hachura. */
const ySeta = (y: number) => Math.min(y, Y_BASE - 5);
/** Distância mínima entre dois textos de 10,5 px empilhados (rótulos dos pavimentos e valores das setas). */
const VAO_TEXTO = 11.5;

/**
 * Quais textos escrever: do mais baixo para cima, entra o que fica a pelo menos `vao` de todos os já escritos; os de
 * `sempre` (o destacado) entram antes. Evita textos encavalados quando o pé-direito fica pequeno na escala.
 */
function quaisCabem(ys: number[], vao: number, sempre: (i: number) => boolean = () => false): Set<number> {
  const escritos: number[] = [];
  const saida = new Set<number>();
  ys.forEach((y, i) => {
    if (!sempre(i)) return;
    saida.add(i);
    escritos.push(y);
  });
  const deBaixoParaCima = ys.map((y, i) => ({ y, i })).sort((a, b) => b.y - a.y);
  for (const { y, i } of deBaixoParaCima) {
    if (saida.has(i) || escritos.some((outro) => Math.abs(outro - y) < vao)) continue;
    saida.add(i);
    escritos.push(y);
  }
  return saida;
}

const encurtar = (texto: string, max: number) => (texto.length > max ? `${texto.slice(0, max - 1)}…` : texto);

/** `k` = índice da faixa na entrada. Faixa sem altura (só a laje do terreno) não é desenhada. */
type FaixaDesenho = { k: number; nome: string; zIni: number; zFim: number; l1: number; cor: string };

function setaHorizontal(x1: number, x2: number, y: number, cor: string, largura: number): string {
  const ponta = 7;
  return (
    `<line data-seta x1="${c(x1)}" y1="${c(y)}" x2="${c(x2 - ponta + 1)}" y2="${c(y)}" stroke="${cor}" stroke-width="${largura}"/>` +
    `<polygon points="${c(x2)},${c(y)} ${c(x2 - ponta)},${c(y - 3.5)} ${c(x2 - ponta)},${c(y + 3.5)}" fill="${cor}"/>`
  );
}

/** Um gráfico pequeno em z (mesma escala vertical da elevação), com o valor máximo e o da base escritos. */
function grafico(
  x0: number,
  titulo: string,
  unidade: string,
  pontos: [number, number][],
  py: (z: number) => number,
  cor: string,
  rotuloValor: string,
  valor: number,
  casas: number,
): string {
  const max = Math.max(1e-9, ...pontos.map(([v]) => v));
  const px = (v: number) => x0 + (v / max) * LARG_GRAFICO;
  // O momento de prédio alto passa de 10⁴: o cabeçalho encurta até caber na largura do desenho.
  const maximo = fmtFixo(max, casas);
  const cabecalho =
    [`${unidade} — máx. ${maximo}`, `máx. ${maximo}`].find((t) => x0 + larguraDoTexto(t, 10) <= L - 2) ?? maximo;
  const linha = pontos.map(([v, z]) => `${c(px(v))},${c(py(z))}`).join(" ");
  const area = `${c(x0)},${c(py(pontos[0][1]))} ${linha} ${c(x0)},${c(py(pontos[pontos.length - 1][1]))}`;
  return (
    `<g>` +
    `<text x="${c(x0)}" y="${Y_TOPO - 22}" font-size="11.5" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>` +
    `<text x="${c(x0)}" y="${Y_TOPO - 10}" font-size="10" fill="${PALETA_VENTO.suave}">${escSvg(cabecalho)}</text>` +
    `<line x1="${c(x0)}" y1="${Y_TOPO}" x2="${c(x0)}" y2="${Y_BASE}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>` +
    `<line x1="${c(x0)}" y1="${Y_BASE}" x2="${c(x0 + LARG_GRAFICO)}" y2="${Y_BASE}" stroke="${PALETA_VENTO.suave}" stroke-width="1"/>` +
    `<line x1="${c(x0 + LARG_GRAFICO)}" y1="${Y_TOPO}" x2="${c(x0 + LARG_GRAFICO)}" y2="${Y_BASE}" stroke="${PALETA_VENTO.borda}" stroke-width="0.6" stroke-dasharray="3 3"/>` +
    `<polygon points="${area}" fill="${cor}" fill-opacity="0.15" stroke="none"/>` +
    `<polyline points="${linha}" fill="none" stroke="${cor}" stroke-width="1.8"/>` +
    `<text x="${c(x0)}" y="${Y_BASE + 16}" font-size="10.5" fill="${PALETA_VENTO.suave}">${rotuloValor}</text>` +
    `<text x="${c(x0)}" y="${Y_BASE + 30}" font-size="11" font-weight="700" fill="${PALETA_VENTO.texto}">${fmtFixo(valor, casas)} ${escSvg(unidade)}</text>` +
    `</g>`
  );
}

/** Frase do motivo de a direção não ter tabela (as pendências do eixo, senão uma genérica). */
function motivoSemTabela(r: ResultadoEdificio, direcao: Direcao): string[] {
  const eixo = eixoDaDirecao(direcao);
  const doEixo = r.pendencias.filter((p) => p.codigo === "ca_fora_do_abaco" && p.alvo?.endsWith(`:${eixo}`));
  return doEixo.length > 0
    ? doEixo.map((p) => p.mensagem)
    : ["Sem a tabela desta direção: falta o Ca de alguma faixa. Informe o Ca manual com a justificativa."];
}

export function svgElevacao(
  e: EntradaEdificio,
  r: ResultadoEdificio,
  direcao: Direcao,
  opcoes: OpcoesElevacao = {},
): string {
  const titulo = `Vento a ${direcao}° — forças por pavimento`;
  const h = e.topo - e.cotaTerreno;
  const alturas = alturasDasFaixas(e);
  const faixas: FaixaDesenho[] = e.faixas
    .map((f, k) => ({
      k,
      nome: f.nome,
      zIni: k === 0 || !alturas[k - 1].recebeForca ? 0 : alturas[k - 1].altura,
      zFim: alturas[k].altura,
      l1: ladosDaDirecao(direcao, f).l1,
      cor: corDaSerie(k),
    }))
    .filter((f) => alturas[f.k].recebeForca);
  const H = Y_BASE + 44 + (Math.max(1, faixas.length) + 1) * 16;
  const l1Max = Math.max(1e-9, ...faixas.map((f) => f.l1));
  const sv = h > 0 ? (Y_BASE - Y_TOPO) / h : 1;
  const sh = Math.min(sv, MEIA_LARGURA_MAX / (l1Max / 2));
  const py = (z: number) => Y_BASE - z * sv;

  const partes: string[] = [];
  partes.push(`<text x="16" y="22" font-size="13" font-weight="700" fill="${PALETA_VENTO.texto}">${escSvg(titulo)}</text>`);

  // Terreno: linha e hachura.
  const hachura: string[] = [];
  for (let x = 20; x < X_GRAFICOS - 30; x += 9) {
    hachura.push(`<line x1="${x}" y1="${Y_BASE + 1}" x2="${x - 7}" y2="${Y_BASE + 8}"/>`);
  }
  partes.push(
    `<g stroke="${PALETA_VENTO.suave}" stroke-width="0.8">${hachura.join("")}</g>`,
    `<line x1="16" y1="${Y_BASE}" x2="${X_GRAFICOS - 26}" y2="${Y_BASE}" stroke="${PALETA_VENTO.texto}" stroke-width="1.4"/>`,
  );

  // Silhueta: uma faixa por retângulo, centradas no mesmo eixo.
  for (const f of faixas) {
    if (!(f.zFim > f.zIni)) continue;
    const meia = (f.l1 * sh) / 2;
    partes.push(
      `<rect data-faixa="${f.k}" x="${c(X_PREDIO - meia)}" y="${c(py(f.zFim))}" width="${c(2 * meia)}" height="${c((f.zFim - f.zIni) * sv)}" ` +
        `fill="${f.cor}" fill-opacity="0.16" stroke="${f.cor}" stroke-width="1.6"/>`,
    );
  }

  // Pavimentos acima do terreno: linha da laje e o rótulo à direita da silhueta.
  const acima = e.pavimentos.map((p, i) => ({ ...p, i })).filter((p) => p.cota >= e.cotaTerreno);
  const rotulosQueCabem = quaisCabem(
    acima.map((p) => yTexto(py(p.cota - e.cotaTerreno))),
    VAO_TEXTO,
  );
  /** Meia-largura na altura do pavimento; a laje do terreno sem faixa própria desenhada usa a da faixa seguinte. */
  const meiaDoPavimento = (i: number) => {
    const daFaixa = e.faixas.findIndex((f) => i >= f.primeiro && i <= f.ultimo);
    return ((faixas.find((f) => f.k >= daFaixa) ?? faixas[0])?.l1 ?? 0) * sh * 0.5;
  };
  const xRotulos = X_PREDIO + MEIA_LARGURA_MAX + 10;
  acima.forEach((p, k) => {
    const y = py(p.cota - e.cotaTerreno);
    const meia = meiaDoPavimento(p.i);
    partes.push(
      `<line x1="${c(X_PREDIO - meia)}" y1="${c(y)}" x2="${c(X_PREDIO + meia)}" y2="${c(y)}" stroke="${PALETA_VENTO.texto}" stroke-width="0.7" stroke-opacity="0.55"/>`,
    );
    if (rotulosQueCabem.has(k)) {
      partes.push(
        `<line x1="${c(X_PREDIO + meia)}" y1="${c(y)}" x2="${c(xRotulos - 3)}" y2="${c(y)}" stroke="${PALETA_VENTO.borda}" stroke-width="0.6"/>`,
        `<text x="${c(xRotulos)}" y="${c(yTexto(y))}" font-size="10.5" fill="${PALETA_VENTO.texto}">${escSvg(encurtar(p.nome, 22))}` +
          `<tspan fill="${PALETA_VENTO.suave}"> ${fmtFixo(p.cota, 2)}</tspan></text>`,
      );
    }
  });
  // Topo.
  partes.push(
    `<line x1="${c(X_PREDIO - (faixas.at(-1)?.l1 ?? 0) * sh * 0.5)}" y1="${c(py(h))}" x2="${c(xRotulos - 3)}" y2="${c(py(h))}" stroke="${PALETA_VENTO.borda}" stroke-width="0.6" stroke-dasharray="3 2"/>`,
    `<text x="${c(xRotulos)}" y="${c(py(h) - 4)}" font-size="10.5" font-weight="600" fill="${PALETA_VENTO.suave}">topo ${fmtFixo(e.topo, 2)}</text>`,
  );

  // Legenda das faixas, abaixo do terreno.
  faixas.forEach((f, k) => {
    const y = Y_BASE + 30 + k * 16;
    partes.push(
      `<rect x="16" y="${y - 9}" width="11" height="11" fill="${f.cor}" fill-opacity="0.3" stroke="${f.cor}" stroke-width="1.2"/>`,
      `<text x="33" y="${y}" font-size="10.5" fill="${PALETA_VENTO.texto}">${escSvg(encurtar(f.nome, 28))}` +
        `<tspan fill="${PALETA_VENTO.suave}"> — ℓ1 = ${fmtNum(f.l1, 2)} m; de ${fmtNum(f.zIni, 2)} a ${fmtNum(f.zFim, 2)} m do terreno</tspan></text>`,
    );
  });

  // Prédio largo e baixo: a largura é reduzida para caber, e o desenho diz que as escalas diferem.
  if (sh < sv * 0.98) {
    partes.push(
      `<text x="16" y="${c(Y_BASE + 30 + faixas.length * 16)}" font-size="10" font-style="italic" fill="${PALETA_VENTO.suave}">` +
        `Larguras fora de escala para caber: escala horizontal = ${fmtFixo(sh / sv, 2)} × a vertical.</text>`,
    );
  }

  const linhas = r.porDirecao[direcao];
  if (!linhas) {
    const texto = motivoSemTabela(r, direcao).flatMap((m) => quebrarTexto(m, 44));
    partes.push(
      textoEmLinhas(texto, 18, Y_TOPO + 20, `font-size="10.5" fill="${PALETA_VENTO.destaque}"`, 14),
    );
    return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
  }

  // Setas: uma por pavimento, do comprimento proporcional à força, encostando na fachada da faixa do pavimento.
  const fMax = Math.max(1e-9, ...linhas.map((l) => l.forca));
  const valoresQueCabem = quaisCabem(
    linhas.map((l) => ySeta(py(l.z))),
    VAO_TEXTO,
    (k) => opcoes.destacar === linhas[k].pavimento,
  );
  linhas.forEach((l: LinhaPavimento, k) => {
    const y = ySeta(py(l.z));
    const ponta = X_PREDIO - meiaDoPavimento(l.pavimento) - 4;
    const comprimento = Math.max(2, (l.forca / fMax) * SETA_MAX);
    const destaque = opcoes.destacar === l.pavimento;
    const cor = destaque ? PALETA_VENTO.destaque : PALETA_VENTO.texto;
    const mostraValor = valoresQueCabem.has(k);
    partes.push(
      `<g data-pavimento="${l.pavimento}"${destaque ? " data-destaque" : ""}>` +
        setaHorizontal(ponta - comprimento, ponta, y, cor, destaque ? 2.6 : 1.8) +
        (mostraValor
          ? `<text x="${c(ponta - comprimento - 5)}" y="${c(y + 3.5)}" text-anchor="end" font-size="10.5"${destaque ? ' font-weight="700"' : ""} fill="${cor}">${fmtFixo(l.forca, 1)}</text>`
          : "") +
        `</g>`,
    );
  });
  partes.push(
    `<text x="16" y="${Y_TOPO - 22}" font-size="10.5" font-weight="700" fill="${PALETA_VENTO.texto}">Força por laje (kN)</text>`,
    `<text x="16" y="${Y_TOPO - 10}" font-size="10" fill="${PALETA_VENTO.suave}">vento da esquerda; seta ∝ força</text>`,
  );

  // q(z), cortante e momento acumulados.
  const esforcos = esforcosAcumulados(linhas);
  const base = esforcos[esforcos.length - 1];
  const zDe = (cota: number) => cota - e.cotaTerreno;
  const pontosQ: [number, number][] = [...linhas].reverse().map((l) => [l.q, l.z]);
  const pontosV: [number, number][] = [[0, h]];
  const pontosM: [number, number][] = [[0, h]];
  let anterior = 0;
  for (const x of esforcos) {
    const z = zDe(x.cota);
    if (x.pavimento !== null) {
      pontosV.push([anterior, z], [x.cortante, z]);
      anterior = x.cortante;
    } else {
      pontosV.push([x.cortante, z]);
    }
    pontosM.push([x.momento, z]);
  }
  const xs = [0, 1, 2].map((i) => X_GRAFICOS + i * (LARG_GRAFICO + VAO_GRAFICOS));
  partes.push(
    grafico(xs[0], "q(z)", "N/m²", pontosQ, py, corDaSerie(1), "no topo", linhas[linhas.length - 1]?.q ?? 0, 0),
    grafico(xs[1], "Cortante", "kN", pontosV, py, corDaSerie(2), "na base", base.cortante, 1),
    grafico(xs[2], "Momento", "kN·m", pontosM, py, corDaSerie(3), "na base", base.momento, 0),
  );

  return abrirSvg(L, H, titulo) + partes.join("") + `</svg>`;
}
