import { blocoDoTempo } from "./blocos";

/**
 * Coletor do player (E2): guarda os blocos de 5 s tocados que ainda não foram enviados. Puro, para dar para testar;
 * o player só chama `marcar` a cada segundo tocando e `retirar`/`devolver` em volta do envio.
 */
export function criarColetor() {
  const pendentes = new Set<number>();
  const enviados = new Set<number>();
  return {
    marcar(seg: number) {
      const b = blocoDoTempo(seg);
      if (!enviados.has(b)) pendentes.add(b);
    },
    /** Blocos a enviar, em ordem; passam a contar como enviados até um `devolver`. */
    retirar(limite = Number.POSITIVE_INFINITY): number[] {
      const lista = [...pendentes].sort((a, b) => a - b).slice(0, limite);
      for (const b of lista) {
        pendentes.delete(b);
        enviados.add(b);
      }
      return lista;
    },
    /** O envio falhou: os blocos voltam para a fila. */
    devolver(blocos: number[]) {
      for (const b of blocos) {
        enviados.delete(b);
        pendentes.add(b);
      }
    },
    temPendentes(): boolean {
      return pendentes.size > 0;
    },
  };
}
