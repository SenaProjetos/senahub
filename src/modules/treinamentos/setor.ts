import { SETORES_GUIA, acharSetorGuia } from "@/lib/guias";

/** O setor de um vídeo é a chave de `SETORES_GUIA` — nada de lista própria (spec, antiobjetivos). Puro. */
export function setorValido(chave: string): boolean {
  return acharSetorGuia(chave) !== undefined;
}

export function tituloDoSetor(chave: string): string {
  return acharSetorGuia(chave)?.titulo ?? chave;
}

/** Posição do setor no catálogo dos Guias; desconhecido vai para o fim. */
export function ordemDoSetor(chave: string): number {
  const i = SETORES_GUIA.findIndex((s) => s.chave === chave);
  return i === -1 ? SETORES_GUIA.length : i;
}
