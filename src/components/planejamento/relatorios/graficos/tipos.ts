/** Formato comum dos dados dos gráficos dos relatórios. */
export type DadoGrafico = {
  chave: string;
  rotulo: string;
  valor: number;
  /** Segunda série (barras agrupadas: realizado ao lado do orçado). */
  valor2?: number;
  marca?: "parcial" | "estimado";
  /** Texto da dica ao passar o mouse; sem ela, "rótulo: valor". */
  dica?: string;
};

export type PropsGrafico = {
  dados: DadoGrafico[];
  formato: (v: number) => string;
  aoClicar?: (chave: string) => void;
  /** `aria-label` do gráfico: o que ele mostra, em uma frase. */
  descricao: string;
  /** Quanto do dado vale 1 na unidade mostrada (minutos em horas = 60); as marcas do eixo ficam redondas nela. */
  unidade?: number;
};

/** Cores pelos tokens do tema (claro e escuro), em ordem fixa — nunca pela posição no ranking. */
export const CORES_SERIE = ["var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-1)", "var(--color-chart-5)", "var(--color-chart-2)"] as const;
export const COR_OUTROS = "var(--color-muted-foreground)";
export const COR_ALERTA = "var(--color-destructive)";

export const curto = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Teclado nas marcas clicáveis: Enter e Espaço abrem o detalhe; o Espaço não rola a página. */
export function aoTeclar(fn: () => void) {
  return (e: { key: string; preventDefault: () => void }) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    fn();
  };
}

/** Foco visível na marca clicável: o fundo da linha (o elemento `.foco`) acende quando ela recebe o foco pelo teclado. */
export const CLASSE_FOCO = "outline-none focus-visible:[&_.foco]:fill-muted";

/** Com marcas clicáveis o gráfico é um grupo navegável; sem elas, uma imagem com descrição. */
export const papelDoGrafico = (clicavel: boolean) => (clicavel ? "group" : "img");

export const comMarca = (texto: string, marca?: DadoGrafico["marca"]) => (marca ? `${texto} (${marca})` : texto);
