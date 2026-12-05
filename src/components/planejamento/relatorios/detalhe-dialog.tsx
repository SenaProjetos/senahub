"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { detalheRelatorioAction } from "@/modules/planejamento/relatorios/actions";
import type { ItemDetalheConcluida } from "@/modules/planejamento/relatorios/motor-concluidas";
import type { ItemDetalheHoras } from "@/modules/planejamento/relatorios/motor-horas";
import type { ParametrosRelatorio } from "@/modules/planejamento/relatorios/parametros";
import type { Dimensao } from "@/modules/planejamento/relatorios/tipos";
import { comSinal, custo, dias, horas } from "./formato";

const ERRO_AO_CARREGAR = "Não foi possível carregar o detalhe. Tente de novo.";

/** `agrupar` = o agrupamento do cartão do Painel, quando difere do da página. */
export type AlvoDetalhe = { chave: string; rotulo: string; criterio: "horas" | "concluidas"; agrupar?: Dimensao };

type Resultado = { criterio: "horas"; itens: ItemDetalheHoras[] } | { criterio: "concluidas"; itens: ItemDetalheConcluida[] };

/** O que compõe um número: os projetos e as linhas, cada um com o atalho para a EAP. O servidor recalcula o alcance. */
export function DetalheDialog({
  alvo,
  p,
  nomeDoProjeto,
  comCusto,
  onClose,
}: {
  alvo: AlvoDetalhe | null;
  p: ParametrosRelatorio;
  nomeDoProjeto: (id: string) => string;
  comCusto: boolean;
  onClose: () => void;
}) {
  const [estado, setEstado] = useState<{ chave: string; dados: Resultado | null; erro: string | null } | null>(null);

  // O resultado vale só para o alvo E os parâmetros pedidos: trocar um filtro com o diálogo aberto volta ao carregando.
  const pedido = alvo ? JSON.stringify([alvo.chave, alvo.criterio, alvo.agrupar ?? p.agrupar, p]) : null;

  useEffect(() => {
    if (!alvo || pedido === null) return;
    let vivo = true;
    detalheRelatorioAction({ parametros: { ...p, agrupar: alvo.agrupar ?? p.agrupar }, chave: alvo.chave, criterio: alvo.criterio })
      .then((r) => {
        if (!vivo) return;
        setEstado(r.ok ? { chave: pedido, dados: r.data, erro: null } : { chave: pedido, dados: null, erro: r.error });
      })
      .catch(() => {
        if (vivo) setEstado({ chave: pedido, dados: null, erro: ERRO_AO_CARREGAR });
      });
    return () => {
      vivo = false;
    };
  }, [alvo, p, pedido]);

  const atual = pedido !== null && estado?.chave === pedido ? estado : null;

  return (
    <Dialog open={alvo !== null} onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{alvo?.rotulo}</DialogTitle>
          <DialogDescription>
            {alvo?.criterio === "concluidas"
              ? "Pares projeto × tarefa que compõem o número (horas de todas as datas)."
              : "Linhas da EAP e motivos que compõem as horas do período."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          {!atual ? (
            <div className="space-y-2" aria-busy="true">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : atual.erro ? (
            <p className="text-sm text-destructive">{atual.erro}</p>
          ) : atual.dados && atual.dados.itens.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nada compõe este número no filtro atual.</p>
          ) : atual.dados?.criterio === "horas" ? (
            <TabelaHoras itens={atual.dados.itens} nomeDoProjeto={nomeDoProjeto} comCusto={comCusto} />
          ) : atual.dados?.criterio === "concluidas" ? (
            <TabelaConcluidas itens={atual.dados.itens} comCusto={comCusto} />
          ) : null}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function LinkEap({ projetoId, projeto }: { projetoId: string; projeto: string }) {
  return (
    <Link href={`/planejamento/${projetoId}`} className="inline-flex items-center gap-1 text-primary hover:underline" aria-label={`Abrir a EAP de ${projeto}`}>
      EAP <ExternalLink className="size-3" aria-hidden />
    </Link>
  );
}

function TabelaHoras({ itens, nomeDoProjeto, comCusto }: { itens: ItemDetalheHoras[]; nomeDoProjeto: (id: string) => string; comCusto: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Projeto</TableHead>
          <TableHead>Linha</TableHead>
          <TableHead className="text-right">Realizado</TableHead>
          {comCusto && <TableHead className="text-right">Custo</TableHead>}
          <TableHead className="sr-only">Abrir</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {itens.map((it) => (
          <TableRow key={`${it.projetoId}|${it.linhaId ?? it.rotulo}`}>
            <TableCell className="max-w-48 truncate">{nomeDoProjeto(it.projetoId)}</TableCell>
            <TableCell className="max-w-64 truncate">{it.rotulo}</TableCell>
            <TableCell className="text-right tabular-nums">{horas(it.minutos)}</TableCell>
            {comCusto && <TableCell className="text-right tabular-nums">{custo(it.custoCent)}</TableCell>}
            <TableCell>
              <LinkEap projetoId={it.projetoId} projeto={nomeDoProjeto(it.projetoId)} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TabelaConcluidas({ itens, comCusto }: { itens: ItemDetalheConcluida[]; comCusto: boolean }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Projeto</TableHead>
          <TableHead>Tarefa</TableHead>
          <TableHead className="text-right">Orçado</TableHead>
          <TableHead className="text-right">Realizado</TableHead>
          <TableHead className="text-right">Atraso</TableHead>
          {comCusto && <TableHead className="text-right">Custo</TableHead>}
          <TableHead className="sr-only">Abrir</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {itens.map((it) => (
          <TableRow key={`${it.projetoId}|${it.rotulo}`}>
            <TableCell className="max-w-48 truncate">{it.projeto}</TableCell>
            <TableCell className="max-w-64">
              <span className="block truncate">{it.rotulo}</span>
              <span className="block text-xs text-muted-foreground">
                {it.parcial ? "Parcial (em andamento)" : it.data ? `Concluída em ${it.data.split("-").reverse().join("/")}` : "Concluída"}
                {it.porPessoa.length > 0 && ` · ${it.porPessoa.map((x) => `${x.rotulo} ${horas(x.minutos)}`).join(", ")}`}
              </span>
            </TableCell>
            <TableCell className="text-right tabular-nums">{horas(it.orcadoMin)}</TableCell>
            <TableCell className="text-right tabular-nums">{horas(it.realizadoMin)}</TableCell>
            <TableCell className="text-right tabular-nums">{comSinal(it.atrasoDias, dias)}</TableCell>
            {comCusto && <TableCell className="text-right tabular-nums">{custo(it.custoCent)}</TableCell>}
            <TableCell>
              <LinkEap projetoId={it.projetoId} projeto={it.projeto} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
