"use client";

import { CollapsibleSection } from "@/components/ui/collapsible";
import { InputMoeda } from "@/components/ui/input-moeda";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { brl } from "@/lib/utils";
import { IMPOSTOS_RETIDOS, ROTULO_IMPOSTO, type ImpostoRetido } from "@/modules/financeiro/lancamentos/retencoes";
import type { Confianca } from "@/modules/financeiro/leitura/tipos";
import { SeloLido } from "./leitura/painel-documento";

/**
 * As duas seções recolhíveis do formulário de lançamento (planejamento de caixa e retenções na nota). Componentes de
 * topo, controlados pelo formulário — ficaram fora dele só para o arquivo do formulário caber na cabeça.
 */

export const NONE = "__none";
/** Planejador: "padrão" grava nulo — despesa herda da categoria, receita fica Provável (D1). */
export const PADRAO = "__padrao";
export const PRIORIDADES = [
  ["p1", "P1 · não pode atrasar"],
  ["p2", "P2 · importante"],
  ["p3", "P3 · pode negociar"],
  ["p4", "P4 · adiável"],
] as const;
export const CONFIANCAS = [
  ["confirmada_cliente", "Confirmada pelo cliente"],
  ["provavel", "Provável"],
  ["estimada", "Estimada"],
  ["incerta", "Incerta"],
] as const;
export type PrioridadeForm = (typeof PRIORIDADES)[number][0];
export type ConfiancaForm = (typeof CONFIANCAS)[number][0];
export type RetencoesForm = Record<ImpostoRetido, number | null>;

export function SecaoPlanejador({
  tipo,
  prioridade,
  onPrioridade,
  confianca,
  onConfianca,
  caixinhaId,
  onCaixinha,
  caixinhas,
}: {
  tipo: "receita" | "despesa";
  prioridade: string;
  onPrioridade: (v: string) => void;
  confianca: string;
  onConfianca: (v: string) => void;
  caixinhaId: string;
  onCaixinha: (v: string) => void;
  caixinhas: { id: string; nome: string }[];
}) {
  const despesa = tipo === "despesa";
  const escolhido = despesa
    ? [prioridade !== PADRAO ? PRIORIDADES.find(([v]) => v === prioridade)?.[1] : null, caixinhaId !== NONE ? caixinhas.find((c) => c.id === caixinhaId)?.nome : null]
    : [confianca !== PADRAO ? CONFIANCAS.find(([v]) => v === confianca)?.[1] : null];
  const texto = escolhido.filter(Boolean).join(" · ");
  return (
    <CollapsibleSection titulo="Planejamento de caixa" defaultOpen={!!texto} resumo={texto ? <span className="text-xs">{texto}</span> : undefined}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[repeat(2,minmax(0,1fr))]">
        {despesa ? (
          <div className="space-y-1.5">
            <Label htmlFor="lf-prioridade">Prioridade no planejador</Label>
            <Select value={prioridade} onValueChange={(v) => onPrioridade(v ?? PADRAO)}>
              <SelectTrigger id="lf-prioridade" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PADRAO}>A da categoria</SelectItem>
                {PRIORIDADES.map(([v, r]) => (
                  <SelectItem key={v} value={v}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="lf-confianca">Confiança no recebimento</Label>
            <Select value={confianca} onValueChange={(v) => onConfianca(v ?? PADRAO)}>
              <SelectTrigger id="lf-confianca" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={PADRAO}>Padrão (provável)</SelectItem>
                {CONFIANCAS.map(([v, r]) => (
                  <SelectItem key={v} value={v}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Confirmada pelo cliente não quer dizer recebida: o recebimento é a baixa.</p>
          </div>
        )}
        {despesa && caixinhas.length > 0 && (
          <div className="space-y-1.5">
            <Label htmlFor="lf-caixinha">Paga pela caixinha</Label>
            <Select value={caixinhaId} onValueChange={(v) => onCaixinha(v ?? NONE)}>
              <SelectTrigger id="lf-caixinha" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Nenhuma</SelectItem>
                {caixinhas.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Ao pagar, o valor sai do reservado da caixinha, não do dinheiro livre.</p>
          </div>
        )}
      </div>
    </CollapsibleSection>
  );
}

/** Mock C4 "Conta a pagar com retenção": recolhida por padrão, abre sozinha quando a conta já tem retenção. */
export function SecaoRetencoes({
  tipo,
  retencoes,
  onRetencoes,
  retidoCentavos,
  valor,
  travadas,
  lida,
}: {
  tipo: "receita" | "despesa";
  retencoes: RetencoesForm;
  onRetencoes: (atualizar: (r: RetencoesForm) => RetencoesForm) => void;
  retidoCentavos: number;
  valor: number | null;
  /** Motivo de não poder mexer (nulo = pode). */
  travadas: string | null;
  /** Confiança da leitura que preencheu as retenções (selo). */
  lida: Confianca | undefined;
}) {
  const despesa = tipo === "despesa";
  const valorCentavos = Math.round((valor ?? 0) * 100);
  return (
    <CollapsibleSection
      key={lida ? "ret-lida" : "ret"}
      titulo="Retenções na nota"
      defaultOpen={retidoCentavos > 0}
      resumo={
        retidoCentavos > 0 ? (
          <span className="font-mono text-xs">
            {brl(retidoCentavos / 100)} retidos
            <SeloLido c={lida} />
          </span>
        ) : undefined
      }
    >
      <div className="space-y-3 p-3">
        <p className="text-xs text-muted-foreground">
          Copie os valores que a nota traz, em reais.{" "}
          {despesa
            ? "Quem paga a nota retém o imposto e recolhe ao governo: o fornecedor recebe o líquido."
            : "O cliente retém o imposto e recolhe: a empresa recebe o líquido, e o contador compensa o retido no DAS."}
        </p>
        {travadas && <p className="text-xs font-medium text-muted-foreground">{travadas}</p>}
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))] xl:grid-cols-[repeat(6,minmax(0,1fr))]">
          {IMPOSTOS_RETIDOS.map((imposto) => (
            <div key={imposto} className="space-y-1.5">
              <Label htmlFor={`lf-ret-${imposto}`}>{ROTULO_IMPOSTO[imposto]}</Label>
              <InputMoeda
                id={`lf-ret-${imposto}`}
                value={retencoes[imposto]}
                disabled={!!travadas}
                onChange={(v) => onRetencoes((r) => ({ ...r, [imposto]: v }))}
              />
            </div>
          ))}
        </div>
        {retidoCentavos > 0 && valor != null && (
          <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 rounded-sm border bg-muted/30 px-3 py-2 text-[13px]" aria-live="polite">
            <dt>Valor da nota</dt>
            <dd className="text-right font-mono tabular-nums">{brl(valor)}</dd>
            <dt className="text-muted-foreground">− retido</dt>
            <dd className="text-right font-mono tabular-nums text-muted-foreground">{brl(retidoCentavos / 100)}</dd>
            <dt className="border-t pt-0.5 font-semibold">{despesa ? "Pago ao fornecedor" : "Recebido do cliente"}</dt>
            <dd className="border-t pt-0.5 text-right font-mono font-semibold tabular-nums">{brl((valorCentavos - retidoCentavos) / 100)}</dd>
          </dl>
        )}
      </div>
    </CollapsibleSection>
  );
}
