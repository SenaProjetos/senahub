/**
 * Cor única por modelo no visualizador 3D (puro): para analisar várias disciplinas juntas, cada uma numa cor só —
 * estrutura em vermelho, elétrica em amarelo, hidráulica em azul — e achar as interferências de relance.
 */
import { keyDisciplina, type DisciplinaKey } from "@/lib/disciplinas-core";

export type CorDoModelo = "vermelho" | "amarelo" | "azul" | "verde" | "laranja" | "roxo" | "ciano" | "cinza";

/** A paleta, na ordem da tela. Cores fortes e distintas entre si, que continuam legíveis com a luz do sol. */
export const CORES_DO_MODELO: readonly { id: CorDoModelo; rotulo: string; hex: number }[] = [
  { id: "vermelho", rotulo: "Vermelho", hex: 0xd62828 },
  { id: "amarelo", rotulo: "Amarelo", hex: 0xf2c40f },
  { id: "azul", rotulo: "Azul", hex: 0x1f6fd1 },
  { id: "verde", rotulo: "Verde", hex: 0x2e9e4f },
  { id: "laranja", rotulo: "Laranja", hex: 0xf07c1a },
  { id: "roxo", rotulo: "Roxo", hex: 0x8a4fd1 },
  { id: "ciano", rotulo: "Ciano", hex: 0x17b3c4 },
  { id: "cinza", rotulo: "Cinza", hex: 0xb8bec6 },
];

const POR_DISCIPLINA: Record<DisciplinaKey, CorDoModelo> = {
  arquitetura: "cinza",
  estrutural: "vermelho",
  fundacoes: "vermelho",
  hidrossanitario: "azul",
  drenagem: "azul",
  eletrico: "amarelo",
  spda: "amarelo",
  subestacao: "amarelo",
  incendio: "laranja",
  climatizacao: "verde",
  gas: "ciano",
  terraplenagem: "cinza",
  topografia: "cinza",
  pavimentacao: "cinza",
  acustica: "roxo",
  orcamento: "cinza",
  telecom: "roxo",
  seguranca: "roxo",
  outra: "cinza",
};

/** A cor de cada disciplina em "Cores por disciplina" (pelo nome, tolerante a acento e variações). */
export function corDaDisciplina(nomeDisciplina: string): CorDoModelo {
  return POR_DISCIPLINA[keyDisciplina(nomeDisciplina)];
}

/** O hex de uma cor da paleta (null = cores do IFC). */
export function hexDaCor(cor: CorDoModelo | null | undefined): number | null {
  if (!cor) return null;
  return CORES_DO_MODELO.find((c) => c.id === cor)?.hex ?? null;
}

/** "#d62828" de um hex (para a amostra na tela). */
export function cssDaCor(hex: number): string {
  return `#${hex.toString(16).padStart(6, "0")}`;
}
