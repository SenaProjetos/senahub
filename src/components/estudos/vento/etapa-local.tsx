"use client";

import { useMemo, type MouseEvent } from "react";
import { MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { fmtTela } from "@/components/ferramentas/tabela-cargas";
import { azimuteDaDirecao } from "@/modules/ferramentas/calc/vento/direcoes";
import { v0NoPonto } from "@/modules/ferramentas/calc/vento/isopletas";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { pontoDoMapa, svgMapa } from "@/modules/ferramentas/memoria/diagramas/vento-mapa";
import { cn } from "@/lib/utils";
import type { ConteudoVento } from "@/modules/estudos/vento/conteudo";

import { Aviso, BotaoConfirmar, idDoAlvo, RotuloCampo, type PropsEtapa } from "./comum";

export type LocalizacaoDoProjeto = { latitude: number; longitude: number; norteGraus: number } | null;

/** V0 sugerido pelas isopletas no ponto (arredondado a 1 m/s); nulo sem coordenadas ou fora do Brasil. */
function v0Sugerido(lat: number | null, lon: number | null): number | null {
  if (lat === null || lon === null) return null;
  const r = v0NoPonto(lat, lon);
  return r.foraDoBrasil || !Number.isFinite(r.arredondado) ? null : r.arredondado;
}

/** Troca o local e recalcula o V0 sugerido: o valor digitado fica, mas a confirmação dele cai (vale para o ponto). */
function comLocal(d: ConteudoVento, local: ConteudoVento["local"]): ConteudoVento {
  return { ...d, local, v0: { ...d.v0, sugerido: v0Sugerido(local.latitude, local.longitude) } };
}

const igual = (a: number | null, b: number) => a !== null && Math.abs(a - b) < 1e-9;

/**
 * Etapa 1 — Local: as coordenadas do projeto (Coordenação → Localização) ou digitadas, o norte, o mapa das isopletas
 * com as quatro direções do perfil e o V0 sugerido no ponto, para confirmar. As coordenadas ficam no servidor e no
 * navegador: nada aqui chama serviço de fora.
 */
export function EtapaLocal(p: PropsEtapa & { localizacaoProjeto: LocalizacaoDoProjeto }) {
  const { doc, atualizar, podeEditar, localizacaoProjeto } = p;
  const { latitude, longitude, norteGraus } = doc.local;
  const proj = localizacaoProjeto;
  const diferenteDoProjeto =
    proj !== null &&
    doc.local.deOndeVeio === "projeto" &&
    !(igual(latitude, proj.latitude) && igual(longitude, proj.longitude) && igual(norteGraus, proj.norteGraus));

  const ponto = useMemo(() => (latitude !== null && longitude !== null ? v0NoPonto(latitude, longitude) : null), [latitude, longitude]);
  const mapa = useMemo(() => {
    const azimutes = Object.fromEntries(DIRECOES.map((d) => [d, azimuteDaDirecao(d, doc.eixos.anguloGraus, norteGraus)])) as Record<Direcao, number>;
    return svgMapa(latitude !== null && longitude !== null ? { lat: latitude, lon: longitude } : null, azimutes);
  }, [latitude, longitude, norteGraus, doc.eixos.anguloGraus]);

  // Clique no mapa marca a obra: a posição na tela volta ao viewBox do SVG e daí a latitude/longitude (2 casas,
  // ~1 km — mais que isso o clique não distingue). Fora do quadro do mapa não faz nada.
  const marcarNoMapa = (e: MouseEvent<HTMLDivElement>) => {
    if (!podeEditar) return;
    const svg = e.currentTarget.querySelector("svg");
    const matriz = svg?.getScreenCTM();
    if (!svg || !matriz) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matriz.inverse());
    const lugar = pontoDoMapa(pt.x, pt.y);
    if (!lugar) return;
    const arred = (v: number) => Math.round(v * 100) / 100;
    atualizar((d) => comLocal(d, { ...d.local, latitude: arred(lugar.lat), longitude: arred(lugar.lon), deOndeVeio: "digitado" }));
  };

  // Apagar a coordenada é uma resposta (sem local); apagar o norte não é norte 0: o campo volta ao valor de antes.
  const digitar = (campo: "latitude" | "longitude" | "norteGraus", v: number | null) => {
    if (campo === "norteGraus" && v === null) return;
    atualizar((d) => comLocal(d, { ...d.local, [campo]: v, deOndeVeio: "digitado" }));
  };
  const usarDoProjeto = () =>
    proj && atualizar((d) => comLocal(d, { latitude: proj.latitude, longitude: proj.longitude, norteGraus: proj.norteGraus, deOndeVeio: "projeto" }));

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,38rem)]">
      <div className="min-w-0 space-y-4">
        <Card id={idDoAlvo("local")} tabIndex={-1} className="gap-0 py-0 outline-none">
          <CabecalhoCartao n={1} titulo="Localização da obra" />
          <div className="space-y-3 p-4">
            {proj ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 text-muted-foreground">
                  {doc.local.deOndeVeio === "projeto" && !diferenteDoProjeto
                    ? "Usando a localização do projeto (Coordenação → Localização)."
                    : "O projeto tem localização cadastrada na Coordenação."}
                </span>
                {(doc.local.deOndeVeio !== "projeto" || diferenteDoProjeto) && (
                  <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={usarDoProjeto}>
                    <MapPin aria-hidden className="mr-1.5 size-4" /> Usar a do projeto
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                O projeto ainda não tem localização na Coordenação (aba do modelo 3D → Localização). Digite as coordenadas da obra.
              </p>
            )}
            {diferenteDoProjeto && <Aviso>A localização do projeto mudou desde que foi trazida para o estudo. Use a do projeto de novo ou confira os valores.</Aviso>}
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-latitude">Latitude (°)</RotuloCampo>
                <CampoNumero id="vento-latitude" rotulo="Latitude em graus decimais" valor={latitude} casas={0} maximoCasas={6} desabilitado={!podeEditar} placeholder="−8,05" onChange={(v) => digitar("latitude", v)} />
              </div>
              <div className="min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-longitude">Longitude (°)</RotuloCampo>
                <CampoNumero id="vento-longitude" rotulo="Longitude em graus decimais" valor={longitude} casas={0} maximoCasas={6} desabilitado={!podeEditar} placeholder="−34,90" onChange={(v) => digitar("longitude", v)} />
              </div>
              <div className="col-span-2 min-w-0 space-y-1">
                <RotuloCampo htmlFor="vento-norte">Norte verdadeiro (° a partir do +Y do modelo, horário)</RotuloCampo>
                <CampoNumero id="vento-norte" rotulo="Norte verdadeiro em graus" valor={norteGraus} casas={0} maximoCasas={2} desabilitado={!podeEditar} onChange={(v) => digitar("norteGraus", v)} />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Graus decimais, sul e oeste negativos. O norte gira as linhas do perfil do terreno no mapa.</p>
          </div>
        </Card>

        <Card id={idDoAlvo("v0")} tabIndex={-1} className="gap-0 py-0 outline-none">
          <CabecalhoCartao n={2} titulo="Velocidade básica V0" />
          <div className="space-y-3 p-4">
            <p className="text-sm">
              {ponto === null
                ? "Informe as coordenadas para ver o V0 das isopletas no ponto."
                : ponto.foraDoBrasil
                  ? "O ponto fica fora do mapa de isopletas da Figura 1: informe o V0 à mão."
                  : (
                      <>
                        Isopletas no ponto: <strong className="font-mono tabular-nums">{fmtTela(ponto.v0, 1)} m/s</strong> → sugerido{" "}
                        <strong className="font-mono tabular-nums">{ponto.arredondado} m/s</strong>.
                      </>
                    )}
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-32 space-y-1">
                <RotuloCampo htmlFor="vento-v0">V0 (m/s)</RotuloCampo>
                <CampoNumero
                  id="vento-v0"
                  rotulo="Velocidade básica V0 em m/s"
                  valor={doc.v0.valor > 0 ? doc.v0.valor : null}
                  casas={0}
                  maximoCasas={1}
                  placeholder="digite"
                  desabilitado={!podeEditar}
                  onChange={(v) => v !== null && atualizar((d) => ({ ...d, v0: { ...d.v0, valor: v } }))}
                />
              </div>
              {doc.v0.sugerido !== null && doc.v0.valor !== doc.v0.sugerido && (
                <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => atualizar((d) => ({ ...d, v0: { ...d.v0, valor: d.v0.sugerido ?? d.v0.valor } }))}>
                  Usar {doc.v0.sugerido} m/s
                </Button>
              )}
            </div>
            <BotaoConfirmar {...p} item="v0" />
          </div>
        </Card>
      </div>

      <Card className="min-w-0 gap-0 py-0">
        <CabecalhoCartao titulo="Mapa das isopletas (Figura 1)" />
        <div className="space-y-2 p-4">
          <p className="text-xs text-muted-foreground">
            {podeEditar
              ? "Clique no mapa para marcar a obra (preenche a latitude e a longitude; ajuste fino nos campos)."
              : "Localização da obra nas isopletas."}
          </p>
          <div
            className={cn("mx-auto max-w-[34rem] [&>svg]:h-auto [&>svg]:w-full", podeEditar && "cursor-crosshair")}
            role="img"
            aria-label="Localização da obra nas isopletas de V0, com as quatro direções do perfil do terreno"
            onClick={marcarNoMapa}
            dangerouslySetInnerHTML={{ __html: mapa }}
          />
        </div>
      </Card>
    </div>
  );
}
