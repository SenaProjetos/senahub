"use client";

import { useMemo, useState, useTransition } from "react";
import { Bookmark, Eye, EyeOff, Focus, Save, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import type { ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import {
  montarArvore,
  resolverSelecao,
  resumoDaSelecao,
  type CriterioSelecao,
} from "@/modules/coordenacao/conflitos/arvore-selecao";
import { criarConjuntoSelecao, excluirConjuntoSelecao } from "@/modules/coordenacao/conflitos/actions";
import type { ConjuntoView } from "@/modules/coordenacao/conflitos/queries";
import { ArvoreSelecao } from "@/components/coordenacao/conflitos/arvore-selecao";
import { useModelosDaArvore, type ModeloParaArvore } from "@/components/coordenacao/conflitos/use-modelos-arvore";
import { FiltrosPanel, type PavimentosDoFiltro } from "@/components/coordenacao/filtros-painel";
import { Button } from "@/components/ui/button";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const numero = new Intl.NumberFormat("pt-BR");

/**
 * Painel "Árvore de seleção" (Selection Tree + Selection Sets do Navisworks): todos os modelos carregados numa árvore só,
 * Arquivo › Pavimento › Classe › Tipo. O que se marca pode ser isolado, ocultado e salvo como conjunto do projeto — e o
 * conjunto vira a Seleção A ou B de um teste de conflito. Embaixo, o multifiltro por propriedade de sempre.
 */
export function PainelArvoreSelecao({
  engine,
  modelos,
  projetoId,
  podeGerir,
  criterios,
  onCriterios,
  conjuntos,
  onConjuntos,
  rotuloDaSerie,
  onPavimentosChange,
}: {
  engine: ViewerEngine | null;
  modelos: ModeloParaArvore[];
  projetoId: string;
  podeGerir: boolean;
  /** A marcação fica na tela (sobrevive a trocar de painel). */
  criterios: CriterioSelecao[];
  onCriterios: (c: CriterioSelecao[]) => void;
  conjuntos: ConjuntoView[];
  onConjuntos: (c: ConjuntoView[]) => void;
  rotuloDaSerie: (serie: string) => string;
  onPavimentosChange?: (sel: PavimentosDoFiltro | null) => void;
}) {
  const { modelos: daArvore, carregando } = useModelosDaArvore(engine, modelos);
  const arvore = useMemo(() => montarArvore(daArvore), [daArvore]);
  const porModelo = useMemo(() => resolverSelecao(criterios, daArvore), [criterios, daArvore]);
  const qtd = useMemo(() => [...porModelo.values()].reduce((s, ids) => s + ids.length, 0), [porModelo]);
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState("");
  const [erroNome, setErroNome] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = useConfirm();

  function salvarConjunto() {
    start(async () => {
      const r = await criarConjuntoSelecao({ projetoId, nome, criterios });
      if (!r.ok) {
        setErroNome(r.fieldErrors?.nome?.[0] ?? r.error);
        return;
      }
      onConjuntos(r.data.conjuntos);
      setSalvando(false);
      toast.success(`Conjunto "${nome.trim()}" salvo.`);
    });
  }

  async function excluir(c: ConjuntoView) {
    const ok = await confirm({
      title: `Excluir o conjunto "${c.nome}"?`,
      description: "Os testes que já usaram este conjunto continuam com a regra que tinham.",
      confirmLabel: "Excluir conjunto",
      variant: "destructive",
    });
    if (!ok) return;
    start(async () => {
      const r = await excluirConjuntoSelecao({ conjuntoId: c.id });
      if (r.ok) onConjuntos(r.data.conjuntos);
      else toast.error(r.error);
    });
  }

  if (modelos.length === 0) {
    return <p className="text-xs text-muted-foreground">Ligue um modelo em Disciplinas para ver a árvore.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <ArvoreSelecao
          arvore={arvore}
          criterios={criterios}
          onChange={onCriterios}
          rotulo="Árvore de seleção"
          className="h-[45svh]"
        />
        {carregando && (
          <p role="status" className="text-[11px] text-muted-foreground">
            Lendo os nomes dos elementos…
          </p>
        )}
        <p role="status" className="text-xs text-muted-foreground">
          {criterios.length === 0 ? "Marque o que quer isolar, ocultar ou salvar." : `${numero.format(qtd)} elemento(s) marcados.`}
        </p>
        <div className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant="secondary"
            className="gap-1"
            disabled={qtd === 0}
            onClick={() => void engine?.isolarPorModelo(porModelo)}
          >
            <Focus className="size-3.5" /> Isolar
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="gap-1"
            disabled={qtd === 0}
            onClick={() => void engine?.ocultarPorModelo(porModelo)}
          >
            <EyeOff className="size-3.5" /> Ocultar
          </Button>
          <Button size="sm" variant="secondary" className="gap-1" onClick={() => void engine?.mostrarTudo()}>
            <Eye className="size-3.5" /> Mostrar tudo
          </Button>
          {criterios.length > 0 && (
            <Button size="sm" variant="ghost" className="gap-1" onClick={() => onCriterios([])}>
              <X className="size-3.5" /> Desmarcar
            </Button>
          )}
          {podeGerir && (
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              disabled={criterios.length === 0}
              title={criterios.length === 0 ? "Marque algo na árvore antes de salvar o conjunto." : undefined}
              onClick={() => {
                setNome("");
                setErroNome(null);
                setSalvando(true);
              }}
            >
              <Save className="size-3.5" /> Salvar como conjunto
            </Button>
          )}
        </div>
      </div>

      <CollapsibleSection titulo={`Conjuntos salvos (${conjuntos.length})`}>
        {conjuntos.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Nenhum conjunto ainda. Um conjunto guarda a marcação da árvore com um nome e vale para o projeto todo — e serve de
            Seleção A ou B num teste de conflito.
          </p>
        ) : (
          <ul className="space-y-1">
            {conjuntos.map((c) => (
              <li key={c.id} className="flex items-center gap-1 rounded border px-2 py-1 text-xs">
                <Bookmark className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left"
                  onClick={() => onCriterios(c.criterios)}
                  title="Marcar este conjunto na árvore"
                >
                  <span className="block truncate font-medium">{c.nome}</span>
                  <span className="block truncate text-muted-foreground">{resumoDaSelecao(c.criterios, rotuloDaSerie)}</span>
                </button>
                {podeGerir && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0"
                    aria-label={`Excluir o conjunto ${c.nome}`}
                    disabled={pending}
                    onClick={() => void excluir(c)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CollapsibleSection>

      <FiltrosPanel
        engine={engine}
        modelos={modelos.map((m) => ({ uploadId: m.uploadId, label: m.rotulo }))}
        onPavimentosChange={onPavimentosChange}
      />

      <Dialog open={salvando} onOpenChange={setSalvando}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Salvar como conjunto</DialogTitle>
            <DialogDescription>{resumoDaSelecao(criterios, rotuloDaSerie)}</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              salvarConjunto();
            }}
            className="space-y-2"
          >
            <Label htmlFor="conjunto-nome">Nome do conjunto</Label>
            <Input
              id="conjunto-nome"
              value={nome}
              maxLength={120}
              autoFocus
              onChange={(e) => {
                setNome(e.target.value);
                setErroNome(null);
              }}
              aria-invalid={!!erroNome}
              aria-describedby={erroNome ? "conjunto-nome-erro" : undefined}
              placeholder="Ex.: Eletrodutos do térreo"
            />
            {erroNome && (
              <p id="conjunto-nome-erro" className="text-xs text-destructive">
                {erroNome}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSalvando(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={pending || !nome.trim()}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
