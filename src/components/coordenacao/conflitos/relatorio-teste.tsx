"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { FileSpreadsheet, FileText, Share2 } from "lucide-react";
import { toast } from "sonner";
import { salvarAjustesRelatorioConflitos } from "@/modules/coordenacao/conflitos/actions";
import { arquivosDoRelatorio, SITUACOES_DO_RELATORIO_PADRAO } from "@/modules/coordenacao/conflitos/resultados";
import {
  LOGOS_RELATORIO,
  MOTIVO_LIMITES,
  ROTULO_LOGO,
  type AjustesRelatorio,
  type LogoRelatorio,
} from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { faixaDaGravidade, GRAVIDADES, ROTULO_GRAVIDADE, type Gravidade } from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { OPCOES_PADRAO, type OpcoesDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import { ehSituacao, ROTULO_SITUACAO_PLURAL, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";
import type { ConflitoTesteView, GrupoConflitoView } from "@/modules/coordenacao/conflitos/queries";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CollapsibleSection } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const numero = new Intl.NumberFormat("pt-BR");
const umaCasa = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
/** Acima disto avisa: cada conflito é uma imagem feita no navegador (minutos). */
const MUITOS_NO_RELATORIO = 150;
/** Medido no teste real (06/12/2026): ~2 s e ~50 KB por conflito com foto e planta em JPEG. */
const SEGUNDOS_POR_CONFLITO = 2;
const KB_POR_CONFLITO = 50;
const CHAVE_OPCOES = "senahub:coordenacao:relatorio-conflitos";

export type Formato = "html" | "bcf" | "xlsx";
export type OpcoesRelatorio = { situacoes: Set<Situacao>; soMarcados: boolean; porResponsavel: boolean; montagem: OpcoesDoRelatorio };

export const COR_GRAVIDADE: Record<Gravidade, string> = {
  grave: "bg-destructive/10 text-destructive-text",
  media: "bg-warning/15 text-warning-text",
  leve: "bg-success/15 text-success-text",
};

type Guardadas = { situacoes: Situacao[]; porResponsavel: boolean; montagem: OpcoesDoRelatorio };

function lerGuardadas(texto: string | null): Guardadas | null {
  if (!texto) return null;
  try {
    const v = JSON.parse(texto) as Partial<Guardadas>;
    const m = v.montagem ?? OPCOES_PADRAO;
    return {
      situacoes: Array.isArray(v.situacoes) ? v.situacoes.filter(ehSituacao) : [...SITUACOES_DO_RELATORIO_PADRAO],
      porResponsavel: v.porResponsavel === true,
      montagem: {
        capa: m.capa !== false,
        agrupar: m.agrupar !== false,
        reuniao: m.reuniao !== false,
        link: m.link !== false,
      },
    };
  } catch {
    return null;
  }
}

const DICA_BCF = "um tópico por conflito, com a vista e os dois elementos — abre no Revit, Navisworks, BIMcollab e Solibri";
const DICA_EXCEL = "uma linha por conflito, com filtros e o link de cada um; sem fotos";

function tempo(segundos: number): string {
  return segundos < 90 ? `~${Math.max(5, Math.round(segundos / 5) * 5)} s` : `~${Math.round(segundos / 60)} min`;
}

/**
 * Aba "Relatório" de um teste: quais conflitos entram (situações, só os marcados, um arquivo por responsável), como o
 * relatório é montado (capa, agrupar, campos da reunião, link e QR) e os três formatos — relatório HTML, BCF e Excel —
 * com os MESMOS conflitos. As opções ficam guardadas no navegador. Quem gera é o painel (precisa do 3D).
 */
export function RelatorioTeste({
  conflitos,
  grupos,
  marcados,
  gerando,
  ocupado,
  ajustes,
  podeGerir,
  onAjustes,
  onGerar,
}: {
  conflitos: ConflitoTesteView[];
  grupos: GrupoConflitoView[];
  marcados: ReadonlySet<string>;
  /** Gerando o relatório ou o BCF (o rótulo do botão muda). */
  gerando: boolean;
  /** O painel está ocupado com outra coisa (rodando o teste, gravando): os botões esperam. */
  ocupado: boolean;
  ajustes: AjustesRelatorio;
  podeGerir: boolean;
  onAjustes: (a: AjustesRelatorio) => void;
  onGerar: (o: OpcoesRelatorio, formato: Formato) => void;
}) {
  const [situacoes, setSituacoes] = useState<Set<Situacao>>(() => new Set(SITUACOES_DO_RELATORIO_PADRAO));
  const [soMarcados, setSoMarcados] = useState(false);
  const [porResponsavel, setPorResponsavel] = useState(false);
  const [montagem, setMontagem] = useState<OpcoesDoRelatorio>(OPCOES_PADRAO);
  const [lidas, setLidas] = useState(false);

  // Lê depois de montar (no servidor não há localStorage: ler no estado inicial quebraria a hidratação).
  useEffect(() => {
    try {
      const g = lerGuardadas(window.localStorage.getItem(CHAVE_OPCOES));
      if (g) {
        setSituacoes(new Set(g.situacoes));
        setPorResponsavel(g.porResponsavel);
        setMontagem(g.montagem);
      }
    } catch {
      // Sem localStorage: o padrão.
    }
    setLidas(true);
  }, []);

  useEffect(() => {
    if (!lidas) return;
    try {
      const g: Guardadas = { situacoes: [...situacoes], porResponsavel, montagem };
      window.localStorage.setItem(CHAVE_OPCOES, JSON.stringify(g));
    } catch {
      // Vale só nesta visita.
    }
  }, [lidas, situacoes, porResponsavel, montagem]);

  const arquivos = useMemo(
    () => arquivosDoRelatorio(conflitos, grupos, { situacoes, marcados: soMarcados ? marcados : undefined, porResponsavel }),
    [conflitos, grupos, situacoes, soMarcados, marcados, porResponsavel],
  );
  const total = arquivos.reduce((s, a) => s + a.total, 0);
  const opcoes: OpcoesRelatorio = { situacoes, soMarcados, porResponsavel, montagem };
  const marcar = (chave: keyof OpcoesDoRelatorio) => (v: boolean | "indeterminate") =>
    setMontagem((m) => ({ ...m, [chave]: v === true }));

  return (
    <div className="space-y-3 text-xs">
      <fieldset className="space-y-1.5">
        <legend className="mb-1 font-medium">Situações que entram</legend>
        {SITUACOES.map((s) => (
          <label key={s} className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={situacoes.has(s)}
              onCheckedChange={() =>
                setSituacoes((atual) => {
                  const n = new Set(atual);
                  if (n.has(s)) n.delete(s);
                  else n.add(s);
                  return n;
                })
              }
            />
            {ROTULO_SITUACAO_PLURAL[s]}
          </label>
        ))}
      </fieldset>
      <label className="flex cursor-pointer items-center gap-2">
        <Checkbox checked={soMarcados} disabled={marcados.size === 0 && !soMarcados} onCheckedChange={(v) => setSoMarcados(v === true)} />
        Só os marcados na lista ({numero.format(marcados.size)})
      </label>
      <label className="flex cursor-pointer items-start gap-2">
        <Checkbox className="mt-0.5" checked={porResponsavel} onCheckedChange={(v) => setPorResponsavel(v === true)} />
        <span>
          Um arquivo por responsável
          <span className="block text-muted-foreground">
            Cada disciplina recebe só os conflitos dela; os sem responsável vão num arquivo à parte. Vale para o relatório; BCF e
            Excel saem num arquivo só, com a coluna do responsável.
          </span>
        </span>
      </label>

      <fieldset className="space-y-1.5">
        <legend className="mb-1 font-medium">Como montar o relatório</legend>
        <Opcao marcada={montagem.capa} onChange={marcar("capa")} titulo="Capa com resumo e índice">
          Totais por gravidade, pavimento, tipo e responsável.
        </Opcao>
        <Opcao marcada={montagem.agrupar} onChange={marcar("agrupar")} titulo="Agrupar conflitos do mesmo elemento">
          “Pilar bate em 12 cobogós” vira uma ficha só, com a lista (3 ou mais).
        </Opcao>
        <Opcao marcada={montagem.reuniao} onChange={marcar("reuniao")} titulo="Campos para a reunião">
          Ação, responsável, prazo e resolvido em, em branco para preencher.
        </Opcao>
        <Opcao marcada={montagem.link} onChange={marcar("link")} titulo="Link e QR para abrir no SenaHub">
          Abre o 3D já no conflito (com login).
        </Opcao>
      </fieldset>

      <div className="space-y-1">
        <p className="font-medium" id="relatorio-gravidade">
          Gravidade pela penetração
        </p>
        <p className="flex flex-wrap gap-1.5" aria-labelledby="relatorio-gravidade">
          {GRAVIDADES.slice()
            .reverse()
            .map((g) => (
              <span key={g} className={cn("rounded-full px-2 py-0.5 font-medium", COR_GRAVIDADE[g])}>
                {ROTULO_GRAVIDADE[g]} {faixaDaGravidade(g, ajustes)}
              </span>
            ))}
        </p>
      </div>
      {podeGerir && <AjustesForm ajustes={ajustes} onSalvo={onAjustes} />}

      <p className="text-muted-foreground">
        Cada conflito vira uma foto (o resto do modelo translúcido, o elemento A em vermelho e o B em azul) com o pavimento e a
        locação em planta; os grupos do teste viram seções. Os modelos do teste precisam estar ligados.
        {total > 0 &&
          ` Fotos em JPEG: cerca de ${umaCasa.format(Math.max(0.1, (total * KB_POR_CONFLITO) / 1024))} MB para ${numero.format(total)} conflito(s) · leva ${tempo(total * SEGUNDOS_POR_CONFLITO)}.`}
        {total > MUITOS_NO_RELATORIO && " Deixe o SenaHub aberto até o fim."}
      </p>
      {total === 0 && (
        <p className="rounded-md bg-muted px-2 py-1.5 text-muted-foreground">
          {soMarcados && marcados.size === 0
            ? "Nenhum conflito marcado: marque conflitos na aba Resultados ou desmarque “Só os marcados”."
            : "Nenhum conflito nestas situações: escolha outras situações acima."}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          className="gap-1"
          disabled={total === 0 || gerando || ocupado}
          aria-busy={gerando}
          onClick={() => onGerar(opcoes, "html")}
        >
          <FileText className="size-3.5" aria-hidden />
          {gerando
            ? "Gerando…"
            : arquivos.length > 1
              ? `Gerar ${arquivos.length} arquivos (${numero.format(total)} conflitos)`
              : `Gerar relatório (${numero.format(total)})`}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          disabled={total === 0 || gerando || ocupado}
          onClick={() => onGerar(opcoes, "bcf")}
          title={`BCF: ${DICA_BCF}`}
          aria-describedby="relatorio-formatos"
        >
          <Share2 className="size-3.5" aria-hidden /> BCF ({numero.format(total)})
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="gap-1"
          disabled={total === 0 || gerando || ocupado}
          onClick={() => onGerar(opcoes, "xlsx")}
          title={`Excel: ${DICA_EXCEL}`}
          aria-describedby="relatorio-formatos"
        >
          <FileSpreadsheet className="size-3.5" aria-hidden /> Excel ({numero.format(total)})
        </Button>
      </div>
      <p id="relatorio-formatos" className="text-muted-foreground">
        BCF: {DICA_BCF}. Excel: {DICA_EXCEL}.
      </p>
      <p role="status" className="sr-only">
        {gerando ? "Gerando…" : ""}
      </p>
    </div>
  );
}

function Opcao({
  marcada,
  onChange,
  titulo,
  children,
}: {
  marcada: boolean;
  onChange: (v: boolean | "indeterminate") => void;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2">
      <Checkbox className="mt-0.5" checked={marcada} onCheckedChange={onChange} />
      <span>
        {titulo}
        <span className="block text-muted-foreground">{children}</span>
      </span>
    </label>
  );
}

/** Limites da gravidade e logo da faixa — valem para todos os projetos (quem gerencia a coordenação). */
function AjustesForm({ ajustes, onSalvo }: { ajustes: AjustesRelatorio; onSalvo: (a: AjustesRelatorio) => void }) {
  const [leve, setLeve] = useState(String(ajustes.leveAteCm).replace(".", ","));
  const [media, setMedia] = useState(String(ajustes.mediaAteCm).replace(".", ","));
  const [logo, setLogo] = useState<LogoRelatorio>(ajustes.logo);
  const [erro, setErro] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const num = (s: string) => Number(s.replace(",", "."));
  const mudou = num(leve) !== ajustes.leveAteCm || num(media) !== ajustes.mediaAteCm || logo !== ajustes.logo;
  return (
    <CollapsibleSection
      titulo="Ajustes do relatório"
      descricao="Limites da gravidade e logo — valem para todos os projetos."
      resumo={<span className="text-muted-foreground">{ROTULO_LOGO[ajustes.logo]}</span>}
    >
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const a = { leveAteCm: num(leve), mediaAteCm: num(media), logo };
          if (!(a.leveAteCm >= 0.1 && a.mediaAteCm > a.leveAteCm && a.mediaAteCm <= 100)) return void setErro(MOTIVO_LIMITES);
          start(async () => {
            const r = await salvarAjustesRelatorioConflitos(a);
            if (!r.ok) return void setErro(r.fieldErrors?.mediaAteCm?.[0] ?? r.fieldErrors?.leveAteCm?.[0] ?? r.error);
            setErro(null);
            onSalvo(r.data);
            toast.success("Ajustes do relatório salvos.");
          });
        }}
      >
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="ajuste-leve" className="text-xs">
              Leve até (cm)
            </Label>
            <Input
              id="ajuste-leve"
              inputMode="decimal"
              value={leve}
              onChange={(e) => setLeve(e.target.value)}
              aria-invalid={!!erro}
              aria-describedby={erro ? "ajuste-erro" : undefined}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ajuste-media" className="text-xs">
              Média até (cm)
            </Label>
            <Input
              id="ajuste-media"
              inputMode="decimal"
              value={media}
              onChange={(e) => setMedia(e.target.value)}
              aria-invalid={!!erro}
              aria-describedby={erro ? "ajuste-erro" : undefined}
            />
          </div>
        </div>
        <fieldset className="space-y-1">
          <legend className="text-xs font-medium">Logo na faixa</legend>
          <div className="flex flex-wrap gap-3">
            {LOGOS_RELATORIO.map((l) => (
              <label key={l} className="flex cursor-pointer items-center gap-1.5">
                <input type="radio" name="logo-relatorio" value={l} checked={logo === l} onChange={() => setLogo(l)} className="accent-primary" />
                {ROTULO_LOGO[l]}
              </label>
            ))}
          </div>
        </fieldset>
        {erro && (
          <p id="ajuste-erro" role="alert" className="text-xs text-destructive">
            {erro}
          </p>
        )}
        <Button type="submit" size="sm" variant="secondary" disabled={!mudou || pending}>
          Salvar ajustes
        </Button>
      </form>
    </CollapsibleSection>
  );
}
