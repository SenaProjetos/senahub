"use client";

import { useMemo, useState } from "react";
import { MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { fmtTela } from "@/components/ferramentas/tabela-cargas";
import { BuscaEndereco } from "@/components/mapa/busca-endereco";
import { v0NoPonto } from "@/modules/ferramentas/calc/vento/isopletas";
import { comLocal, diferencaDoProjeto, type LocalizacaoDoProjeto } from "@/modules/estudos/vento/local";
import { diferencaDeAngulo, distanciaNoChao } from "@/modules/estudos/vento/entrada-do-estudo";
import type { DocLocal } from "@/modules/estudos/vento/conteudo";
import type { Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";

import { MapaVento } from "./mapa-vento";
import { Aviso, BotaoConfirmar, idDoAlvo, RotuloCampo, type PropsEtapa } from "./comum";


/**
 * Etapa 1 — Local: as coordenadas (importadas da Coordenação quando o estudo não tem, ou digitadas), o norte, o mapa
 * da obra (OpenStreetMap com as isopletas, o prédio e as direções) e o V0 sugerido no ponto, para confirmar. O mapa só
 * pede ladrilhos ao OpenStreetMap: a região aparece, nunca o nome ou outro dado do projeto.
 */
export function EtapaLocal<D extends DocLocal>(
  p: PropsEtapa<D> & {
    localizacaoProjeto: LocalizacaoDoProjeto;
    enderecoProjeto: string | null;
    /** Planta da edificação no X/Y do estudo (o prédio do IFC ou o retângulo do galpão), desenhada no mapa. */
    contorno: Ponto2[];
    /** Frase do mapa enquanto não há planta (padrão: a do edifício, que lê os modelos). */
    avisoSemContorno?: string;
  },
) {
  const { doc, atualizar, podeEditar, localizacaoProjeto, enderecoProjeto, contorno } = p;
  // Muda quando o ponto vem da busca por endereço: o mapa volta a abrir centrado nele.
  const [versaoMapa, setVersaoMapa] = useState(0);
  const { latitude, longitude, norteGraus } = doc.local;
  const proj = localizacaoProjeto;
  const diferenca = diferencaDoProjeto(doc.local, proj);
  const diferenteDoProjeto = diferenca !== null;

  const ponto = useMemo(() => (latitude !== null && longitude !== null ? v0NoPonto(latitude, longitude) : null), [latitude, longitude]);
  // Apagar a coordenada é uma resposta (sem local); apagar o norte não é norte 0: o campo volta ao valor de antes.
  const digitar = (campo: "latitude" | "longitude" | "norteGraus", v: number | null) => {
    if (campo === "norteGraus" && v === null) return;
    atualizar((d) => comLocal(d, { ...d.local, [campo]: v, deOndeVeio: "digitado" }));
  };
  const usarDoProjeto = () =>
    proj && atualizar((d) => comLocal(d, { latitude: proj.latitude, longitude: proj.longitude, norteGraus: proj.norteGraus, deOndeVeio: "projeto" }));

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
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
                O projeto ainda não tem localização na Coordenação (aba do modelo 3D → Localização). Busque o endereço ou digite as coordenadas da obra.
              </p>
            )}
            {diferenca && proj && latitude !== null && longitude !== null && (
              <Aviso>
                {diferenca.ponto &&
                  `O ponto da obra está a ${fmtTela(distanciaNoChao({ latitude, longitude }, proj), 0)} m da localização do projeto (Coordenação). `}
                {diferenca.norte &&
                  `O norte do estudo difere ${fmtTela(diferencaDeAngulo(norteGraus, proj.norteGraus), 1)}° do norte do projeto (Coordenação). `}
                {podeEditar ? "O estudo não altera a Coordenação. Use a do projeto ou mantenha o ajuste." : "O estudo não altera a Coordenação."}
              </Aviso>
            )}
            {podeEditar && (
              <BuscaEndereco
                enderecoInicial={enderecoProjeto}
                dicaAoEscolher="arraste o prédio no mapa para o lugar certo."
                onEscolher={(r) => {
                  atualizar((d) => comLocal(d, { ...d.local, latitude: r.latitude, longitude: r.longitude, deOndeVeio: "digitado" }));
                  setVersaoMapa((v) => v + 1);
                }}
              />
            )}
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
        <CabecalhoCartao titulo="Mapa da obra" />
        <div className="space-y-2 p-4">
          <MapaVento key={versaoMapa} doc={doc} contorno={contorno} avisoSemContorno={p.avisoSemContorno} podeEditar={podeEditar} onMudarLocal={(mudar) => atualizar((d) => comLocal(d, mudar(d.local)))} />
        </div>
      </Card>
    </div>
  );
}
