/**
 * Fichas do relatório: um conflito por ficha, ou — com "Agrupar" — uma ficha para o mesmo elemento que bate em vários do
 * mesmo tipo ("Pilar 15x30 bate em 12 elementos do tipo Cobogó"). Regra do dono (06/12/2026): o mesmo elemento pelo GUID
 * de um lado e o mesmo tipo do outro, com `minimo` ou mais conflitos; cada conflito entra numa ficha só e a maior ganha.
 * Só muda o relatório: no teste cada par continua um conflito. PURO.
 */
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";

export const MINIMO_PARA_AGRUPAR = 3;

export type ConflitoAgrupavel = {
  numero: number;
  guidA: string;
  guidB: string;
  classeA: string | null;
  classeB: string | null;
};

/** `lado` = o lado do elemento que se repete (null = ficha de um conflito só). Conflitos em ordem de número. */
export type Ficha<C> = { lado: "a" | "b" | null; conflitos: C[] };

/**
 * As fichas de uma lista (de uma seção do relatório — nunca junta seções), em ordem do menor número de cada uma.
 * Guloso: a candidata com mais conflitos ainda soltos vira ficha; empate = a que começa no menor número.
 */
export function montarFichas<C extends ConflitoAgrupavel>(conflitos: readonly C[], agrupar: boolean, minimo = MINIMO_PARA_AGRUPAR): Ficha<C>[] {
  const ordenados = [...conflitos].sort((x, y) => x.numero - y.numero);
  if (!agrupar) return ordenados.map((c) => ({ lado: null, conflitos: [c] }));
  type Candidata = { lado: "a" | "b"; indices: number[] };
  const candidatas = new Map<string, Candidata>();
  ordenados.forEach((c, i) => {
    const chaves: [string, "a" | "b"][] = [
      [`a|${c.guidA}|${rotuloCategoria(c.classeB)}`, "a"],
      [`b|${c.guidB}|${rotuloCategoria(c.classeA)}`, "b"],
    ];
    for (const [chave, lado] of chaves) {
      const cand = candidatas.get(chave) ?? { lado, indices: [] };
      cand.indices.push(i);
      candidatas.set(chave, cand);
    }
  });
  const usado = new Array<boolean>(ordenados.length).fill(false);
  const fichas: { primeiro: number; ficha: Ficha<C> }[] = [];
  let vivas = [...candidatas.values()].filter((c) => c.indices.length >= minimo);
  while (vivas.length > 0) {
    let melhor: { cand: Candidata; livres: number[] } | null = null;
    for (const cand of vivas) {
      const livres = cand.indices.filter((i) => !usado[i]);
      if (livres.length < minimo) continue;
      // Índices em ordem de número: o primeiro livre é o menor número.
      if (!melhor || livres.length > melhor.livres.length || (livres.length === melhor.livres.length && livres[0] < melhor.livres[0])) {
        melhor = { cand, livres };
      }
    }
    if (!melhor) break;
    for (const i of melhor.livres) usado[i] = true;
    fichas.push({ primeiro: melhor.livres[0], ficha: { lado: melhor.cand.lado, conflitos: melhor.livres.map((i) => ordenados[i]) } });
    vivas = vivas.filter((c) => c !== melhor!.cand && c.indices.filter((i) => !usado[i]).length >= minimo);
  }
  ordenados.forEach((c, i) => {
    if (!usado[i]) fichas.push({ primeiro: i, ficha: { lado: null, conflitos: [c] } });
  });
  return fichas.sort((x, y) => x.primeiro - y.primeiro).map((f) => f.ficha);
}
