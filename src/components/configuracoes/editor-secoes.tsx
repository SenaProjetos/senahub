"use client";

import { useId, useState, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { GripVertical, Plus } from "lucide-react";
import type { CampoTipo, OcultosBriefing, SecaoBriefing } from "@/modules/inputs/briefing-schema";
import { itensDaSecaoDoModelo, type EscopoDoEditor } from "@/modules/inputs/acoes-modelo";
import {
  adicionarCampo,
  adicionarOpcao,
  adicionarSecao,
  atualizarCampo,
  atualizarSecao,
  controladorasPossiveis,
  duplicarCampo,
  moverCampoParaSecao,
  removerCampo,
  removerOpcao,
  removerSecao,
  renomearOpcao,
  reordenarCampos,
  reordenarOpcoes,
  reordenarSecoes,
} from "@/modules/inputs/modelo-editor";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { instrucoesDnd, anunciosDnd } from "./dnd-pt-br";
import { CampoDoModelo, type OperacoesDeOpcao } from "./editor-modelo-campo";

/**
 * Cartões de seções e perguntas (arrastar, adicionar, excluir, tipos) — o mesmo editor do modelo de formulário e do
 * formulário de um projeto. O rascunho é de quem chama; aqui só as operações puras de `modelo-editor.ts`.
 */
export function EditorDeSecoes({
  secoes,
  setSecoes,
  tiposSalvos,
  escopo = "modelo",
  visiveis,
  ocultos,
}: {
  secoes: SecaoBriefing[];
  setSecoes: Dispatch<SetStateAction<SecaoBriefing[]>>;
  /** Tipo com que cada pergunta já está salva (limita a troca de tipo). */
  tiposSalvos: Map<string, CampoTipo>;
  escopo?: EscopoDoEditor;
  /** Ids das seções que aparecem (no projeto: as das disciplinas dele). As outras ficam no rascunho, intocadas. */
  visiveis?: ReadonlySet<string>;
  ocultos?: OcultosBriefing;
}) {
  const confirm = useConfirm();
  const [aberto, setAberto] = useState<string | null>(null);
  const [focarNova, setFocarNova] = useState<string | null>(null);
  const mostradas = visiveis ? secoes.filter((s) => visiveis.has(s.id)) : secoes;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function aoSoltarSecao(e: DragEndEvent) {
    const { active, over } = e;
    if (over && active.id !== over.id) setSecoes((s) => reordenarSecoes(s, String(active.id), String(over.id)));
  }

  async function confirmarAcao(acao: AcaoItemAcao): Promise<boolean> {
    if (!acao.confirmar) return true;
    return confirm({
      title: acao.confirmar.titulo,
      description: acao.confirmar.descricao,
      confirmLabel: acao.confirmar.rotuloConfirmar,
      variant: "destructive",
    });
  }

  async function aoAcaoCampo(chave: string, acao: AcaoItemAcao) {
    // Confirmar ANTES de qualquer atualização de estado.
    if (!(await confirmarAcao(acao))) return;
    if (acao.id === "duplicar") setSecoes((s) => duplicarCampo(s, chave));
    else if (acao.id === "excluir") {
      // O item some e leva o foco junto: devolve ao botão de adicionar pergunta da mesma seção.
      const secaoId = secoes.find((x) => x.campos.some((c) => c.chave === chave))?.id;
      setSecoes((s) => removerCampo(s, chave));
      if (secaoId) focarDepois(`modelo-add-pergunta-${secaoId}`);
    } else if (acao.id.startsWith("mover:")) setSecoes((s) => moverCampoParaSecao(s, chave, acao.id.slice("mover:".length)));
  }

  async function aoAcaoSecao(id: string, acao: AcaoItemAcao) {
    if (!(await confirmarAcao(acao))) return;
    if (acao.id === "excluir") {
      setSecoes((s) => removerSecao(s, id));
      focarDepois("modelo-add-secao");
    }
  }

  function novaPergunta(secaoId: string) {
    const ate = secoes.find((s) => s.id === secaoId)?.campos.length ?? 0;
    const novas = adicionarCampo(secoes, secaoId);
    setSecoes(novas);
    const criada = novas.find((s) => s.id === secaoId)?.campos[ate];
    if (criada) {
      setAberto(criada.chave);
      setFocarNova(criada.chave);
    }
  }

  const onOpcao: OperacoesDeOpcao = {
    renomear: (chave, i, texto) => setSecoes((s) => renomearOpcao(s, chave, i, texto)),
    remover: (chave, i) => setSecoes((s) => removerOpcao(s, chave, i)),
    adicionar: (chave) => setSecoes((s) => adicionarOpcao(s, chave)),
    reordenar: (chave, de, para) => setSecoes((s) => reordenarOpcoes(s, chave, de, para)),
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={aoSoltarSecao}
        accessibility={{ screenReaderInstructions: instrucoesDnd, announcements: anunciosDnd("a seção") }}
      >
        <SortableContext items={mostradas.map((s) => s.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-3">
            {mostradas.map((secao, i) => (
              <SecaoDoModelo
                key={secao.id}
                secao={secao}
                numero={i + 1}
                ultima={secoes.length === 1}
                escopo={escopo}
                secaoOculta={ocultos?.secoes.includes(secao.id) ?? false}
                camposOcultos={ocultos?.campos}
                outrasSecoes={mostradas.filter((s) => s.id !== secao.id).map((s) => ({ id: s.id, titulo: s.titulo }))}
                aberto={aberto}
                focarNova={focarNova}
                tipos={tiposSalvos}
                onAbrir={(chave) => {
                  setFocarNova(null);
                  setAberto((a) => (a === chave ? null : chave));
                }}
                onSecao={(patch) => setSecoes((s) => atualizarSecao(s, secao.id, patch))}
                onCampo={(chave, patch) => setSecoes((s) => atualizarCampo(s, chave, patch))}
                onOrdemCampos={(de, para) => setSecoes((s) => reordenarCampos(s, secao.id, de, para))}
                onAcaoCampo={aoAcaoCampo}
                onAcaoSecao={(a) => aoAcaoSecao(secao.id, a)}
                onNovaPergunta={() => novaPergunta(secao.id)}
                esquema={mostradas}
                onOpcao={onOpcao}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
      <Button id="modelo-add-secao" variant="outline" size="sm" onClick={() => setSecoes((s) => adicionarSecao(s))}>
        <Plus className="size-3.5" /> Adicionar seção
      </Button>
    </>
  );
}

/** Espera o React gravar a lista nova e põe o foco no elemento (depois de excluir, o botão de origem já não existe). */
function focarDepois(id: string) {
  requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
}

function SecaoDoModelo({
  secao,
  numero,
  ultima,
  escopo,
  secaoOculta,
  camposOcultos,
  outrasSecoes,
  aberto,
  focarNova,
  tipos,
  onAbrir,
  onSecao,
  onCampo,
  onOrdemCampos,
  onAcaoCampo,
  onAcaoSecao,
  onNovaPergunta,
  esquema,
  onOpcao,
}: {
  esquema: SecaoBriefing[];
  onOpcao: OperacoesDeOpcao;
  secao: SecaoBriefing;
  numero: number;
  ultima: boolean;
  escopo: EscopoDoEditor;
  secaoOculta: boolean;
  camposOcultos: readonly string[] | undefined;
  outrasSecoes: { id: string; titulo: string }[];
  aberto: string | null;
  focarNova: string | null;
  tipos: Map<string, CampoTipo>;
  onAbrir: (chave: string) => void;
  onSecao: (patch: Partial<Pick<SecaoBriefing, "titulo" | "descricao" | "disciplinas">>) => void;
  onCampo: (chave: string, patch: Parameters<typeof atualizarCampo>[2]) => void;
  onOrdemCampos: (de: string, para: string) => void;
  onAcaoCampo: (chave: string, acao: AcaoItemAcao) => void;
  onAcaoSecao: (acao: AcaoItemAcao) => void;
  onNovaPergunta: () => void;
}) {
  const id = useId();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: secao.id });
  const estilo: CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const itens = itensDaSecaoDoModelo({ titulo: secao.titulo, perguntas: secao.campos.length }, ultima, escopo);

  function aoSoltarCampo(e: DragEndEvent) {
    const { active, over } = e;
    if (over && active.id !== over.id) onOrdemCampos(String(active.id), String(over.id));
  }

  return (
    <li ref={setNodeRef} style={estilo} className="rounded-sm border bg-card">
      <LinhaComMenu
        itens={itens}
        onSelect={onAcaoSecao}
        render={<div className="flex items-center gap-2 border-b bg-muted/30 px-2 py-1.5 data-[popup-open]:bg-muted/60" />}
      >
        <button
          type="button"
          className="cursor-grab touch-none rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          aria-label={`Arrastar a seção ${secao.titulo || numero}`}
          {...attributes}
          {...listeners}
        >
          <GripVertical className="size-4" />
        </button>
        <span className="flex-1 text-xs font-bold uppercase tracking-wide text-foreground">
          Seção {numero}
          {secaoOculta && <span className="ml-2 font-medium normal-case text-muted-foreground">(oculta neste projeto)</span>}
        </span>
        <BotaoAcoes itens={itens} onSelect={onAcaoSecao} rotulo={`Ações da seção ${secao.titulo || numero}`} />
      </LinhaComMenu>

      <div className="space-y-3 p-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${id}-titulo`} className="text-xs">
              Título da seção
            </Label>
            <Input id={`${id}-titulo`} value={secao.titulo} maxLength={120} onChange={(e) => onSecao({ titulo: e.target.value })} />
          </div>
          {/* No projeto as disciplinas já são as dele: o termo que condiciona a seção é assunto do modelo. */}
          {escopo === "modelo" && (
            <TermosDeDisciplina id={`${id}-termos`} termos={secao.disciplinas} onMudar={(disciplinas) => onSecao({ disciplinas })} />
          )}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-desc`} className="text-xs">
            Descrição (opcional)
          </Label>
          <Input
            id={`${id}-desc`}
            value={secao.descricao ?? ""}
            maxLength={800}
            onChange={(e) => onSecao({ descricao: e.target.value })}
          />
        </div>

        {secao.campos.length === 0 ? (
          <p className="rounded-sm border border-dashed p-3 text-center text-xs text-muted-foreground">Seção sem perguntas.</p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={aoSoltarCampo}
            accessibility={{ screenReaderInstructions: instrucoesDnd, announcements: anunciosDnd("a pergunta") }}
          >
            <SortableContext items={secao.campos.map((c) => c.chave)} strategy={verticalListSortingStrategy}>
              <ul className="space-y-1.5">
                {secao.campos.map((campo, i) => (
                  <CampoDoModelo
                    key={campo.chave}
                    campo={campo}
                    numero={i + 1}
                    escopo={escopo}
                    oculta={camposOcultos?.includes(campo.chave) ?? false}
                    aberto={aberto === campo.chave}
                    focar={focarNova === campo.chave}
                    tipoSalvo={tipos.get(campo.chave) ?? null}
                    outrasSecoes={outrasSecoes}
                    onAbrir={() => onAbrir(campo.chave)}
                    onMudar={(patch) => onCampo(campo.chave, patch)}
                    onAcao={(a) => onAcaoCampo(campo.chave, a)}
                    controladoras={controladorasPossiveis(esquema, campo.chave)}
                    onOpcao={onOpcao}
                  />
                ))}
              </ul>
            </SortableContext>
          </DndContext>
        )}
        <Button id={`modelo-add-pergunta-${secao.id}`} variant="outline" size="sm" onClick={onNovaPergunta}>
          <Plus className="size-3.5" /> Adicionar pergunta
        </Button>
      </div>
    </li>
  );
}

/** Termos que condicionam a seção à disciplina do projeto. Texto local; vira lista ao sair do campo. */
function TermosDeDisciplina({
  id,
  termos,
  onMudar,
}: {
  id: string;
  termos: string[] | undefined;
  onMudar: (termos: string[] | undefined) => void;
}) {
  const [texto, setTexto] = useState((termos ?? []).join(", "));
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">
        Só aparece se o projeto tiver a disciplina (opcional)
      </Label>
      <Input
        id={id}
        value={texto}
        placeholder="Ex.: elétrica, hidrossanitário — vazio = sempre aparece"
        maxLength={200}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          const lista = [...new Set(texto.split(",").map((t) => t.trim()).filter(Boolean))];
          setTexto(lista.join(", "));
          onMudar(lista.length > 0 ? lista : undefined);
        }}
      />
    </div>
  );
}
