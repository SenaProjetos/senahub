/**
 * Carrega a IFrame Player API do YouTube uma vez por página e devolve o namespace `YT`. Só no navegador. Os tipos são
 * os mínimos que o player usa (sem `@types/youtube`); a API inteira fica confinada a `player-youtube.tsx`.
 */

export type EstadoPlayer = -1 | 0 | 1 | 2 | 3 | 5;

export type PlayerYT = {
  playVideo(): void;
  seekTo(seg: number, permitirBuscaAdiante: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};

export type OpcoesPlayerYT = {
  host: string;
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars: Record<string, string | number>;
  events: {
    onReady?(e: { target: PlayerYT }): void;
    onStateChange?(e: { data: EstadoPlayer; target: PlayerYT }): void;
    onError?(e: { data: number }): void;
  };
};

export type NamespaceYT = {
  Player: new (elemento: HTMLElement, opcoes: OpcoesPlayerYT) => PlayerYT;
  PlayerState: { ENDED: 0; PLAYING: 1; PAUSED: 2 };
};

declare global {
  interface Window {
    YT?: NamespaceYT;
    onYouTubeIframeAPIReady?: () => void;
    __senahubYt?: Promise<NamespaceYT>;
  }
}

export function carregarApiYoutube(): Promise<NamespaceYT> {
  if (window.__senahubYt) return window.__senahubYt;
  window.__senahubYt = new Promise<NamespaceYT>((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      anterior?.();
      if (window.YT) resolve(window.YT);
    };
    // A API carregou mas nunca avisou (rede bloqueando parte do YouTube): desiste em 10 s, e o player mostra o erro.
    const desistir = setTimeout(() => {
      window.__senahubYt = undefined;
      reject(new Error("O player do YouTube não respondeu."));
    }, 10_000);
    const pronto = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(desistir);
      pronto?.();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      window.__senahubYt = undefined;
      reject(new Error("Não foi possível carregar o player do YouTube."));
    };
    document.head.appendChild(script);
  });
  return window.__senahubYt;
}
