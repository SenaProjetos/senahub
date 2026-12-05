"use client";

import { useEffect, useRef } from "react";
import { ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SeletorMultiplo } from "@/components/ui/seletor-multiplo";
import { Switch } from "@/components/ui/switch";
import { CHAVES_FILTRO, DIMENSOES, ORDENS, UNIDADES, type ChaveFiltro, type MudancaParametros, type ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { OpcoesDosFiltros } from "@/modules/planejamento/relatorios/dto";
import { ROTULO_DIMENSAO } from "@/modules/planejamento/relatorios/dimensoes";
import type { Alcance, Dimensao, Unidade } from "@/modules/planejamento/relatorios/tipos";

const ROTULO_FILTRO: Record<ChaveFiltro, string> = { ...ROTULO_DIMENSAO, situacao: "Situação do projeto" };

const ROTULO_UNIDADE: Record<Unidade, string> = { semana: "Semana", mes: "Mês", trimestre: "Trimestre", semestre: "Semestre", ano: "Ano" };
const ROTULO_ORDEM: Record<ParametrosRelatorio["ordem"], string> = { horas: "Mais horas", desvio: "Maior desvio", atraso: "Maior atraso", custo: "Maior custo" };

export type Mudanca = MudancaParametros;

export function FiltrosRelatorio({
  p,
  alcance,
  opcoes,
  viewerId,
  ir,
}: {
  p: ParametrosRelatorio;
  alcance: Alcance;
  opcoes: OpcoesDosFiltros;
  viewerId: string;
  ir: (m: Mudanca) => void;
}) {
  const concluidas = p.criterio === "concluidas" || p.visao === "ranking";
  const chaves = CHAVES_FILTRO.filter((k) => k !== "pessoa" || alcance.pessoas === "todas");
  const algumFiltro = CHAVES_FILTRO.some((k) => p.filtros[k].length > 0);
  const soMinhas = p.filtros.pessoa.length === 1 && p.filtros.pessoa[0] === viewerId;
  const ordens = ORDENS.filter((o) => (o !== "custo" || alcance.custo) && (concluidas || o === "horas" || o === "custo"));

  return (
    <div className="space-y-2 rounded-sm border bg-card p-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="rel-de" className="text-xs">
            De
          </Label>
          <CampoDia id="rel-de" valor={p.de} aplicar={(de) => ir({ de })} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="rel-ate" className="text-xs">
            Até
          </Label>
          <CampoDia id="rel-ate" valor={p.ate} aplicar={(ate) => ir({ ate })} />
        </div>
        <Escolha rotulo="Unidade" valor={p.unidade} itens={UNIDADES.map((u) => [u, ROTULO_UNIDADE[u]])} onChange={(v) => ir({ unidade: v as Unidade })} />
        <Escolha rotulo="Agrupar por" valor={p.agrupar} itens={DIMENSOES.map((d) => [d, ROTULO_DIMENSAO[d]])} onChange={(v) => ir({ agrupar: v as Dimensao })} />
        {p.visao !== "ranking" && (
          <Escolha
            rotulo="Critério"
            valor={p.criterio}
            itens={[
              ["horas", "Horas trabalhadas no período"],
              ["concluidas", "Tarefas concluídas no período"],
            ]}
            onChange={(v) => ir({ criterio: v as ParametrosRelatorio["criterio"] })}
          />
        )}
        {concluidas && (
          <Escolha
            rotulo="Comparar com"
            valor={p.comparar ?? (p.visao === "ranking" ? "atual" : "original")}
            itens={[
              ["atual", "Linha de base atual"],
              ["original", "Linha de base original (BL-00)"],
            ]}
            onChange={(v) => ir({ comparar: v as ParametrosRelatorio["comparar"] })}
          />
        )}
        {ordens.length > 1 && <Escolha rotulo="Ordem" valor={p.ordem} itens={ordens.map((o) => [o, ROTULO_ORDEM[o]])} onChange={(v) => ir({ ordem: v as ParametrosRelatorio["ordem"] })} />}
        {concluidas && (
          <label className="flex h-8 items-center gap-2 text-sm">
            <Switch checked={p.incluirAndamento} onCheckedChange={(v) => ir({ incluirAndamento: v })} />
            Incluir em andamento
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {chaves.map((k) => (
          <FiltroMultiplo key={k} rotulo={ROTULO_FILTRO[k]} opcoes={opcoes[k]} selecionados={p.filtros[k]} onChange={(ids) => ir({ filtros: { [k]: ids } })} />
        ))}
        {alcance.pessoas === "so_eu" && (
          <label className="flex h-8 items-center gap-2 text-sm">
            <Switch checked={soMinhas} onCheckedChange={(v) => ir({ filtros: { pessoa: v ? [viewerId] : [] } })} />
            Só as minhas horas
          </label>
        )}
        {algumFiltro && (
          <Button variant="ghost" size="sm" className="h-8" onClick={() => ir({ filtros: Object.fromEntries(CHAVES_FILTRO.map((k) => [k, []])) })}>
            <X className="size-3.5" aria-hidden /> Limpar filtros
          </Button>
        )}
      </div>
    </div>
  );
}

const ESPERA_DIA_MS = 900;
// Ano de 4 dígitos começando em 19/20: enquanto a pessoa digita, o campo passa por anos como "0002".
const DIA_COMPLETO = /^(19|20)\d{2}-\d{2}-\d{2}$/;

/**
 * Dia que aplica sozinho: escolher no calendário (ou terminar de digitar) aplica depois de uma pausa curta; sair do
 * campo aplica na hora. Sem isso, a data escolhida só valia ao clicar fora.
 */
function CampoDia({ id, valor, aplicar }: { id: string; valor: string; aplicar: (v: string) => void }) {
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (espera.current && clearTimeout(espera.current)), []);
  const tentar = (v: string, depois: number) => {
    if (espera.current) clearTimeout(espera.current);
    if (!DIA_COMPLETO.test(v) || v === valor) return;
    espera.current = setTimeout(() => aplicar(v), depois);
  };
  return (
    <Input
      id={id}
      type="date"
      className="h-8 w-38"
      defaultValue={valor}
      key={`${id}-${valor}`}
      onChange={(e) => tentar(e.target.value, ESPERA_DIA_MS)}
      onBlur={(e) => tentar(e.target.value, 0)}
    />
  );
}

function Escolha({ rotulo, valor, itens, onChange }: { rotulo: string; valor: string; itens: [string, string][]; onChange: (v: string) => void }) {
  const atual = itens.find(([v]) => v === valor)?.[1] ?? valor;
  return (
    <div className="grid gap-1">
      <span className="text-xs font-medium">{rotulo}</span>
      <Select value={valor} onValueChange={(v) => v && v !== valor && onChange(v)}>
        <SelectTrigger className="h-8 min-w-36" aria-label={`${rotulo}: ${atual}`}>
          <SelectValue>{atual}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {itens.map(([v, r]) => (
            <SelectItem key={v} value={v}>
              {r}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FiltroMultiplo({
  rotulo,
  opcoes,
  selecionados,
  onChange,
}: {
  rotulo: string;
  opcoes: { id: string; rotulo: string; detalhe?: string | null }[];
  selecionados: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant={selecionados.length ? "secondary" : "outline"} size="sm" className="h-8" />}>
        {selecionados.length === 0 ? `${rotulo}: sem filtro` : `${rotulo}: ${selecionados.length}`}
        <ChevronDown className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent className="w-80" align="start">
        <SeletorMultiplo
          opcoes={opcoes}
          selecionados={selecionados}
          onChange={onChange}
          placeholder={`Buscar ${rotulo.toLowerCase()}…`}
          rotuloBusca={`Buscar ${rotulo.toLowerCase()}`}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
