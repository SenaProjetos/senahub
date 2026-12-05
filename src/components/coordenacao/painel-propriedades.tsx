"use client";

import { useMemo, useState } from "react";
import { Copy, Search } from "lucide-react";
import { toast } from "sonner";
import type { SelecaoInfo } from "@/modules/coordenacao/viewer/engine";
import {
  ehAtributoTecnico,
  filtrarPropriedades,
  formatarValorPropriedade,
  resumoDoElemento,
  type GrupoDePropriedades,
} from "@/modules/coordenacao/propriedades-elemento";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

/** Acima de tantas propriedades aparece a busca. */
const BUSCA_A_PARTIR_DE = 8;

async function copiar(texto: string, rotulo: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(`${rotulo} copiado.`);
  } catch {
    toast.error("Não foi possível copiar.");
  }
}

function Linha({ grupo, nome, valor }: { grupo: string; nome: string; valor: string }) {
  const exibido = formatarValorPropriedade(valor);
  return (
    <div className="group/linha grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-start gap-2 rounded px-1 py-1 text-xs hover:bg-muted/50">
      <span className="break-words text-muted-foreground">{nome}</span>
      <span className="break-words font-medium" title={exibido !== valor ? valor : undefined}>
        {exibido ? (
          <>
            {exibido}
            {exibido !== valor && <span className="sr-only"> (original: {valor})</span>}
          </>
        ) : (
          <>
            <span aria-hidden>—</span>
            <span className="sr-only">Sem valor</span>
          </>
        )}
      </span>
      <button
        type="button"
        onClick={() => void copiar(valor, nome)}
        className="rounded p-0.5 text-muted-foreground opacity-0 hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none group-hover/linha:opacity-100 pointer-coarse:opacity-100"
        aria-label={`Copiar ${grupo} · ${nome}`}
      >
        <Copy aria-hidden className="size-3.5" />
      </button>
    </div>
  );
}

/**
 * Painel do elemento selecionado: no topo o nome, a categoria em português e a marca; depois os atributos e cada
 * property set em seções que fecham, com busca quando a lista é longa. Valor verdadeiro/falso e número longo saem
 * legíveis (o original fica na dica e vai na cópia). Os atributos técnicos (id local, GUID) ficam em "Identificação".
 */
export function PainelPropriedades({ selecao }: { selecao: SelecaoInfo }) {
  const [busca, setBusca] = useState("");
  const resumo = useMemo(() => resumoDoElemento(selecao.atributos), [selecao.atributos]);
  const grupos = useMemo<GrupoDePropriedades[]>(() => {
    const gerais = selecao.atributos.filter((a) => !ehAtributoTecnico(a.nome));
    return [
      ...(gerais.length > 0 ? [{ nome: "Atributos", props: gerais }] : []),
      ...selecao.psets.map((p) => ({ nome: p.nome, props: p.props })),
    ];
  }, [selecao.atributos, selecao.psets]);
  const total = grupos.reduce((n, g) => n + g.props.length, 0);
  const visiveis = useMemo(() => filtrarPropriedades(grupos, busca), [grupos, busca]);
  const tecnicos = selecao.atributos.filter((a) => ehAtributoTecnico(a.nome));

  return (
    <Card>
      <CardHeader className="space-y-1 pb-3">
        <h3 className="break-words text-sm font-semibold leading-snug">{resumo.titulo}</h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">{resumo.categoria}</Badge>
          {resumo.marca && <Badge variant="outline">Marca {resumo.marca}</Badge>}
          {selecao.guid && (
            <Button
              size="sm"
              variant="ghost"
              className="h-6 gap-1 px-1.5 text-xs text-muted-foreground"
              onClick={() => void copiar(selecao.guid!, "GUID")}
              title={selecao.guid}
              aria-label="Copiar o GUID do elemento"
            >
              <Copy aria-hidden className="size-3" /> GUID
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {total > BUSCA_A_PARTIR_DE && (
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar propriedade ou valor"
              aria-label="Buscar nas propriedades do elemento"
              className="h-8 pl-7 text-xs"
            />
          </div>
        )}
        <div className="max-h-[45vh] overflow-y-auto overscroll-contain rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" tabIndex={0} role="region" aria-label="Propriedades do elemento">
          <div className="space-y-2 pr-1">
            {visiveis.map((g) => (
              <CollapsibleSection
                key={g.nome}
                titulo={g.nome}
                resumo={
                  <span className="text-xs text-muted-foreground" aria-label={`${g.props.length} propriedades`}>
                    {g.props.length}
                  </span>
                }
                defaultOpen
                className="text-sm"
              >
                <div className="px-2 pb-2">
                  {g.props.map((p) => (
                    <Linha key={`${g.nome}|${p.nome}`} grupo={g.nome} nome={p.nome} valor={p.valor} />
                  ))}
                </div>
              </CollapsibleSection>
            ))}
            {total === 0 && <p className="py-2 text-xs text-muted-foreground">Sem propriedades disponíveis.</p>}
            <p aria-live="polite" className="text-xs text-muted-foreground empty:hidden">
              {total > 0 && visiveis.length === 0 ? `Nenhuma propriedade com "${busca}".` : ""}
            </p>
            {tecnicos.length > 0 && (
              <CollapsibleSection titulo="Identificação" className="text-sm">
                <div className="px-2 pb-2">
                  {tecnicos.map((p) => (
                    <Linha key={p.nome} grupo="Identificação" nome={p.nome.replace(/^_/, "")} valor={p.valor} />
                  ))}
                </div>
              </CollapsibleSection>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
