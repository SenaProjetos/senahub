import "server-only";

import { LruCache } from "@/lib/cache";
import { buscarCep } from "@/lib/cep";

import { cepDaBusca, consultaDoCep, criarFila, normalizarBusca, paraResultados, urlNominatim, type ResultadoEndereco } from "./regras";

/**
 * Consulta ao Nominatim (OpenStreetMap) pelo servidor: uma fila para o sistema inteiro (1 por segundo, regra do
 * serviço), cache de 24 h e tempo limite de 8 s. O User-Agent só identifica o programa: nenhum nome ou e-mail de pessoa
 * sai daqui, só o texto digitado.
 */
const cache = new LruCache<string, ResultadoEndereco[]>({ max: 500, ttlMs: 24 * 60 * 60_000 });
const fila = criarFila(1100);
/** Acima disto esperando, recusa: cada busca nova esperaria mais de 5 s (1 por segundo). */
const MAXIMO_NA_FILA = 5;
const USER_AGENT = "SenaHub/1.0 (ERP interno de escritório de engenharia)";

export type BuscaEndereco = { ok: true; resultados: ResultadoEndereco[] } | { ok: false; motivo: string };

export async function buscarEndereco(texto: string): Promise<BuscaEndereco> {
  const busca = normalizarBusca(texto);
  if (!busca) return { ok: false, motivo: "Digite pelo menos 3 letras do endereço." };

  const cep = cepDaBusca(busca);
  let consulta = busca;
  if (cep) {
    const endereco = await buscarCep(cep);
    if (!endereco) return { ok: false, motivo: "CEP não encontrado (ou o serviço de CEP não respondeu). Tente pelo endereço." };
    consulta = consultaDoCep(endereco);
  }

  const chave = consulta.toLocaleLowerCase("pt-BR");
  const guardado = cache.get(chave);
  if (guardado) return { ok: true, resultados: guardado };

  if (fila.pendentes() >= MAXIMO_NA_FILA) return { ok: false, motivo: "Muitas buscas de endereço ao mesmo tempo. Tente em instantes." };
  try {
    const resultados = await fila(async () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 8000);
      try {
        const res = await fetch(urlNominatim(consulta), { signal: ctrl.signal, headers: { "User-Agent": USER_AGENT } });
        if (!res.ok) throw new Error(`Nominatim ${res.status}`);
        return paraResultados(await res.json());
      } finally {
        clearTimeout(t);
      }
    });
    // Vazio não fica guardado: o endereço pode entrar no OpenStreetMap, ou o vazio pode ter sido falha do serviço.
    if (resultados.length > 0) cache.set(chave, resultados);
    return { ok: true, resultados };
  } catch (erro) {
    console.error("[busca-endereco]", erro instanceof Error ? erro.message : erro);
    return { ok: false, motivo: "O serviço de endereços (OpenStreetMap) não respondeu. Tente de novo ou digite as coordenadas." };
  }
}
