"use client";

import { useState } from "react";
import { Check, SlidersHorizontal } from "lucide-react";
import { salvarBriefing } from "@/modules/inputs/actions";
import { BriefingForm } from "./briefing-form";
import { BriefingPersonalizar } from "./briefing-personalizar";
import { BriefingFormularioEditor } from "./briefing-formulario-editor";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  aplicarOcultos,
  filtrarSecoes,
  type OcultosBriefing,
  type SecaoBriefing,
  type StatusBriefing,
} from "@/modules/inputs/briefing-schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SeletorModeloBriefing } from "./seletor-modelo-briefing";
import { STATUS_LABEL, STATUS_TONE } from "./briefing-status";

/** Seção "Briefing de Start" da aba Inputs — salva via Server Action (uso interno). */
export function BriefingSection({
  projetoId,
  respostasIniciais,
  disciplinas,
  canEdit,
  status,
  ocultos,
  modeloSecoes,
  modelo,
  modelosEscolha,
  versaoFormulario,
  catalogo,
}: {
  /** Nomes das disciplinas do catálogo (para mostrar a quais cada seção pertence). */
  catalogo: string[];
  projetoId: string;
  respostasIniciais: Record<string, unknown>;
  disciplinas: string[];
  canEdit: boolean;
  status: StatusBriefing;
  ocultos: OcultosBriefing;
  /** Seções do modelo de formulário do projeto (antes do filtro por disciplina e dos ocultos). */
  modeloSecoes: SecaoBriefing[];
  /** Modelo em uso (`id` nulo = formulário embutido ou próprio do projeto) e os que a equipe pode escolher. */
  modelo: { id: string | null; nome: string; invalido: boolean; origem: "proprio" | "projeto" | "cliente" | "padrao" | "embutido" };
  modelosEscolha: { id: string; nome: string; padrao: boolean; ativo: boolean }[];
  /** Versão do formulário próprio (trava otimista); muda a cada salvamento e remonta editor e formulário. */
  versaoFormulario: number;
}) {
  const confirm = useConfirm();
  const [personalizando, setPersonalizando] = useState(false);
  const [aba, setAba] = useState<"perguntas" | "visibilidade">("perguntas");
  const [sujo, setSujo] = useState(false);
  const proprio = modelo.origem === "proprio";

  async function alternarPersonalizar() {
    if (personalizando && sujo) {
      const ok = await confirm({
        title: "Descartar as alterações não salvas?",
        description: "As mudanças nas perguntas ainda não foram salvas.",
        confirmLabel: "Descartar",
        variant: "destructive",
      });
      if (!ok) return;
      setSujo(false);
    }
    setPersonalizando(!personalizando);
    setAba("perguntas");
  }

  const doProjeto = filtrarSecoes(disciplinas, modeloSecoes);
  const secoes = aplicarOcultos(doProjeto, ocultos);
  const totalCampos = doProjeto.reduce((n, s) => n + s.campos.length, 0);
  const qtdOcultos = totalCampos - secoes.reduce((n, s) => n + s.campos.length, 0);

  async function onSalvar(respostas: Record<string, unknown>) {
    const r = await salvarBriefing({ projetoId, respostas });
    if (r.ok) return { ok: true as const, descartados: r.data.descartados };
    const campos = Object.fromEntries(
      Object.entries(r.fieldErrors ?? {}).flatMap(([k, v]) => (v[0] ? [[k, v[0]]] : [])),
    );
    return { ok: false as const, error: r.error, campos };
  }

  return (
    // O `overflow-hidden` do Card prenderia a barra "Salvar perguntas" (sticky) no fim do formulário longo.
    <Card className={personalizando ? "overflow-visible" : undefined}>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div className="min-w-0">
          <CardTitle className="text-base">Briefing de Start</CardTitle>
          <CardDescription>
            Briefing técnico do cliente para iniciar os projetos complementares.
            {qtdOcultos === 1 && " 1 pergunta oculta neste projeto."}
            {qtdOcultos > 1 && ` ${qtdOcultos} perguntas ocultas neste projeto.`}
            {proprio && " Perguntas ajustadas neste projeto."}
          </CardDescription>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="outline" className={STATUS_TONE[status]}>
            {STATUS_LABEL[status]}
          </Badge>
          {canEdit && (
            <Button
              variant={personalizando ? "default" : "outline"}
              size="sm"
              onClick={alternarPersonalizar}
            >
              {personalizando ? <Check className="size-3.5" /> : <SlidersHorizontal className="size-3.5" />}
              {personalizando ? "Concluir" : "Personalizar"}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {/* Com perguntas próprias o seletor aparece mesmo com um modelo só: é o caminho para trocar a base. */}
        {canEdit && (modelosEscolha.length > 1 || (proprio && modelosEscolha.length > 0)) && (
          <SeletorModeloBriefing key={versaoFormulario} versao={versaoFormulario} bloqueado={sujo}projetoId={projetoId} atual={proprio ? null : modelo.id} modelos={modelosEscolha} origem={modelo.origem} />
        )}
        {modelo.invalido && (
          <p role="alert" className="mb-4 rounded-sm border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            O modelo “{modelo.nome}” está com o formulário ilegível; este projeto mostra o formulário padrão embutido. Corrija o modelo em
            Configurações → Modelos de formulário.
          </p>
        )}
        {personalizando && (
          <Tabs value={aba} onValueChange={(v) => setAba(v as "perguntas" | "visibilidade")}>
            <TabsList aria-label="Modo de personalização" activateOnFocus>
              <TabsTrigger value="perguntas">Perguntas</TabsTrigger>
              <TabsTrigger value="visibilidade">Mostrar ou ocultar</TabsTrigger>
            </TabsList>
            {/* Montado mesmo escondido: o rascunho sobrevive à troca de aba. */}
            <TabsContent value="perguntas" className="mt-3 text-base" keepMounted>
              <BriefingFormularioEditor
                key={versaoFormulario}
                projetoId={projetoId}
                secoes={modeloSecoes}
                disciplinas={disciplinas}
                catalogo={catalogo}
                versao={versaoFormulario}
                proprio={proprio}
                ocultos={ocultos}
                onSujo={setSujo}
              />
            </TabsContent>
            <TabsContent value="visibilidade" className="mt-3">
              <BriefingPersonalizar projetoId={projetoId} secoes={doProjeto} ocultos={ocultos} />
            </TabsContent>
          </Tabs>
        )}
        {!personalizando && secoes.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {totalCampos === 0
              ? "O formulário não tem pergunta para as disciplinas deste projeto — o cliente não vê o briefing no link."
              : "Todas as perguntas do briefing estão ocultas neste projeto — o cliente não vê o briefing no link."}
          </p>
        )}
        {/* Montado mesmo escondido: o que foi digitado e o autosave pendente sobrevivem ao Personalizar. */}
        <div className={personalizando || secoes.length === 0 ? "hidden" : undefined}>
          <BriefingForm
            // Opção renomeada migra respostas no servidor: o formulário relê em vez de regravar a antiga.
            key={versaoFormulario}
            respostasIniciais={respostasIniciais}
            secoes={secoes}
            canEdit={canEdit}
            onSalvar={onSalvar}
          />
        </div>
      </CardContent>
    </Card>
  );
}
