"use client";

import { useState } from "react";

import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CabecalhoCartao } from "@/components/ferramentas/cartao-calculadora";
import { ROTULO_FACES, ROTULO_TIPO_CPI } from "@/components/ferramentas/vento/galpao-resultado";
import { CampoNumero } from "@/components/estudos/cargas-demanda/campos";
import { BotaoConfirmar, CampoEscolha, idDoAlvo, type PropsEtapa } from "@/components/estudos/vento/comum";
import { cn } from "@/lib/utils";
import type { DocLocal } from "@/modules/estudos/vento/conteudo";
import type { ConteudoGalpao } from "@/modules/estudos/vento-galpao/conteudo";
import { lerLista, textoDaLista } from "@/modules/estudos/vento-galpao/lista";
import type { TipoCpi } from "@/modules/ferramentas/vento-galpao-tela";

// Sem Zod aqui nem no que este arquivo importa em tempo de execução (os tipos do documento são só tipos).

/**
 * Campos dos estudos de vento com geometria digitada (galpão e cobertura em arco): o número do documento com o alvo da
 * pendência, a lista de números numa linha e o cartão da pressão interna (6.3.2), que o galpão e o arco fechado confirmam
 * no mesmo item "cpi".
 */

/** A pressão interna gravada no documento (galpão e arco fechado têm a mesma forma). */
export type CpiDoEstudo = ConteudoGalpao["cpi"];

/** Número do documento com o rótulo em cima e o id do alvo da pendência. Em branco grava `null` (vira pendência). */
export function Medida({
  alvo,
  rotulo,
  valor,
  onChange,
  podeEditar,
  casas = 2,
  className,
}: {
  alvo: string;
  rotulo: string;
  valor: number | null;
  onChange: (v: number | null) => void;
  podeEditar: boolean;
  casas?: number;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <Label htmlFor={idDoAlvo(alvo)} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <CampoNumero id={idDoAlvo(alvo)} rotulo={rotulo} valor={valor} onChange={onChange} casas={casas} desabilitado={!podeEditar} placeholder="digite" />
    </div>
  );
}

/**
 * Lista de números numa linha (alturas de corte, cpi informados): guarda o texto enquanto a pessoa digita e só grava
 * quando todos os pedaços são números; refaz-se do documento quando ele muda por fora.
 */
export function CampoLista({
  alvo,
  rotulo,
  valor,
  onChange,
  podeEditar,
  dica,
}: {
  alvo: string;
  rotulo: string;
  valor: readonly number[];
  onChange: (v: number[]) => void;
  podeEditar: boolean;
  dica: string;
}) {
  const atual = JSON.stringify(valor);
  const [sinc, setSinc] = useState(atual);
  const [texto, setTexto] = useState(() => textoDaLista(valor));
  if (atual !== sinc) {
    setSinc(atual);
    if (atual !== JSON.stringify(lerLista(texto))) setTexto(textoDaLista(valor));
  }
  const invalido = lerLista(texto) === null;
  return (
    <div className="min-w-0 space-y-1">
      <Label htmlFor={idDoAlvo(alvo)} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Input
        id={idDoAlvo(alvo)}
        value={texto}
        disabled={!podeEditar}
        aria-invalid={invalido || undefined}
        aria-describedby={`${idDoAlvo(alvo)}-dica`}
        onChange={(e) => {
          setTexto(e.target.value);
          const lidos = lerLista(e.target.value);
          if (lidos !== null) {
            setSinc(JSON.stringify(lidos));
            onChange(lidos);
          }
        }}
        className="h-8 rounded-sm font-mono tabular-nums"
      />
      <p id={`${idDoAlvo(alvo)}-dica`} className={cn("text-xs", invalido ? "text-destructive" : "text-muted-foreground")}>
        {invalido ? "Há um valor que não é número: corrija para gravar a lista." : dica}
      </p>
    </div>
  );
}

/** A condição de cpi nova ao trocar o tipo: os campos do tipo começam como na calculadora. */
function cpiDoTipo(tipo: TipoCpi): CpiDoEstudo {
  switch (tipo) {
    case "duas_faces":
      return { tipo, facesPermeaveis: "empenas" };
    case "barlavento":
      return { tipo, proporcao: null };
    case "informado":
      return { tipo, valores: [], justificativa: "" };
    default:
      return { tipo };
  }
}

/** Cartão "Pressão interna (cpi)" do documento: a permeabilidade, o que cada tipo pede e a confirmação do item "cpi". */
export function CartaoCpiDoEstudo<D extends DocLocal & { cpi: CpiDoEstudo }>(p: PropsEtapa<D> & { n: number }) {
  const { doc, atualizar, podeEditar, n } = p;
  const c = doc.cpi;
  const setCpi = (cpi: CpiDoEstudo) => atualizar((d) => ({ ...d, cpi }));
  return (
    <Card id={idDoAlvo("cpi")} tabIndex={-1} className="min-w-0 gap-0 py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <CabecalhoCartao n={n} titulo="Pressão interna (cpi)" />
      <fieldset disabled={!podeEditar} className="min-w-0 space-y-3 p-4">
        <CampoEscolha<TipoCpi>
          id={idDoAlvo("cpi:tipo")}
          rotulo="Permeabilidade (6.3.2)"
          valor={c.tipo}
          opcoes={ROTULO_TIPO_CPI}
          onChange={(v) => v !== c.tipo && setCpi(cpiDoTipo(v))}
          desabilitado={!podeEditar}
        />
        {c.tipo === "duas_faces" && (
          <CampoEscolha
            id={idDoAlvo("cpi:facesPermeaveis")}
            rotulo="Faces permeáveis"
            valor={c.facesPermeaveis}
            opcoes={ROTULO_FACES}
            onChange={(v) => setCpi({ ...c, facesPermeaveis: v })}
            desabilitado={!podeEditar}
          />
        )}
        {c.tipo === "barlavento" && (
          <Medida
            alvo="cpi:proporcao"
            rotulo="Proporção das áreas (abertura a barlavento ÷ demais)"
            valor={c.proporcao}
            onChange={(v) => setCpi({ ...c, proporcao: v })}
            podeEditar={podeEditar}
            className="max-w-xs"
          />
        )}
        {c.tipo === "informado" && (
          <>
            <CampoLista
              alvo="cpi:valores"
              rotulo="Valores do cpi"
              valor={c.valores}
              onChange={(v) => setCpi({ ...c, valores: v })}
              podeEditar={podeEditar}
              dica="Separe com ponto e vírgula, por exemplo −0,5; +0,2."
            />
            <div className="min-w-0 space-y-1">
              <Label htmlFor={idDoAlvo("cpi:justificativa")} className="text-xs text-muted-foreground">
                Justificativa (sai na memória)
              </Label>
              <Input
                id={idDoAlvo("cpi:justificativa")}
                value={c.justificativa}
                maxLength={500}
                onChange={(e) => setCpi({ ...c, justificativa: e.target.value })}
                className="h-8 rounded-sm"
              />
            </div>
          </>
        )}
        <p className="text-xs text-muted-foreground">Cada valor de cpi é um caso de carga independente, em cada direção.</p>
      </fieldset>
      <div className="border-t px-4 py-3">
        <BotaoConfirmar {...p} item="cpi" />
      </div>
    </Card>
  );
}
