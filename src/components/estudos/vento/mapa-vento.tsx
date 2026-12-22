"use client";

import { useEffect, useRef, useState, type PointerEvent as PE } from "react";

import { azimuteDaDirecao } from "@/modules/ferramentas/calc/vento/direcoes";
import { DIRECOES } from "@/modules/ferramentas/calc/vento/tipos";
import { PALETA_VENTO } from "@/modules/ferramentas/memoria/diagramas/vento-comum";
import { MapaLadrilhos } from "@/components/mapa/mapa-ladrilhos";
import type { DocLocal } from "@/modules/estudos/vento/conteudo";
import type { Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";
import {
  azimuteDoVetor,
  contornoNaTela,
  isopletasNaTela,
  latLonDaTela,
  norteDaAlca,
  posicaoDaAlca,
  telaDe,
  ZOOM_CONTORNO,
  zoomDeAbertura,
  type Vista,
} from "@/modules/estudos/vento/mapa/geometria";

type Local = DocLocal["local"];

/** Sem ponto marcado, o mapa abre no Brasil inteiro. */
const BRASIL = { latitude: -14.5, longitude: -51.9, zoom: 4 };
const ALTURA = 420;
const ALTURA_CELULAR = 320;
const RAD = Math.PI / 180;
/** Latitude/longitude com 6 casas (~10 cm), como a Coordenação. */
const seis = (v: number) => Number(v.toFixed(6));

/** Altura do mapa: menor no celular. */
function useAltura(): number {
  const [altura, setAltura] = useState(ALTURA);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const ajustar = () => setAltura(mq.matches ? ALTURA_CELULAR : ALTURA);
    ajustar();
    mq.addEventListener("change", ajustar);
    return () => mq.removeEventListener("change", ajustar);
  }, []);
  return altura;
}

/**
 * Mapa da obra na etapa Local: ladrilhos do OpenStreetMap, as isopletas da Figura 1 por cima, a edificação (`contorno`:
 * o pavimento dos eixos lido do IFC, ou a planta do galpão) em escala real sobre o ponto da obra e girada pelo norte do
 * estudo, a alça de giro e as quatro direções de vento. Quem edita: clique marca a obra, arrastar o prédio move a obra
 * e a alça gira o norte — tudo grava o mesmo `doc.local` que os campos. Quem só lê navega.
 */
export function MapaVento({
  doc,
  contorno,
  avisoSemContorno = "Leia os modelos para ver o prédio no mapa.",
  podeEditar,
  onMudarLocal,
}: {
  doc: Pick<DocLocal, "local" | "eixos">;
  /** Planta da edificação no X/Y do estudo (vazia: só o ponto da obra). */
  contorno: Ponto2[];
  /** Frase quando ainda não há planta para desenhar. */
  avisoSemContorno?: string;
  podeEditar: boolean;
  onMudarLocal: (mudar: (l: Local) => Local) => void;
}) {
  const altura = useAltura();
  // Durante o arraste o mapa desenha uma prévia local e grava só ao soltar: o documento inteiro (cálculo, pendências)
  // não refaz a cada movimento do ponteiro, e a obra não sai do lugar no meio do gesto.
  const [previa, setPrevia] = useState<Partial<Pick<Local, "latitude" | "longitude" | "norteGraus">> | null>(null);
  const latitude = previa?.latitude ?? doc.local.latitude;
  const longitude = previa?.longitude ?? doc.local.longitude;
  const norteGraus = previa?.norteGraus ?? doc.local.norteGraus;
  const obraGravada =
    doc.local.latitude !== null && doc.local.longitude !== null ? { latitude: doc.local.latitude, longitude: doc.local.longitude } : null;
  const obra = latitude !== null && longitude !== null ? { latitude, longitude } : null;
  // A vista inicial é lida uma vez (o mapa guarda a dele depois).
  const [vistaInicial] = useState(() =>
    obra ? { ...obra, zoom: zoomDeAbertura(contorno, obra.latitude, 390, altura) } : BRASIL,
  );
  const arraste = useRef<{ tipo: "predio" | "alca"; x: number; y: number; obraTela: [number, number]; v: Vista } | null>(null);

  const comecar = (tipo: "predio" | "alca", obraTela: [number, number], v: Vista) => (e: PE<SVGElement>) => {
    e.stopPropagation();
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arraste.current = { tipo, x: e.clientX, y: e.clientY, obraTela, v };
  };
  const mover = (e: PE<SVGElement>) => {
    const a = arraste.current;
    if (!a) return;
    if (a.tipo === "predio") {
      const p = latLonDaTela(a.obraTela[0] + e.clientX - a.x, a.obraTela[1] + e.clientY - a.y, a.v);
      setPrevia({ latitude: seis(p.latitude), longitude: seis(p.longitude) });
    } else {
      const svg = e.currentTarget.ownerSVGElement ?? (e.currentTarget as unknown as SVGSVGElement);
      const caixa = svg.getBoundingClientRect();
      const norte = norteDaAlca(a.obraTela, [e.clientX - caixa.left, e.clientY - caixa.top]);
      setPrevia({ norteGraus: norte });
    }
  };
  const soltar = () => {
    arraste.current = null;
    if (previa) onMudarLocal((l) => ({ ...l, ...previa, deOndeVeio: "digitado" }));
    setPrevia(null);
  };
  const cancelar = () => {
    arraste.current = null;
    setPrevia(null);
  };

  const camadas = (v: Vista) => {
    const isopletas = isopletasNaTela(v);
    const perto = v.zoom >= ZOOM_CONTORNO;
    const obraTela = obra ? telaDe(obra.latitude, obra.longitude, v) : null;
    const pts = obra && perto && contorno.length >= 3 ? contornoNaTela(contorno, obra, norteGraus, v) : [];
    const raio = obraTela && pts.length ? Math.max(...pts.map(([x, y]) => Math.hypot(x - obraTela[0], y - obraTela[1]))) : 0;
    const alca = obraTela && pts.length ? posicaoDaAlca(obraTela, norteGraus, raio + 24) : null;
    return (
      <svg className="pointer-events-none absolute inset-0" width={v.largura} height={v.altura} aria-hidden>
        <g fill="none" stroke={PALETA_VENTO.texto} strokeWidth={perto ? 1 : 1.4} strokeOpacity={perto ? 0.35 : 0.7}>
          {isopletas.map((c, i) => (
            <path key={i} d={c.caminho} />
          ))}
        </g>
        <g fontSize={11} fontWeight={700} fill={PALETA_VENTO.texto} stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
          {isopletas.map((c, i) =>
            c.rotulo ? (
              <text key={i} x={c.rotulo[0] + 4} y={c.rotulo[1] - 4} opacity={perto ? 0.6 : 1}>
                {c.valor}
              </text>
            ) : null,
          )}
        </g>
        <g fontSize={11} fontWeight={700} fill={PALETA_VENTO.texto} stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
          <text x={12} y={22}>N ↑</text>
        </g>
        {obraTela && pts.length > 0 && (
          <>
            {DIRECOES.map((d) => {
              const az = azimuteDaDirecao(d, doc.eixos.anguloGraus, norteGraus) * RAD;
              const f: [number, number] = [Math.sin(az), -Math.cos(az)];
              const em = (r: number): [number, number] => [obraTela[0] + f[0] * r, obraTela[1] + f[1] * r];
              const [ini, fim, rot] = [em(raio + 64), em(raio + 14), em(raio + 78)];
              const ang = Math.atan2(fim[1] - ini[1], fim[0] - ini[0]);
              const ponta = (s: number): string => `${fim[0] - 9 * Math.cos(ang + s)},${fim[1] - 9 * Math.sin(ang + s)}`;
              return (
                <g key={d} data-direcao={d}>
                  <line x1={ini[0]} y1={ini[1]} x2={fim[0]} y2={fim[1]} stroke={PALETA_VENTO.destaque} strokeWidth={2.4} />
                  <polygon points={`${fim[0]},${fim[1]} ${ponta(0.4)} ${ponta(-0.4)}`} fill={PALETA_VENTO.destaque} />
                  <text x={rot[0]} y={rot[1] + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={PALETA_VENTO.destaque} stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
                    {d}°
                  </text>
                </g>
              );
            })}
            <polygon
              points={pts.map((p) => p.join(",")).join(" ")}
              fill={PALETA_VENTO.texto}
              fillOpacity={0.25}
              stroke={PALETA_VENTO.texto}
              strokeWidth={2}
              className={podeEditar ? "pointer-events-auto cursor-move" : undefined}
              onPointerDown={podeEditar ? comecar("predio", obraTela, v) : undefined}
              onPointerMove={podeEditar ? mover : undefined}
              onPointerUp={soltar}
              onPointerCancel={cancelar}
            >
              <title>{podeEditar ? "Arraste o prédio para ajustar o ponto da obra" : "Prédio"}</title>
            </polygon>
            {podeEditar && alca && (
              <g>
                <line x1={obraTela[0]} y1={obraTela[1]} x2={alca[0]} y2={alca[1]} stroke={PALETA_VENTO.texto} strokeDasharray="4 3" />
                <circle
                  cx={alca[0]}
                  cy={alca[1]}
                  r={9}
                  fill="#ffffff"
                  stroke={PALETA_VENTO.texto}
                  strokeWidth={2}
                  className="pointer-events-auto cursor-grab"
                  onPointerDown={comecar("alca", obraTela, v)}
                  onPointerMove={mover}
                  onPointerUp={soltar}
                  onPointerCancel={cancelar}
                >
                  <title>Gire para ajustar o norte do estudo</title>
                </circle>
                <text x={alca[0]} y={alca[1] + 4} textAnchor="middle" fontSize={10} fill={PALETA_VENTO.texto}>
                  ↻
                </text>
              </g>
            )}
          </>
        )}
        {obraTela && pts.length === 0 && perto && (
          <SetaMaisY obraTela={obraTela} norteGraus={norteGraus} />
        )}
        {obraTela && (pts.length === 0 || !perto) && (
          <circle cx={obraTela[0]} cy={obraTela[1]} r={6} fill="#dc2626" stroke="#ffffff" strokeWidth={2}>
            <title>Ponto da obra</title>
          </circle>
        )}
      </svg>
    );
  };

  return (
    <div className="space-y-1">
      <MapaLadrilhos
        altura={altura}
        vistaInicial={vistaInicial}
        manterVisivel={obraGravada}
        zoomAoMarcar={zoomDeAbertura(contorno, obraGravada?.latitude ?? 0, 390, altura)}
        onClicar={
          podeEditar
            ? (lat, lon) => onMudarLocal((l) => ({ ...l, latitude: seis(lat), longitude: seis(lon), deOndeVeio: "digitado" }))
            : undefined
        }
        camadas={camadas}
        rotulo="Mapa da obra, com as isopletas de V0, o prédio e as direções do vento"
        dica={
          podeEditar
            ? "Arraste para mover o mapa e use a roda do mouse para aproximar. Clique para marcar a obra; arraste o prédio para ajustar o ponto e gire pela alça para ajustar o norte. No teclado: setas, + e −, Enter marca o centro; o norte se ajusta no campo."
            : "Arraste para mover o mapa; a roda do mouse ou + e − aproximam."
        }
      />
      {obra && contorno.length < 3 && <p className="text-xs text-muted-foreground">{avisoSemContorno}</p>}
    </div>
  );
}

/** Sem contorno: a seta do +Y do modelo, girada pelo norte do estudo. */
function SetaMaisY({ obraTela, norteGraus }: { obraTela: [number, number]; norteGraus: number }) {
  const az = azimuteDoVetor([0, 1], norteGraus) * RAD;
  const fim: [number, number] = [obraTela[0] + 44 * Math.sin(az), obraTela[1] - 44 * Math.cos(az)];
  return (
    <g>
      <line x1={obraTela[0]} y1={obraTela[1]} x2={fim[0]} y2={fim[1]} stroke={PALETA_VENTO.texto} strokeWidth={2} />
      <text x={fim[0]} y={fim[1] - 6} textAnchor="middle" fontSize={11} fontWeight={700} fill={PALETA_VENTO.texto} stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
        +Y
      </text>
    </g>
  );
}
