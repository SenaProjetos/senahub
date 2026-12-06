"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeftRight, Bookmark, ListTree, Play, Save, X } from "lucide-react";
import { toast } from "sonner";
import {
  resumoDaSelecao,
  rotuloDoCriterio,
  type CriterioSelecao,
  type NoArvore,
} from "@/modules/coordenacao/conflitos/arvore-selecao";
import { regraMudou } from "@/modules/coordenacao/conflitos/execucao";
import { salvarRegraTesteConflito } from "@/modules/coordenacao/conflitos/actions";
import type { ConjuntoView, TesteView } from "@/modules/coordenacao/conflitos/queries";
import { ArvoreSelecao } from "@/components/coordenacao/conflitos/arvore-selecao";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const numero = new Intl.NumberFormat("pt-BR");

/**
 * A regra de um teste (aba "Seleção" do Clash Detective): nome, Seleção A × Seleção B na árvore de seleção, tolerância e
 * conferência pela malha. Rascunho local; "Salvar regra" grava (avisando que os resultados de outra regra saem) e
 * "Rodar" usa a regra gravada. Quem só vê lê a regra sem mexer.
 */
export function EditorRegra({
  teste,
  arvore,
  carregandoArvore,
  rotuloDaSerie,
  seriesCarregadas,
  conjuntos,
  selecaoDaArvore,
  podeGerir,
  ocupado,
  onSalvo,
  onRodar,
}: {
  teste: TesteView;
  arvore: readonly NoArvore[];
  carregandoArvore: boolean;
  rotuloDaSerie: (serie: string) => string;
  /** Séries dos modelos carregados agora (o que a árvore mostra). */
  seriesCarregadas: ReadonlySet<string>;
  conjuntos: readonly ConjuntoView[];
  /** A marcação do painel "Árvore de seleção", para usar como A ou B. */
  selecaoDaArvore: readonly CriterioSelecao[];
  podeGerir: boolean;
  /** Rodando o teste: nada se grava. */
  ocupado: boolean;
  onSalvo: (testes: TesteView[]) => void;
  onRodar: () => void;
}) {
  const [nome, setNome] = useState(teste.nome);
  const [selecaoA, setSelecaoA] = useState<CriterioSelecao[]>(teste.selecaoA);
  const [selecaoB, setSelecaoB] = useState<CriterioSelecao[]>(teste.selecaoB);
  const [tolerancia, setTolerancia] = useState(String(teste.toleranciaMm).replace(".", ","));
  const [malha, setMalha] = useState(teste.refinarPorMalha);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const confirm = useConfirm();

  const toleranciaMm = Number(tolerancia.replace(",", "."));
  const regra = { nome: nome.trim(), selecaoA, selecaoB, toleranciaMm, refinarPorMalha: malha };
  const mudouRegra = regraMudou(teste, regra);
  const sujo = mudouRegra || regra.nome !== teste.nome;

  function salvar() {
    if (!Number.isFinite(toleranciaMm) || toleranciaMm < 0 || toleranciaMm > 1000) {
      setErros({ toleranciaMm: "A tolerância vai de 0 a 1.000 mm." });
      return;
    }
    void (async () => {
      if (mudouRegra && teste.contagem.total > 0) {
        const ok = await confirm({
          title: "Salvar a regra nova?",
          description: `Com outra regra é outro teste: os ${numero.format(teste.contagem.total)} conflitos deste teste (e as situações, grupos e comentários deles) serão apagados. Rode o teste de novo depois de salvar.`,
          confirmLabel: "Salvar e apagar os resultados",
          variant: "destructive",
        });
        if (!ok) return;
      }
      start(async () => {
        const r = await salvarRegraTesteConflito({ testeId: teste.id, versao: teste.versao, ...regra });
        if (!r.ok) {
          setErros(Object.fromEntries(Object.entries(r.fieldErrors ?? {}).map(([k, v]) => [k, v[0]])));
          toast.error(r.error);
          return;
        }
        setErros({});
        onSalvo(r.data.testes);
        toast.success(r.data.apagados > 0 ? "Regra salva. Rode o teste para ver os conflitos." : "Regra salva.");
      });
    })();
  }

  const somenteLeitura = !podeGerir || ocupado || pending;

  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="teste-nome" className="text-xs">
          Nome do teste
        </Label>
        <Input
          id="teste-nome"
          value={nome}
          maxLength={120}
          disabled={somenteLeitura}
          onChange={(e) => setNome(e.target.value)}
          aria-invalid={!!erros.nome}
          aria-describedby={erros.nome ? "teste-nome-erro" : undefined}
          className="h-8 text-xs"
        />
        {erros.nome && (
          <p id="teste-nome-erro" className="text-xs text-destructive">
            {erros.nome}
          </p>
        )}
      </div>

      {carregandoArvore && <p className="text-[11px] text-muted-foreground">Lendo os elementos dos modelos carregados…</p>}
      <div className="grid gap-3 @xl:grid-cols-2">
        <LadoSelecao
          titulo="Seleção A"
          criterios={selecaoA}
          onChange={setSelecaoA}
          arvore={arvore}
          rotuloDaSerie={rotuloDaSerie}
          seriesCarregadas={seriesCarregadas}
          conjuntos={conjuntos}
          selecaoDaArvore={selecaoDaArvore}
          somenteLeitura={somenteLeitura}
        />
        <LadoSelecao
          titulo="Seleção B"
          criterios={selecaoB}
          onChange={setSelecaoB}
          arvore={arvore}
          rotuloDaSerie={rotuloDaSerie}
          seriesCarregadas={seriesCarregadas}
          conjuntos={conjuntos}
          selecaoDaArvore={selecaoDaArvore}
          somenteLeitura={somenteLeitura}
        />
      </div>
      {podeGerir && (
        <Button
          size="sm"
          variant="ghost"
          className="h-7 gap-1 px-2 text-xs"
          disabled={somenteLeitura}
          onClick={() => {
            setSelecaoA(selecaoB);
            setSelecaoB(selecaoA);
          }}
        >
          <ArrowLeftRight className="size-3.5" /> Trocar A e B
        </Button>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="teste-tolerancia" className="text-xs">
            Tolerância (mm)
          </Label>
          <Input
            id="teste-tolerancia"
            inputMode="decimal"
            value={tolerancia}
            disabled={somenteLeitura}
            onChange={(e) => setTolerancia(e.target.value)}
            aria-invalid={!!erros.toleranciaMm}
            aria-describedby={erros.toleranciaMm ? "teste-tolerancia-erro" : undefined}
            className="h-8 text-xs"
          />
        </div>
        <label className="flex h-8 cursor-pointer items-center gap-2 text-xs">
          <Checkbox checked={malha} disabled={somenteLeitura} onCheckedChange={(v) => setMalha(v === true)} />
          Conferir pela malha
        </label>
      </div>
      {erros.toleranciaMm && (
        <p id="teste-tolerancia-erro" className="text-xs text-destructive">
          {erros.toleranciaMm}
        </p>
      )}
      <p className="text-[11px] text-muted-foreground">
        Penetração menor que a tolerância não conta. Sem conferir pela malha vale só a caixa de cada elemento — mais rápido,
        com mais falsos conflitos. Ambientes, aberturas e terreno ficam de fora.
      </p>

      {podeGerir && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" className="gap-1" disabled={!sujo || somenteLeitura} onClick={salvar}>
            <Save className="size-3.5" /> Salvar regra
          </Button>
          <Button
            size="sm"
            variant="secondary"
            className="gap-1"
            disabled={sujo || ocupado}
            title={sujo ? "Salve a regra antes de rodar." : undefined}
            onClick={onRodar}
          >
            <Play className="size-3.5" /> Rodar teste
          </Button>
          {sujo && <span className="self-center text-[11px] text-muted-foreground">Regra com mudanças não salvas.</span>}
        </div>
      )}
    </div>
  );
}

function LadoSelecao({
  titulo,
  criterios,
  onChange,
  arvore,
  rotuloDaSerie,
  seriesCarregadas,
  conjuntos,
  selecaoDaArvore,
  somenteLeitura,
}: {
  titulo: string;
  criterios: CriterioSelecao[];
  onChange: (c: CriterioSelecao[]) => void;
  arvore: readonly NoArvore[];
  rotuloDaSerie: (serie: string) => string;
  seriesCarregadas: ReadonlySet<string>;
  conjuntos: readonly ConjuntoView[];
  selecaoDaArvore: readonly CriterioSelecao[];
  somenteLeitura: boolean;
}) {
  // O que a regra cita de arquivo não carregado não aparece na árvore: fica listado aqui, com como tirar.
  const foraDaArvore = useMemo(() => criterios.filter((c) => !seriesCarregadas.has(c.serie)), [criterios, seriesCarregadas]);
  return (
    <section className="min-w-0 space-y-1.5 rounded-md border p-2" aria-label={titulo}>
      <div className="flex items-center gap-1">
        <h3 className="min-w-0 flex-1 truncate text-xs font-semibold">{titulo}</h3>
        {!somenteLeitura && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs" />}>
              <Bookmark className="size-3.5" aria-hidden /> Usar…
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-56">
              <DropdownMenuGroup>
                <DropdownMenuItem disabled={selecaoDaArvore.length === 0} onClick={() => onChange([...selecaoDaArvore])}>
                  <ListTree aria-hidden /> A marcação da Árvore de seleção
                </DropdownMenuItem>
              </DropdownMenuGroup>
              {conjuntos.length > 0 && (
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Conjuntos salvos</DropdownMenuLabel>
                  {conjuntos.map((c) => (
                    <DropdownMenuItem key={c.id} onClick={() => onChange([...c.criterios])}>
                      <Bookmark aria-hidden /> {c.nome}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      <p className="truncate text-[11px] text-muted-foreground" title={resumoDaSelecao(criterios, rotuloDaSerie)}>
        {resumoDaSelecao(criterios, rotuloDaSerie)}
      </p>
      <ArvoreSelecao
        arvore={arvore}
        criterios={criterios}
        onChange={onChange}
        rotulo={titulo}
        somenteLeitura={somenteLeitura}
        className="h-64"
      />
      {foraDaArvore.length > 0 && (
        <div className="space-y-1 rounded bg-muted/50 p-1.5 text-[11px]">
          <p className="text-muted-foreground">De modelos não carregados (ligue em Disciplinas para ver na árvore):</p>
          <ul className="space-y-0.5">
            {foraDaArvore.map((c) => (
              <li key={JSON.stringify(c)} className="flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate">{rotuloDoCriterio(c, rotuloDaSerie)}</span>
                {!somenteLeitura && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-6 shrink-0"
                    aria-label={`Tirar ${rotuloDoCriterio(c, rotuloDaSerie)} da ${titulo}`}
                    onClick={() => onChange(criterios.filter((x) => x !== c))}
                  >
                    <X className="size-3" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
