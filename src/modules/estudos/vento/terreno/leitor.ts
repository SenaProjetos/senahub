import "server-only";

import { fromFile } from "geotiff";
import { SEM_DADO } from "./perfil";

/** Maior janela lida de uma vez (pixels por lado); um perfil de 4 km nas quatro direções usa ~300. */
const JANELA_MAXIMA = 4096;

/**
 * Cotas do terreno (m) nos pontos [lat, lon] de UMA folha do ANADEM já em disco, por interpolação bilinear entre os
 * centros das células. Lê só a janela que cobre os pontos (`readRasters({ window })`), nunca a folha inteira. Devolve
 * NaN para o ponto fora da folha ou com alguma célula vizinha sem dado (−9999 ou o NoData do arquivo) — nunca mistura
 * "sem dado" numa média.
 */
export async function cotasNaFolha(caminhoAbsoluto: string, pontos: readonly (readonly [number, number])[]): Promise<number[]> {
  if (pontos.length === 0) return [];
  const tiff = await fromFile(caminhoAbsoluto);
  try {
    const image = await tiff.getImage();
    const chaves = image.getGeoKeys() ?? {};
    if (chaves.ProjectedCSTypeGeoKey || chaves.GTModelTypeGeoKey === 1) {
      throw new Error("Folha do terreno em projeção plana; o leitor espera latitude e longitude (EPSG:4326).");
    }
    const [ox, oy] = image.getOrigin();
    const [rx, ry] = image.getResolution();
    const largura = image.getWidth();
    const altura = image.getHeight();
    // Pixel-is-area (padrão): a origem é o canto da célula (0, 0); pixel-is-point: o centro.
    const meio = chaves.GTRasterTypeGeoKey === 2 ? 0 : 0.5;
    const noData = image.getGDALNoData();
    const semDado = (v: number) => !Number.isFinite(v) || v <= SEM_DADO || (noData !== null && v === noData);

    const posicoes = pontos.map(([lat, lon]) => {
      // Arredonda a um milionésimo de célula: o ponto no centro exato não pega peso residual da vizinha (sem dado).
      const c = Math.round(((lon - ox) / rx - meio) * 1e6) / 1e6;
      const r = Math.round(((lat - oy) / ry - meio) * 1e6) / 1e6;
      // Fora da folha (meia célula de folga nas bordas, onde vale a célula da borda).
      if (!(c >= -0.5 && c <= largura - 0.5 && r >= -0.5 && r <= altura - 0.5)) return null;
      const cc = Math.min(Math.max(c, 0), largura - 1);
      const rr = Math.min(Math.max(r, 0), altura - 1);
      return { c: cc, r: rr, c0: Math.floor(cc), r0: Math.floor(rr) };
    });
    const dentro = posicoes.filter((p) => p !== null);
    if (dentro.length === 0) return pontos.map(() => Number.NaN);

    const x0 = Math.min(...dentro.map((p) => p.c0));
    const y0 = Math.min(...dentro.map((p) => p.r0));
    const x1 = Math.min(largura, Math.max(...dentro.map((p) => p.c0)) + 2);
    const y1 = Math.min(altura, Math.max(...dentro.map((p) => p.r0)) + 2);
    if (x1 - x0 > JANELA_MAXIMA || y1 - y0 > JANELA_MAXIMA) {
      throw new Error("Pontos espalhados demais para uma leitura do terreno.");
    }
    const [banda] = await image.readRasters({ window: [x0, y0, x1, y1], samples: [0] });
    const valores = banda as ArrayLike<number>;
    const larguraJanela = x1 - x0;
    const celula = (col: number, lin: number) =>
      valores[(Math.min(lin, altura - 1) - y0) * larguraJanela + (Math.min(col, largura - 1) - x0)];

    return posicoes.map((p) => {
      if (p === null) return Number.NaN;
      const fx = p.c - p.c0;
      const fy = p.r - p.r0;
      const termos: [number, number][] = [
        [celula(p.c0, p.r0), (1 - fx) * (1 - fy)],
        [celula(p.c0 + 1, p.r0), fx * (1 - fy)],
        [celula(p.c0, p.r0 + 1), (1 - fx) * fy],
        [celula(p.c0 + 1, p.r0 + 1), fx * fy],
      ];
      let cota = 0;
      for (const [v, peso] of termos) {
        if (peso === 0) continue;
        if (semDado(v)) return Number.NaN;
        cota += v * peso;
      }
      return cota;
    });
  } finally {
    await tiff.close();
  }
}
