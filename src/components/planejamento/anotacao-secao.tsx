"use client";

import { useEffect, useState, useTransition, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { NotebookPen, StickyNote } from "lucide-react";
import { salvarAnotacaoEap } from "@/modules/planejamento/anotacao-actions";
import { ANOTACAO_MAX, MOTIVO_ANOTACAO_MUDOU, normalizarAnotacao, resumoDaAnotacao } from "@/modules/planejamento/anotacao";
import { entradasDoDiarioDaLinha } from "@/modules/projetos/diario/actions";
import type { EntradaDaLinha } from "@/modules/projetos/diario/queries";
import type { EapTarefaDTO } from "@/modules/planejamento/queries";
import { formatarData } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RegistrarDiarioDialog } from "@/components/planejamento/registrar-diario-dialog";

/**
 * Quem pode levar a anotação ao diário da coordenação, decidido no servidor: `null` = sem `projetos:diario` (o botão e a
 * lista "No diário" nem aparecem); `podeRegistrar: false` = vê, mas não escreve (botão desabilitado com a frase do servidor).
 */
export type DiarioNaLinha = { podeRegistrar: true } | { podeRegistrar: false; motivo: string } | null;

/** Rascunho da anotação no painel: o texto digitado e a anotação de onde ele partiu (a trava do servidor confere essa). */
export type RascunhoAnotacao = { texto: string; base: string | null };

export const anotacaoSuja = (r: RascunhoAnotacao | null): boolean =>
  r !== null && normalizarAnotacao(r.texto) !== normalizarAnotacao(r.base);

/**
 * Seção "Anotações" do painel da linha (a aba "Anotações" do MS Project). Grava à parte do "Salvar" da linha: é
 * acompanhamento, livre também com o plano travado. O rascunho mora no painel, para o "descartar alterações?" contar com ele.
 */
export function AnotacaoSecao({
  projetoId,
  linha,
  rascunho,
  onRascunho,
  diario,
}: {
  projetoId: string;
  linha: EapTarefaDTO;
  rascunho: RascunhoAnotacao | null;
  onRascunho: (r: RascunhoAnotacao | null) => void;
  diario: DiarioNaLinha;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [registrarAberto, setRegistrarAberto] = useState(false);
  const texto = rascunho?.texto ?? linha.anotacao ?? "";
  const suja = anotacaoSuja(rascunho);
  // O texto salvo mudou depois que a pessoa começou a editar (outra pessoa gravou): ela escolhe com qual fica.
  const conflito = rascunho !== null && normalizarAnotacao(rascunho.base) !== normalizarAnotacao(linha.anotacao);

  // A lista "No diário" (o componente é recriado a cada linha: `key` no painel). Falha não vira "vazio".
  const [entradas, setEntradas] = useState<EntradaDaLinha[] | null>(null);
  const [erroDiario, setErroDiario] = useState<string | null>(null);
  const [recarregar, setRecarregar] = useState(0);
  const verDiario = diario !== null;
  useEffect(() => {
    if (!verDiario) return;
    let vivo = true;
    entradasDoDiarioDaLinha({ eapTarefaId: linha.id })
      .then((r) => {
        if (!vivo) return;
        if (r.ok) {
          setEntradas(r.data);
          setErroDiario(null);
        } else setErroDiario(r.error);
      })
      .catch(() => vivo && setErroDiario("Não foi possível carregar o diário desta atividade."));
    return () => {
      vivo = false;
    };
  }, [linha.id, verDiario, recarregar]);

  function salvar() {
    if (pending || !suja || !rascunho) return;
    start(async () => {
      const r = await salvarAnotacaoEap({ id: linha.id, texto: rascunho.texto, anotacaoLida: rascunho.base });
      if (r.ok) {
        // A action revalida a página: a linha chega com o texto salvo, e o rascunho sai.
        onRascunho(null);
        toast.success("Anotação salva.");
      } else {
        toast.error(r.error);
        // Conflito: traz o texto que a outra pessoa salvou, para a escolha abaixo do campo.
        if (r.error === MOTIVO_ANOTACAO_MUDOU) router.refresh();
      }
    });
  }

  // Por que "Registrar no diário" está desabilitado, em texto na tela (o `title` não chega a teclado nem a leitor de tela).
  const motivoRegistrar =
    diario === null ? null : !diario.podeRegistrar ? diario.motivo : !normalizarAnotacao(texto) ? "Escreva a anotação para registrá-la no diário." : null;

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Ctrl+Enter aqui salva a anotação, não a linha (o painel salva a linha com o mesmo atalho).
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      e.stopPropagation();
      salvar();
    }
  }

  return (
    <section id="secao-anotacoes" className="space-y-2 scroll-mt-4">
      <h3 className="flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
        <StickyNote className="size-3" aria-hidden /> Anotações
      </h3>
      <Label htmlFor="linha-anotacao" className="sr-only">
        Anotações da atividade
      </Label>
      <textarea
        id="linha-anotacao"
        rows={4}
        placeholder="Pendências, o porquê de uma data (ex.: previsão estimada pelo cliente)…"
        value={texto}
        maxLength={ANOTACAO_MAX}
        onChange={(e) => onRascunho({ texto: e.target.value, base: rascunho ? rascunho.base : linha.anotacao })}
        onKeyDown={aoTeclar}
        disabled={pending}
        className="w-full resize-y rounded-sm border bg-background px-2 py-1.5 text-sm outline-none focus:border-primary focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      {conflito && rascunho && (
        <div role="alert" className="space-y-1.5 rounded-sm border border-warning/50 bg-warning/10 px-2.5 py-2 text-xs">
          <p>
            <strong>Outra pessoa mudou esta anotação.</strong> Texto salvo agora:{" "}
            {linha.anotacao ? <span className="whitespace-pre-wrap break-words">&ldquo;{resumoDaAnotacao(linha.anotacao, 300)}&rdquo;</span> : "(sem anotação)"}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" className="h-7" onClick={() => onRascunho(null)} disabled={pending}>
              Usar o texto salvo
            </Button>
            <Button size="sm" variant="outline" className="h-7" onClick={() => onRascunho({ texto: rascunho.texto, base: linha.anotacao })} disabled={pending}>
              Manter o meu (salvar por cima)
            </Button>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 text-[11px] text-muted-foreground">
          {texto.length}/{ANOTACAO_MAX}
          {suja && <span className="text-warning"> · não salva</span>}
        </span>
        {diario && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRegistrarAberto(true)}
            disabled={!diario.podeRegistrar || pending || !normalizarAnotacao(texto)}
            aria-describedby={motivoRegistrar ? "anotacao-motivo-diario" : undefined}
          >
            <NotebookPen className="size-3.5" /> Registrar no diário
          </Button>
        )}
        <Button size="sm" onClick={salvar} disabled={pending || !suja} title="Salvar anotação (Ctrl+Enter)">
          {pending ? "Salvando…" : "Salvar anotação"}
        </Button>
      </div>
      {motivoRegistrar && (
        <p id="anotacao-motivo-diario" className="text-[11px] text-muted-foreground">
          {motivoRegistrar}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">Anotação não mexe no plano: vale também no cronograma aprovado, sem revisão.</p>

      {diario && (
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">No diário</p>
          {erroDiario ? (
            <p className="text-xs text-destructive">
              {erroDiario}{" "}
              <button type="button" className="text-info underline underline-offset-2" onClick={() => setRecarregar((n) => n + 1)}>
                Tentar de novo
              </button>
            </p>
          ) : entradas === null ? (
            <p className="text-xs text-muted-foreground">Carregando…</p>
          ) : entradas.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nada registrado no diário ainda.</p>
          ) : (
            <ul className="space-y-1">
              {entradas.map((e) => (
                <li key={e.id} className="rounded-sm border px-2 py-1 text-xs">
                  <span className="font-mono text-muted-foreground">{formatarData(e.data)}</span> · {e.autorNome}
                  <p className="mt-0.5 whitespace-pre-wrap break-words text-foreground">{e.resumo}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {diario?.podeRegistrar && (
        <RegistrarDiarioDialog
          projetoId={projetoId}
          linha={{ id: linha.id, nome: linha.nome }}
          textoInicial={texto}
          open={registrarAberto}
          onOpenChange={setRegistrarAberto}
          onRegistrado={() => setRecarregar((n) => n + 1)}
        />
      )}
    </section>
  );
}
