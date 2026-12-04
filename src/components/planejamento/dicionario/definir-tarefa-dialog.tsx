"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useLote } from "@/components/ui/use-lote";
import type { EapTarefaDTO } from "@/modules/planejamento/queries";
import type { OpcaoDicionario } from "@/modules/planejamento/dicionario/queries";
import { definirTarefaDicionarioLinha } from "@/modules/planejamento/dicionario/linha-actions";
import { linhaCarregaCodigo } from "@/modules/planejamento/dicionario/regras";
import { CampoTarefaDicionario } from "./campo-tarefa-dicionario";

/**
 * "Definir tarefa do dicionário" para uma ou várias linhas (menu da linha e barra da seleção). Repete a action de UMA linha
 * por `useLote` (ADR-0002): agrupamentos da seleção ficam de fora, cada linha vai com o item que a tela leu.
 */
export function DefinirTarefaDialog({
  ids,
  tarefas,
  opcoes,
  onFechar,
}: {
  ids: readonly string[];
  tarefas: readonly EapTarefaDTO[];
  opcoes: OpcaoDicionario[];
  onFechar: () => void;
}) {
  const lote = useLote();
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const linhas = tarefas.filter((t) => ids.includes(t.id) && linhaCarregaCodigo({ tipoEap: t.tipoEap, ehResumo: t.ehResumo }));
  const disciplinas = new Set(linhas.map((l) => l.disciplinaCatalogoIdEfetiva));
  const disciplina = disciplinas.size === 1 ? [...disciplinas][0] : null;
  const fora = ids.length - linhas.length;
  const atual = linhas.length === 1 ? (linhas[0].dicionario?.id ?? null) : escolhido;

  async function aplicar() {
    if (!escolhido) return;
    const porId = new Map(linhas.map((l) => [l.id, l]));
    await lote.executar({
      ids: linhas.map((l) => l.id),
      acao: (id) => definirTarefaDicionarioLinha({ linhaId: id, itemId: escolhido, lidoId: porId.get(id)?.dicionario?.id ?? null }),
      substantivo: ["linha", "linhas"],
      verbo: ["classificada", "classificadas"],
      rotulo: (id) => porId.get(id)?.nome ?? id,
      aoConcluir: () => onFechar(),
    });
  }

  return (
    <>
      <Dialog open onOpenChange={(o) => !o && onFechar()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Definir tarefa do dicionário</DialogTitle>
            <DialogDescription>
              {linhas.length === 1 ? `"${linhas[0].nome}" passa` : `${linhas.length} linhas passam`} a usar a tarefa escolhida e o nome
              padrão dela (GEN mantém o nome).
              {fora > 0 && ` ${fora} agrupamento(s) da seleção ficam de fora.`}
            </DialogDescription>
          </DialogHeader>
          <CampoTarefaDicionario
            valor={escolhido ?? atual}
            disciplinaCatalogoId={disciplina}
            opcoes={opcoes}
            onEscolher={setEscolhido}
            desabilitado={linhas.length === 0 ? "Só atividades e marcos recebem tarefa do dicionário." : undefined}
          />
          <DialogFooter>
            <Button variant="outline" onClick={onFechar} disabled={lote.pendente}>Cancelar</Button>
            <Button onClick={() => void aplicar()} disabled={!escolhido || lote.pendente || linhas.length === 0}>
              {lote.pendente ? "Aplicando…" : "Aplicar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {lote.portal}
    </>
  );
}
