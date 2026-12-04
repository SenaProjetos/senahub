"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BookOpen, ListChecks, Plus } from "lucide-react";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { useSetParams } from "@/lib/use-set-param";
import { cn } from "@/lib/utils";
import { definirAtivoItemDicionario, editarSistemaDicionario } from "@/modules/planejamento/dicionario/actions";
import { ACAO_ATIVAR, ACAO_DESATIVAR, ACAO_EDITAR, itensDeItemDicionario, itensDeSistema } from "@/modules/planejamento/dicionario/acoes";
import type { ItemDaLista, SistemaDaLista } from "@/modules/planejamento/dicionario/queries";
import { chaveDeNome } from "@/modules/planejamento/modelos/mapeamento";
import { ItemDicionarioDialog, type CatalogosDoFormulario } from "./item-dicionario-dialog";
import { SistemaDialog } from "./sistema-dialog";

type Aba = "tarefas" | "sistemas" | "solicitacoes";
const TODAS = "__todas__";

/**
 * Dicionário de tarefas (Configurações): itens por disciplina (mãe › variantes) e sistemas. Só contas principais alteram
 * (R17); os demais leem. A aba Solicitações é montada pela página (só para conta principal).
 */
export function DicionarioView({
  aba,
  itens,
  sistemas,
  catalogos,
  podeGerir,
  solicitacoes,
  pedidosAbertos,
}: {
  aba: Aba;
  itens: ItemDaLista[];
  sistemas: SistemaDaLista[];
  catalogos: Omit<CatalogosDoFormulario, "sistemas">;
  podeGerir: boolean;
  solicitacoes?: ReactNode;
  pedidosAbertos?: number;
}) {
  const router = useRouter();
  const setParams = useSetParams();
  const confirm = useConfirm();
  const [, start] = useTransition();
  const [busca, setBusca] = useState("");
  const [disciplina, setDisciplina] = useState(TODAS);
  const [inativos, setInativos] = useState(false);
  const [dialogo, setDialogo] = useState<{ tipo: "item"; item?: ItemDaLista } | { tipo: "sistema"; sistema?: SistemaDaLista } | null>(null);
  const cats: CatalogosDoFormulario = { ...catalogos, sistemas };

  const grupos = useMemo(() => {
    const q = chaveDeNome(busca);
    const visiveis = itens.filter(
      (i) =>
        (inativos || i.ativo) &&
        (disciplina === TODAS || (i.disciplinaCatalogoId ?? "") === (disciplina === "geral" ? "" : disciplina)) &&
        (!q || chaveDeNome(`${i.codigo} ${i.nome}`).includes(q)),
    );
    const ids = new Set(visiveis.map((i) => i.id));
    const porDisciplina = new Map<string, { titulo: string; maes: { mae: ItemDaLista; variantes: ItemDaLista[] }[] }>();
    for (const i of visiveis) {
      if (i.maeId && ids.has(i.maeId)) continue;
      const chave = i.disciplinaCatalogoId ?? "";
      const titulo = i.disciplinaNome ? `${i.disciplinaSigla ?? ""} — ${i.disciplinaNome}` : "Sem disciplina";
      const g = porDisciplina.get(chave) ?? { titulo, maes: [] };
      g.maes.push({ mae: i, variantes: visiveis.filter((v) => v.maeId === i.id) });
      porDisciplina.set(chave, g);
    }
    return [...porDisciplina.values()].sort((a, b) => a.titulo.localeCompare(b.titulo, "pt-BR"));
  }, [itens, busca, disciplina, inativos]);

  function aoFechar() {
    setDialogo(null);
  }
  function aoSalvar() {
    setDialogo(null);
    router.refresh();
  }

  async function acaoItem(i: ItemDaLista, a: AcaoItemAcao) {
    if (a.id === ACAO_EDITAR) return setDialogo({ tipo: "item", item: i });
    if (a.id === ACAO_DESATIVAR) {
      const ok = await confirm({
        title: `Desativar ${i.codigo}?`,
        description: "Some da lista de escolha. As linhas da EAP que já usam esta tarefa continuam com ela.",
        confirmLabel: "Desativar",
      });
      if (!ok) return;
    }
    if (a.id === ACAO_DESATIVAR || a.id === ACAO_ATIVAR) {
      start(async () => {
        const r = await definirAtivoItemDicionario({ id: i.id, versao: i.versao, ativo: a.id === ACAO_ATIVAR });
        if (r.ok) router.refresh();
        else toast.error(r.error);
      });
    }
  }

  async function acaoSistema(s: SistemaDaLista, a: AcaoItemAcao) {
    if (a.id === ACAO_EDITAR) return setDialogo({ tipo: "sistema", sistema: s });
    start(async () => {
      const r = await editarSistemaDicionario({ id: s.id, nome: s.nome, ativo: a.id === ACAO_ATIVAR });
      if (r.ok) router.refresh();
      else toast.error(r.error);
    });
  }

  const linhaItem = (i: ItemDaLista, variante: boolean) => {
    const acoes = itensDeItemDicionario(i, { podeGerir });
    return (
      <LinhaComMenu key={i.id} itens={acoes} onSelect={(a) => void acaoItem(i, a)} render={<li className="group flex flex-wrap items-center gap-x-3 gap-y-1 py-2" />}>
        <span className={cn("font-mono text-xs font-semibold", variante && "pl-5")}>{variante ? "› " : ""}{i.codigo}</span>
        <span className={cn("min-w-0 flex-1 text-sm", !i.ativo && "text-muted-foreground line-through")}>{i.nome}</span>
        {!i.ativo && <Badge variant="outline" className="text-muted-foreground">inativo</Badge>}
        <span className="text-xs text-muted-foreground">
          {[i.tipoNome, i.sistemaNome].filter(Boolean).join(" · ") || "—"}
          {` · ${i.linhas} linha(s)`}
        </span>
        <BotaoAcoes itens={acoes} onSelect={(a) => void acaoItem(i, a)} rotulo={`Ações da tarefa ${i.codigo}`} />
      </LinhaComMenu>
    );
  };

  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Dicionário de tarefas"
        descricao="Tarefas padrão com código permanente, escolhidas nas linhas da EAP."
        acoes={
          podeGerir ? (
            <Button size="sm" onClick={() => setDialogo(aba === "sistemas" ? { tipo: "sistema" } : { tipo: "item" })}>
              <Plus className="size-3.5" /> {aba === "sistemas" ? "Sistema" : "Tarefa"}
            </Button>
          ) : undefined
        }
      />
      {podeGerir && (
        <p className="text-sm">
          <Link href="/configuracoes/dicionario-tarefas/classificar" className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline">
            <ListChecks className="size-4" /> Classificar EAPs em andamento
          </Link>
        </p>
      )}

      <Tabs value={aba} onValueChange={(v) => setParams({ aba: v === "tarefas" ? null : String(v) })}>
        <TabsList>
          <TabsTrigger value="tarefas">Tarefas</TabsTrigger>
          <TabsTrigger value="sistemas">Sistemas</TabsTrigger>
          {solicitacoes && (
            <TabsTrigger value="solicitacoes">
              Solicitações{pedidosAbertos ? <Badge className="ml-1.5">{pedidosAbertos}</Badge> : null}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="tarefas" className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input placeholder="Buscar código ou nome" value={busca} onChange={(e) => setBusca(e.target.value)} className="max-w-xs" aria-label="Buscar tarefa" />
            <Select value={disciplina} onValueChange={(v) => setDisciplina(v ?? TODAS)}>
              <SelectTrigger className="w-56" aria-label="Disciplina"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={TODAS}>Todas as disciplinas</SelectItem>
                <SelectItem value="geral">Sem disciplina</SelectItem>
                {catalogos.disciplinas.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.sigla} — {d.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} /> Mostrar inativos
            </label>
          </div>
          {grupos.length === 0 ? (
            <EmptyState icon={BookOpen} title="Nenhuma tarefa encontrada" description="Mude a busca ou os filtros." />
          ) : (
            grupos.map((g) => (
              <section key={g.titulo} className="rounded-md border p-3">
                <h3 className="text-sm font-semibold">{g.titulo}</h3>
                <ul className="divide-y">
                  {g.maes.flatMap(({ mae, variantes }) => [linhaItem(mae, false), ...variantes.map((v) => linhaItem(v, true))])}
                </ul>
              </section>
            ))
          )}
        </TabsContent>

        <TabsContent value="sistemas">
          {sistemas.length === 0 && (
            <EmptyState icon={BookOpen} title="Nenhum sistema cadastrado" description="Os sistemas (água fria, superestrutura…) classificam as tarefas do dicionário." />
          )}
          <ul className={cn("divide-y rounded-md border px-3", sistemas.length === 0 && "hidden")}>
            {sistemas.map((s) => {
              const acoes = itensDeSistema(s, { podeGerir });
              return (
                <LinhaComMenu key={s.id} itens={acoes} onSelect={(a) => void acaoSistema(s, a)} render={<li className="group flex flex-wrap items-center gap-3 py-2" />}>
                  <span className="w-12 font-mono text-xs font-semibold">{s.sigla}</span>
                  <span className={cn("min-w-0 flex-1 text-sm", !s.ativo && "text-muted-foreground line-through")}>{s.nome}</span>
                  <span className="text-xs text-muted-foreground">{s.itens} tarefa(s)</span>
                  <BotaoAcoes itens={acoes} onSelect={(a) => void acaoSistema(s, a)} rotulo={`Ações do sistema ${s.sigla}`} />
                </LinhaComMenu>
              );
            })}
          </ul>
        </TabsContent>

        {solicitacoes && <TabsContent value="solicitacoes">{solicitacoes}</TabsContent>}
      </Tabs>

      {dialogo?.tipo === "item" && (
        <ItemDicionarioDialog item={dialogo.item} itens={itens} catalogos={cats} onFechar={aoFechar} onSalvo={aoSalvar} />
      )}
      {dialogo?.tipo === "sistema" && <SistemaDialog sistema={dialogo.sistema} onFechar={aoFechar} onSalvo={aoSalvar} />}
    </div>
  );
}
