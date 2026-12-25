/**
 * Itens do estudo de vento que o engenheiro confirma: os automáticos (V0, S1 por direção, pareamento dos modelos,
 * faixas, eixos, cota do terreno) e as escolhas que nascem com um padrão. A confirmação guarda a ASSINATURA do valor confirmado: mudou o valor, a assinatura não bate
 * e o item volta a pendente. Puro: sem I/O.
 */

export type ItemConfirmavel =
  | "v0"
  | "s1_0"
  | "s1_90"
  | "s1_180"
  | "s1_270"
  | "pareamento"
  | "faixas"
  | "eixos"
  | "cota_terreno"
  | "escolhas"
  | "cpi"
  | "obstrucao"
  | "leituras_tabela";

/** Ordem fixa (a da tela e a da memória). */
export const ITENS_CONFIRMAVEIS: readonly ItemConfirmavel[] = [
  "v0",
  "s1_0",
  "s1_90",
  "s1_180",
  "s1_270",
  "pareamento",
  "faixas",
  "eixos",
  "cota_terreno",
  "escolhas",
  "cpi",
  // No fim: a ordem dos itens que já existiam (tela e memória dos estudos gravados) não muda.
  "obstrucao",
  "leituras_tabela",
];

export const ROTULO_ITEM_CONFIRMAVEL: Record<ItemConfirmavel, string> = {
  v0: "Velocidade básica V0",
  s1_0: "Fator S1 — vento a 0°",
  s1_90: "Fator S1 — vento a 90°",
  s1_180: "Fator S1 — vento a 180°",
  s1_270: "Fator S1 — vento a 270°",
  pareamento: "Pareamento dos pavimentos (estrutural × arquitetura)",
  faixas: "Faixas (embasamento e torre)",
  eixos: "Eixos U/V do prédio",
  cota_terreno: "Cota do terreno (z = 0)",
  escolhas: "Escolhas (categoria, S3, turbulência, vizinhança, fv, Ct e sistema estrutural)",
  cpi: "Pressão interna (cpi)",
  obstrucao: "Obstrução sob ou junto à cobertura (decide o método)",
  leituras_tabela: "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico",
};

/** Rótulos do estudo de vento em galpão: as escolhas dele são outras (classe, cpi à parte, sem sistema estrutural). */
export const ROTULO_ITEM_CONFIRMAVEL_GALPAO: Record<ItemConfirmavel, string> = {
  ...ROTULO_ITEM_CONFIRMAVEL,
  escolhas: "Escolhas (categoria, classe, S3 e demais parâmetros do cálculo)",
};

/**
 * Rótulos do estudo de vento em cobertura isolada: os do galpão. A obstrução (só a cobertura a confirma) já está na base;
 * o cpi não é confirmado (no método 2 ele é o de obstrução, fixo pela norma).
 */
export const ROTULO_ITEM_CONFIRMAVEL_COBERTURA: Record<ItemConfirmavel, string> = ROTULO_ITEM_CONFIRMAVEL_GALPAO;

export type Confirmacao = {
  assinatura: string;
  por: string;
  em: string;
  /** Só em `leituras_tabela`: obrigatória quando há extrapolação ou extensão de norma. */
  justificativa?: string;
};

/** JSON com as chaves dos objetos em ordem alfabética (a ordem dos arrays conta). */
function jsonEstavel(valor: unknown): string {
  if (Array.isArray(valor)) return `[${valor.map((v) => (v === undefined ? "null" : jsonEstavel(v))).join(",")}]`;
  if (valor !== null && typeof valor === "object") {
    const obj = valor as Record<string, unknown>;
    const partes = Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${jsonEstavel(obj[k])}`);
    return `{${partes.join(",")}}`;
  }
  return JSON.stringify(valor) ?? "null";
}

/** Assinatura do valor de um item: o item mais o JSON estável do valor. */
export function assinaturaDoItem(item: ItemConfirmavel, valor: unknown): string {
  return `${item}:${jsonEstavel(valor)}`;
}

/**
 * Itens presentes em `atuais` (valor ≠ undefined) que não têm confirmação ou cuja confirmação é de outro valor.
 * Na ordem de `ITENS_CONFIRMAVEIS`.
 */
export function pendentesDeConfirmacao(
  atuais: Partial<Record<ItemConfirmavel, unknown>>,
  confirmados: Partial<Record<ItemConfirmavel, Confirmacao>>,
): ItemConfirmavel[] {
  return ITENS_CONFIRMAVEIS.filter(
    (item) => atuais[item] !== undefined && confirmados[item]?.assinatura !== assinaturaDoItem(item, atuais[item]),
  );
}
