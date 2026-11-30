import { chaveMatch } from "@/lib/import/valores";

import type { Capitulo } from "./capitulos";

/** Busca da lista: todos os termos precisam aparecer no título, na descrição ou num capítulo, sem acento nem caixa. */
export function casaBusca(v: { titulo: string; descricao: string | null; capitulos: Capitulo[] }, q: string): boolean {
  const termos = chaveMatch(q).split(" ").filter(Boolean);
  if (termos.length === 0) return true;
  const alvo = chaveMatch([v.titulo, v.descricao ?? "", ...v.capitulos.map((c) => c.titulo)].join(" "));
  return termos.every((t) => alvo.includes(t));
}
