/**
 * Sobreposição do estudo de vento no visualizador 3D (Task 12B) — **puro**, sem three/fragments: caixas das faixas,
 * uma seta por laje na direção escolhida, eixos U/V, Norte e rosa das 4 direções, montados no espaço IFC do ARQUIVO
 * (Z para cima, metros) a partir da entrada e do resultado do motor, e levados ao mundo do visualizador por
 * `sobreposicaoNaCena`. Só o engine desenha (contenção do three).
 *
 * Referencial: o leitor do estudo (`scripts/extrair-geometria-vento.ts`, `COORDINATE_TO_ORIGIN: false`) devolve
 * contornos e cotas no espaço do arquivo IFC; o `.frag` foi convertido com o modelo levado à origem, e o fragments
 * (`autoCoordinate`) põe todos os modelos no referencial do primeiro: mundo = `ifcParaThree(arquivo) + base`, com
 * `base = FragmentsModels.baseCoordinates` — a mesma regra de `pivoDoMundo` (realinhamento), do corte DXF e do solo.
 * As cotas são as ABSOLUTAS do IFC (as da entrada), nunca relativas ao terreno.
 *
 * Convenção de direção (a do motor, `direcoes.ts`): 0° = vento no sentido +U, 90° = +V, 180° = −U, 270° = −V.
 */

import type { EntradaEdificio, ResultadoEdificio } from "@/modules/ferramentas/calc/vento/edificio";
import { sentidoDoVento } from "@/modules/ferramentas/calc/vento/direcoes";
import {
  alturaDaFaixa,
  faixaDoPavimento,
  faixaRecebeVento,
  noNivelDoTerreno,
  type Faixa,
  type PavimentoGeo,
  type Ponto2,
} from "@/modules/ferramentas/calc/vento/geometria";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { corDaSerie, PALETA_VENTO } from "@/modules/ferramentas/memoria/diagramas/vento-comum";
import { fmtFixo } from "@/modules/ferramentas/memoria";
import { ifcParaThree, type Vec3 } from "./coords";

/** A maior seta mede esta fração da maior dimensão do prédio (altura ou largura). */
export const SETA_MAXIMA = 0.3;

export type SobreposicaoVento = {
  /**
   * Uma por faixa que recebe vento. `min`/`max` = a caixa alinhada a X/Y do IFC ANTES do giro; ela gira `anguloGraus`
   * (anti-horário, o ângulo de U) em volta do eixo vertical que passa pelo centro dela.
   */
  caixas: { min: Vec3; max: Vec3; anguloGraus: number; cor: string; rotulo: string }[];
  /** Uma por laje com força: `origem` fora da face de barlavento, `direcao` unitária, a ponta encosta na face. */
  setas: { origem: Vec3; direcao: Vec3; comprimento: number; rotulo: string; pavimento: number }[];
  /** `u` e `v` já com o comprimento do desenho (m), a partir do centro do prédio na cota do terreno. */
  eixos: { origem: Vec3; u: Vec3; v: Vec3 };
  /** Para onde fica o norte verdadeiro, com o comprimento do desenho (m), a partir de `eixos.origem`. */
  norte: Vec3;
  /** As 4 direções, cada uma do lado de onde o vento VEM, na cota do terreno; `ativa` = a escolhida. */
  rosa: { posicao: Vec3; rotulo: string; ativa: boolean }[];
  /** Maior dimensão do prédio (m): dá o tamanho dos textos e das pontas no desenho. */
  escala: number;
  /** Vista inicial: de lado, perpendicular ao vento, com o vento da esquerda para a direita. */
  camera: { position: Vec3; target: Vec3 };
  cores: { seta: string; u: string; v: string; norte: string; rosa: string; rosaAtiva: string };
};

/** Centro e eixos do prédio no espaço do arquivo; `centrosDasFaixas[k]` nulo = usa `centro`. */
export type GeometriaDaSobreposicao = {
  centro: Ponto2;
  anguloGraus: number;
  norteGraus?: number;
  centrosDasFaixas?: (Ponto2 | null)[];
};

const rad = (graus: number) => (graus * Math.PI) / 180;

/**
 * Comprimento da faixa no sentido em que o vento sopra: o ℓ2 de `ladosDaDirecao` (0°/180° atravessam U, 90°/270°
 * atravessam V). Repetido aqui para o engine não carregar o motor; o teste confere que é a mesma regra.
 */
export function profundidadeNoVento(direcao: Direcao, faixa: { larguraU: number; larguraV: number }): number {
  return direcao === 0 || direcao === 180 ? faixa.larguraU : faixa.larguraV;
}

export function sobreposicaoVento(
  e: EntradaEdificio,
  r: ResultadoEdificio,
  direcao: Direcao,
  geometria: GeometriaDaSobreposicao,
): SobreposicaoVento {
  const { centro, anguloGraus } = geometria;
  const norteGraus = geometria.norteGraus ?? 0;
  const cotas = e.pavimentos.map((p) => p.cota);
  const altura = Math.max(0, e.topo - e.cotaTerreno);
  const larguraMax = Math.max(0, ...e.faixas.map((f) => Math.max(f.larguraU, f.larguraV)));
  const escala = Math.max(altura, larguraMax, 1);
  const centroDaFaixa = (k: number): Ponto2 => geometria.centrosDasFaixas?.[k] ?? centro;

  const caixas: SobreposicaoVento["caixas"] = [];
  e.faixas.forEach((f, k) => {
    if (!faixaRecebeVento(k, e.faixas, cotas, e.cotaTerreno, e.topo)) return;
    // Mesmas alturas da elevação: começa no topo da faixa de baixo (ou no terreno) e vai ao topo dela.
    const anteriorConta = k > 0 && faixaRecebeVento(k - 1, e.faixas, cotas, e.cotaTerreno, e.topo);
    const zIni = e.cotaTerreno + (anteriorConta ? alturaDaFaixa(k - 1, e.faixas, cotas, e.cotaTerreno, e.topo) : 0);
    const zFim = e.cotaTerreno + alturaDaFaixa(k, e.faixas, cotas, e.cotaTerreno, e.topo);
    const [cx, cy] = centroDaFaixa(k);
    caixas.push({
      min: [cx - f.larguraU / 2, cy - f.larguraV / 2, zIni],
      max: [cx + f.larguraU / 2, cy + f.larguraV / 2, zFim],
      anguloGraus,
      cor: corDaSerie(k),
      rotulo: f.nome,
    });
  });

  const [sx, sy] = sentidoDoVento(direcao, anguloGraus);
  const linhas = r.porDirecao[direcao] ?? [];
  const fMax = Math.max(0, ...linhas.map((l) => l.forca));
  const setas: SobreposicaoVento["setas"] = [];
  if (fMax > 0) {
    for (const l of linhas) {
      if (!(l.forca > 0)) continue;
      const k = Math.max(0, faixaDoPavimento(l.pavimento, e.faixas, cotas, e.cotaTerreno, e.topo));
      const faixa = e.faixas[k];
      const [cx, cy] = centroDaFaixa(k);
      const meia = faixa ? profundidadeNoVento(direcao, faixa) / 2 : 0;
      const comprimento = (l.forca / fMax) * SETA_MAXIMA * escala;
      // A ponta na face de barlavento (centro − sentido × meia profundidade); a cauda fora, contra o vento.
      const px = cx - sx * meia;
      const py = cy - sy * meia;
      setas.push({
        origem: [px - sx * comprimento, py - sy * comprimento, l.cota],
        direcao: [sx, sy, 0],
        comprimento,
        rotulo: `${fmtFixo(l.forca, 1)} kN`,
        pavimento: l.pavimento,
      });
    }
  }

  const [ox, oy] = centro;
  const origem: Vec3 = [ox, oy, e.cotaTerreno];
  const L = larguraMax / 2 + 0.15 * escala;
  const a = rad(anguloGraus);
  const n = rad(norteGraus);
  const raioRosa = larguraMax / 2 + (SETA_MAXIMA + 0.15) * escala;
  const rosa = DIRECOES.map((d) => {
    const [dx, dy] = sentidoDoVento(d, anguloGraus);
    return { posicao: [ox - dx * raioRosa, oy - dy * raioRosa, e.cotaTerreno] as Vec3, rotulo: `${d}°`, ativa: d === direcao };
  });

  // Câmera de lado: à direita do vento girado 90° no sentido horário (p = (sy, −sx)), um pouco acima, mirando o meio
  // da altura, puxada para barlavento para caber as setas.
  const alvo: Vec3 = [ox - sx * 0.15 * escala, oy - sy * 0.15 * escala, e.cotaTerreno + altura / 2];
  const distancia = 1.4 * escala;
  const camera = {
    position: [alvo[0] + sy * distancia, alvo[1] - sx * distancia, alvo[2] + 0.3 * distancia] as Vec3,
    target: alvo,
  };

  return {
    caixas,
    setas,
    eixos: { origem, u: [Math.cos(a) * L, Math.sin(a) * L, 0], v: [-Math.sin(a) * L, Math.cos(a) * L, 0] },
    norte: [Math.sin(n) * L, Math.cos(n) * L, 0],
    rosa,
    escala,
    camera,
    cores: {
      seta: PALETA_VENTO.destaque,
      u: PALETA_VENTO.series[1],
      v: PALETA_VENTO.sucesso,
      norte: PALETA_VENTO.texto,
      rosa: PALETA_VENTO.suave,
      rosaAtiva: PALETA_VENTO.destaque,
    },
  };
}

/** Meio dos extremos dos pontos medidos nos eixos U/V (`anguloGraus`), de volta a X/Y; null sem ponto. */
function centroNosEixos(pontos: readonly Ponto2[], anguloGraus: number): Ponto2 | null {
  if (pontos.length === 0) return null;
  const c = Math.cos(rad(anguloGraus));
  const s = Math.sin(rad(anguloGraus));
  let uMin = Infinity;
  let uMax = -Infinity;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (const [x, y] of pontos) {
    const u = x * c + y * s;
    const v = -x * s + y * c;
    uMin = Math.min(uMin, u);
    uMax = Math.max(uMax, u);
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  const uC = (uMin + uMax) / 2;
  const vC = (vMin + vMax) / 2;
  return [uC * c - vC * s, uC * s + vC * c];
}

/**
 * Centro do prédio e de cada faixa pelos contornos lidos (os mesmos pavimentos da entrada): o meio do retângulo nos
 * eixos U/V do estudo. A laje na cota do terreno e o pavimento sem planta não contam (como nas larguras da faixa).
 */
export function geometriaDaSobreposicao(
  pavimentos: readonly PavimentoGeo[],
  faixas: readonly Faixa[],
  cotaTerreno: number,
  anguloGraus: number,
  norteGraus: number,
): Required<GeometriaDaSobreposicao> {
  const conta = (p: PavimentoGeo) => p.contorno.length >= 3 && !noNivelDoTerreno(p.cota, cotaTerreno) && p.cota >= cotaTerreno;
  const pontosDe = (lista: readonly PavimentoGeo[]) => lista.filter(conta).flatMap((p) => p.contorno);
  const centrosDasFaixas = faixas.map((f) => centroNosEixos(pontosDe(pavimentos.slice(f.primeiro, f.ultimo + 1)), anguloGraus));
  const centro =
    centroNosEixos(pontosDe(pavimentos), anguloGraus) ??
    centroNosEixos(pavimentos.flatMap((p) => p.contorno), anguloGraus) ??
    ([0, 0] as Ponto2);
  return { centro, anguloGraus, norteGraus, centrosDasFaixas };
}

// ─── Para a cena do visualizador (three, Y para cima) ────────────────────────────────────────────────────────────

export type SobreposicaoNaCena = {
  /** `tamanho` = [U, altura, V] da caixa; gira `giroY` (rad) em volta do Y do three. */
  caixas: { centro: Vec3; tamanho: Vec3; giroY: number; cor: string; rotulo: string; rotuloEm: Vec3 }[];
  setas: { origem: Vec3; direcao: Vec3; comprimento: number; rotulo: string }[];
  eixos: { origem: Vec3; u: Vec3; v: Vec3 };
  norte: Vec3;
  rosa: { posicao: Vec3; rotulo: string; ativa: boolean }[];
  escala: number;
  camera: { position: Vec3; target: Vec3 };
  cores: SobreposicaoVento["cores"];
};

/**
 * A base da cena: a do fragments quando há modelo aberto; sem modelo, a que põe o centro do prédio no zero (a cena do
 * three é em float: uma coordenada UTM perderia o metro).
 */
export function baseDaSobreposicao(base: readonly number[] | null, s: SobreposicaoVento): Vec3 {
  if (base && base.length >= 3) return [base[0], base[1], base[2]];
  const o = ifcParaThree(s.eixos.origem);
  return [-o[0], -o[1], -o[2]];
}

/** Leva a sobreposição do espaço do arquivo IFC para o mundo do visualizador: ponto = `ifcParaThree(p) + base`. */
export function sobreposicaoNaCena(s: SobreposicaoVento, base: Vec3): SobreposicaoNaCena {
  const ponto = (p: Vec3): Vec3 => {
    const t = ifcParaThree(p);
    return [t[0] + base[0], t[1] + base[1], t[2] + base[2]];
  };
  return {
    caixas: s.caixas.map((c) => {
      const centro: Vec3 = [(c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, (c.min[2] + c.max[2]) / 2];
      return {
        centro: ponto(centro),
        tamanho: [c.max[0] - c.min[0], c.max[2] - c.min[2], c.max[1] - c.min[1]],
        giroY: rad(c.anguloGraus),
        cor: c.cor,
        rotulo: c.rotulo,
        rotuloEm: ponto([centro[0], centro[1], c.max[2]]),
      };
    }),
    setas: s.setas.map((x) => ({ origem: ponto(x.origem), direcao: ifcParaThree(x.direcao), comprimento: x.comprimento, rotulo: x.rotulo })),
    eixos: { origem: ponto(s.eixos.origem), u: ifcParaThree(s.eixos.u), v: ifcParaThree(s.eixos.v) },
    norte: ifcParaThree(s.norte),
    rosa: s.rosa.map((x) => ({ ...x, posicao: ponto(x.posicao) })),
    escala: s.escala,
    camera: { position: ponto(s.camera.position), target: ponto(s.camera.target) },
    cores: s.cores,
  };
}
