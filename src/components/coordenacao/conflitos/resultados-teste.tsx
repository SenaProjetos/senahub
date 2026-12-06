"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Folder, Search } from "lucide-react";
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";
import { formatarMetros } from "@/modules/coordenacao/medicao";
import {
  contarPorSituacao,
  FILTRO_INICIAL,
  linhasDaTabela,
  passaNoFiltro,
  SEM_RESPONSAVEL,
  tiposNaTabela,
  type FiltroResultados,
} from "@/modules/coordenacao/conflitos/resultados";
import { itensDoGrupo, itensDosConflitos } from "@/modules/coordenacao/conflitos/acoes";
import { ROTULO_ISOLAMENTO, type Isolamento, type PreferenciasExibicao } from "@/modules/coordenacao/conflitos/exibicao";
import { ROTULO_SITUACAO, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";
import type { ConflitoTesteView, GrupoConflitoView } from "@/modules/coordenacao/conflitos/queries";
import { PONTO_SITUACAO, SituacaoBadge } from "@/components/coordenacao/conflitos/situacao-badge";
import type { AcaoItem, AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { BarraSelecao } from "@/components/ui/barra-selecao";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Selecao } from "@/components/ui/use-selecao";
import { cn, formatarDataHora } from "@/lib/utils";

const numero = new Intl.NumberFormat("pt-BR");
const LINHAS_POR_VEZ = 200;

/**
 * Aba "Resultados" de um teste: a barra Exibição, os filtros (situação, responsável, tipo, texto), a tabela com os grupos
 * e o detalhe do conflito escolhido (Item 1 × Item 2 e o comentário). As ações (situação, grupo, responsável…) vêm de um
 * descritor só — o menu da linha, o `...` e a barra da seleção mostram as mesmas.
 */
export function ResultadosTeste({
  conflitos,
  grupos,
  responsaveis,
  rotuloDoUpload,
  carregados,
  ativoId,
  selecao,
  podeGerir,
  ocupado,
  exibicao,
  onExibicao,
  onFocar,
  onAcao,
  onAcaoGrupo,
  detalhe,
}: {
  conflitos: ConflitoTesteView[];
  grupos: GrupoConflitoView[];
  responsaveis: { id: string; nome: string }[];
  rotuloDoUpload: (uploadId: string) => string;
  carregados: ReadonlySet<string>;
  ativoId: string | null;
  selecao: Selecao;
  podeGerir: boolean;
  ocupado: boolean;
  exibicao: PreferenciasExibicao;
  onExibicao: (p: PreferenciasExibicao) => void;
  onFocar: (c: ConflitoTesteView) => void;
  /** Ação sobre conflitos: `ids` são os escolhidos (a linha, ou a seleção inteira se a linha está nela). */
  onAcao: (item: AcaoItemAcao, ids: string[]) => void;
  onAcaoGrupo: (item: AcaoItemAcao, grupo: GrupoConflitoView, ids: string[]) => void;
  /** O detalhe do conflito escolhido (comentário etc.), desenhado por quem tem as actions. */
  detalhe: React.ReactNode;
}) {
  const [filtro, setFiltro] = useState<FiltroResultados>(FILTRO_INICIAL);
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [limite, setLimite] = useState(LINHAS_POR_VEZ);
  const nomeResponsavel = useMemo(() => new Map(responsaveis.map((r) => [r.id, r.nome])), [responsaveis]);
  const contagem = useMemo(() => contarPorSituacao(conflitos), [conflitos]);
  const tipos = useMemo(() => tiposNaTabela(conflitos), [conflitos]);
  const linhas = useMemo(() => linhasDaTabela(conflitos, grupos, filtro, abertos), [conflitos, grupos, filtro, abertos]);
  const visiveis = useMemo(() => conflitos.filter((c) => passaNoFiltro(c, filtro)), [conflitos, filtro]);
  const idsVisiveis = useMemo(() => visiveis.map((c) => c.id), [visiveis]);
  const estadoTodos = selecao.estadoDaPagina(idsVisiveis);
  const porId = useMemo(() => new Map(conflitos.map((c) => [c.id, c])), [conflitos]);
  const escolhidos = useMemo(
    () => selecao.lista.map((id) => porId.get(id)).filter((c): c is ConflitoTesteView => !!c),
    [selecao.lista, porId],
  );
  const itensDaSelecao = useMemo(
    () => itensDosConflitos(escolhidos, { podeGerir, ocupado, grupos, responsaveis }),
    [escolhidos, podeGerir, ocupado, grupos, responsaveis],
  );

  function alternarSituacao(s: Situacao) {
    setFiltro((f) => {
      const n = new Set(f.situacoes);
      if (n.has(s)) n.delete(s);
      else n.add(s);
      return { ...f, situacoes: n };
    });
    setLimite(LINHAS_POR_VEZ);
  }

  function alternarTipo(t: string) {
    setFiltro((f) => {
      const n = new Set(f.tipos);
      if (n.has(t)) n.delete(t);
      else n.add(t);
      return { ...f, tipos: n };
    });
  }

  function alternarGrupo(id: string) {
    setAbertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  const responsavelFiltro = filtro.responsaveis.size === 1 ? [...filtro.responsaveis][0] : "todos";
  const rotulosResponsavel: Record<string, string> = {
    todos: "Todos os responsáveis",
    [SEM_RESPONSAVEL]: "Sem responsável",
    ...Object.fromEntries(responsaveis.map((r) => [r.id, r.nome])),
  };

  return (
    <div className="space-y-3">
      <BarraExibicao exibicao={exibicao} onExibicao={onExibicao} />

      <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por situação">
        {SITUACOES.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={filtro.situacoes.has(s) ? "default" : "outline"}
            aria-pressed={filtro.situacoes.has(s)}
            className="h-7 gap-1.5 px-2 text-xs"
            onClick={() => alternarSituacao(s)}
          >
            <span className={cn("size-2 rounded-full", PONTO_SITUACAO[s])} aria-hidden />
            {ROTULO_SITUACAO[s]}
            <span className="tabular-nums opacity-70">{numero.format(contagem[s])}</span>
          </Button>
        ))}
      </div>
      <div className="grid gap-2 @md:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={filtro.busca}
            onChange={(e) => setFiltro((f) => ({ ...f, busca: e.target.value }))}
            placeholder="Buscar nº, elemento ou pavimento"
            aria-label="Buscar nos conflitos"
            className="h-8 pl-7 text-xs"
          />
        </div>
        <Select
          value={responsavelFiltro}
          items={rotulosResponsavel}
          onValueChange={(v) =>
            setFiltro((f) => ({ ...f, responsaveis: !v || v === "todos" ? new Set() : new Set([v]) }))
          }
        >
          <SelectTrigger className="h-8 w-full text-xs" aria-label="Filtrar por responsável">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os responsáveis</SelectItem>
            <SelectItem value={SEM_RESPONSAVEL}>Sem responsável</SelectItem>
            {responsaveis.map((r) => (
              <SelectItem key={r.id} value={r.id}>
                {r.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {tipos.length > 1 && (
        <CollapsibleSection titulo="Tipo de elemento" resumo={filtro.tipos.size > 0 ? [...filtro.tipos].join(", ") : undefined}>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por tipo de elemento">
            {tipos.map((t) => (
              <Button
                key={t.tipo}
                size="sm"
                variant={filtro.tipos.has(t.tipo) ? "default" : "outline"}
                aria-pressed={filtro.tipos.has(t.tipo)}
                className="h-7 gap-1 px-2 text-xs"
                onClick={() => alternarTipo(t.tipo)}
              >
                {t.tipo}
                <span className="tabular-nums opacity-70">{numero.format(t.total)}</span>
              </Button>
            ))}
          </div>
        </CollapsibleSection>
      )}

      <div className="flex items-center gap-2 text-xs">
        <Checkbox
          checked={estadoTodos === "todos"}
          indeterminate={estadoTodos === "alguns"}
          disabled={idsVisiveis.length === 0}
          onCheckedChange={() => selecao.alternarPagina(idsVisiveis)}
          aria-label="Marcar todos os conflitos da lista"
        />
        <span className="min-w-0 flex-1 text-muted-foreground">
          {numero.format(visiveis.length)} de {numero.format(conflitos.length)} conflito(s)
        </span>
        {selecao.total > 0 && (
          <BotaoAcoes itens={itensDaSelecao} onSelect={(i) => onAcao(i, selecao.lista)} rotulo="Ações dos conflitos marcados" className="size-7" />
        )}
      </div>

      <div className="rounded-md border" role="table" aria-label="Conflitos do teste">
        <div
          role="row"
          className="grid grid-cols-[1.25rem_2.5rem_5.75rem_minmax(0,1fr)_3.75rem] items-center gap-1.5 border-b bg-muted/40 px-2 py-1 text-[11px] font-medium text-muted-foreground @xl:grid-cols-[1.25rem_2.5rem_5.75rem_minmax(0,1fr)_7rem_6rem_3.75rem]"
        >
          {/* O texto é só para leitor de tela, mas a célula ocupa a coluna (sr-only nela tiraria a célula da grade). */}
          <span role="columnheader">
            <span className="sr-only">Marcar</span>
          </span>
          <span role="columnheader">Nº</span>
          <span role="columnheader">Situação</span>
          <span role="columnheader">Item 1 × Item 2</span>
          <span role="columnheader" className="hidden @xl:block">
            Pavimento
          </span>
          <span role="columnheader" className="hidden @xl:block">
            Responsável
          </span>
          <span role="columnheader" className="text-right">
            Penetr.
          </span>
        </div>
        {linhas.length === 0 ? (
          <p className="p-3 text-xs text-muted-foreground">
            {conflitos.length === 0 ? "Nenhum conflito neste teste." : "Nenhum conflito com esses filtros."}
          </p>
        ) : (
          linhas.slice(0, limite).map((l) =>
            l.tipo === "grupo" ? (
              <LinhaGrupo
                key={`g:${l.grupo.id}`}
                grupo={l.grupo}
                qtd={l.conflitos.length}
                situacao={l.situacao}
                aberto={l.aberto}
                itens={itensDoGrupo({ podeGerir, ocupado, vazio: l.conflitos.length === 0 })}
                onAlternar={() => alternarGrupo(l.grupo.id)}
                onAcao={(item) => onAcaoGrupo(item, l.grupo, l.conflitos.map((c) => c.id))}
              />
            ) : (
              <LinhaConflito
                key={l.conflito.id}
                conflito={l.conflito}
                noGrupo={l.noGrupo}
                ativo={ativoId === l.conflito.id}
                marcado={selecao.marcado(l.conflito.id)}
                responsavel={l.conflito.disciplinaId ? (nomeResponsavel.get(l.conflito.disciplinaId) ?? "—") : "—"}
                itens={itensDosConflitos([l.conflito], {
                  podeGerir,
                  ocupado,
                  grupos,
                  responsaveis,
                  carregado: carregados.size > 0,
                })}
                rotuloDoUpload={rotuloDoUpload}
                onMarcar={() => selecao.alternar(l.conflito.id)}
                onFocar={() => onFocar(l.conflito)}
                onAbrirMenu={(aberto) => {
                  if (aberto) selecao.aoAbrirMenu(l.conflito.id);
                }}
                onAcao={(item) => {
                  const ids = selecao.marcado(l.conflito.id) ? selecao.lista : [l.conflito.id];
                  onAcao(item, ids);
                }}
              />
            ),
          )
        )}
        {linhas.length > limite && (
          <Button size="sm" variant="ghost" className="w-full" onClick={() => setLimite((n) => n + LINHAS_POR_VEZ)}>
            Mostrar mais {numero.format(Math.min(LINHAS_POR_VEZ, linhas.length - limite))}
          </Button>
        )}
      </div>

      {detalhe}

      <BarraSelecao
        total={selecao.total}
        itens={itensDaSelecao}
        onSelect={(i) => onAcao(i, selecao.lista)}
        onLimpar={selecao.limpar}
        substantivo={["conflito", "conflitos"]}
        pendente={ocupado}
        comTeto={false}
      />
    </div>
  );
}

/** Cores dos dois elementos, o que acontece com o resto e se a câmera vai junto (Display settings). */
function BarraExibicao({ exibicao, onExibicao }: { exibicao: PreferenciasExibicao; onExibicao: (p: PreferenciasExibicao) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted/30 px-2 py-1.5 text-xs" role="group" aria-label="Exibição">
      <span className="font-medium">Exibição</span>
      <label className="flex items-center gap-1">
        <input
          type="color"
          value={exibicao.corA}
          onChange={(e) => onExibicao({ ...exibicao, corA: e.target.value })}
          className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label="Cor do item 1 (Seleção A)"
        />
        Item 1
      </label>
      <label className="flex items-center gap-1">
        <input
          type="color"
          value={exibicao.corB}
          onChange={(e) => onExibicao({ ...exibicao, corB: e.target.value })}
          className="size-5 cursor-pointer rounded border-0 bg-transparent p-0"
          aria-label="Cor do item 2 (Seleção B)"
        />
        Item 2
      </label>
      <Select
        value={exibicao.isolamento}
        items={ROTULO_ISOLAMENTO}
        onValueChange={(v) => v && onExibicao({ ...exibicao, isolamento: v as Isolamento })}
      >
        <SelectTrigger className="h-7 w-auto text-xs" aria-label="O resto do modelo">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(ROTULO_ISOLAMENTO) as Isolamento[]).map((k) => (
            <SelectItem key={k} value={k}>
              {ROTULO_ISOLAMENTO[k]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-1.5">
        <Switch
          id="exibicao-camera"
          checked={exibicao.cameraAcompanha}
          onCheckedChange={(v) => onExibicao({ ...exibicao, cameraAcompanha: v })}
        />
        <Label htmlFor="exibicao-camera" className="text-xs font-normal">
          Câmera vai até o conflito
        </Label>
      </div>
    </div>
  );
}

function LinhaGrupo({
  grupo,
  qtd,
  situacao,
  aberto,
  itens,
  onAlternar,
  onAcao,
}: {
  grupo: GrupoConflitoView;
  qtd: number;
  situacao: Situacao | null;
  aberto: boolean;
  itens: AcaoItem[];
  onAlternar: () => void;
  onAcao: (item: AcaoItemAcao) => void;
}) {
  return (
    <LinhaComMenu
      itens={itens}
      onSelect={onAcao}
      render={<div role="row" className="flex items-center gap-1.5 border-b bg-muted/20 px-2 py-1 text-xs data-[popup-open]:bg-muted/50" />}
    >
      <button
        type="button"
        onClick={onAlternar}
        aria-expanded={aberto}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
        title={grupo.comentario ?? undefined}
      >
        <ChevronRight className={cn("size-3.5 shrink-0 transition-transform", aberto && "rotate-90")} />
        <Folder className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 truncate font-medium">{grupo.nome}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">({numero.format(qtd)})</span>
        {situacao && <SituacaoBadge situacao={situacao} className="ml-auto shrink-0" />}
      </button>
      <BotaoAcoes itens={itens} onSelect={onAcao} rotulo={`Ações do grupo ${grupo.nome}`} className="size-7 shrink-0" />
    </LinhaComMenu>
  );
}

function LinhaConflito({
  conflito: c,
  noGrupo,
  ativo,
  marcado,
  responsavel,
  itens,
  rotuloDoUpload,
  onMarcar,
  onFocar,
  onAbrirMenu,
  onAcao,
}: {
  conflito: ConflitoTesteView;
  noGrupo: boolean;
  ativo: boolean;
  marcado: boolean;
  responsavel: string;
  itens: AcaoItem[];
  rotuloDoUpload: (uploadId: string) => string;
  onMarcar: () => void;
  onFocar: () => void;
  onAbrirMenu: (aberto: boolean) => void;
  onAcao: (item: AcaoItemAcao) => void;
}) {
  const nomeA = c.nomeA ?? rotuloCategoria(c.classeA);
  const nomeB = c.nomeB ?? rotuloCategoria(c.classeB);
  return (
    <LinhaComMenu
      itens={itens}
      onSelect={onAcao}
      aoAbrir={onAbrirMenu}
      render={
        <div
          role="row"
          aria-current={ativo ? "true" : undefined}
          className={cn(
            "grid cursor-pointer grid-cols-[1.25rem_2.5rem_5.75rem_minmax(0,1fr)_3.75rem] items-center gap-1.5 border-b px-2 py-1 text-xs last:border-b-0 hover:bg-muted/40 data-[popup-open]:bg-muted/50 @xl:grid-cols-[1.25rem_2.5rem_5.75rem_minmax(0,1fr)_7rem_6rem_3.75rem]",
            noGrupo && "bg-muted/10",
            ativo && "bg-primary/10 ring-1 ring-inset ring-primary",
          )}
          onClick={(e) => {
            // O clique na caixa só marca.
            if ((e.target as HTMLElement).closest("[data-slot=checkbox]")) return;
            onFocar();
          }}
        />
      }
    >
      <Checkbox checked={marcado} onCheckedChange={onMarcar} aria-label={`Marcar o conflito ${c.numero}`} />
      <span role="cell" className={cn("tabular-nums text-muted-foreground", noGrupo && "pl-1.5")}>
        {c.numero}
      </span>
      <span role="cell">
        <SituacaoBadge situacao={c.situacao} />
      </span>
      <span role="cell" className="min-w-0" title={`${rotuloDoUpload(c.uploadIdA)} — ${nomeA}\n${rotuloDoUpload(c.uploadIdB)} — ${nomeB}`}>
        <span className="block truncate">{nomeA}</span>
        <span className="block truncate text-muted-foreground">× {nomeB}</span>
      </span>
      <span role="cell" className="hidden truncate text-muted-foreground @xl:block">
        {c.pavimento ?? "—"}
      </span>
      <span role="cell" className="hidden truncate text-muted-foreground @xl:block">
        {responsavel}
      </span>
      <span role="cell" className="text-right tabular-nums">
        {formatarMetros(c.profundidade)}
      </span>
    </LinhaComMenu>
  );
}

/** O detalhe do conflito escolhido: os dois itens, quem mudou a situação e quando. */
export function ItensDoConflito({
  conflito: c,
  rotuloDoUpload,
  exibicao,
}: {
  conflito: ConflitoTesteView;
  rotuloDoUpload: (uploadId: string) => string;
  exibicao: PreferenciasExibicao;
}) {
  const lado = (titulo: string, cor: string, upload: string, classe: string | null, nome: string | null) => (
    <div className="min-w-0 space-y-0.5">
      <p className="flex items-center gap-1.5 font-medium">
        <span className="size-2.5 shrink-0 rounded-sm" style={{ background: cor }} aria-hidden />
        {titulo}
      </p>
      <p className="truncate text-muted-foreground" title={rotuloDoUpload(upload)}>
        {rotuloDoUpload(upload)}
      </p>
      <p className="truncate">{nome ?? "—"}</p>
      <p className="text-muted-foreground">{rotuloCategoria(classe)}</p>
    </div>
  );
  return (
    <div className="space-y-2 text-xs">
      <div className="grid grid-cols-2 gap-3">
        {lado("Item 1", exibicao.corA, c.uploadIdA, c.classeA, c.nomeA)}
        {lado("Item 2", exibicao.corB, c.uploadIdB, c.classeB, c.nomeB)}
      </div>
      <p className="text-muted-foreground">
        {c.pavimento ? `${c.pavimento} · ` : ""}penetração {formatarMetros(c.profundidade)}
        {c.soPelaCaixa ? " · só pela caixa — confira se o conflito existe" : ""} · achado em {formatarDataHora(c.encontradoEm)}
        {c.situacaoPorNome && c.situacaoEm
          ? ` · ${ROTULO_SITUACAO[c.situacao]} por ${c.situacaoPorNome} em ${formatarDataHora(c.situacaoEm)}`
          : ""}
      </p>
    </div>
  );
}
