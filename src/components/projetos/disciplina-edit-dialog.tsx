"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputMoeda } from "@/components/ui/input-moeda";
import { Label } from "@/components/ui/label";
import { SeletorMultiplo } from "@/components/ui/seletor-multiplo";
import { opcoesDePessoas } from "@/components/ui/opcoes-pessoas";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { editarDisciplina, excluirDisciplina } from "@/modules/projetos/actions";
import { useAberto, type ControleJanela } from "@/lib/use-aberto";

interface EditProps {
  disciplinaId: string;
  nome: string;
  prazo: string | null;
  valor: number | null;
  responsaveisIds: string[];
  internos: { id: string; name: string; role?: string }[];
  exigePacoteA?: boolean;
  exigePacoteB?: boolean;
  /** Aprovação/laudo: usa a árvore de pastas própria, sem pacote A/B — esconde os checkboxes. */
  usaEstruturaPastas?: boolean;
  /** Com etapa (F4) o prazo é o maior entre as etapas: o campo fica travado aqui. */
  temEtapas?: boolean;
  /** Spec 2026-11-27 §6.3: o prazo vem do cronograma aprovado (frase do servidor). Nulo = livre. */
  motivoPrazoTravado?: string | null;
  /** Aberta pelo menu do card: sem o botão próprio. */
  controle?: ControleJanela;
}

export function DisciplinaEditDialog({
  disciplinaId,
  nome: nomeInicial,
  prazo: prazoInicial,
  valor: valorInicial,
  responsaveisIds: respInicial,
  internos,
  exigePacoteA: exigeAInicial = true,
  exigePacoteB: exigeBInicial = true,
  usaEstruturaPastas = false,
  temEtapas = false,
  motivoPrazoTravado = null,
  controle,
}: EditProps) {
  const [open, setOpen] = useAberto(controle);
  const [nome, setNome] = useState(nomeInicial);
  const [prazo, setPrazo] = useState(prazoInicial?.slice(0, 10) ?? "");
  const [valor, setValor] = useState<number | null>(valorInicial ?? null);
  const [respIds, setRespIds] = useState<string[]>(respInicial);
  const [exigeA, setExigeA] = useState(exigeAInicial);
  const [exigeB, setExigeB] = useState(exigeBInicial);
  const [pending, startTransition] = useTransition();

  const handleSave = () => {
    startTransition(async () => {
      const res = await editarDisciplina({
        disciplinaId,
        nome,
        prazo: prazo || null,
        // Campo intocado manda `undefined` (= não mexer), nunca `null`. Quem não enxerga
        // o valor da disciplina (CLT/estágio, `ocultarValorDisciplina`) abre o diálogo com
        // o campo vazio; mandar `null` daí limparia o valor e cancelaria os pagamentos
        // pendentes. Limpar continua possível — basta apagar um campo que estava preenchido.
        valor: valor === (valorInicial ?? null) ? undefined : valor,
        responsaveisIds: respIds,
        exigePacoteA: exigeA,
        exigePacoteB: exigeB,
      });
      if (!res?.ok) {
        toast.error(res?.ok === false ? res.error : "Erro ao salvar.");
      } else {
        toast.success("Disciplina atualizada.");
        setOpen(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controle && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex size-7 items-center justify-center rounded hover:bg-muted"
          title="Editar disciplina"
        >
          <Pencil className="size-3.5 text-muted-foreground" />
        </button>
      )}
      <DialogContent className="max-w-md">
        <DialogTitle>Editar disciplina</DialogTitle>
        <DialogDescription className="sr-only">
          Edite nome, prazo, valor, responsáveis e pacotes obrigatórios desta disciplina.
        </DialogDescription>
        <div className="space-y-4 pt-2">
          <div className="space-y-1.5">
            <Label htmlFor="nome-disc">Nome</Label>
            <Input
              id="nome-disc"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Arquitetura"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="prazo-disc">Prazo</Label>
              <Input
                id="prazo-disc"
                type="date"
                value={prazo}
                onChange={(e) => setPrazo(e.target.value)}
                // Com etapa, o servidor recusa prazo diferente do consolidado. Travar aqui evita a
                // pessoa descobrir isso só no erro ao salvar.
                disabled={temEtapas || motivoPrazoTravado != null}
                title={temEtapas ? "Vem das etapas — ajuste o prazo na etapa." : (motivoPrazoTravado ?? undefined)}
              />
              {temEtapas && <p className="text-[11px] text-muted-foreground">Vem das etapas.</p>}
              {!temEtapas && motivoPrazoTravado && (
                <p className="text-[11px] text-muted-foreground">{motivoPrazoTravado}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="valor-disc">Valor (R$)</Label>
              <InputMoeda id="valor-disc" value={valor} onChange={setValor} />
            </div>
          </div>
          {internos.length > 0 && (
            <div className="space-y-1.5">
              <Label>Responsáveis</Label>
              <SeletorMultiplo
                opcoes={opcoesDePessoas(internos)}
                selecionados={respIds}
                onChange={setRespIds}
                placeholder="Buscar pessoa…"
                rotuloBusca="Buscar responsável"
                vazio="Nenhuma pessoa encontrada."
                rotuloContagem={(n) => (n === 1 ? "1 responsável" : `${n} responsáveis`)}
                alturaLista="max-h-44"
              />
            </div>
          )}
          {!usaEstruturaPastas && (
            <div className="space-y-1.5">
              <Label>Pacotes obrigatórios para validação</Label>
              <div className="flex flex-wrap gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={exigeA}
                    onChange={(e) => setExigeA(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  Pranchas e arquivos
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={exigeB}
                    onChange={(e) => setExigeB(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                  Backup do modelo
                </label>
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button size="sm" onClick={handleSave} disabled={pending || !nome.trim()}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function DisciplinaDeleteButton({
  disciplinaId,
  nome,
  qtdTarefas = 0,
  controle,
}: {
  disciplinaId: string;
  nome: string;
  /** Tarefas vinculadas — avisadas como "serão desvinculadas" (onDelete: SetNull). */
  qtdTarefas?: number;
  /** Aberta pelo menu do card: sem o botão próprio. */
  controle?: ControleJanela;
}) {
  const [open, setOpen] = useAberto(controle);
  const [pending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const res = await excluirDisciplina({ disciplinaId });
      if (!res?.ok) {
        toast.error(res?.ok === false ? res.error : "Erro ao excluir.");
        setOpen(false);
      } else {
        toast.success("Disciplina excluída.");
        setOpen(false);
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!controle && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex size-7 items-center justify-center rounded hover:bg-muted"
          title="Excluir disciplina"
        >
          <Trash2 className="size-3.5 text-destructive" />
        </button>
      )}
      <DialogContent className="max-w-sm">
        <DialogTitle>Excluir disciplina</DialogTitle>
        <DialogDescription>
          Tem certeza que deseja excluir <strong>{nome}</strong>? Esta ação não pode ser desfeita.
          Disciplinas com arquivos ou pagamentos não podem ser excluídas.
        </DialogDescription>
        {qtdTarefas > 0 && (
          <p className="rounded-sm border border-warning/40 bg-warning/10 px-2.5 py-1.5 text-xs text-warning-foreground">
            {qtdTarefas} tarefa{qtdTarefas > 1 ? "s" : ""} vinculada{qtdTarefas > 1 ? "s" : ""} a esta
            disciplina {qtdTarefas > 1 ? "serão desvinculadas" : "será desvinculada"} (a tarefa
            permanece no projeto, sem disciplina).
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => setOpen(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button variant="destructive" size="sm" onClick={handleDelete} disabled={pending}>
            Excluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
