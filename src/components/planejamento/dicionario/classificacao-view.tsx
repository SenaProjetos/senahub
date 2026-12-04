"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListChecks } from "lucide-react";
import { CabecalhoPagina } from "@/components/shell/cabecalho-pagina";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { cn } from "@/lib/utils";
import type { LinhaParaClassificar, ProjetoParaClassificar } from "@/modules/planejamento/dicionario/classificacao-queries";
import { confirmarClassificacaoDicionario } from "@/modules/planejamento/dicionario/classificacao-actions";
import type { OpcaoDicionario } from "@/modules/planejamento/dicionario/queries";
import { MOTIVO_PROJETO_FORA } from "@/modules/planejamento/dicionario/regras";
import { CampoTarefaDicionario } from "./campo-tarefa-dicionario";

const COMO: Record<string, string> = { lembrado: "lembrado", exato: "igual", parecido: "parecido", marco: "marco", nenhum: "sem par" };

/**
 * Classificação assistida (R18): escolher o projeto (aprovados primeiro), conferir a sugestão de cada linha sem
 * classificação, marcar e confirmar. Nada é gravado sem a confirmação.
 */
export function ClassificacaoView({
  projetos,
  opcoes,
  aberto,
}: {
  projetos: ProjetoParaClassificar[];
  opcoes: OpcaoDicionario[];
  aberto: { projeto: { id: string; codigo: string; nome: string; situacao: string } | null; linhas: LinhaParaClassificar[] } | null;
}) {
  return (
    <div className="space-y-4">
      <CabecalhoPagina
        titulo="Classificar EAPs em andamento"
        descricao="Confirme a tarefa do dicionário das linhas que ainda não têm uma."
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Projetos ({projetos.length})</h2>
          {projetos.length === 0 ? (
            <EmptyState icon={ListChecks} title="Nada a classificar" description="Todas as linhas dos projetos em andamento já têm tarefa." />
          ) : (
            <ul className="divide-y rounded-md border">
              {projetos.map((p) => (
                <li key={p.projetoId}>
                  <Link
                    href={`/configuracoes/dicionario-tarefas/classificar?projeto=${p.projetoId}`}
                    className={cn(
                      "flex flex-wrap items-center gap-2 px-3 py-2 text-sm hover:bg-accent",
                      aberto?.projeto?.id === p.projetoId && "bg-accent/60 font-medium",
                    )}
                  >
                    <span className="font-mono text-xs">{p.codigo}</span>
                    <span className="min-w-0 flex-1 truncate">{p.nome}</span>
                    {p.aprovado && <Badge variant="outline">aprovado</Badge>}
                    <Badge>{p.pendentes}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="min-w-0">
          {aberto?.projeto ? (
            aberto.projeto.situacao !== "em_andamento" ? (
              <EmptyState icon={ListChecks} title={`${aberto.projeto.codigo} — ${aberto.projeto.nome}`} description={MOTIVO_PROJETO_FORA} />
            ) : (
              <LinhasDoProjeto key={aberto.projeto.id} projeto={aberto.projeto} linhas={aberto.linhas} opcoes={opcoes} />
            )
          ) : (
            <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Escolha um projeto à esquerda.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function LinhasDoProjeto({
  projeto,
  linhas,
  opcoes,
}: {
  projeto: { id: string; codigo: string; nome: string };
  linhas: LinhaParaClassificar[];
  opcoes: OpcaoDicionario[];
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [escolha, setEscolha] = useState<Record<string, string>>(() => Object.fromEntries(linhas.map((l) => [l.linhaId, l.sugestao.codigo])));
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const porCodigo = useMemo(() => new Map(opcoes.map((o) => [o.codigo, o])), [opcoes]);

  if (linhas.length === 0) {
    return <EmptyState icon={ListChecks} title="Projeto em dia" description={`${projeto.codigo}: todas as linhas já têm tarefa do dicionário.`} />;
  }

  const alternar = (id: string, v: boolean) =>
    setMarcadas((s) => {
      const n = new Set(s);
      if (v) n.add(id);
      else n.delete(id);
      return n;
    });

  async function confirmar() {
    const itens = linhas.filter((l) => marcadas.has(l.linhaId)).map((l) => ({ linhaId: l.linhaId, codigo: escolha[l.linhaId] }));
    if (itens.length === 0) return;
    const ok = await confirm({
      title: `Classificar ${itens.length} linha(s)?`,
      description: "Cada linha recebe a tarefa escolhida e o nome padrão dela (GEN mantém o nome). O card segue o nome novo.",
      confirmLabel: "Classificar",
    });
    if (!ok) return;
    start(async () => {
      const r = await confirmarClassificacaoDicionario({ projetoId: projeto.id, itens });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data.gravadas} linha(s) classificada(s).`, {
        description: r.data.puladas.length > 0 ? `${r.data.puladas.length} já tinham sido classificadas por outra pessoa.` : undefined,
      });
      setMarcadas(new Set());
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 text-sm font-semibold">
          {projeto.codigo} — {projeto.nome} · {linhas.length} linha(s)
        </h2>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setMarcadas(new Set(linhas.filter((l) => l.sugestao.como === "exato" || l.sugestao.como === "lembrado").map((l) => l.linhaId)))}
        >
          Marcar as sugestões exatas
        </Button>
        <Button size="sm" onClick={() => void confirmar()} disabled={pending || marcadas.size === 0}>
          {pending ? "Gravando…" : `Confirmar ${marcadas.size}`}
        </Button>
      </div>
      <ul className="divide-y rounded-md border">
        {linhas.map((l) => {
          const codigo = escolha[l.linhaId];
          const item = porCodigo.get(codigo);
          const novoNome = item && item.codigo !== "GEN" ? item.nome : null;
          return (
            <li key={l.linhaId} className="grid gap-2 px-3 py-2 text-sm md:grid-cols-[auto_minmax(0,1fr)_minmax(0,18rem)] md:items-center">
              <Checkbox checked={marcadas.has(l.linhaId)} onCheckedChange={(v) => alternar(l.linhaId, v === true)} aria-label={`Marcar ${l.nome}`} />
              <div className="min-w-0">
                <p className="truncate">
                  {l.nome}
                  {novoNome && novoNome !== l.nome && <span className="text-muted-foreground"> → {novoNome}</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {[l.disciplina, l.fase].filter(Boolean).join(" · ") || "sem disciplina"} ·{" "}
                  {codigo === l.sugestao.codigo ? COMO[l.sugestao.como] : "escolhido"}
                </p>
              </div>
              <CampoTarefaDicionario
                rotulo={`Tarefa do dicionário de ${l.nome}`}
                valor={item?.id ?? null}
                disciplinaCatalogoId={l.disciplinaCatalogoId}
                opcoes={opcoes}
                onEscolher={(id) => {
                  const o = opcoes.find((x) => x.id === id);
                  if (!o) return;
                  setEscolha((s) => ({ ...s, [l.linhaId]: o.codigo }));
                  alternar(l.linhaId, true);
                }}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
