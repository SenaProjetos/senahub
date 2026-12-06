/**
 * Os números da capa do relatório (e da aba Resumo do Excel): totais por gravidade e situação e as barras por pavimento,
 * tipo de par e responsável. Cada barra guarda o menor número de conflito do grupo, para a capa levar à ficha. PURO.
 */
import type { AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { GRAVIDADES, gravidadeDe, type Gravidade } from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { lerElemento } from "@/modules/coordenacao/conflitos/relatorio/elemento";
import { SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

export type ConflitoDoResumo = {
  numero: number;
  profundidade: number;
  situacao: Situacao;
  pavimento: string | null;
  responsavel: string | null;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
};

export type Barra = { rotulo: string; total: number; primeiro: number | null };

export type ResumoDoRelatorio = {
  total: number;
  porGravidade: Record<Gravidade, number>;
  porSituacao: { situacao: Situacao; total: number }[];
  porPavimento: Barra[];
  porTipo: Barra[];
  porResponsavel: Barra[];
};

export const SEM_PAVIMENTO_RESUMO = "Sem pavimento";
export const SEM_RESPONSAVEL_RESUMO = "Sem responsável";
/** Barras por bloco na capa; o que passa vira "Outros". */
export const MAXIMO_BARRAS = 6;

function barras(itens: readonly { chave: string; numero: number }[], maximo: number): Barra[] {
  const mapa = new Map<string, Barra>();
  for (const { chave, numero } of itens) {
    const b = mapa.get(chave) ?? { rotulo: chave, total: 0, primeiro: null };
    b.total++;
    b.primeiro = b.primeiro === null ? numero : Math.min(b.primeiro, numero);
    mapa.set(chave, b);
  }
  const ordem = [...mapa.values()].sort((x, y) => y.total - x.total || x.rotulo.localeCompare(y.rotulo, "pt-BR"));
  if (ordem.length <= maximo) return ordem;
  const fora = ordem.slice(maximo - 1);
  return [
    ...ordem.slice(0, maximo - 1),
    { rotulo: `Outros (${fora.length})`, total: fora.reduce((s, b) => s + b.total, 0), primeiro: null },
  ];
}

/** "Parede × Viga" — o tipo de elemento de cada lado, na ordem A × B. */
export function tipoDoPar(c: Pick<ConflitoDoResumo, "nomeA" | "nomeB" | "classeA" | "classeB">): string {
  return `${lerElemento(c.nomeA, c.classeA).categoria} × ${lerElemento(c.nomeB, c.classeB).categoria}`;
}

export function resumoDoRelatorio(
  conflitos: readonly ConflitoDoResumo[],
  ajustes: Pick<AjustesRelatorio, "leveAteCm" | "mediaAteCm">,
  maximo = MAXIMO_BARRAS,
): ResumoDoRelatorio {
  const porGravidade = Object.fromEntries(GRAVIDADES.map((g) => [g, 0])) as Record<Gravidade, number>;
  const situacoes = new Map<Situacao, number>();
  for (const c of conflitos) {
    porGravidade[gravidadeDe(c.profundidade, ajustes)]++;
    situacoes.set(c.situacao, (situacoes.get(c.situacao) ?? 0) + 1);
  }
  return {
    total: conflitos.length,
    porGravidade,
    porSituacao: SITUACOES.filter((s) => situacoes.has(s)).map((s) => ({ situacao: s, total: situacoes.get(s)! })),
    porPavimento: barras(conflitos.map((c) => ({ chave: c.pavimento?.trim() || SEM_PAVIMENTO_RESUMO, numero: c.numero })), maximo),
    porTipo: barras(conflitos.map((c) => ({ chave: tipoDoPar(c), numero: c.numero })), maximo),
    porResponsavel: barras(conflitos.map((c) => ({ chave: c.responsavel ?? SEM_RESPONSAVEL_RESUMO, numero: c.numero })), maximo),
  };
}
