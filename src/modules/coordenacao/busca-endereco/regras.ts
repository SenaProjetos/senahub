/**
 * Busca por endereço (Nominatim, OpenStreetMap) — regras puras: o texto da busca, o CEP sozinho, a URL, a leitura da
 * resposta e a fila que espaça as consultas (o Nominatim aceita no máximo 1 por segundo). O I/O está em `service.ts`.
 */
import type { EnderecoCep } from "@/lib/cep";

/** Quão perto do endereço o ponto cai: no número, na rua, no bairro, na cidade ou mais longe. */
export type PrecisaoEndereco = "numero" | "rua" | "bairro" | "cidade" | "aproximada";

export type ResultadoEndereco = { rotulo: string; latitude: number; longitude: number; precisao: PrecisaoEndereco };

export const MAXIMO_RESULTADOS = 5;
const MINIMO_CARACTERES = 3;
const MAXIMO_CARACTERES = 200;

export function normalizarBusca(texto: string): string | null {
  const t = texto.replace(/\s+/g, " ").trim().slice(0, MAXIMO_CARACTERES).trim();
  return t.length >= MINIMO_CARACTERES ? t : null;
}

/** Os 8 dígitos quando o texto é só um CEP (com ou sem ponto e traço); senão nulo. */
export function cepDaBusca(texto: string): string | null {
  const t = texto.trim();
  if (!/^[\d.\-\s]+$/.test(t)) return null;
  const digitos = t.replace(/\D/g, "");
  return digitos.length === 8 ? digitos : null;
}

/** O endereço do CEP como texto de busca: rua, cidade - UF (CEP geral da cidade não tem rua). */
export function consultaDoCep(e: EnderecoCep): string {
  const lugar = `${e.cidade} - ${e.uf}`;
  return e.logradouro.trim() ? `${e.logradouro.trim()}, ${lugar}` : lugar;
}

export function urlNominatim(consulta: string): string {
  const u = new URL("https://nominatim.openstreetmap.org/search");
  u.searchParams.set("q", consulta);
  u.searchParams.set("format", "jsonv2");
  u.searchParams.set("addressdetails", "1");
  u.searchParams.set("countrycodes", "br");
  u.searchParams.set("limit", String(MAXIMO_RESULTADOS));
  u.searchParams.set("accept-language", "pt-BR");
  return u.toString();
}

const RUA = new Set(["road", "building", "house", "amenity", "shop", "office", "place", "leisure", "tourism", "man_made"]);
const BAIRRO = new Set(["suburb", "neighbourhood", "quarter", "city_district", "borough", "hamlet", "residential"]);
const CIDADE = new Set(["city", "town", "village", "municipality"]);

/**
 * A precisão vem do `place_rank` do Nominatim (30 = objeto, 26–27 = via, 17–25 = bairro, 12–16 = cidade): numa via o
 * `addresstype` é o tipo dela ("primary", "residential"…), não "road". Sem `place_rank`, pelo `addresstype`.
 */
function precisaoDe(item: Record<string, unknown>): PrecisaoEndereco {
  const rank = Number(item.place_rank);
  if (Number.isFinite(rank) && item.place_rank != null) {
    const numero = Boolean((item.address as Record<string, unknown> | undefined)?.house_number);
    if (rank >= 28) return numero ? "numero" : "rua";
    if (rank >= 26) return "rua";
    if (rank >= 17) return "bairro";
    if (rank >= 12) return "cidade";
    return "aproximada";
  }
  const tipo = String(item.addresstype ?? item.type ?? "");
  const endereco = (item.address ?? {}) as Record<string, unknown>;
  if (endereco.house_number && (RUA.has(tipo) || item.type === "house")) return "numero";
  if (RUA.has(tipo)) return "rua";
  if (BAIRRO.has(tipo)) return "bairro";
  if (CIDADE.has(tipo)) return "cidade";
  return "aproximada";
}

/** Lê a resposta do Nominatim: só itens com coordenada válida, sem repetir ponto nem nome, até 5. */
export function paraResultados(json: unknown): ResultadoEndereco[] {
  if (!Array.isArray(json)) return [];
  const saida: ResultadoEndereco[] = [];
  const vistos = new Set<string>();
  for (const bruto of json) {
    if (!bruto || typeof bruto !== "object") continue;
    const item = bruto as Record<string, unknown>;
    const latitude = Number(Number(item.lat).toFixed(6));
    const longitude = Number(Number(item.lon).toFixed(6));
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) continue;
    if (item.lat == null || item.lon == null) continue;
    const chave = `${latitude},${longitude}`;
    const rotulo = String(item.display_name ?? chave);
    // Mesmo ponto, ou mesmo nome (uma rua partida em trechos no OpenStreetMap): fica o primeiro, o mais relevante.
    if (vistos.has(chave) || vistos.has(rotulo)) continue;
    vistos.add(chave).add(rotulo);
    saida.push({ rotulo, latitude, longitude, precisao: precisaoDe(item) });
    if (saida.length === MAXIMO_RESULTADOS) break;
  }
  return saida;
}

/**
 * Fila que roda uma tarefa por vez, com pelo menos `intervaloMs` entre o início de uma e o da seguinte. Uma tarefa que
 * falha devolve o erro a quem a pediu e não trava as outras.
 */
export function criarFila(
  intervaloMs: number,
  relogio: { agora: () => number; esperar: (ms: number) => Promise<void> } = {
    agora: () => Date.now(),
    esperar: (ms) => new Promise((r) => setTimeout(r, ms)),
  },
) {
  let cauda: Promise<unknown> = Promise.resolve();
  let ultimoInicio = -Infinity;
  let pendentes = 0;
  function executar<T>(tarefa: () => Promise<T>): Promise<T> {
    pendentes++;
    const vez = cauda.then(async () => {
      const espera = ultimoInicio + intervaloMs - relogio.agora();
      if (espera > 0) await relogio.esperar(espera);
      ultimoInicio = relogio.agora();
      return tarefa();
    });
    const fim = vez.finally(() => void pendentes--);
    cauda = fim.catch(() => undefined);
    return fim;
  }
  /** Quantas tarefas esperam ou rodam agora (para recusar quando a fila cresce demais). */
  executar.pendentes = () => pendentes;
  return executar;
}
