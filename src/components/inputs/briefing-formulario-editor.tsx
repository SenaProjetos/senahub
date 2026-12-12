"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, RotateCcw, Save } from "lucide-react";
import { incluirNoProjeto, rotuloDasDisciplinas, secoesForaDoProjeto } from "@/modules/inputs/secao-disciplina";
import { salvarFormularioDoProjeto, voltarAoModeloDoBriefing } from "@/modules/inputs/modelo-actions";
import { filtrarSecoes, type CampoTipo, type OcultosBriefing, type SecaoBriefing } from "@/modules/inputs/briefing-schema";
import { comOrigens, esquemaParaGravar, renomeiosDoRascunho } from "@/modules/inputs/modelo-editor";
import { impressaoDoFormulario } from "@/modules/inputs/formulario-impressao";
import { EditorDeSecoes } from "@/components/configuracoes/editor-secoes";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";

/**
 * Editor das perguntas DESTE projeto (aba Inputs → Personalizar). O primeiro salvamento cria a cópia do formulário
 * no projeto; as seções de disciplinas que o projeto não tem ficam no rascunho, intocadas. Quem chama remonta pelo
 * `versao` depois de salvar ou voltar ao modelo.
 */
export function BriefingFormularioEditor({
  projetoId,
  secoes: salvas,
  disciplinas,
  catalogo,
  versao,
  proprio,
  ocultos,
  onSujo,
}: {
  catalogo: readonly string[];
  projetoId: string;
  /** Formulário efetivo COMPLETO (antes do filtro por disciplina e dos ocultos). */
  secoes: SecaoBriefing[];
  disciplinas: string[];
  versao: number;
  /** O projeto já tem formulário próprio? */
  proprio: boolean;
  ocultos: OcultosBriefing;
  onSujo: (sujo: boolean) => void;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const [pending, start] = useTransition();
  const [secoes, setSecoes] = useState<SecaoBriefing[]>(() => comOrigens(salvas));
  const [inicial] = useState(() => ({
    foto: JSON.stringify(comOrigens(salvas)),
    tipos: new Map<string, CampoTipo>(salvas.flatMap((s) => s.campos).map((c) => [c.chave, c.tipo])),
    // O que o editor abriu: o servidor recusa se o formulário do projeto mudou desde então.
    base: impressaoDoFormulario(salvas),
  }));
  const sujo = JSON.stringify(secoes) !== inicial.foto;
  const visiveis = new Set(filtrarSecoes(disciplinas, secoes).map((s) => s.id));
  const fora = secoesForaDoProjeto(disciplinas, secoes);

  function incluir(secaoId: string) {
    setSecoes((s) => incluirNoProjeto(s, secaoId));
    toast.success("Seção incluída. Salve as perguntas para valer.");
    // A seção entra na posição dela, que pode estar fora da vista: leva o foco (e a rolagem) até lá.
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`modelo-add-pergunta-${secaoId}`)?.focus()));
  }

  useEffect(() => {
    onSujo(sujo);
    if (!sujo) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sujo, onSujo]);

  function salvar() {
    const esquema = esquemaParaGravar(secoes);
    const renomeios = renomeiosDoRascunho(secoes);
    start(async () => {
      try {
        // A validação usa o Zod: só carrega ao salvar, para não ir no carregamento da tela.
        const { validarEsquema } = await import("@/modules/inputs/modelo-schema");
        const v = validarEsquema(esquema);
        if (!v.ok) {
          toast.error(v.erro);
          return;
        }
        const r = await salvarFormularioDoProjeto({ projetoId, versao, base: inicial.base, esquema, renomeios });
        if (r.ok) {
          toast.success("Perguntas deste projeto salvas.");
          // Dentro da transição: o botão segue ocupado até a tela chegar com a versão nova.
          start(() => router.refresh());
        } else toast.error(r.error);
      } catch {
        toast.error("Não foi possível salvar. Verifique a conexão e tente de novo.");
      }
    });
  }

  async function voltar() {
    // Confirma ANTES de abrir a transição.
    const ok = await confirm({
      title: "Voltar ao formulário do modelo?",
      description:
        "As perguntas criadas, alteradas e excluídas neste projeto são descartadas, e o projeto volta a receber as mudanças do modelo. As respostas já dadas ficam guardadas.",
      confirmLabel: "Voltar ao modelo",
      variant: "destructive",
    });
    if (!ok) return;
    start(async () => {
      try {
        const r = await voltarAoModeloDoBriefing({ projetoId, versao });
        if (r.ok) {
          toast.success("O projeto voltou ao formulário do modelo.");
          start(() => router.refresh());
        } else toast.error(r.error);
      } catch {
        toast.error("Não foi possível voltar ao modelo. Verifique a conexão e tente de novo.");
      }
    });
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        {proprio
          ? "Este projeto tem perguntas próprias: mudanças no modelo não chegam mais aqui."
          : "Ao salvar, este projeto ganha uma cópia própria do formulário e deixa de receber as mudanças do modelo. Os outros projetos não mudam."}
      </p>
      <fieldset disabled={pending} className="m-0 min-w-0 space-y-3 border-0 p-0">
        <EditorDeSecoes
          secoes={secoes}
          setSecoes={setSecoes}
          tiposSalvos={inicial.tipos}
          catalogo={catalogo}
          escopo="projeto"
          visiveis={visiveis}
          ocultos={ocultos}
        />
        {fora.length > 0 && (
          <section aria-labelledby="secoes-fora" className="rounded-sm border border-dashed p-3">
            <h3 id="secoes-fora" className="text-sm font-medium">
              Seções de disciplinas não contratadas ({fora.length})
            </h3>
            <p className="text-xs text-muted-foreground">
              Não aparecem para a equipe nem para o cliente. Incluída, a seção passa a aparecer sempre neste projeto; para
              escondê-la depois, use “Mostrar ou ocultar”.
            </p>
            <ul className="mt-2 divide-y">
              {fora.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="text-sm">{s.titulo}</p>
                    <p className="text-xs text-muted-foreground">
                      Disciplina: {rotuloDasDisciplinas(s.disciplinas, catalogo).join(", ")} ·{" "}
                      {s.campos.length === 1 ? "1 pergunta" : `${s.campos.length} perguntas`}
                    </p>
                  </div>
                  <Button type="button" size="sm" variant="outline" aria-label={`Incluir neste projeto: ${s.titulo}`} onClick={() => incluir(s.id)}>
                    <Plus className="size-3.5" /> Incluir neste projeto
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </fieldset>
      {/* Acima da barra de navegação do celular (`lg:hidden`) e alinhada à esquerda, longe do botão flutuante. */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center gap-2 border-t bg-card py-2 lg:bottom-0">
        <Button size="sm" onClick={salvar} disabled={pending || !sujo}>
          <Save className="size-3.5" /> {pending ? "Salvando…" : "Salvar perguntas"}
        </Button>
        {proprio && (
          <Button size="sm" variant="outline" onClick={voltar} disabled={pending}>
            <RotateCcw className="size-3.5" /> Voltar ao modelo
          </Button>
        )}
        {sujo && <span className="text-xs font-medium text-warning-text">Alterações não salvas</span>}
      </div>
    </div>
  );
}
