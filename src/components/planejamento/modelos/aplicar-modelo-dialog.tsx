"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, ListTree } from "lucide-react";
import { aplicarModeloEap } from "@/modules/planejamento/modelos/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type PreviaDeModelo = {
  modeloId: string;
  modeloNome: string;
  criar: number;
  marcos: number;
  vinculos: number;
  terceiros: number;
  podadas: { disciplina: string; linhas: number }[];
  /** D38: fases que aplicar cadastra nas disciplinas do projeto, com o percentual do modelo. */
  fasesACriar: { disciplina: string; fase: string; percentual: number }[];
  /** Etapas já cadastradas (a 0%) que o modelo preenche com o percentual dele. */
  percentuaisAPreencher: { disciplina: string; fase: string; percentual: number }[];
  /** Disciplinas que ficam sem fase — a linha delas perde a fase. */
  disciplinasSemFase: string[];
  /** Disciplinas do projeto que o modelo não traz: ficam sem linha na EAP. */
  disciplinasSemLinha: string[];
  /** Dicionário de tarefas: códigos do modelo que o banco não tem (ou estão desativados) — essas linhas nascem GEN. */
  codigosIgnorados: string[];
  /** Agrupamentos do modelo sem disciplina: entram em qualquer projeto. */
  semDisciplina: string[];
  /** D13: mesmo Tipo de Empreendimento do projeto — vem primeiro e já selecionado. */
  sugerido: boolean;
  impedimento: string | null;
};

/**
 * Aplica um modelo de EAP no projeto (decisão #5). As prévias vêm calculadas do servidor — uma por
 * modelo, já sabendo quantas linhas criaria neste projeto e o que ficaria de fora.
 *
 * O impedimento aparece ANTES do clique, com a mesma frase que o servidor lançaria: EAP já preenchida,
 * linha de base aprovada ou projeto sem disciplina ligada ao catálogo.
 */
export function AplicarModeloDialog({ projetoId, previas }: { projetoId: string; previas: PreviaDeModelo[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [escolhido, setEscolhido] = useState<string | null>(previas[0]?.modeloId ?? null);
  const [pending, start] = useTransition();

  if (previas.length === 0) return null;
  const previa = previas.find((p) => p.modeloId === escolhido) ?? previas[0];

  function aplicar() {
    if (!previa || previa.impedimento) return;
    start(async () => {
      const r = await aplicarModeloEap({ projetoId, modeloId: previa.modeloId });
      if (!r.ok) return void toast.error(r.error);
      toast.success(
        `${r.data.criadas} linha(s) criadas do modelo` +
          `${r.data.podadas > 0 ? ` (${r.data.podadas} de fora, por disciplina)` : ""}` +
          `${r.data.fasesCadastradas > 0 ? ` · ${r.data.fasesCadastradas} fase(s) cadastrada(s)` : ""}` +
          `${r.data.percentuaisPreenchidos > 0 ? ` · ${r.data.percentuaisPreenchidos} percentual(is) de etapa preenchido(s)` : ""}.`,
      );
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <Button variant="outline" onClick={() => setAberto(true)}>
        <ListTree className="size-3.5" /> Usar modelo de EAP
      </Button>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Usar modelo de EAP</DialogTitle>
          <DialogDescription>
            O modelo cria a estrutura, as durações e as dependências. As datas são do motor (ele reagenda
            logo depois), e o cronograma nasce em rascunho.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="space-y-3">
          <ul className="divide-y rounded-sm border">
            {previas.map((p) => (
              <li key={p.modeloId}>
                <label className="flex cursor-pointer items-start gap-2 px-2.5 py-2">
                  <input
                    type="radio"
                    name="modelo-eap"
                    className="mt-1"
                    checked={p.modeloId === previa.modeloId}
                    onChange={() => setEscolhido(p.modeloId)}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      {p.modeloNome}
                      {p.sugerido && (
                        <span className="ml-1.5 rounded-sm bg-primary/10 px-1 py-0.5 text-[10px] font-normal text-primary">
                          sugerido pelo tipo do projeto
                        </span>
                      )}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {p.criar} linha(s) neste projeto · {p.marcos} marcos · {p.vinculos} dependências
                      {p.terceiros > 0 ? ` · ${p.terceiros} de terceiro` : ""}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>

          {previa.podadas.length > 0 && (
            <div className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">Fica de fora (disciplina que este projeto não tem):</p>
              <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                {previa.podadas.map((p) => (
                  <li key={p.disciplina}>
                    {p.disciplina} — {p.linhas} linha(s)
                  </li>
                ))}
              </ul>
            </div>
          )}

          {previa.fasesACriar.length > 0 && (
            <div className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">Cadastra as fases da disciplina (e o pagamento passa a ser por fase):</p>
              <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                {previa.fasesACriar.map((f) => (
                  <li key={`${f.disciplina}-${f.fase}`}>
                    {f.disciplina} · {f.fase} — {f.percentual}%
                  </li>
                ))}
              </ul>
            </div>
          )}

          {previa.percentuaisAPreencher.length > 0 && (
            <div className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">Preenche o percentual das etapas que estão em 0% (o pagamento passa a poder ser liberado por fase):</p>
              <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                {previa.percentuaisAPreencher.map((f) => (
                  <li key={`${f.disciplina}-${f.fase}`}>
                    {f.disciplina} · {f.fase} — {f.percentual}%
                  </li>
                ))}
              </ul>
            </div>
          )}

          {previa.codigosIgnorados.length > 0 && (
            <div role="status" className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">
                {previa.codigosIgnorados.length} tarefa(s) do dicionário com código desconhecido ou desativado entram como GEN:
              </p>
              <p className="mt-1 font-mono text-muted-foreground">{previa.codigosIgnorados.join(", ")}</p>
            </div>
          )}

          {previa.disciplinasSemLinha.length > 0 && (
            <div className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">Disciplinas do projeto que este modelo não traz (ficam sem linha):</p>
              <p className="mt-1 text-muted-foreground">{previa.disciplinasSemLinha.join(", ")}.</p>
              <p className="mt-1 text-muted-foreground">
                Depois de criar, use &quot;Gerar EAP das disciplinas&quot; para elas — ou, se o modelo tem essa disciplina com
                outro nome, defina a disciplina do agrupamento no editor do modelo.
              </p>
            </div>
          )}

          {previa.semDisciplina.length > 0 && (
            <div className="rounded-sm border px-3 py-2 text-xs">
              <p className="font-medium">Entram sem disciplina (o modelo não diz de qual são):</p>
              <p className="mt-1 text-muted-foreground">{previa.semDisciplina.join(", ")}.</p>
              <p className="mt-1 text-muted-foreground">
                Etapas gerais (gestão, compatibilização) são assim mesmo. Se algum desses é disciplina, defina-a no editor do
                modelo: aí ele só entra no projeto que tem a disciplina.
              </p>
            </div>
          )}

          {previa.disciplinasSemFase.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-warning">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              Sem fase cadastrada: {previa.disciplinasSemFase.join(", ")}. As linhas entram sem fase, e o
              marco dessas disciplinas não marca a fase como Entregue.
            </p>
          )}

          {previa.impedimento && (
            <p className="flex items-start gap-1.5 text-xs text-destructive">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
              {previa.impedimento}
            </p>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setAberto(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button onClick={aplicar} disabled={pending || !!previa.impedimento || previa.criar === 0}>
            Criar {previa.criar} linha(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
