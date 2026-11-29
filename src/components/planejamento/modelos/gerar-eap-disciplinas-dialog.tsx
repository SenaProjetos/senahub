"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListTree } from "lucide-react";
import { gerarEapDasDisciplinas, gerarEapPelasFases } from "@/modules/planejamento/actions";
import type { OpcaoDeDisciplina } from "@/modules/planejamento/modelos/disciplina-service";
import type { OpcaoPelasFases } from "@/modules/planejamento/modelos/pelas-fases-service";
import { chaveDaEscolha, resumoDaEscolha } from "@/modules/planejamento/modelos/pelas-fases";
import { GerarEapPelasFases } from "./gerar-eap-pelas-fases";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const selectCls =
  "h-8 w-full min-w-0 rounded-sm border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-72";

/** Valor do seletor para "sem modelo" (o `<select>` não guarda `null`). */
const LINHA_UNICA = "";

/**
 * "Gerar EAP das disciplinas" (pedido do dono, 2026-09-27): como o "Usar modelo de EAP", mas por disciplina. Cada
 * disciplina do projeto sem tarefa na EAP aparece com o modelo de disciplina pré-escolhido (o do tipo do projeto,
 * senão o geral) e quantas linhas ele cria; sem modelo, entra uma linha só, até o prazo dela (o de antes).
 *
 * Spec 2026-11-27 §6.1: no topo, o formato. "Pelas fases dos cards" (padrão quando alguma disciplina tem fase) monta
 * Fase › Disciplina com as datas do card; "Por disciplina (modelos)" é o de sempre.
 */
type Formato = "fases" | "disciplinas";

export function GerarEapDisciplinasDialog({
  projetoId,
  opcoes,
  opcoesPelasFases = [],
  variante = "outline",
  tamanho = "sm",
  aberto: abertoDeFora,
  onAbertoChange,
}: {
  projetoId: string;
  opcoes: OpcaoDeDisciplina[];
  /** Pares disciplina + fase do card sem linha na EAP (formato "Pelas fases dos cards"). */
  opcoesPelasFases?: OpcaoPelasFases[];
  variante?: "default" | "outline";
  tamanho?: "default" | "sm";
  /** Controlado de fora (o `⋯` do planejamento abre): sem botão próprio. */
  aberto?: boolean;
  onAbertoChange?: (aberto: boolean) => void;
}) {
  const router = useRouter();
  const [abertoAqui, setAbertoAqui] = useState(false);
  const controlado = abertoDeFora !== undefined;
  const aberto = controlado ? abertoDeFora : abertoAqui;
  const setAberto = (v: boolean) => (controlado ? onAbertoChange?.(v) : setAbertoAqui(v));
  const [pending, start] = useTransition();
  const [incluir, setIncluir] = useState<Record<string, boolean>>(() => Object.fromEntries(opcoes.map((o) => [o.disciplinaId, true])));
  const [escolha, setEscolha] = useState<Record<string, string>>(() =>
    Object.fromEntries(opcoes.map((o) => [o.disciplinaId, o.padraoId ?? LINHA_UNICA])),
  );

  const [formato, setFormato] = useState<Formato>(() =>
    opcoesPelasFases.some((o) => o.fases.length > 0) || opcoes.length === 0 ? "fases" : "disciplinas",
  );
  const [marcadoFase, setMarcadoFase] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      opcoesPelasFases.flatMap((o) =>
        o.linhaUnica ? [[chaveDaEscolha(o.disciplinaId, null), true]] : o.fases.map((f) => [chaveDaEscolha(o.disciplinaId, f.etapaId), true]),
      ),
    ),
  );
  const resumoFases = resumoDaEscolha(opcoesPelasFases, (k) => marcadoFase[k] === true);

  const linhasDe = (o: OpcaoDeDisciplina) => {
    const m = o.modelos.find((x) => x.id === escolha[o.disciplinaId]);
    return m ? m.linhas : 1;
  };
  const marcadas = opcoes.filter((o) => incluir[o.disciplinaId]);
  const total = marcadas.reduce((s, o) => s + linhasDe(o), 0);
  const algumModelo = opcoes.some((o) => o.modelos.length > 0);

  function gerarPelasFases() {
    start(async () => {
      const r = await gerarEapPelasFases({ projetoId, escolhas: resumoFases.escolhas });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data.criadas} linha(s) criada(s)`, {
        description: r.data.agrupamentos > 0 ? `${r.data.agrupamentos} agrupamento(s) de fase` : undefined,
      });
      setAberto(false);
      router.refresh();
    });
  }

  function gerar() {
    if (formato === "fases") return gerarPelasFases();
    start(async () => {
      const r = await gerarEapDasDisciplinas({
        projetoId,
        escolhas: marcadas.map((o) => ({ disciplinaId: o.disciplinaId, modeloId: escolha[o.disciplinaId] || null })),
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${r.data.criadas} linha(s) criada(s) em ${r.data.disciplinas} disciplina(s).`, {
        description: r.data.comModelo > 0 ? `${r.data.comModelo} a partir de modelo de disciplina.` : undefined,
      });
      setAberto(false);
      router.refresh();
    });
  }

  const vazio = opcoes.length === 0 && opcoesPelasFases.length === 0;
  const podeGerar = formato === "fases" ? resumoFases.linhas > 0 : marcadas.length > 0;
  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      {!controlado && (
      <DialogTrigger
        render={
          <Button
            size={tamanho}
            variant={variante}
            disabled={vazio}
            title={vazio ? "Todas as disciplinas já têm tarefa na EAP." : undefined}
          />
        }
      >
        <ListTree className="size-3.5" /> Gerar EAP das disciplinas
      </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Gerar EAP das disciplinas</DialogTitle>
          <DialogDescription>
            {formato === "fases"
              ? "Um agrupamento por fase e, dentro dele, uma linha por disciplina, com o início e o prazo da fase no card."
              : "Cada disciplina sem tarefa na EAP ganha o conteúdo do modelo de disciplina escolhido — fases e tarefas, com os vínculos. Sem modelo, ela entra como uma linha só, até o prazo dela."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <legend className="sr-only">Formato</legend>
            <span className="font-medium" aria-hidden>
              Formato:
            </span>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input type="radio" name="formato-gerar-eap" checked={formato === "fases"} onChange={() => setFormato("fases")} />
              Pelas fases dos cards
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="formato-gerar-eap"
                checked={formato === "disciplinas"}
                onChange={() => setFormato("disciplinas")}
              />
              Por disciplina (modelos)
            </label>
          </fieldset>
          {formato === "fases" ? (
            <GerarEapPelasFases
              opcoes={opcoesPelasFases}
              marcado={marcadoFase}
              onMarcar={(chave, v) => setMarcadoFase({ ...marcadoFase, [chave]: v })}
              agrupamentos={resumoFases.agrupamentos}
              linhas={resumoFases.linhas}
            />
          ) : opcoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todas as disciplinas já têm tarefa na EAP.</p>
          ) : (
            <>
              <ul className="divide-y rounded-sm border">
                {opcoes.map((o) => (
                  <li key={o.disciplinaId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
                      <Checkbox
                        checked={incluir[o.disciplinaId]}
                        onCheckedChange={(v) => setIncluir({ ...incluir, [o.disciplinaId]: v === true })}
                      />
                      <span className="truncate">{o.nome}</span>
                    </label>
                    {o.modelos.length > 0 ? (
                      <select
                        aria-label={`Modelo para ${o.nome}`}
                        className={selectCls}
                        value={escolha[o.disciplinaId]}
                        disabled={!incluir[o.disciplinaId]}
                        onChange={(e) => setEscolha({ ...escolha, [o.disciplinaId]: e.target.value })}
                      >
                        {o.modelos.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome} · {m.linhas} linhas
                          </option>
                        ))}
                        <option value={LINHA_UNICA}>Linha única (sem modelo)</option>
                      </select>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {o.noCatalogo ? "Sem modelo desta disciplina: linha única" : "Fora do catálogo de disciplinas: linha única"}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {!algumModelo && (
                <p className="text-xs text-muted-foreground">
                  Nenhuma destas disciplinas tem modelo. Crie em Modelos de EAP: abra um modelo de projeto e use{" "}
                  <strong>Criar modelos de disciplina</strong>.
                </p>
              )}
              <p className="text-sm">
                Vai criar <strong className="tabular-nums">{total}</strong> linha(s) em{" "}
                <strong className="tabular-nums">{marcadas.length}</strong> disciplina(s). As datas saem do motor, a partir do
                início do cronograma.
              </p>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setAberto(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={gerar} disabled={pending || !podeGerar}>
            {pending ? "Gerando…" : "Gerar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
