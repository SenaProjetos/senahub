/**
 * Geometria vertical das barras de UMA linha do Gantt — pura, sem React nem I/O, para o desenho
 * (`components/planejamento/gantt-barra.tsx`) e o teste lerem os mesmos números.
 *
 * Planejamento: uma barra de 14 px, centrada (como sempre foi). Controle (decisão de 29/10/2026, opção B):
 * duas barras de 9 px empilhadas — execução em cima, linha de base embaixo — com 2 px entre elas e folga igual
 * acima e abaixo. A espessura é a MESMA em toda linha, tenha ela base ou não (a faixa da base fica vazia nas
 * linhas criadas depois da aprovação), para o gráfico não alternar 9/14 px de uma linha para outra.
 */

export type ModoBarra = "planejamento" | "controle";

export type GeometriaDaBarra = {
  execTop: number;
  execAltura: number;
  /** `null` fora do controle: lá não há barra de base. */
  baseTop: number | null;
  baseAltura: number | null;
};

const ALTURA_PLANEJAMENTO = 14;
const ALTURA_CONTROLE = 9;
const ENTRE_BARRAS = 2;

export function geometriaDasBarras(modo: ModoBarra, rowH: number): GeometriaDaBarra {
  if (modo === "planejamento") {
    return { execTop: Math.round((rowH - ALTURA_PLANEJAMENTO) / 2), execAltura: ALTURA_PLANEJAMENTO, baseTop: null, baseAltura: null };
  }
  const execTop = Math.floor((rowH - (2 * ALTURA_CONTROLE + ENTRE_BARRAS)) / 2);
  return {
    execTop,
    execAltura: ALTURA_CONTROLE,
    baseTop: execTop + ALTURA_CONTROLE + ENTRE_BARRAS,
    baseAltura: ALTURA_CONTROLE,
  };
}

export type GeometriaDoAgrupamento = {
  /** Barra preta do agrupamento. */
  barraTop: number;
  barraAltura: number;
  /** Triângulos das pontas, logo abaixo da barra (a altura é a da borda superior do triângulo). */
  pontaTop: number;
  pontaAltura: number;
};

/**
 * O agrupamento: barra preta com as pontas. No planejamento, o desenho de sempre (barra em 8, pontas em 14).
 * No controle ele se encaixa na faixa da execução (4–13 para linha de 28) e não invade a faixa da base.
 */
export function geometriaDoAgrupamento(modo: ModoBarra, rowH: number): GeometriaDoAgrupamento {
  if (modo === "planejamento") return { barraTop: 8, barraAltura: 6, pontaTop: 14, pontaAltura: 6 };
  const { execTop, execAltura } = geometriaDasBarras("controle", rowH);
  const barraAltura = 4;
  return { barraTop: execTop, barraAltura, pontaTop: execTop + barraAltura, pontaAltura: execAltura - barraAltura };
}

export type FaixaHorizontal = { x: number; largura: number };

/**
 * Dividir tarefa: os pedaços da barra (um por trecho de trabalho do motor) e os vãos entre eles (a pausa, desenhada como
 * um tracejado fino). Cada pedaço vai do canto esquerdo do 1º dia ao canto direito do último; o vão vai do fim de um
 * pedaço ao começo do seguinte.
 */
export function segmentosDaBarra(
  trechos: readonly { inicio: string; fim: string }[],
  escala: { xDe(dia: string): number; pxPorDia: number },
): { pedacos: FaixaHorizontal[]; pausas: FaixaHorizontal[] } {
  const pedacos = trechos.map((t) => {
    const x = escala.xDe(t.inicio);
    return { x, largura: Math.max(escala.pxPorDia, escala.xDe(t.fim) + escala.pxPorDia - x) };
  });
  const pausas: FaixaHorizontal[] = [];
  for (let i = 1; i < pedacos.length; i++) {
    const de = pedacos[i - 1].x + pedacos[i - 1].largura;
    pausas.push({ x: de, largura: Math.max(0, pedacos[i].x - de) });
  }
  return { pedacos, pausas };
}

/**
 * Os pedaços a desenhar DENTRO da barra inteira (`barra` = do início ao término, na mesma escala), ou `null` quando os
 * trechos são a própria barra (um pedaço só, sem vão) — aí se desenha a barra de sempre. O 1º pedaço pode começar depois do
 * início (tarefa começada empurrada pela Data de Status): esse vão inicial também entra nos `vaos`. A regra é uma só para o
 * Gantt da EAP, a tela por pessoa e o Planejamento geral.
 */
export function pedacosNaBarra(
  trechos: readonly { inicio: string; fim: string }[],
  escala: { xDe(dia: string): number; pxPorDia: number },
  barra: { x: number; w: number },
): { pedacos: FaixaHorizontal[]; vaos: FaixaHorizontal[] } | null {
  if (trechos.length === 0) return null;
  const { pedacos, pausas: vaos } = segmentosDaBarra(trechos, escala);
  const emPedacos = pedacos.length > 1 || Math.abs(pedacos[0].x - barra.x) > 0.5 || Math.abs(pedacos[0].largura - barra.w) > 0.5;
  if (!emPedacos) return null;
  if (pedacos[0].x - barra.x > 0.5) vaos.unshift({ x: barra.x, largura: pedacos[0].x - barra.x });
  return { pedacos, vaos };
}

/** Os trechos cortados nas bordas da janela desenhada (o que fica todo fora some). */
export function cortarTrechos<T extends { inicio: string; fim: string }>(trechos: readonly T[], de: string, ate: string): { inicio: string; fim: string }[] {
  return trechos
    .filter((t) => t.fim >= de && t.inicio <= ate)
    .map((t) => ({ inicio: t.inicio < de ? de : t.inicio, fim: t.fim > ate ? ate : t.fim }));
}

/** Quanto de cada pedaço o avanço pinta: o % vale sobre a soma das larguras e enche os pedaços na ordem. */
export function avancoNosPedacos(pedacos: readonly FaixaHorizontal[], progresso: number): number[] {
  const total = pedacos.reduce((s, p) => s + p.largura, 0);
  let resta = (total * Math.min(100, Math.max(0, progresso))) / 100;
  return pedacos.map((p) => {
    const pinta = Math.min(p.largura, resta);
    resta -= pinta;
    return pinta;
  });
}
