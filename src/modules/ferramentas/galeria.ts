/**
 * Agrupamento da galeria de ferramentas dentro de uma disciplina. Puro e client-safe: a galeria (`galeria-view.tsx`)
 * desenha cada bloco; as de um mesmo `assunto` ficam juntas sob o subtítulo dele.
 */

import type { FerramentaMeta } from "./registry";

/** `assunto` nulo = a lista solta (ferramentas sem assunto). */
export type BlocoDaGaleria = { assunto: string | null; ferramentas: FerramentaMeta[] };

/**
 * Blocos da galeria: primeiro a lista solta (sem assunto), depois um bloco por assunto, na ordem em que cada assunto
 * aparece. A ordem das ferramentas dentro do bloco é a de `metas`. Bloco vazio não sai.
 */
export function agruparPorAssunto(metas: FerramentaMeta[]): BlocoDaGaleria[] {
  const soltas: FerramentaMeta[] = [];
  const porAssunto = new Map<string, FerramentaMeta[]>();
  for (const f of metas) {
    if (!f.assunto) {
      soltas.push(f);
      continue;
    }
    const lista = porAssunto.get(f.assunto);
    if (lista) lista.push(f);
    else porAssunto.set(f.assunto, [f]);
  }
  const blocos: BlocoDaGaleria[] = soltas.length > 0 ? [{ assunto: null, ferramentas: soltas }] : [];
  for (const [assunto, ferramentas] of porAssunto) blocos.push({ assunto, ferramentas });
  return blocos;
}
