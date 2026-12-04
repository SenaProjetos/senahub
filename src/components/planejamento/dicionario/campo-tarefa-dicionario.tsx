"use client";

import { useMemo, useState } from "react";
import { BookOpen, Check, ChevronsUpDown, MessageSquarePlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { OpcaoDicionario } from "@/modules/planejamento/dicionario/queries";
import { ID_GEN, opcoesParaLinha } from "@/modules/planejamento/dicionario/regras";
import { chaveDeNome } from "@/modules/planejamento/modelos/mapeamento";

/**
 * Escolha da tarefa do dicionário: lista com busca, mãe › variantes, filtrada pela disciplina efetiva da linha (+ itens sem
 * disciplina e `GEN`); "Todas as disciplinas" tira o filtro (sem disciplina conhecida, ela já vem ligada e travada).
 * Usado no painel da linha da EAP, no lote e no editor de modelo.
 */
export function CampoTarefaDicionario({
  valor,
  disciplinaCatalogoId,
  opcoes,
  desabilitado,
  onEscolher,
  onSolicitar,
  id,
  rotulo,
}: {
  /** Id do item atual; nulo = sem classificação. */
  valor: string | null;
  disciplinaCatalogoId: string | null;
  opcoes: OpcaoDicionario[];
  /** Motivo de estar desabilitado (mostrado como dica). */
  desabilitado?: string;
  onEscolher: (id: string) => void;
  onSolicitar?: () => void;
  id?: string;
  /** Nome acessível do botão quando não há `<Label htmlFor>` (ex.: uma por linha numa tabela). */
  rotulo?: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const [todasMarcado, setTodas] = useState(false);
  const todas = todasMarcado || !disciplinaCatalogoId;
  const atual = opcoes.find((o) => o.id === valor) ?? null;
  const grupos = useMemo(() => {
    const q = chaveDeNome(busca);
    const g = opcoesParaLinha(opcoes, { disciplinaCatalogoId, todas });
    if (!q) return g;
    const casa = (o: OpcaoDicionario) => chaveDeNome(`${o.codigo} ${o.nome}`).includes(q);
    return g
      .map((x) => ({ mae: x.mae, variantes: x.variantes.filter(casa), maeCasa: casa(x.mae) }))
      .filter((x) => x.maeCasa || x.variantes.length > 0);
  }, [opcoes, disciplinaCatalogoId, todas, busca]);

  function escolher(idItem: string) {
    setAberto(false);
    setBusca("");
    if (idItem !== valor) onEscolher(idItem);
  }

  const item = (o: OpcaoDicionario, variante: boolean) => (
    <li key={o.id}>
      <button
        type="button"
        onClick={() => escolher(o.id)}
        aria-current={o.id === valor ? "true" : undefined}
        className={cn(
          "flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none pointer-coarse:py-2.5",
          o.id === valor && "bg-accent/60 font-medium",
          variante && "pl-6",
        )}
      >
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{o.codigo}</span>
        <span className="min-w-0 flex-1">{o.id === ID_GEN ? "Fora do dicionário" : o.nome}</span>
        {o.id === valor && <Check className="size-3.5 shrink-0 self-center" aria-hidden />}
      </button>
    </li>
  );

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            disabled={!!desabilitado}
            title={desabilitado}
            aria-label={rotulo ? `${rotulo}: ${atual ? atual.codigo : "sem classificação"}` : undefined}
            className="h-8 w-full justify-between gap-2 font-normal"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <BookOpen className="size-3.5 shrink-0 text-muted-foreground" />
          {atual ? (
            <>
              <span className="font-mono text-xs">{atual.codigo}</span>
              <span className="truncate">{atual.id === ID_GEN ? "Fora do dicionário" : atual.nome}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Sem classificação</span>
          )}
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(28rem,calc(100vw-2rem))] p-2">
        <Input autoFocus placeholder="Buscar código ou nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar tarefa do dicionário" />
        <label className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={todas} disabled={!disciplinaCatalogoId} onChange={(e) => setTodas(e.target.checked)} /> Todas as disciplinas
        </label>
        <ul className="mt-2 max-h-72 overflow-y-auto">
          {grupos.length === 0 && <li className="px-2 py-3 text-sm text-muted-foreground">Nenhuma tarefa encontrada.</li>}
          {grupos.flatMap((g) => [item(g.mae, false), ...g.variantes.map((v) => item(v, true))])}
        </ul>
        {onSolicitar && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-1 w-full justify-start"
            onClick={() => {
              setAberto(false);
              onSolicitar();
            }}
          >
            <MessageSquarePlus className="size-3.5" /> Não achei: solicitar item novo
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}
