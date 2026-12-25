"use client";

import type { ReactNode } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn, formatarDataHora } from "@/lib/utils";
import type { ItemConfirmavel } from "@/modules/ferramentas/calc/vento/confirmacoes";
import type { ConteudoVento, DocLocal } from "@/modules/estudos/vento/conteudo";
import { situacaoDaConfirmacao } from "@/modules/estudos/vento/entrada-do-estudo";

/**
 * O que toda etapa recebe do editor. Genérica sobre o documento: as etapas Local e Terreno servem ao estudo do edifício
 * (`ConteudoVento`, o padrão) e ao do galpão, porque só leem e escrevem a parte comum (`DocLocal`).
 */
export type PropsEtapa<D extends DocLocal = ConteudoVento> = {
  doc: D;
  /** Toda edição do documento passa por aqui (função pura sobre o documento). */
  atualizar: (f: (d: D) => D) => void;
  podeEditar: boolean;
  /** Valor atual de cada item confirmável (`valoresConfirmaveis` do estudo), calculado uma vez no editor. */
  valores: Partial<Record<ItemConfirmavel, unknown>>;
  /** Nome de quem está editando: vai na confirmação. */
  quem: string;
  /** Confirma o valor atual do item no documento (`confirmarItem` do estudo; o do edifício também marca as faixas). */
  confirmar: (d: D, item: ItemConfirmavel, por: string, em: string) => D;
};

/** Id do elemento da tela para o "Ir para" de uma pendência (o mesmo alvo da pendência). */
export const idDoAlvo = (alvo: string) => `estudo-vento-${alvo.replace(/[^a-z0-9_]/gi, "-")}`;

/**
 * Confirmar um item (V0, S1, pareamento, faixas, eixos, cota do terreno, escolhas): grava `{ assinatura, por, em }` do
 * valor ATUAL. Confirmado com outro valor ("mudou") pede a confirmação de novo — a mesma regra das pendências. `comId`
 * quando o próprio botão é o destino do "Ir para"; nos outros itens quem leva o id do alvo é o cartão.
 */
export function BotaoConfirmar<D extends DocLocal>({
  doc,
  atualizar,
  podeEditar,
  valores,
  quem,
  confirmar: confirmarNoDoc,
  item,
  comId,
}: PropsEtapa<D> & { item: ItemConfirmavel; comId?: boolean }) {
  const situacao = situacaoDaConfirmacao(doc, item, valores);
  const id = comId ? idDoAlvo(item) : undefined;
  const c = doc.confirmacoes[item];
  const confirmar = () => atualizar((d) => confirmarNoDoc(d, item, quem, new Date().toISOString()));
  if (situacao === "confirmado" && c) {
    return (
      <p id={id} tabIndex={-1} className="flex items-center gap-1.5 text-xs text-success-text outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <CircleCheck aria-hidden className="size-3.5 shrink-0" />
        Confirmado por {c.por} em {formatarDataHora(c.em)}
      </p>
    );
  }
  const motivo = situacao === "sem_valor" ? "Ainda sem valor para confirmar." : !podeEditar ? "Somente leitura." : undefined;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {situacao === "mudou" && (
        <span className="flex items-center gap-1 text-xs text-warning-text">
          <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
          Mudou desde a confirmação (o valor ou algo de que ele depende)
        </span>
      )}
      <Button
        id={id}
        type="button"
        size="sm"
        variant="outline"
        disabled={!!motivo}
        title={motivo}
        onClick={confirmar}
      >
        {situacao === "mudou" ? "Confirmar de novo" : "Confirmar"}
      </Button>
    </div>
  );
}

/** Select com rótulo em cima; `valor` nulo mostra o `placeholder` (campo sem padrão, como a categoria). */
export function CampoEscolha<T extends string>({
  id,
  rotulo,
  valor,
  opcoes,
  curtos,
  onChange,
  desabilitado,
  placeholder,
  className,
}: {
  id: string;
  rotulo: string;
  valor: T | null;
  opcoes: Record<T, string>;
  /** Texto do campo fechado (a lista mostra o rótulo inteiro). */
  curtos?: Record<T, string>;
  onChange: (v: T) => void;
  desabilitado?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {rotulo}
      </Label>
      <Select items={curtos ?? opcoes} value={valor} onValueChange={(v) => v && onChange(v as T)} disabled={desabilitado}>
        <SelectTrigger id={id} className={cn("h-8 w-full rounded-sm", valor === null && "border-warning/60 bg-warning/15")}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(opcoes) as T[]).map((k) => (
            <SelectItem key={k} value={k}>
              {opcoes[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Aviso âmbar de uma linha (ou mais), com ícone. */
export function Aviso({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p role="status" className={cn("flex items-start gap-2 rounded-md border border-warning/40 p-3 text-sm text-warning-text", className)}>
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Rótulo de campo pequeno, igual ao do Select. */
export function RotuloCampo({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
      {children}
    </Label>
  );
}
