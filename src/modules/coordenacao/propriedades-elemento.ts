/**
 * Painel de propriedades do elemento do visualizador 3D (Compatibilização e portal), PURO: o resumo do elemento (nome,
 * categoria, marca), o que é atributo técnico, a formatação dos valores e a busca. A tela só desenha.
 */
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";

export type ParNomeValor = { nome: string; valor: string };
export type GrupoDePropriedades = { nome: string; props: ParNomeValor[] };

/** Atributos que o fragments põe por conta própria: vão para "Identificação", fora da lista principal. */
const TECNICOS = new Set(["_category", "_localId", "_guid"]);

export function ehAtributoTecnico(nome: string): boolean {
  return TECNICOS.has(nome);
}

/** Resumo do topo do painel: o nome do elemento, a categoria em português e a marca (Tag) do IFC. */
export function resumoDoElemento(atributos: readonly ParNomeValor[]): { titulo: string; categoria: string; marca: string | null } {
  const valor = (nome: string) => atributos.find((a) => a.nome === nome)?.valor?.trim() || null;
  const categoria = rotuloCategoria(valor("_category"));
  return { titulo: valor("Name") ?? categoria, categoria, marca: valor("Tag") };
}

/**
 * Valor como a pessoa lê: verdadeiro/falso em português e número longo com no máximo 3 casas, no formato brasileiro
 * (1368.5662452022414 → 1.368,566). Texto e número curto ficam como vieram.
 */
export function formatarValorPropriedade(valor: string): string {
  const v = valor.trim();
  if (/^(true|\.t\.)$/i.test(v)) return "Sim";
  if (/^(false|\.f\.)$/i.test(v)) return "Não";
  if (/^-?\d+\.\d{4,}$/.test(v)) {
    const n = Number(v);
    if (Number.isFinite(n)) return n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
  }
  return valor;
}

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Busca no painel (sem acento, sem caixa): fica a propriedade cujo nome ou valor contém o termo; um grupo cujo NOME
 * contém o termo fica inteiro. Grupo vazio sai.
 */
export function filtrarPropriedades(
  grupos: readonly GrupoDePropriedades[],
  termo: string,
): GrupoDePropriedades[] {
  const t = semAcento(termo.trim());
  if (!t) return grupos.map((g) => ({ nome: g.nome, props: [...g.props] }));
  const saida: GrupoDePropriedades[] = [];
  for (const g of grupos) {
    if (semAcento(g.nome).includes(t)) {
      saida.push({ nome: g.nome, props: [...g.props] });
      continue;
    }
    const props = g.props.filter(
      (p) => semAcento(p.nome).includes(t) || semAcento(p.valor).includes(t) || semAcento(formatarValorPropriedade(p.valor)).includes(t),
    );
    if (props.length > 0) saida.push({ nome: g.nome, props });
  }
  return saida;
}
