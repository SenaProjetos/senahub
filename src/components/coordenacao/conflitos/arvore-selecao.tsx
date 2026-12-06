"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  abertosPelaSelecao,
  alternarNo,
  estadoDoNo,
  filtrarArvore,
  type CriterioSelecao,
  type NoArvore,
} from "@/modules/coordenacao/conflitos/arvore-selecao";

const numero = new Intl.NumberFormat("pt-BR");
/** Filhos desenhados por vez num nó (um pavimento pode ter centenas de tipos). */
const FILHOS_POR_VEZ = 200;

/**
 * Árvore de seleção (Arquivo › Pavimento › Classe › Tipo) com caixas de três estados, como a Selection Tree do
 * Navisworks. Controlada: quem usa guarda os critérios. A mesma árvore serve o painel "Árvore de seleção" e as Seleções A
 * e B de um teste de conflito.
 */
export function ArvoreSelecao({
  arvore,
  criterios,
  onChange,
  rotulo,
  somenteLeitura = false,
  className,
}: {
  arvore: readonly NoArvore[];
  criterios: readonly CriterioSelecao[];
  onChange: (criterios: CriterioSelecao[]) => void;
  /** Nome acessível da árvore ("Seleção A"). */
  rotulo: string;
  somenteLeitura?: boolean;
  className?: string;
}) {
  const [busca, setBusca] = useState("");
  // Abre sozinho o caminho do que já está marcado, uma vez (depois a pessoa abre e fecha).
  const [abertos, setAbertos] = useState<Set<string>>(() => abertosPelaSelecao(arvore, criterios));
  // A árvore chega depois (os nomes dos modelos levam um tempo): abre o caminho da marcação quando ela aparece.
  const [qtdVista, setQtdVista] = useState(arvore.length);
  if (arvore.length !== qtdVista) {
    setQtdVista(arvore.length);
    setAbertos((s) => new Set([...s, ...abertosPelaSelecao(arvore, criterios)]));
  }
  const [mostrarMais, setMostrarMais] = useState<Map<string, number>>(new Map());
  const visivel = useMemo(() => filtrarArvore(arvore, busca), [arvore, busca]);
  const buscando = busca.trim().length > 0;

  function alternarAberto(id: string) {
    setAbertos((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function renderNo(no: NoArvore): React.ReactNode {
    const estado = estadoDoNo(no, criterios);
    const temFilhos = no.filhos.length > 0;
    const aberto = temFilhos && (buscando || abertos.has(no.id));
    const limite = mostrarMais.get(no.id) ?? FILHOS_POR_VEZ;
    return (
      <li key={no.id}>
        <div
          className="flex items-center gap-1 rounded py-0.5 pr-1 text-xs hover:bg-muted/50"
          style={{ paddingLeft: `${no.nivel * 14}px` }}
        >
          {temFilhos ? (
            <button
              type="button"
              onClick={() => alternarAberto(no.id)}
              aria-label={`Abrir ${no.rotulo}`}
              aria-expanded={aberto}
              className="grid size-5 shrink-0 place-content-center rounded text-muted-foreground hover:text-foreground"
            >
              <ChevronRight className={cn("size-3.5 transition-transform", aberto && "rotate-90")} />
            </button>
          ) : (
            <span className="size-5 shrink-0" />
          )}
          <Checkbox
            checked={estado === "marcado"}
            indeterminate={estado === "parcial"}
            disabled={somenteLeitura}
            onCheckedChange={() => onChange(alternarNo(criterios, arvore, no.id))}
            aria-label={`Marcar ${no.rotulo}`}
          />
          <span className={cn("min-w-0 flex-1 truncate pl-1", no.nivel === 0 && "font-medium")} title={no.rotulo}>
            {no.rotulo}
          </span>
          <span className="shrink-0 tabular-nums text-muted-foreground">{numero.format(no.qtd)}</span>
        </div>
        {aberto && (
          <ul>
            {no.filhos.slice(0, limite).map(renderNo)}
            {no.filhos.length > limite && (
              <li>
                <button
                  type="button"
                  className="py-0.5 text-xs text-primary hover:underline"
                  style={{ paddingLeft: `${(no.nivel + 1) * 14 + 24}px` }}
                  onClick={() => setMostrarMais((m) => new Map(m).set(no.id, limite + FILHOS_POR_VEZ))}
                >
                  Mostrar mais {numero.format(Math.min(FILHOS_POR_VEZ, no.filhos.length - limite))}
                </button>
              </li>
            )}
          </ul>
        )}
      </li>
    );
  }

  return (
    <div className={cn("flex min-h-0 flex-col gap-2", className)}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar pavimento, classe ou tipo"
          aria-label={`Buscar na ${rotulo}`}
          className="h-8 pl-7 text-xs"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded border p-1">
        {visivel.length === 0 ? (
          <p className="p-2 text-xs text-muted-foreground">{buscando ? "Nada com esse nome." : "Nenhum modelo carregado."}</p>
        ) : (
          <ul aria-label={rotulo}>
            {visivel.map(renderNo)}
          </ul>
        )}
      </div>
    </div>
  );
}
