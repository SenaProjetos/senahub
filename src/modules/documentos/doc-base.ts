/**
 * Medidas da folha, tipos de banda e de elemento e a criação de documento/elemento novos do Estúdio — sem Zod de
 * propósito: o editor (componente de cliente) importa daqui, e o formato validado (Zod) fica em `schema.ts` (plano
 * docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md). Os tipos vêm de lá só como `import type`.
 */
import type { DocSchema, Elemento, Estilo } from "./schema";

/**
 * Layout de documento em BANDAS (estilo report designer):
 * cabeçalho do relatório → cabeçalho de página/colunas → detalhe (repete
 * por linha da fonte de dados) → rodapé de página → rodapé do relatório.
 * Elementos têm posição absoluta (x/y/w/h) dentro da banda.
 * Página A4 @96dpi: 794×1123px.
 */

export const A4 = { width: 794, height: 1123 } as const;

/** Fator de conversão milímetros → pixels @96dpi (96 / 25.4 ≈ 3.7795). */
export const MM_TO_PX = 96 / 25.4;
export function mmToPx(mm: number): number {
  return Math.round(mm * MM_TO_PX);
}

/**
 * Altura máxima de uma banda: a da MAIOR folha suportada (A0 retrato), não a do A4.
 *
 * O limite era 1123 (altura do A4), o que recusava qualquer modelo em folha grande — e como todo
 * caminho de leitura usa `safeParse` com fallback `docVazio()`, o modelo recusado abria em branco,
 * sem aviso, e um salvar por cima o apagava. Apertar limite aqui invalida modelo já salvo: mexer
 * nisto só sabendo disso.
 */
export const ALTURA_MAX_BANDA = Math.round(1189 * (96 / 25.4));

/**
 * Formatos de folha (ABNT NBR + comuns). Dimensões em retrato (largura × altura mm).
 */
export const FORMATOS_FOLHA: Record<
  string,
  { label: string; larguraMm: number; alturaMm: number }
> = {
  A0: { label: "A0 (841 × 1189 mm)", larguraMm: 841, alturaMm: 1189 },
  A1: { label: "A1 (594 × 841 mm)", larguraMm: 594, alturaMm: 841 },
  A2: { label: "A2 (420 × 594 mm)", larguraMm: 420, alturaMm: 594 },
  A3: { label: "A3 (297 × 420 mm)", larguraMm: 297, alturaMm: 420 },
  A4: { label: "A4 (210 × 297 mm)", larguraMm: 210, alturaMm: 297 },
  A5: { label: "A5 (148 × 210 mm)", larguraMm: 148, alturaMm: 210 },
  Carta: { label: "Carta (216 × 279 mm)", larguraMm: 216, alturaMm: 279 },
};

export const ORIENTACOES = ["retrato", "paisagem"] as const;
export type Orientacao = (typeof ORIENTACOES)[number];

/** Dimensões em px de um formato/orientação (troca largura/altura no paisagem). */
export function dimensoesPx(
  formato: string,
  orientacao: Orientacao,
): { largura: number; altura: number } {
  const f = FORMATOS_FOLHA[formato] ?? FORMATOS_FOLHA.A4;
  const lMm = orientacao === "paisagem" ? f.alturaMm : f.larguraMm;
  const aMm = orientacao === "paisagem" ? f.larguraMm : f.alturaMm;
  return { largura: mmToPx(lMm), altura: mmToPx(aMm) };
}

/** Margens ABNT (NBR): esquerda 25mm p/ encadernação, demais 10mm — em px. */
export function margemAbntPx(): { topo: number; direita: number; baixo: number; esquerda: number } {
  return {
    topo: mmToPx(10),
    direita: mmToPx(10),
    baixo: mmToPx(10),
    esquerda: mmToPx(25),
  };
}

export const TIPOS_BANDA = [
  "cabecalho",
  "cabecalhoPagina",
  "grupoCabecalho",
  "detalhe",
  "grupoRodape",
  "rodapePagina",
  "rodape",
] as const;
export type TipoBanda = (typeof TIPOS_BANDA)[number];

export const BANDA_LABEL: Record<TipoBanda, string> = {
  cabecalho: "Cabeçalho do relatório",
  cabecalhoPagina: "Cabeçalho de colunas",
  grupoCabecalho: "Cabeçalho de grupo",
  detalhe: "Detalhe (repete por linha)",
  grupoRodape: "Rodapé de grupo (subtotal)",
  rodapePagina: "Rodapé de página",
  rodape: "Rodapé do relatório",
};

export const TIPOS_ELEMENTO = [
  "label",
  "campo",
  "paragrafo",
  "assinatura",
  "linha",
  "retangulo",
  "imagem",
  "tabela",
  "qrcode",
] as const;
export type TipoElemento = (typeof TIPOS_ELEMENTO)[number];

/** O estilo de um elemento novo: os `default` de `estiloSchema` (o teste confere que são iguais). */
export const ESTILO_PADRAO: Estilo = {
  fontSize: 12,
  bold: false,
  italic: false,
  align: "left",
  color: "",
  bg: "",
  borderW: 0,
  borderColor: "#1C2D58",
  borderStyle: "solida",
  radius: 0,
  fontFamily: "",
};

export function novoId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function docVazio(): DocSchema {
  const dim = dimensoesPx("A4", "retrato");
  return {
    versao: 1,
    pagina: {
      formato: "A4",
      orientacao: "retrato",
      largura: dim.largura,
      altura: dim.altura,
      margem: { topo: 48, direita: 48, baixo: 48, esquerda: 48 },
    },
    bandas: [
      { id: novoId(), tipo: "cabecalho", altura: 140, elementos: [] },
      { id: novoId(), tipo: "cabecalhoPagina", altura: 32, elementos: [] },
      { id: novoId(), tipo: "detalhe", altura: 28, elementos: [] },
      { id: novoId(), tipo: "rodape", altura: 120, elementos: [] },
    ],
  };
}

export function novoElemento(tipo: TipoElemento, x = 0, y = 0): Elemento {
  const base: Elemento = {
    id: novoId(),
    tipo,
    x,
    y,
    w: 200,
    h: 24,
    texto: "",
    estilo: { ...ESTILO_PADRAO },
    visivel: true,
    travado: false,
  };
  switch (tipo) {
    case "label":
      return { ...base, texto: "Texto" };
    case "campo":
      return { ...base, texto: "[Campo]" };
    case "paragrafo":
      return {
        ...base,
        w: 300,
        h: 80,
        texto: "Parágrafo de texto com quebra automática de linha. Pode conter [Campo] inline.",
      };
    case "assinatura":
      return {
        ...base,
        w: 220,
        h: 56,
        texto: "Assinatura — [Nome]",
        estilo: { ...base.estilo, align: "center", fontSize: 10 },
      };
    case "linha":
      return { ...base, h: 2, estilo: { ...base.estilo, bg: "#1C2D58" } };
    case "retangulo":
      return { ...base, w: 160, h: 60, estilo: { ...base.estilo, borderW: 1 } };
    case "imagem":
      return { ...base, w: 140, h: 60, texto: "/MARCA/logo_completa_light.svg" };
    case "tabela":
      return {
        ...base,
        w: 400,
        h: 120,
        estilo: { ...base.estilo, fontSize: 10 },
        colunas: [
          { campo: "[Disciplina]", titulo: "Disciplina", largura: 2, align: "left" },
          { campo: "[Valor]", titulo: "Valor", largura: 1, align: "right" },
        ],
      };
    case "qrcode":
      // Conteúdo do QR (pode conter tokens — ex.: URL de verificação ou nº do documento).
      return { ...base, w: 96, h: 96, texto: "[NumeroDocumento]" };
  }
}

