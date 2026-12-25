"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dataHoraBR } from "@/modules/ferramentas/calc/vento/data-hora";
import {
  exigeJustificativa,
  motivoParaAprovarLeituras,
  ROTULO_TIPO_LEITURA,
  situacaoDasLeituras,
  type AprovacaoLeituras,
  type Leitura,
} from "@/modules/ferramentas/calc/vento/estruturas/leituras";
import { CabecalhoCartao } from "../cartao-calculadora";

/** A faixa do Resultado enquanto as leituras não estão aprovadas (spec da fase 3 §3.3). */
export const FAIXA_RESULTADOS_PRELIMINARES = "Resultados preliminares: falta a aprovação do RT para as leituras de tabela";

const LIMITE_JUSTIFICATIVA = 2000;

/** Faixa "Resultados preliminares…": só enquanto há leituras e a aprovação não vale para a lista atual. */
export function FaixaLeiturasPreliminares({ leituras, aprovacao }: { leituras: Leitura[]; aprovacao?: AprovacaoLeituras }) {
  const situacao = situacaoDasLeituras(leituras, aprovacao);
  const mostrar = situacao !== "aprovado" && situacao !== "sem_leituras";
  // A região de aviso fica sempre montada (vazia e fora da tela quando não há faixa): o leitor de tela anuncia quando ela
  // aparece ou some, o que não acontece com uma região que nasce junto com o texto.
  return (
    <div role="status" className={mostrar ? undefined : "sr-only"}>
      {mostrar && (
        <p className="flex items-start gap-2 rounded-md border border-warning/40 bg-warning/10 p-3 text-sm text-warning-text">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          <strong className="font-semibold">{FAIXA_RESULTADOS_PRELIMINARES}.</strong>
        </p>
      )}
    </div>
  );
}

/**
 * Cartão "Leituras de tabela": a lista das interpolações, leituras entre linhas, extrapolações e extensões de norma que o
 * motor fez, e a aprovação do responsável técnico (caixa de ciência e justificativa, obrigatória com extrapolação ou
 * extensão). A regra é a mesma do servidor (`motivoParaAprovarLeituras`). Genérico: serve ao estudo e à calculadora.
 * Sem leituras, não aparece.
 */
export function CartaoLeituras({
  leituras,
  aprovacao,
  podeEditar,
  onAprovar,
  id,
}: {
  leituras: Leitura[];
  aprovacao?: AprovacaoLeituras;
  podeEditar: boolean;
  onAprovar: (justificativa: string) => void;
  /** Destino do "Ir para" da pendência das leituras. */
  id?: string;
}) {
  // "Revisar aprovação": reabre a caixa e a justificativa sobre uma aprovação que ainda vale.
  const [revisando, setRevisando] = useState(false);
  // Aprovar ou cancelar a revisão desmonta o botão que tinha o foco: o foco vai para a frase da aprovação.
  const confirmacaoRef = useRef<HTMLParagraphElement>(null);
  const [focarConfirmacao, setFocarConfirmacao] = useState(false);

  const situacao = situacaoDasLeituras(leituras, aprovacao);
  const aprovado = situacao === "aprovado" && aprovacao !== undefined;

  useEffect(() => {
    if (!focarConfirmacao || !aprovado || revisando) return;
    confirmacaoRef.current?.focus();
    setFocarConfirmacao(false);
  }, [focarConfirmacao, aprovado, revisando]);

  if (leituras.length === 0) return null;

  return (
    <Card
      id={id}
      tabIndex={id ? -1 : undefined}
      role="region"
      aria-label="Leituras de tabela"
      className="gap-0 py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CabecalhoCartao titulo="Leituras de tabela" />
      <ul className="divide-y">
        {leituras.map((l) => {
          const grave = l.tipo === "extrapolacao" || l.tipo === "extensao";
          return (
            <li key={l.chave} className="space-y-1 px-4 py-2.5 text-sm">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold">{l.tabela}</span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    grave ? "bg-warning/20 text-warning-text" : "bg-muted text-muted-foreground",
                  )}
                >
                  {ROTULO_TIPO_LEITURA[l.tipo]}
                </span>
                <span className="text-muted-foreground">{l.grandeza}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Entrada: <span className="font-mono text-foreground">{l.entrada}</span> · Base: <span className="text-foreground">{l.base}</span>
              </p>
              <p className="text-xs">
                Resultado: <span className="font-mono font-semibold">{l.resultado}</span>
              </p>
              {l.texto && <p className="text-xs text-muted-foreground">{l.texto}</p>}
            </li>
          );
        })}
      </ul>

      <div className="space-y-3 border-t px-4 py-3">
        {aprovado && (
          <div className="space-y-1">
            <p ref={confirmacaoRef} tabIndex={-1} className="flex items-start gap-1.5 rounded-sm text-sm text-success-text outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
              Ciente e aprovado pelo responsável técnico: {aprovacao.por}, em {dataHoraBR(aprovacao.em)}.
            </p>
            {aprovacao.justificativa && <p className="text-xs text-muted-foreground">Justificativa: {aprovacao.justificativa}</p>}
            {podeEditar && !revisando && (
              <Button type="button" size="sm" variant="outline" className="mt-1" onClick={() => setRevisando(true)}>
                Revisar aprovação
              </Button>
            )}
          </div>
        )}
        {(!aprovado || revisando) && (
          <>
            {situacao === "mudou" && (
              <p className="flex items-start gap-1.5 text-xs text-warning-text">
                <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                As leituras mudaram desde a aprovação{aprovacao ? ` de ${aprovacao.por} em ${dataHoraBR(aprovacao.em)}` : ""}: aprove de novo.
              </p>
            )}
            {situacao === "sem_justificativa" && (
              <p className="flex items-start gap-1.5 text-xs text-warning-text">
                <TriangleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                A aprovação gravada não tem a justificativa exigida: aprove de novo.
              </p>
            )}
            {/* A chave renova o rascunho a cada aprovação nova: a justificativa local nunca fica velha. */}
            <FormularioAprovacao
              key={`${aprovacao?.assinatura ?? ""}|${aprovacao?.em ?? ""}`}
              leituras={leituras}
              aprovacao={aprovacao}
              podeEditar={podeEditar}
              focarAoAbrir={revisando}
              onAprovar={(j) => {
                onAprovar(j);
                setRevisando(false);
                setFocarConfirmacao(true);
              }}
              onCancelar={
                aprovado
                  ? () => {
                      setRevisando(false);
                      setFocarConfirmacao(true);
                    }
                  : undefined
              }
            />
          </>
        )}
      </div>
    </Card>
  );
}

/** Justificativa, a caixa de ciência e o botão. Começa com a justificativa gravada (se houver). */
function FormularioAprovacao({
  leituras,
  aprovacao,
  podeEditar,
  onAprovar,
  onCancelar,
  focarAoAbrir = false,
}: {
  leituras: Leitura[];
  aprovacao?: AprovacaoLeituras;
  podeEditar: boolean;
  /** "Revisar aprovação": o botão some ao abrir, então o foco vai para a justificativa. */
  focarAoAbrir?: boolean;
  onAprovar: (justificativa: string) => void;
  /** Só ao revisar uma aprovação que ainda vale. */
  onCancelar?: () => void;
}) {
  const base = useId();
  const [ciente, setCiente] = useState(false);
  const [justificativa, setJustificativa] = useState(aprovacao?.justificativa ?? "");
  const justificativaRef = useRef<HTMLTextAreaElement>(null);
  // Só ao montar: o formulário é remontado (pela chave) a cada aprovação nova.
  const focarAoMontar = useRef(focarAoAbrir);

  useEffect(() => {
    if (focarAoMontar.current) justificativaRef.current?.focus();
  }, []);

  const exige = exigeJustificativa(leituras);
  const motivo = motivoParaAprovarLeituras(leituras, justificativa);
  const motivoBotao = !podeEditar
    ? "Somente leitura."
    : (motivo ?? (!ciente ? "Marque “Ciente e aprovo como responsável técnico” para aprovar." : undefined));
  const idMotivo = `${base}-motivo`;

  function aprovar() {
    if (motivoBotao) return;
    onAprovar(justificativa);
    setCiente(false);
  }

  return (
    <>
      <div className="space-y-1">
        <Label htmlFor={`${base}-justificativa`} className="text-xs text-muted-foreground">
          Justificativa {exige ? "(obrigatória: há extrapolação ou extensão de norma)" : "(opcional)"}
        </Label>
        <textarea
          ref={justificativaRef}
          id={`${base}-justificativa`}
          aria-required={exige}
          rows={3}
          maxLength={LIMITE_JUSTIFICATIVA}
          disabled={!podeEditar}
          value={justificativa}
          onChange={(e) => setJustificativa(e.target.value)}
          aria-describedby={motivo ? idMotivo : undefined}
          className="w-full resize-y rounded-lg border border-input bg-background px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
        />
        <p className="text-right text-xs text-muted-foreground">
          {justificativa.length}/{LIMITE_JUSTIFICATIVA}
        </p>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <Checkbox checked={ciente} disabled={!podeEditar} onCheckedChange={(v) => setCiente(v === true)} className="mt-0.5" />
        Ciente e aprovo como responsável técnico
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" disabled={!!motivoBotao} title={motivoBotao} aria-describedby={motivoBotao ? idMotivo : undefined} onClick={aprovar}>
          Aprovar leituras
        </Button>
        {onCancelar && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        )}
        {motivoBotao && (
          <p id={idMotivo} className="text-xs text-muted-foreground">
            {motivoBotao}
          </p>
        )}
      </div>
    </>
  );
}
