/**
 * Pedidos de "ir para o trecho" enquanto o player do YouTube ainda não está pronto: a API só aceita `seekTo` depois
 * do `onReady`. Guarda o último pedido e o aplica quando o player fica pronto. Puro.
 */
export function criarFilaDoPlayer(aplicar: (seg: number) => void) {
  let pronto = false;
  let pendente: number | null = null;
  return {
    pedir(seg: number) {
      if (pronto) aplicar(seg);
      else pendente = seg;
    },
    ficarPronto() {
      pronto = true;
      if (pendente !== null) aplicar(pendente);
      pendente = null;
    },
    /** Player destruído (troca de vídeo): volta a esperar e esquece o pedido antigo. */
    reiniciar() {
      pronto = false;
      pendente = null;
    },
  };
}
