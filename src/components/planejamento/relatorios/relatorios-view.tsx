"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { compararEfetivo, criterioEfetivo, paraBusca, VISOES, type ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { OpcoesDosFiltros, RelatorioDaTela } from "@/modules/planejamento/relatorios/dto";
import { cn } from "@/lib/utils";
import { DetalheDialog, type AlvoDetalhe } from "./detalhe-dialog";
import { FiltrosRelatorio, type Mudanca } from "./filtros-relatorio";
import { ModoApresentacao } from "./modo-apresentacao";
import { Painel } from "./painel";
import { RankingEstouros } from "./ranking-estouros";
import { TabelaDimensao } from "./tabela-dimensao";

const ROTULO_VISAO: Record<ParametrosRelatorio["visao"], string> = { painel: "Painel", tabela: "Tabela", ranking: "Ranking de estouros" };

export function RelatoriosView({
  p,
  hoje,
  dados,
  opcoes,
  viewerId,
  acoes,
}: {
  p: ParametrosRelatorio;
  hoje: string;
  dados: RelatorioDaTela;
  opcoes: OpcoesDosFiltros;
  viewerId: string;
  acoes?: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendente, startTransition] = useTransition();
  const [alvo, setAlvo] = useState<AlvoDetalhe | null>(null);
  const [porPeriodo, setPorPeriodo] = useState(false);

  const ir = useCallback(
    (m: Mudanca) => {
      const novo: ParametrosRelatorio = { ...p, ...m, filtros: { ...p.filtros, ...m.filtros } } as ParametrosRelatorio;
      const qs = paraBusca(novo, hoje);
      startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
    },
    [p, hoje, pathname, router],
  );

  const projetos = useMemo(() => new Map(opcoes.projeto.map((o) => [o.id, o.rotulo])), [opcoes.projeto]);
  const criterio = criterioEfetivo(p);
  const comparar = compararEfetivo(p);

  return (
    <div className="space-y-3">
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Horas, custo, estouro e atraso por tarefa do dicionário."
        acoes={
          <>
            <Button size="sm" variant="outline" render={<a href={`/api/planejamento/relatorios/excel?${paraBusca(p, hoje)}`} download />}>
              <FileSpreadsheet className="size-3.5" aria-hidden /> Excel
            </Button>
            {acoes}
          </>
        }
      />

      <nav aria-label="Visões do relatório" className="flex flex-wrap gap-1">
        {VISOES.map((v) => (
          <Button key={v} size="sm" variant={p.visao === v ? "secondary" : "ghost"} aria-current={p.visao === v ? "page" : undefined} onClick={() => p.visao !== v && ir(v === "ranking" ? { visao: v, agrupar: "tarefa", ordem: "atraso" } : { visao: v })}>
            {ROTULO_VISAO[v]}
          </Button>
        ))}
      </nav>

      <FiltrosRelatorio p={p} alcance={dados.alcance} opcoes={opcoes} viewerId={viewerId} ir={ir} />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Critério:</span> {criterio === "horas" ? "horas trabalhadas no período" : "tarefas concluídas no período"}
          {criterio === "concluidas" && (
            <>
              {" · "}
              <span className="font-medium text-foreground">Comparar com:</span> {comparar === "atual" ? "linha de base atual" : "linha de base original (BL-00)"}
              {comparar === "atual" && <span className="block text-xs">A linha de base atual pode ter horas completadas pelo “Completar equipe” depois da aprovação.</span>}
            </>
          )}
        </p>
        {p.visao === "tabela" && (
          <label className="flex items-center gap-2">
            <Switch checked={porPeriodo} onCheckedChange={setPorPeriodo} />
            {criterio === "horas" ? "Colunas por período" : "Linhas por período"}
          </label>
        )}
      </div>

      <ModoApresentacao disponivel={p.visao === "painel" && dados.painel !== null} titulo="Relatórios de horas por tarefa">
        <div className={cn("transition-opacity", pendente && "opacity-60")} aria-busy={pendente}>
          {p.visao === "painel" && dados.painel ? (
            <Painel p={p} dados={dados.painel} alcance={dados.alcance} ir={ir} onDetalhe={setAlvo} />
          ) : p.visao === "ranking" ? (
            <RankingEstouros p={p} linhas={dados.concluidas.linhas} alcance={dados.alcance} onDetalhe={setAlvo} />
          ) : (
            <TabelaDimensao p={p} dados={dados} porPeriodo={porPeriodo} onDetalhe={setAlvo} />
          )}
        </div>
        <DetalheDialog alvo={alvo} p={p} nomeDoProjeto={(id) => projetos.get(id) ?? id} comCusto={dados.alcance.custo} onClose={() => setAlvo(null)} />
      </ModoApresentacao>
    </div>
  );
}
