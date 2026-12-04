/**
 * Sugestão de tarefa do dicionário pelo nome da linha — PURO. Usada na importação do MS Project e na classificação
 * assistida (R18). Nunca "chuta": reaproveita o reconhecimento por nome das disciplinas e fases (`acharNoCatalogo`: exato,
 * parecido) dentro da disciplina da linha, e só sugere — quem confirma é gente.
 */
import { acharNoCatalogo, chaveDeNome } from "../modelos/mapeamento";
import { CODIGO_GEN } from "./regras";

export type ItemSugestao = { codigo: string; nome: string; disciplinaCatalogoId: string | null; ativo: boolean };
export type ComoSugeriu = "lembrado" | "exato" | "parecido" | "marco" | "nenhum";

/** Chave da memória de escolhas: a disciplina entra porque "Elaboração de pranchas" existe em várias. */
export function chaveDaMemoria(nome: string, disciplinaCatalogoId: string | null): string {
  return `${disciplinaCatalogoId ?? "-"}|${chaveDeNome(nome)}`;
}

export function sugerirItem(
  l: { nome: string; disciplinaCatalogoId: string | null; tipoEap: string },
  itens: readonly ItemSugestao[],
  memoria: Readonly<Record<string, string>>,
): { codigo: string; como: ComoSugeriu } {
  const ativos = itens.filter((i) => i.ativo);
  // GEN nunca vale como lembrança: senão a tarefa criada depois (pelo pedido) nunca seria sugerida para aquele nome.
  const lembrado = memoria[chaveDaMemoria(l.nome, l.disciplinaCatalogoId)];
  if (lembrado && lembrado !== CODIGO_GEN && ativos.some((i) => i.codigo === lembrado)) return { codigo: lembrado, como: "lembrado" };
  if (l.tipoEap === "mrc") return { codigo: CODIGO_GEN, como: "marco" };

  const candidatos = ativos.filter((i) => i.codigo !== CODIGO_GEN);
  if (!l.disciplinaCatalogoId) {
    // Sem disciplina não há como desempatar: só o nome exato e único.
    const chave = chaveDeNome(l.nome);
    const exatos = candidatos.filter((i) => chaveDeNome(i.nome) === chave);
    return exatos.length === 1 ? { codigo: exatos[0].codigo, como: "exato" } : { codigo: CODIGO_GEN, como: "nenhum" };
  }
  const daDisciplina = candidatos.filter((i) => !i.disciplinaCatalogoId || i.disciplinaCatalogoId === l.disciplinaCatalogoId);
  const catalogo = daDisciplina.map((i) => ({ id: i.codigo, nome: i.nome }));
  const achado = acharNoCatalogo(l.nome, catalogo);
  if (!achado || (achado.como !== "exato" && achado.como !== "parecido")) return { codigo: CODIGO_GEN, como: "nenhum" };
  // "Nunca chuta": parecido com outro candidato também parecido não sugere (vários começam com "Modelagem…").
  if (achado.como === "parecido") {
    const outro = acharNoCatalogo(l.nome, catalogo.filter((c) => c.id !== achado.item.id));
    if (outro && outro.como === "parecido") return { codigo: CODIGO_GEN, como: "nenhum" };
  }
  return { codigo: achado.item.id, como: achado.como };
}
