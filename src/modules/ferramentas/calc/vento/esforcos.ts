/**
 * Cortante e momento do vento acumulados de cima para baixo, numa direção. Puro: sem I/O. kN e kN·m.
 * Só o arrasto da tabela de forças: o atrito (6.1.5), quando existe, é somado à parte (memória, seção do atrito).
 */

import type { LinhaPavimento } from "./edificio";

export type EsforcoAcumulado = {
  /** Índice do pavimento na entrada; `null` na linha da base (cota do terreno). */
  pavimento: number | null;
  cota: number;
  /** Soma das forças do pavimento e dos de cima (kN). */
  cortante: number;
  /** Σ F_i·(cota_i − cota) dos pavimentos de cima (kN·m). */
  momento: number;
};

/**
 * Uma linha por pavimento, do mais alto ao mais baixo, e por último a base, na cota do terreno (cota − z da linha):
 * ela dá a cortante e o momento na base. Sem linhas, vazio.
 */
export function esforcosAcumulados(linhas: LinhaPavimento[]): EsforcoAcumulado[] {
  if (linhas.length === 0) return [];
  const deCimaParaBaixo = [...linhas].sort((a, b) => b.cota - a.cota);
  const momentoEm = (cota: number) =>
    deCimaParaBaixo.reduce((soma, l) => (l.cota > cota ? soma + l.forca * (l.cota - cota) : soma), 0);

  let cortante = 0;
  const saida: EsforcoAcumulado[] = deCimaParaBaixo.map((l) => {
    cortante += l.forca;
    return { pavimento: l.pavimento, cota: l.cota, cortante, momento: momentoEm(l.cota) };
  });
  const cotaTerreno = linhas[0].cota - linhas[0].z;
  saida.push({ pavimento: null, cota: cotaTerreno, cortante, momento: momentoEm(cotaTerreno) });
  return saida;
}
