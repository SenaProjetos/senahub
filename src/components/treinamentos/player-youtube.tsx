"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { ExternalLink, Loader2, Play } from "lucide-react";

import { MAX_BLOCOS_POR_ENVIO } from "@/modules/treinamentos/blocos";
import { criarColetor } from "@/modules/treinamentos/coletor";
import { criarFilaDoPlayer } from "@/modules/treinamentos/fila-player";
import { linkNoYoutube, urlDaMiniatura } from "@/modules/treinamentos/youtube";

import { carregarApiYoutube, type PlayerYT } from "./api-youtube";

export type ControlePlayer = { irPara(seg: number): void };

const MENSAGEM_SEM_INCORPORACAO = "O dono do vídeo não permite assisti-lo fora do YouTube.";
const MENSAGEM_REFERRER = "O navegador bloqueou o player do YouTube. Abra o vídeo no YouTube.";
const MENSAGEM_GENERICA = "Não foi possível tocar este vídeo.";

function mensagemDoErro(codigo: number): string {
  if (codigo === 101 || codigo === 150) return MENSAGEM_SEM_INCORPORACAO;
  if (codigo === 153) return MENSAGEM_REFERRER;
  return MENSAGEM_GENERICA;
}

/**
 * Player do YouTube com fachada: até o clique, só a miniatura (nenhum script do YouTube baixado). Host
 * `youtube-nocookie.com`, sugestões do fim só do mesmo canal (`rel=0`). Erro vira mensagem com "Abrir no YouTube".
 */
export function PlayerYoutube({
  youtubeId,
  titulo,
  inicioSeg = 0,
  autoCarregar = false,
  onDuracao,
  onTempo,
  onProgresso,
  onTerminou,
  onErro,
  aoRegistrar,
  ref,
}: {
  youtubeId: string;
  titulo: string;
  inicioSeg?: number;
  autoCarregar?: boolean;
  onDuracao?(seg: number): void;
  onTempo?(seg: number): void;
  onProgresso?(seg: number, duracao: number): void;
  onTerminou?(): void;
  onErro?(mensagem: string): void;
  /** Engajamento (E2): recebe os blocos de 5 s tocados; `false` ou erro = devolve para a fila. Sem ele, nada é coletado. */
  aoRegistrar?(blocos: number[], duracaoSeg: number): Promise<boolean>;
  ref?: Ref<ControlePlayer>;
}) {
  const alvo = useRef<HTMLDivElement>(null);
  const player = useRef<PlayerYT | null>(null);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const [carregado, setCarregado] = useState(autoCarregar);
  const [inicio, setInicio] = useState(inicioSeg);
  // Toca sozinho só quando a pessoa pediu (clique na fachada ou num capítulo): é o gesto que o navegador exige.
  const [tocar, setTocar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [tempoAtual, setTempoAtual] = useState(0);
  const [pronto, setPronto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  // A API só aceita `seekTo` depois do `onReady`: capítulo clicado antes disso fica na fila.
  const [fila] = useState(() =>
    criarFilaDoPlayer((seg) => {
      player.current?.seekTo(seg, true);
      player.current?.playVideo();
    }),
  );

  // Callbacks em ref: o player é criado uma vez, mas deve chamar sempre a versão mais nova.
  const avisos = useRef({ onDuracao, onTempo, onProgresso, onTerminou, onErro, aoRegistrar });
  useEffect(() => {
    avisos.current = { onDuracao, onTempo, onProgresso, onTerminou, onErro, aoRegistrar };
  });

  // Engajamento: blocos tocados vão a cada 15 s, ao pausar/terminar, ao esconder a aba e ao sair. Falha não aparece na
  // tela: os blocos voltam para a fila e seguem no próximo envio.
  const [coletor] = useState(() => criarColetor());
  const duracao = useRef(0);
  const segundosDesdeEnvio = useRef(0);
  const enviar = useCallback(() => {
    const registrar = avisos.current.aoRegistrar;
    if (!registrar || duracao.current <= 0 || !coletor.temPendentes()) return;
    segundosDesdeEnvio.current = 0;
    const blocos = coletor.retirar(MAX_BLOCOS_POR_ENVIO);
    registrar(blocos, duracao.current)
      .then((ok) => {
        if (!ok) coletor.devolver(blocos);
      })
      .catch(() => coletor.devolver(blocos));
  }, [coletor]);

  useEffect(() => {
    const aoEsconder = () => {
      if (document.visibilityState === "hidden") enviar();
    };
    document.addEventListener("visibilitychange", aoEsconder);
    return () => {
      document.removeEventListener("visibilitychange", aoEsconder);
      enviar();
    };
  }, [enviar]);

  const pararRelogio = useCallback(() => {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
  }, []);

  useImperativeHandle(ref, () => ({
    irPara(seg: number) {
      fila.pedir(seg);
      // O foco volta ao vídeo depois de escolher o capítulo (teclado e leitor de tela).
      caixa.current?.focus();
      // Ainda na fachada: o clique no capítulo também carrega o player, já no trecho.
      if (!carregado) {
        setInicio(seg);
        setTocar(true);
        setCarregado(true);
      }
    },
  }));

  useEffect(() => {
    if (!carregado || !alvo.current) return;
    let cancelado = false;
    const el = document.createElement("div");
    alvo.current.replaceChildren(el);

    carregarApiYoutube()
      .then((YT) => {
        if (cancelado) return;
        player.current = new YT.Player(el, {
          host: "https://www.youtube-nocookie.com",
          videoId: youtubeId,
          width: "100%",
          height: "100%",
          playerVars: {
            rel: 0,
            playsinline: 1,
            autoplay: tocar ? 1 : 0,
            start: Math.floor(inicio),
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              fila.ficarPronto();
              setPronto(true);
              const d = e.target.getDuration();
              if (d > 0) {
                duracao.current = Math.round(d);
                avisos.current.onDuracao?.(Math.round(d));
              }
            },
            onStateChange: (e) => {
              if (e.data === 1) {
                pararRelogio();
                relogio.current = setInterval(() => {
                  const p = player.current;
                  if (!p) return;
                  const t = p.getCurrentTime();
                  setTempoAtual(t);
                  if (avisos.current.aoRegistrar) {
                    if (duracao.current <= 0) duracao.current = Math.round(p.getDuration());
                    coletor.marcar(t);
                    segundosDesdeEnvio.current += 1;
                    if (segundosDesdeEnvio.current >= 15) enviar();
                  }
                  avisos.current.onTempo?.(t);
                  avisos.current.onProgresso?.(t, p.getDuration());
                }, 1000);
              } else {
                pararRelogio();
                if (e.data === 2 || e.data === 0) enviar();
                if (e.data === 0) avisos.current.onTerminou?.();
              }
            },
            onError: (e) => {
              const m = mensagemDoErro(e.data);
              setErro(m);
              avisos.current.onErro?.(m);
            },
          },
        });
      })
      .catch(() => {
        if (cancelado) return;
        setErro(MENSAGEM_GENERICA);
        avisos.current.onErro?.(MENSAGEM_GENERICA);
      });

    return () => {
      cancelado = true;
      pararRelogio();
      fila.reiniciar();
      setPronto(false);
      player.current?.destroy();
      player.current = null;
    };
    // O player é recriado só quando muda o vídeo ou ao carregar; `inicio` entra só na criação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregado, youtubeId]);

  return (
    <div ref={caixa} tabIndex={-1} className="relative aspect-video w-full overflow-hidden rounded-lg border bg-black outline-none">
      {erro ? (
        <div className="absolute inset-0 grid place-items-center bg-muted p-6 text-center">
          <div className="space-y-3">
            <p role="alert" className="text-sm font-medium text-foreground">
              {erro}
            </p>
            <a
              href={linkNoYoutube(youtubeId, tempoAtual || inicio)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-2"
            >
              <ExternalLink className="size-4" aria-hidden /> Abrir no YouTube <span className="sr-only">(abre em nova aba)</span>
            </a>
          </div>
        </div>
      ) : carregado ? (
        <>
          <div ref={alvo} className="absolute inset-0 [&_iframe]:size-full" />
          {!pronto && (
            <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
              <Loader2 className="size-8 animate-spin text-primary" aria-hidden />
              <span className="sr-only">Carregando o vídeo…</span>
            </div>
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={() => {
            setTocar(true);
            setCarregado(true);
          }}
          aria-label={`Assistir: ${titulo}`}
          className="group absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urlDaMiniatura(youtubeId)} alt="" width={480} height={360} className="size-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform group-hover:scale-105">
              <Play className="ml-1 size-7 fill-current" aria-hidden />
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
