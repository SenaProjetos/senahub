import { formatarTempo, type Capitulo } from "./capitulos";

/**
 * Engajamento (E2, spec `2026-11-30-treinamentos-engajamento-design.md`): o vídeo é uma fila de blocos de 5 s e cada
 * pessoa tem um mapa de bits dos blocos que tocou de verdade. Puro: roda no player e no servidor.
 */

export const SEGUNDOS_POR_BLOCO = 5;
/** Concluído = 90% dos blocos (D3). */
export const LIMITE_CONCLUIDO = 0.9;
/** Teto de blocos numa chamada de registro (≈ 66 min de vídeo). */
export const MAX_BLOCOS_POR_ENVIO = 800;

export function totalDeBlocos(duracaoSeg: number): number {
  return Math.max(1, Math.ceil(duracaoSeg / SEGUNDOS_POR_BLOCO));
}

export function blocoDoTempo(seg: number): number {
  return Math.floor(Math.max(0, seg) / SEGUNDOS_POR_BLOCO);
}

/** OR dos blocos novos sobre o mapa atual (nunca altera `atual`). Índice fora de [0, total) ou não inteiro é ignorado. */
export function juntarBlocos(atual: Uint8Array, novos: readonly number[], total: number): Uint8Array<ArrayBuffer> {
  const r = new Uint8Array(Math.ceil(total / 8));
  r.set(atual.subarray(0, r.length));
  for (const i of novos) {
    if (!Number.isInteger(i) || i < 0 || i >= total) continue;
    r[i >> 3] |= 1 << (i & 7);
  }
  return r;
}

/**
 * A duração do vídeo mudou: leva o mapa para o novo total. Cada bloco novo fica visto se algum bloco antigo que ele cobre
 * estava visto (a proporção assistida se mantém).
 */
export function reescalarBlocos(mapa: Uint8Array, de: number, para: number): Uint8Array<ArrayBuffer> {
  if (de === para) return juntarBlocos(mapa, [], para);
  const vistos: number[] = [];
  for (let j = 0; j < para; j++) {
    const ini = Math.floor((j * de) / para);
    const fim = Math.max(ini + 1, Math.ceil(((j + 1) * de) / para));
    for (let i = ini; i < fim && i < de; i++) {
      if (blocoVisto(mapa, i)) {
        vistos.push(j);
        break;
      }
    }
  }
  return juntarBlocos(new Uint8Array(), vistos, para);
}

/** Duração que o player manda só vale entre 30 s e 24 h e depois do último capítulo (o catálogo é de todos). */
export function duracaoPlausivel(duracaoSeg: number, capitulos: { inicioSeg: number }[]): boolean {
  return Number.isInteger(duracaoSeg) && duracaoSeg >= 30 && duracaoSeg <= 86400 && (capitulos.at(-1)?.inicioSeg ?? 0) < duracaoSeg;
}

export function blocoVisto(mapa: Uint8Array, i: number): boolean {
  return ((mapa[i >> 3] ?? 0) & (1 << (i & 7))) !== 0;
}

export function contarBlocos(mapa: Uint8Array, total: number): number {
  let n = 0;
  for (let i = 0; i < total; i++) if (blocoVisto(mapa, i)) n++;
  return n;
}

export function percentualVisto(vistos: number, total: number): number {
  return total > 0 ? Math.floor((100 * vistos) / total) : 0;
}

export function concluiu(vistos: number, total: number): boolean {
  return total > 0 && vistos / total >= LIMITE_CONCLUIDO;
}

export type Faixa = { inicioSeg: number; fimSeg: number; rotulo: string };

/** Faixas da curva: uma por capítulo (a última vai até o fim) ou, sem capítulos, 10 partes iguais. */
export function faixasDoVideo(duracaoSeg: number, capitulos: Capitulo[]): Faixa[] {
  const validos = capitulos.filter((c) => c.inicioSeg < duracaoSeg);
  if (validos.length > 0) {
    return validos.map((c, i) => ({ inicioSeg: c.inicioSeg, fimSeg: validos[i + 1]?.inicioSeg ?? duracaoSeg, rotulo: c.titulo }));
  }
  return Array.from({ length: 10 }, (_, i) => {
    const inicioSeg = Math.round((duracaoSeg * i) / 10);
    const fimSeg = i === 9 ? duracaoSeg : Math.round((duracaoSeg * (i + 1)) / 10);
    return { inicioSeg, fimSeg, rotulo: `${formatarTempo(inicioSeg)}–${formatarTempo(fimSeg)}` };
  });
}

/**
 * Onde o pessoal para: para cada faixa, o % de quem abriu (algum bloco) que tocou algum bloco dela. A faixa vira blocos
 * pela proporção de cada linha, então uma linha gravada com outro total continua certa.
 */
export function curvaDeAbandono(
  linhas: { blocos: Uint8Array; totalBlocos: number }[],
  faixas: Faixa[],
  duracaoSeg: number,
): { rotulo: string; percentual: number }[] {
  const base = linhas.filter((l) => contarBlocos(l.blocos, l.totalBlocos) > 0);
  return faixas.map((f) => {
    if (base.length === 0 || duracaoSeg <= 0) return { rotulo: f.rotulo, percentual: 0 };
    const tocaram = base.filter((l) => {
      const ini = Math.floor((f.inicioSeg / duracaoSeg) * l.totalBlocos);
      const fim = Math.min(l.totalBlocos, Math.ceil((f.fimSeg / duracaoSeg) * l.totalBlocos));
      for (let i = ini; i < fim; i++) if (blocoVisto(l.blocos, i)) return true;
      return false;
    }).length;
    return { rotulo: f.rotulo, percentual: Math.round((100 * tocaram) / base.length) };
  });
}
