/**
 * Coordenação BIM — escolha do ponto de snap (puro): vértice, PONTO MÉDIO de aresta
 * ou ponto sobre a aresta. O fragments devolve o acerto e, quando é aresta, os dois
 * extremos dela; aqui se decide se o cursor está perto o bastante do meio da aresta
 * (em pixels de tela) para grudar nele — como o "midpoint" do AutoCAD.
 */
import type { Vec3 } from "@/modules/coordenacao/viewer/coords";

export type TipoSnap = "vertice" | "meio" | "aresta";

export type AcertoSnap = {
  ponto: Vec3;
  /** Classe do fragments: 0 = vértice, 1 = aresta, 2 = face. */
  classe: number;
  aresta?: { p1: Vec3; p2: Vec3 };
};

/** Raio, em pixels, em que o cursor gruda no meio da aresta. */
export const RAIO_MEIO_PX = 12;

/**
 * Ponto final do snap. `naTela` projeta um ponto 3D para pixels; `cursor` é a
 * posição do mouse. Vértice ganha sempre; numa aresta, o meio ganha quando está a
 * até `raioPx` do cursor; senão fica o ponto sobre a aresta.
 */
export function escolherSnap(
  acerto: AcertoSnap,
  naTela: (p: Vec3) => [number, number],
  cursor: [number, number],
  raioPx = RAIO_MEIO_PX,
): { ponto: Vec3; tipo: TipoSnap } {
  if (acerto.classe === 0) return { ponto: acerto.ponto, tipo: "vertice" };
  if (acerto.aresta) {
    const { p1, p2 } = acerto.aresta;
    const meio: Vec3 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2, (p1[2] + p2[2]) / 2];
    const [mx, my] = naTela(meio);
    if (Math.hypot(mx - cursor[0], my - cursor[1]) <= raioPx) return { ponto: meio, tipo: "meio" };
  }
  return { ponto: acerto.ponto, tipo: "aresta" };
}

/** O nome que aparece ao lado do símbolo — o símbolo sozinho não basta para quem não conhece o padrão do CAD. */
export const ROTULO_DO_SNAP: Record<TipoSnap, string> = {
  vertice: "Vértice",
  meio: "Meio da aresta",
  aresta: "Aresta",
};

/**
 * O símbolo do snap como no AutoCAD e no Revit (SVG, `tamanho` px): quadrado vazado no vértice, triângulo no meio da
 * aresta e "X" sobre a aresta. Contorno escuro por baixo do traço claro: legível no céu e no modelo.
 */
export function svgDoSnap(tipo: TipoSnap, tamanho = 16): string {
  const m = 2;
  const f = tamanho - m;
  const forma =
    tipo === "vertice"
      ? `<rect x="${m}" y="${m}" width="${f - m}" height="${f - m}" fill="none"/>`
      : tipo === "meio"
        ? `<polygon points="${tamanho / 2},${m} ${f},${f} ${m},${f}" fill="none"/>`
        : `<path d="M${m} ${m}L${f} ${f}M${f} ${m}L${m} ${f}" fill="none"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tamanho}" height="${tamanho}" viewBox="0 0 ${tamanho} ${tamanho}" aria-hidden="true">` +
    `<g stroke="#0b1220" stroke-width="4" stroke-linejoin="round">${forma}</g>` +
    `<g stroke="${COR_DO_SNAP[tipo]}" stroke-width="2" stroke-linejoin="round">${forma}</g></svg>`
  );
}

/** Cor do traço de cada tipo (o ciano e o amarelo de antes; rosa na aresta, longe do laranja da medição). */
export const COR_DO_SNAP: Record<TipoSnap, string> = {
  vertice: "#22d3ee",
  meio: "#facc15",
  aresta: "#f472b6",
};
