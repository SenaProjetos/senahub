"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Ruler } from "lucide-react";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { compararEfetivo, criterioEfetivo, mudancaDeVisao, paraBusca, VISOES, type ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { DadosDaTela, OpcoesDosFiltros } from "@/modules/planejamento/relatorios/dto";
import { faixasDosLimites } from "@/modules/planejamento/relatorios/faixas-area";
import { cn } from "@/lib/utils";
import type { VisaoDTO } from "@/modules/planejamento/relatorios/visoes/queries";
import { BotaoExcel } from "./botao-excel";
import { DetalheDialog, type AlvoDetalhe } from "./detalhe-dialog";
import { FaixasAreaDialog } from "./faixas-area-dialog";
import { FiltrosRelatorio, type Mudanca } from "./filtros-relatorio";
import { ModoApresentacao } from "./modo-apresentacao";
import { Painel } from "./painel";
import { RankingEstouros } from "./ranking-estouros";
import { TabelaDimensao } from "./tabela-dimensao";
import { VisoesMenu } from "./visoes-menu";

const ROTULO_VISAO: Record<ParametrosRelatorio["visao"], string> = { painel: "Painel", tabela: "Tabela", ranking: "Ranking de estouros" };

export function RelatoriosView({
  p,
  hoje,
  dados,
  opcoes,
  viewerId,
  visoes,
  contaPrincipal,
  faixas,
}: {
  p: ParametrosRelatorio;
  hoje: string;
  dados: DadosDaTela;
  opcoes: OpcoesDosFiltros;
  viewerId: string;
  visoes: { minhas: VisaoDTO[]; compartilhadas: VisaoDTO[] };
  contaPrincipal: boolean;
  /** Limites das faixas de área em vigor (só a conta principal edita). */
  faixas: readonly number[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pendente, startTransition] = useTransition();
  const [alvo, setAlvo] = useState<AlvoDetalhe | null>(null);
  const [porPeriodo, setPorPeriodo] = useState(false);
  const [editandoFaixas, setEditandoFaixas] = useState(false);

  const endereco = useCallback(
    (m: Mudanca) => {
      const novo: ParametrosRelatorio = { ...p, ...m, filtros: { ...p.filtros, ...m.filtros } } as ParametrosRelatorio;
      const qs = paraBusca(novo, hoje);
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [p, hoje, pathname],
  );
  const ir = useCallback(
    (m: Mudanca) => startTransition(() => router.push(endereco(m), { scroll: false })),
    [endereco, router],
  );

  const projetos = useMemo(() => new Map(opcoes.projeto.map((o) => [o.id, o.rotulo])), [opcoes.projeto]);
  const projetosVisiveis = useMemo(() => new Set(projetos.keys()), [projetos]);
  const faixasValidas = useMemo(() => new Set(faixasDosLimites(faixas)), [faixas]);
  const criterio = criterioEfetivo(p);
  const comparar = compararEfetivo(p);

  return (
    <div className="space-y-3">
      <CabecalhoPagina
        titulo="Relatórios"
        descricao="Horas, custo, estouro e atraso por tarefa do dicionário."
        acoes={
          <>
            <BotaoExcel busca={paraBusca(p, hoje)} />
            <VisoesMenu visoes={visoes} p={p} hoje={hoje} alcance={dados.alcance} projetosVisiveis={projetosVisiveis} faixasValidas={faixasValidas} viewerId={viewerId} contaPrincipal={contaPrincipal} />
            {contaPrincipal && (
              <BotaoAcoes
                itens={[{ tipo: "acao", id: "faixas", rotulo: "Faixas de área…", icone: Ruler }]}
                onSelect={() => setEditandoFaixas(true)}
                rotulo="Mais ações dos relatórios"
              />
            )}
          </>
        }
      />

      <nav aria-label="Visões do relatório" className="flex flex-wrap gap-1">
        {/* Links de verdade (abrem em outra aba); o clique simples segue pela transição, que esmaece o conteúdo. */}
        {VISOES.map((v) => (
          <Button
            key={v}
            size="sm"
            variant={p.visao === v ? "secondary" : "ghost"}
            aria-current={p.visao === v ? "page" : undefined}
            render={
              <Link
                href={endereco(mudancaDeVisao(p, v))}
                scroll={false}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  if (p.visao !== v) ir(mudancaDeVisao(p, v));
                }}
              />
            }
          >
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
            <RankingEstouros p={p} linhas={dados.concluidas.linhas} alcance={dados.alcance} ir={ir} onDetalhe={setAlvo} />
          ) : (
            <TabelaDimensao p={p} dados={dados} porPeriodo={porPeriodo} ir={ir} onDetalhe={setAlvo} />
          )}
        </div>
        <DetalheDialog alvo={alvo} p={p} nomeDoProjeto={(id) => projetos.get(id) ?? id} comCusto={dados.alcance.custo} onClose={() => setAlvo(null)} />
      </ModoApresentacao>
      {editandoFaixas && <FaixasAreaDialog limites={faixas} onFechar={() => setEditandoFaixas(false)} />}
    </div>
  );
}
