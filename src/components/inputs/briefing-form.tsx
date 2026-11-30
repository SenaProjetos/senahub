"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { InputFormatado } from "@/components/ui/input-formatado";
import { respostasParaSalvar } from "@/modules/inputs/briefing-formato";
import {
  type SecaoBriefing,
  type CampoBriefing,
  OPCOES_SIM_NAO,
  aplicarCondicoes,
  progressoObrigatorios,
} from "@/modules/inputs/briefing-schema";

type SaveStatus = "idle" | "saving" | "saved" | "error";

type ResultadoSalvar = { ok: boolean; error?: string; campos?: Record<string, string>; descartados?: string[] };

/**
 * Briefing de Start multi-etapas (Mód 3). Reusável: a persistência é injetada via `onSalvar`
 * (Server Action no uso interno; rota pública por token no preenchimento do cliente).
 * Autosave com debounce; navegação por seções; progresso de campos obrigatórios.
 */
export function BriefingForm({
  respostasIniciais,
  secoes: todasAsSecoes,
  canEdit = true,
  previa = false,
  onSalvar,
}: {
  respostasIniciais: Record<string, unknown>;
  secoes: SecaoBriefing[];
  canEdit?: boolean;
  /** Pré-visualização do editor de modelos: nada é gravado, então some o aviso de salvamento e o Finalizar. */
  previa?: boolean;
  onSalvar: (respostas: Record<string, unknown>) => Promise<ResultadoSalvar>;
}) {
  const [respostas, setRespostas] = useState<Record<string, unknown>>(respostasIniciais);
  // Pergunta condicional: só as que aparecem com as respostas de agora (a regra é a mesma do servidor).
  const secoes = useMemo(() => aplicarCondicoes(todasAsSecoes, respostas), [todasAsSecoes, respostas]);
  const totalPerguntas = secoes.reduce((n, s) => n + s.campos.length, 0);
  const perguntasAntes = useRef(totalPerguntas);
  const [avisoPerguntas, setAvisoPerguntas] = useState("");
  // Pergunta condicional que aparece ou some muda o formulário em silêncio: avisa (só quando a contagem muda).
  useEffect(() => {
    const delta = totalPerguntas - perguntasAntes.current;
    perguntasAntes.current = totalPerguntas;
    if (delta > 0) setAvisoPerguntas(`${delta} pergunta${delta > 1 ? "s" : ""} nova${delta > 1 ? "s" : ""} no formulário.`);
    else if (delta < 0) setAvisoPerguntas(`${-delta} pergunta${-delta > 1 ? "s" : ""} deixou${-delta > 1 ? "ram" : ""} de aparecer.`);
  }, [totalPerguntas]);
  const [secaoEscolhida, setSecaoAtiva] = useState(secoes[0]?.id ?? "");
  // A seção escolhida pode ter sido ocultada (Personalizar): cai na primeira visível.
  const secaoAtiva = secoes.some((s) => s.id === secaoEscolhida) ? secaoEscolhida : (secoes[0]?.id ?? "");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [errosServidor, setErrosServidor] = useState<Record<string, string>>({});
  const [mensagemErro, setMensagemErro] = useState<string>();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Último estado que o servidor aceitou (começa no que a tela abriu). E-mail/telefone mudado e ainda
  // inválido NÃO vai no envio — o servidor recusaria tudo —, fica no valor salvo; o resto segue salvando.
  const ultimoSalvo = useRef<Record<string, unknown>>(respostasIniciais);
  const [aCorrigir, setACorrigir] = useState<string[]>([]);
  // Campos que o servidor não gravou porque saíram do formulário (ou a opção mudou) no meio do preenchimento.
  const [descartados, setDescartados] = useState<string[]>([]);

  // Um envio por vez: dois PUTs do link público (que não é serializado como a Server Action) podiam chegar fora de
  // ordem e deixar gravado o estado mais velho. Quem chega com um envio em curso só deixa o último estado na fila.
  const emCurso = useRef(false);
  const naFila = useRef<Record<string, unknown> | null>(null);

  const enviar = useCallback(
    async (dados: Record<string, unknown>) => {
      // Só as perguntas que ESTE formulário tem: a pré-população do cadastro também cobre campo oculto ou de outra
      // disciplina, e mandá-lo faria o servidor acusá-lo de descartado a cada salvamento.
      const chaves = new Set(todasAsSecoes.flatMap((s) => s.campos.map((c) => c.chave)));
      const doFormulario = Object.fromEntries(Object.entries(dados).filter(([k]) => chaves.has(k)));
      const { payload, invalidos } = respostasParaSalvar(doFormulario, ultimoSalvo.current, todasAsSecoes);
      setACorrigir(invalidos.map((c) => c.label));
      setSaveStatus("saving");
      // Falha de rede numa Server Action lança: sem o catch, o "Salvando…" ficaria preso e a fila andaria sem aviso.
      let r: ResultadoSalvar;
      try {
        r = await onSalvar(payload);
      } catch {
        r = { ok: false, error: "Falha de conexão. A última alteração não foi salva." };
      }
      if (r.ok) ultimoSalvo.current = payload;
      setDescartados(r.ok ? (r.descartados ?? []) : []);
      setErrosServidor(r.ok ? {} : (r.campos ?? {}));
      setMensagemErro(r.ok ? undefined : r.error);
      setSaveStatus(r.ok ? "saved" : "error");
      setTimeout(() => setSaveStatus("idle"), r.ok ? 2000 : 3000);
    },
    [onSalvar, todasAsSecoes],
  );

  const salvar = useCallback(
    async (dados: Record<string, unknown>) => {
      if (emCurso.current) {
        naFila.current = dados;
        return;
      }
      emCurso.current = true;
      try {
        let proximo: Record<string, unknown> | null = dados;
        while (proximo) {
          naFila.current = null;
          await enviar(proximo);
          proximo = naFila.current;
        }
      } finally {
        emCurso.current = false;
      }
    },
    [enviar],
  );

  const alterar = useCallback(
    (chave: string, valor: unknown, delay = 800) => {
      setRespostas((prev) => {
        const novo = { ...prev, [chave]: valor };
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = setTimeout(() => void salvar(novo), delay);
        return novo;
      });
    },
    [salvar],
  );

  const idxAtivo = secoes.findIndex((s) => s.id === secaoAtiva);
  const total = secoes.length;
  const prog = progressoObrigatorios(respostas, secoes);

  return (
    <div className="space-y-4">
      {/* Cabeçalho: progresso + status de salvamento */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">
          {prog.preenchidos}/{prog.total} obrigatórios preenchidos
        </span>
        <span role="status" aria-live="polite" className={cn("h-5 text-xs", previa && "hidden")}>
          {saveStatus === "saving" && (
            <span className="inline-flex items-center gap-1 text-muted-foreground">
              <Loader2 className="size-3 animate-spin" /> Salvando…
            </span>
          )}
          {saveStatus === "saved" && <span className="text-success">Salvo automaticamente</span>}
          {saveStatus === "error" && <span className="text-destructive">{mensagemErro ?? "Erro ao salvar"}</span>}
        </span>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {avisoPerguntas}
      </p>

      {descartados.length > 0 && (
        <p role="alert" className="text-xs text-warning-text">
          Não foi possível salvar: {descartados.join(", ")}. O formulário mudou enquanto estava aberto; recarregue a página.
        </p>
      )}

      {aCorrigir.length > 0 && (
        <p role="alert" className="text-xs text-destructive">
          {aCorrigir.join(", ")}: corrija o formato para salvar {aCorrigir.length > 1 ? "estes campos" : "este campo"}.
        </p>
      )}

      {/* Tabs de seções (numeradas) */}
      {/* `overflow-y-hidden`: o -1px das abas virava barra de rolagem vertical ao lado delas. */}
      <div className="-mb-px flex gap-1 overflow-x-auto overflow-y-hidden border-b">
        {secoes.map((secao, idx) => (
          <button
            key={secao.id}
            type="button"
            onClick={() => setSecaoAtiva(secao.id)}
            aria-current={secaoAtiva === secao.id ? "true" : undefined}
            className={cn(
              "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-xs font-medium transition-colors",
              secaoAtiva === secao.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {idx + 1}. {secao.titulo}
          </button>
        ))}
      </div>

      {/* Conteúdo da seção ativa */}
      {secoes.map((secao) => (
        <div key={secao.id} className={secao.id === secaoAtiva ? "block space-y-5" : "hidden"}>
          {secao.descricao && <p className="text-xs text-muted-foreground">{secao.descricao}</p>}
          {secao.campos.map((campo) => (
            <CampoView
              key={campo.chave}
              campo={campo}
              valor={respostas[campo.chave]}
              canEdit={canEdit}
              erro={errosServidor[campo.chave]}
              onChange={(chave, v, delay) => {
                setErrosServidor((e) => (e[chave] ? { ...e, [chave]: "" } : e));
                alterar(chave, v, delay);
              }}
            />
          ))}
        </div>
      ))}

      {/* Navegação */}
      <div className="flex items-center justify-between border-t pt-4">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={idxAtivo <= 0}
          onClick={() => setSecaoAtiva(secoes[idxAtivo - 1].id)}
        >
          <span aria-hidden>←</span> Anterior
        </Button>
        {idxAtivo < total - 1 ? (
          <Button type="button" size="sm" onClick={() => setSecaoAtiva(secoes[idxAtivo + 1].id)}>
            Próximo <span aria-hidden>→</span>
          </Button>
        ) : (
          canEdit && !previa && (
            <Button type="button" size="sm" onClick={() => void salvar(respostas)} disabled={saveStatus === "saving"}>
              Finalizar
            </Button>
          )
        )}
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-sm border bg-background px-3 py-2 text-sm outline-none focus:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:bg-muted/40 disabled:text-foreground dark:disabled:bg-muted/40";
/** Só somente leitura desabilita o campo: a resposta continua legível (sem opacidade), só não edita. */
const inputLeituraClass = "disabled:cursor-default disabled:bg-muted/40 disabled:text-foreground disabled:opacity-100 dark:disabled:bg-muted/40";

function CampoView({
  campo,
  valor,
  canEdit,
  erro,
  onChange,
}: {
  campo: CampoBriefing;
  valor: unknown;
  canEdit: boolean;
  erro?: string;
  onChange: (chave: string, valor: unknown, delay?: number) => void;
}) {
  const disabled = !canEdit;
  // Perguntas de várias opções são grupos: o rótulo é o <legend>, para o leitor de tela anunciar a
  // pergunta junto de cada opção (um <label for> não aponta para nenhum controle único).
  const agrupado =
    campo.tipo === "radio" || campo.tipo === "sim-nao" || campo.tipo === "checkbox" || campo.tipo === "checkbox-single";
  const rotulo = (
    <>
      {campo.label}
      {campo.obrigatorio && (
        <span className="ml-1 text-destructive">
          <span aria-hidden>*</span>
          <span className="sr-only"> (obrigatória)</span>
        </span>
      )}
    </>
  );
  const Raiz = agrupado ? "fieldset" : "div";
  return (
    <Raiz className="min-w-0 space-y-1.5 border-0 p-0">
      {agrupado ? (
        <legend className="block p-0 text-sm font-medium">{rotulo}</legend>
      ) : (
        <label htmlFor={campo.chave} className="block text-sm font-medium">
          {rotulo}
        </label>
      )}
      {campo.hint && <p className="text-xs text-muted-foreground">{campo.hint}</p>}

      {campo.tipo === "text" && campo.formato && (
        <InputFormatado
          id={campo.chave}
          tipo={campo.formato}
          value={(valor as string) ?? ""}
          placeholder={campo.placeholder}
          disabled={disabled}
          className={inputLeituraClass}
          erro={erro}
          onChange={(v) => onChange(campo.chave, v)}
        />
      )}

      {campo.tipo === "text" && !campo.formato && (
        <input
          id={campo.chave}
          type="text"
          className={inputClass}
          value={(valor as string) ?? ""}
          placeholder={campo.placeholder}
          disabled={disabled}
          aria-required={campo.obrigatorio || undefined}
          onChange={(e) => onChange(campo.chave, e.target.value)}
        />
      )}

      {campo.tipo === "textarea" && (
        <textarea
          id={campo.chave}
          className={cn(inputClass, "min-h-[90px] resize-y")}
          value={(valor as string) ?? ""}
          placeholder={campo.placeholder}
          disabled={disabled}
          aria-required={campo.obrigatorio || undefined}
          onChange={(e) => onChange(campo.chave, e.target.value)}
        />
      )}

      {campo.tipo === "select" && (
        <select
          id={campo.chave}
          className={cn(inputClass, "cursor-pointer")}
          value={(valor as string) ?? ""}
          disabled={disabled}
          aria-required={campo.obrigatorio || undefined}
          onChange={(e) => onChange(campo.chave, e.target.value, 0)}
        >
          <option value="">Selecione…</option>
          {campo.opcoes?.map((op) => (
            <option key={op} value={op}>
              {op}
            </option>
          ))}
        </select>
      )}

      {(campo.tipo === "radio" || campo.tipo === "sim-nao") && (
        <div className="flex flex-wrap gap-3">
          {(campo.tipo === "sim-nao" ? OPCOES_SIM_NAO : campo.opcoes)?.map((op) => (
            <label key={op} className={cn("flex cursor-pointer items-center gap-2", disabled && "cursor-default")}>
              <input
                type="radio"
                name={campo.chave}
                value={op}
                checked={(valor as string) === op}
                disabled={disabled}
                onChange={() => onChange(campo.chave, op, 0)}
                className="accent-primary"
              />
              <span className="text-sm">{op}</span>
            </label>
          ))}
        </div>
      )}

      {campo.tipo === "checkbox" && (
        <div className="flex flex-col gap-2">
          {campo.opcoes?.map((op) => {
            const checked = Array.isArray(valor) ? (valor as string[]).includes(op) : false;
            return (
              <label key={op} className={cn("flex cursor-pointer items-start gap-2", disabled && "cursor-default")}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    const atual = Array.isArray(valor) ? [...(valor as string[])] : [];
                    const novo = checked ? atual.filter((v) => v !== op) : [...atual, op];
                    onChange(campo.chave, novo, 0);
                  }}
                  className="mt-0.5 accent-primary"
                />
                <span className="text-sm">{op}</span>
              </label>
            );
          })}
        </div>
      )}

      {campo.tipo === "checkbox-single" && campo.opcoes && (
        <label className={cn("flex cursor-pointer items-start gap-2", disabled && "cursor-default")}>
          <input
            type="checkbox"
            checked={Boolean(valor)}
            disabled={disabled}
            onChange={() => onChange(campo.chave, !valor, 0)}
            className="mt-0.5 accent-primary"
          />
          <span className="text-sm">{campo.opcoes[0]}</span>
        </label>
      )}
    </Raiz>
  );
}
