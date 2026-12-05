/**
 * Caixa de corte desenhada na tela, com uma alça no meio de cada face para arrastar aquele lado (puro, sem three). A
 * caixa vive em frações 0–1 da caixa dos modelos em cada eixo do IFC (X, Y, Z — `CaixaDeCorte` do engine); a tela é o
 * espaço do three (Y para cima): IFC X → three X, IFC Y → three −Z, IFC Z → three Y.
 */
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

export type FracoesDaCaixa = { min: Vec3; max: Vec3 };
export type LadoDaCaixa = "min" | "max";
export type EixoDaCaixa = 0 | 1 | 2;
export type AlcaDaCaixa = { eixo: EixoDaCaixa; lado: LadoDaCaixa; posicao: Vec3; direcao: Vec3 };

/** Menor espessura que a caixa pode ter em cada eixo (fração da caixa dos modelos). */
export const FOLGA_MINIMA = 0.01;

const EIXOS: readonly EixoDaCaixa[] = [0, 1, 2];

/** Direção (no three) em que a fração do eixo do IFC cresce. */
export function direcaoDoEixo(eixo: EixoDaCaixa): Vec3 {
  if (eixo === 0) return [1, 0, 0];
  if (eixo === 1) return [0, 0, -1];
  return [0, 1, 0];
}

/** Coordenada no three (do eixo correspondente) de uma fração do eixo do IFC. */
function coordDaFracao(eixo: EixoDaCaixa, f: number, min: Vec3, max: Vec3): number {
  if (eixo === 0) return min[0] + (max[0] - min[0]) * f;
  if (eixo === 1) return max[2] - (max[2] - min[2]) * f;
  return min[1] + (max[1] - min[1]) * f;
}

/** A caixa de corte no espaço do three (`min`/`max` = caixa dos modelos no three). */
export function caixaNoThree(caixa: FracoesDaCaixa, min: Vec3, max: Vec3): { min: Vec3; max: Vec3 } {
  const lado = (eixo: EixoDaCaixa) => {
    const a = coordDaFracao(eixo, Math.min(caixa.min[eixo], caixa.max[eixo]), min, max);
    const b = coordDaFracao(eixo, Math.max(caixa.min[eixo], caixa.max[eixo]), min, max);
    return [Math.min(a, b), Math.max(a, b)] as const;
  };
  const [x0, x1] = lado(0);
  const [z0, z1] = lado(1);
  const [y0, y1] = lado(2);
  return { min: [x0, y0, z0], max: [x1, y1, z1] };
}

/** As seis alças: no meio de cada face, com a direção em que a fração daquele eixo cresce. */
export function alcasDaCaixa(caixa: FracoesDaCaixa, min: Vec3, max: Vec3): AlcaDaCaixa[] {
  const c = caixaNoThree(caixa, min, max);
  const meio: Vec3 = [(c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, (c.min[2] + c.max[2]) / 2];
  const alcas: AlcaDaCaixa[] = [];
  for (const eixo of EIXOS) {
    for (const lado of ["min", "max"] as const) {
      const f = lado === "min" ? Math.min(caixa.min[eixo], caixa.max[eixo]) : Math.max(caixa.min[eixo], caixa.max[eixo]);
      const posicao: Vec3 = [...meio];
      const indiceThree = eixo === 0 ? 0 : eixo === 1 ? 2 : 1;
      posicao[indiceThree] = coordDaFracao(eixo, f, min, max);
      alcas.push({ eixo, lado, posicao, direcao: direcaoDoEixo(eixo) });
    }
  }
  return alcas;
}

/** Fração do eixo do IFC de um ponto do three. Caixa dos modelos sem espessura no eixo: 0. */
export function fracaoDoPonto(eixo: EixoDaCaixa, p: Vec3, min: Vec3, max: Vec3): number {
  if (eixo === 0) return max[0] > min[0] ? (p[0] - min[0]) / (max[0] - min[0]) : 0;
  if (eixo === 1) return max[2] > min[2] ? (max[2] - p[2]) / (max[2] - min[2]) : 0;
  return max[1] > min[1] ? (p[1] - min[1]) / (max[1] - min[1]) : 0;
}

/**
 * Parâmetro `t` do ponto da reta `origem + t·direcao` (direção unitária) mais perto do raio do mouse. Null quando o raio
 * é quase paralelo à reta (arrastar não diz nada sobre aquele eixo).
 */
export function parametroMaisPerto(origem: Vec3, direcao: Vec3, origemRaio: Vec3, direcaoRaio: Vec3): number | null {
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const w0: Vec3 = [origem[0] - origemRaio[0], origem[1] - origemRaio[1], origem[2] - origemRaio[2]];
  const a = dot(direcao, direcao);
  const b = dot(direcao, direcaoRaio);
  const c = dot(direcaoRaio, direcaoRaio);
  const d = dot(direcao, w0);
  const e = dot(direcaoRaio, w0);
  const denominador = a * c - b * b;
  if (Math.abs(denominador) < 1e-6) return null;
  return (b * e - c * d) / denominador;
}

/** Leva um lado da caixa à fração `f` (0–1), sem passar do outro lado (fica a folga mínima entre eles). */
export function moverLadoDaCaixa(caixa: FracoesDaCaixa, eixo: EixoDaCaixa, lado: LadoDaCaixa, f: number): FracoesDaCaixa {
  const lo = Math.min(caixa.min[eixo], caixa.max[eixo]);
  const hi = Math.max(caixa.min[eixo], caixa.max[eixo]);
  const novoMin: Vec3 = [...caixa.min];
  const novoMax: Vec3 = [...caixa.max];
  novoMin[eixo] = lado === "min" ? Math.min(Math.max(f, 0), hi - FOLGA_MINIMA) : lo;
  novoMax[eixo] = lado === "max" ? Math.max(Math.min(f, 1), lo + FOLGA_MINIMA) : hi;
  return { min: novoMin, max: novoMax };
}
