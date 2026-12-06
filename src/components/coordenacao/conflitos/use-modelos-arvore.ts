"use client";

import { useEffect, useRef, useState } from "react";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import type { ElementoDaArvore, ModeloDaArvore } from "@/modules/coordenacao/conflitos/arvore-selecao";

/** Um modelo carregado, como a árvore precisa: a série é o que a regra guarda. */
export type ModeloParaArvore = { uploadId: string; serie: string; rotulo: string };

/**
 * Elementos de um modelo carregado para a árvore de seleção: o índice do motor (pavimento e classe) e o Name do IFC (o
 * tipo). As duas leituras ficam em cache no motor; esta função só monta.
 */
export async function modeloDaArvore(engine: ViewerEngine, m: ModeloParaArvore): Promise<ModeloDaArvore> {
  const indice = await engine.indiceDoModelo(m.uploadId);
  const nomes = await engine.nomesDoModelo(m.uploadId);
  const vistos = new Set<number>();
  const elementos: ElementoDaArvore[] = [];
  for (const e of indice) {
    if (vistos.has(e.localId)) continue;
    vistos.add(e.localId);
    elementos.push({ localId: e.localId, pavimento: e.pavimentoNome, classe: e.category, nome: nomes.get(e.localId) ?? null });
  }
  return { uploadId: m.uploadId, serie: m.serie, rotulo: m.rotulo, elementos };
}

/**
 * A árvore de todos os modelos carregados. Lê cada modelo uma vez (cache por upload) e devolve na ordem recebida;
 * `carregando` enquanto algum ainda está sendo lido (ler os nomes de um modelo grande leva alguns segundos).
 */
export function useModelosDaArvore(engine: ViewerEngine | null, modelos: readonly ModeloParaArvore[]) {
  const cache = useRef(new Map<string, ModeloDaArvore>());
  const [prontos, setProntos] = useState<ModeloDaArvore[]>([]);
  const [carregando, setCarregando] = useState(false);
  const chave = modelos.map((m) => m.uploadId).join("|");

  useEffect(() => {
    if (!engine) return;
    let cancelado = false;
    const faltam = modelos.filter((m) => !cache.current.has(m.uploadId));
    const publicar = () =>
      setProntos(modelos.map((m) => cache.current.get(m.uploadId)).filter((x): x is ModeloDaArvore => !!x));
    publicar();
    if (faltam.length === 0) {
      setCarregando(false);
      return;
    }
    setCarregando(true);
    void (async () => {
      for (const m of faltam) {
        try {
          cache.current.set(m.uploadId, await modeloDaArvore(engine, m));
        } catch {
          // Modelo saiu no meio da leitura: some da árvore.
        }
        if (cancelado) return;
        publicar();
      }
      if (!cancelado) setCarregando(false);
    })();
    return () => {
      cancelado = true;
    };
    // `chave` resume a lista de modelos; a lista em si muda de identidade a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, chave]);

  return { modelos: prontos, carregando };
}
