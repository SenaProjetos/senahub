"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, Mountain } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CabecalhoCartao } from "@/components/ferramentas/cartoes-condicoes";
import { CamposS1 } from "@/components/ferramentas/vento/campos-s1";
import { formatarDataHora } from "@/lib/utils";
import { azimuteDaDirecao } from "@/modules/ferramentas/calc/vento/direcoes";
import type { ParametrosS1 } from "@/modules/ferramentas/calc/vento/s1";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import { RECORTE_PREDIO, svgPerfil } from "@/modules/ferramentas/memoria/diagramas/vento-perfil";
import { s1DaEntrada, s1ParaEntrada } from "@/modules/ferramentas/vento-tela";
import { lerTerrenoVentoAction } from "@/modules/estudos/vento/acoes-vento";
import {
  aplicarTerreno,
  AVISO_SEM_TERRENO,
  avisosDoTerreno,
  fraseDoDesvioDaLeitura,
  itemDoS1,
  lugarDaLeitura,
  perfisValidos,
  sugestaoDoS1,
} from "@/modules/estudos/vento/entrada-do-estudo";
import type { DocLocal } from "@/modules/estudos/vento/conteudo";

import { chamarAcao } from "./chamar-acao";
import { Aviso, BotaoConfirmar, idDoAlvo, type PropsEtapa } from "./comum";

/**
 * `altura`: a altura do perfil para a sugestão do S1 e o desenho (no edifício, a altura de referência dos eixos; no galpão,
 * a altura total H). Indefinida enquanto a geometria não a dá: a sugestão usa a altura padrão do perfil.
 */
type Props<D extends DocLocal> = PropsEtapa<D> & { estudoId: string; altura: number | undefined };

const FALHA_LEITURA =
  "A leitura do terreno não terminou: o servidor não respondeu. O que está na tela continua aqui; confira a conexão e leia de novo.";

/** Resposta da leitura que não trouxe perfis: a frase e o que falta (folhas ou direções sem dado). */
type Falha = { mensagem: string; faltam: string[]; semDado: Direcao[] };

/**
 * Etapa 3 — Terreno: lê no servidor o perfil do terreno nas quatro direções (folhas do ANADEM em disco; as coordenadas
 * nunca saem do servidor), desenha cada perfil e sugere o S1, que o engenheiro edita e confirma por direção.
 */
export function EtapaTerreno<D extends DocLocal>(p: Props<D>) {
  const { doc, atualizar, podeEditar, estudoId, altura } = p;
  const [lendo, startLeitura] = useTransition();
  const [falha, setFalha] = useState<Falha | null>(null);
  const avisos = avisosDoTerreno(doc);
  const { latitude, longitude, norteGraus } = doc.local;
  const perfis = perfisValidos(doc);
  const desatualizado = doc.terreno.perfis !== null && perfis === null;
  const semLocal = latitude === null || longitude === null;
  const motivo = !podeEditar ? "Somente leitura." : semLocal ? "Informe a latitude e a longitude na etapa Local." : undefined;

  function ler() {
    if (latitude === null || longitude === null) return;
    const lugar = lugarDaLeitura(doc);
    startLeitura(async () => {
      const pedido = { estudoId, latitude, longitude, anguloEixoUGraus: doc.eixos.anguloGraus, norteGraus };
      const r = await chamarAcao(() => lerTerrenoVentoAction(pedido), FALHA_LEITURA);
      if (!r.ok) return void toast.error(r.error);
      if (!r.data.ok) {
        setFalha({ mensagem: r.data.mensagem, faltam: r.data.faltam, semDado: r.data.semDado });
        return;
      }
      const { perfis: lidos, avisos: daLeitura } = r.data;
      setFalha(null);
      atualizar((d) => aplicarTerreno(d, { perfis: lidos, avisos: daLeitura }, new Date().toISOString(), lugar, altura));
      toast.success("Terreno lido. Confira o S1 de cada direção e salve o estudo.");
    });
  }

  return (
    <div className="space-y-4">
      <Card id={idDoAlvo("terreno")} tabIndex={-1} className="gap-0 py-0 outline-none">
        <CabecalhoCartao n={1} titulo="Perfil do terreno (ANADEM)" />
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" disabled={!!motivo || lendo} title={motivo} onClick={ler}>
              {lendo ? <Loader2 aria-hidden className="mr-1.5 size-4 animate-spin" /> : <Mountain aria-hidden className="mr-1.5 size-4" />}
              {doc.terreno.lidoEm ? "Ler o terreno de novo" : "Ler o terreno"}
            </Button>
            <span className="text-xs text-muted-foreground">
              {doc.terreno.lidoEm ? `Lido em ${formatarDataHora(doc.terreno.lidoEm)}.${perfis ? ` ${fraseDoDesvioDaLeitura(doc) ?? ""}`.trimEnd() : ""}` : "Perfis de 3 km a barlavento em cada direção, das folhas do terreno no servidor."}
            </span>
          </div>
          {semLocal && <p className="text-sm text-muted-foreground">Informe a latitude e a longitude na etapa Local para ler o terreno.</p>}
          {falha && (
            <Aviso>
              {falha.mensagem}
              {falha.faltam.length > 0 && <span className="mt-1 block font-mono text-xs break-words">Folhas: {falha.faltam.join(", ")}</span>}
              {falha.semDado.length > 0 && <span className="mt-1 block text-xs">Sem dado nas direções: {falha.semDado.map((d) => `${d}°`).join(", ")}</span>}
            </Aviso>
          )}
          {desatualizado && (
            <Aviso>O local, o norte ou os eixos mudaram depois da leitura: os perfis não valem mais. Leia o terreno de novo ou confira o S1 à mão.</Aviso>
          )}
          {!perfis && <p className="text-xs text-muted-foreground">{AVISO_SEM_TERRENO}</p>}
          <p className="text-xs text-muted-foreground">Ler o terreno de novo troca o S1 de cada direção pela sugestão do perfil e pede nova confirmação.</p>
        </div>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        {DIRECOES.map((d) => (
          <CartaoDirecao key={d} {...p} direcao={d} aviso={avisos[d]} />
        ))}
      </div>
    </div>
  );
}

function CartaoDirecao<D extends DocLocal>(p: Props<D> & { direcao: Direcao; aviso?: string }) {
  const { doc, atualizar, podeEditar, direcao: d, aviso, altura } = p;
  const perfil = perfisValidos(doc)?.[d] ?? null;
  const sugestao = useMemo(() => sugestaoDoS1(doc, d, altura), [doc, d, altura]);
  const az = azimuteDaDirecao(d, doc.eixos.anguloGraus, doc.local.norteGraus);
  const titulo = `Vento a ${d}° — vem de ${Math.round(az)}° (azimute)`;
  const [aproximado, setAproximado] = useState(false);
  const svg = useMemo(
    () =>
      perfil
        ? svgPerfil(perfil, doc.s1[d], {
            titulo,
            alturaPredio: altura,
            recorte: aproximado ? RECORTE_PREDIO : undefined,
          })
        : null,
    [perfil, doc, d, titulo, aproximado, altura],
  );
  const setS1 = (s: ParametrosS1) => atualizar((x) => ({ ...x, s1: { ...x.s1, [d]: s } }));
  const igualSugestao = sugestao !== null && JSON.stringify(sugestao.params) === JSON.stringify(doc.s1[d]);

  return (
    <Card id={idDoAlvo(`terreno:${d}`)} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none">
      <CabecalhoCartao titulo={titulo} />
      <div className="space-y-3 p-4">
        {svg && (
          <div className="space-y-1">
            <div className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Button type="button" size="xs" variant="outline" onClick={() => setAproximado((a) => !a)}>
                {aproximado ? "Ver o perfil inteiro" : "Aproximar no prédio"}
              </Button>
              <span>
                {aproximado
                  ? `Trecho de ${Math.abs(RECORTE_PREDIO.de)} m a barlavento a ${RECORTE_PREDIO.ate} m a sotavento. A sugestão do S1 usa o perfil inteiro.`
                  : "A escala vertical é exagerada para mostrar o relevo: confira o desnível pelos números do eixo."}
              </span>
            </div>
          </div>
        )}
        {aviso && <Aviso>Atenção: {aviso}. Confira se o relevo desta direção é o real antes de confirmar o S1.</Aviso>}
        {sugestao && (
          <div className="space-y-2 rounded-sm bg-muted/40 p-2 text-xs">
            <p className="break-words">
              <span className="font-semibold">Sugestão do terreno: </span>
              {sugestao.descricao}
            </p>
            <p className="break-words text-muted-foreground">{sugestao.nota}</p>
            {!igualSugestao && (
              <Button type="button" size="sm" variant="outline" disabled={!podeEditar} onClick={() => setS1(sugestao.params)}>
                Usar a sugestão do terreno
              </Button>
            )}
          </div>
        )}
        <S1Editavel valor={doc.s1[d]} onChange={setS1} direcao={d} podeEditar={podeEditar} />
        <BotaoConfirmar {...p} item={itemDoS1(d)} comId />
      </div>
    </Card>
  );
}

/**
 * Os campos do S1 da calculadora sobre o documento: guardam o texto enquanto a pessoa digita ("1," não vira "1") e só
 * se refazem do documento quando ele muda por fora (sugestão, leitura do terreno).
 */
function S1Editavel({ valor, onChange, direcao, podeEditar }: { valor: ParametrosS1; onChange: (s: ParametrosS1) => void; direcao: Direcao; podeEditar: boolean }) {
  const atual = JSON.stringify(valor);
  const [sinc, setSinc] = useState(atual);
  const [estado, setEstado] = useState(() => s1DaEntrada(valor));
  if (atual !== sinc) {
    setSinc(atual);
    if (atual !== JSON.stringify(s1ParaEntrada(estado))) setEstado(s1DaEntrada(valor));
  }
  return (
    <fieldset disabled={!podeEditar} className="min-w-0">
      <legend className="sr-only">S1, vento a {direcao}°</legend>
      <CamposS1
        valor={estado}
        alvo={direcao}
        rotulo={`vento a ${direcao}°`}
        onChange={(s) => {
          setEstado(s);
          const p = s1ParaEntrada(s) as ParametrosS1;
          setSinc(JSON.stringify(p));
          onChange(p);
        }}
      />
    </fieldset>
  );
}
