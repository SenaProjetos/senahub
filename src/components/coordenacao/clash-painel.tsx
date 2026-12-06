"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, ChevronDown, FileText, Search, X } from "lucide-react";
import { toast } from "sonner";
import type { ViewerEngine, ConflitoView } from "@/modules/coordenacao/viewer/engine";
import { criarApontamentoCoordenacao } from "@/modules/coordenacao/actions";
import { formatarMetros } from "@/modules/coordenacao/medicao";
import { montarRelatorioClashHtml, type ItemRelatorioClash } from "@/modules/coordenacao/relatorio-clash";
import {
  agruparConflitos,
  chaveIgnoradaAtual,
  chaveParCategorias,
  conflitosDoRelatorio,
  escopoInicialDoRelatorio,
  filtrarPorTipo,
  nomeDoLado,
  paresDeCategorias,
  rotuloCategoria,
  tiposNosConflitos,
  type ConflitoListavel,
  type EscopoRelatorio,
} from "@/modules/coordenacao/conflitos-lista";
import {
  ACAO_APONTAR_CONFLITO,
  ACAO_FOCAR_CONFLITO,
  ACAO_IGNORAR_COMBINACAO,
  itensDoConflito,
} from "@/modules/coordenacao/acoes-conflito";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { formatarDataHora } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleSection } from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProgressoCentral } from "@/components/coordenacao/progresso-central";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ModeloClash = { uploadId: string; disciplinaId: string | null; label: string };

/** Conflito do engine no formato da lista pura, sem perder o original (câmera, realce). */
type Linha = ConflitoListavel & { chave: string; view: ConflitoView };

/** Grupos desenhados por vez — um modelo real chega a centenas de elementos com conflito. */
const GRUPOS_POR_PAGINA = 100;
/** Acima disto o relatório pede confirmação: cada conflito é uma imagem feita no navegador (minutos). */
const MUITOS_NO_RELATORIO = 150;

const numero = new Intl.NumberFormat("pt-BR");

function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Falha ao ler o snapshot."));
    reader.readAsDataURL(blob);
  });
}

function chaveIgnorados(projetoId: string) {
  return `senahub:coordenacao:clash-ignorados:${projetoId}`;
}

/** Combinações ignoradas ficam no navegador da pessoa (conveniência, não regra do projeto). */
function lerIgnorados(projetoId: string): Set<string> {
  try {
    const bruto = localStorage.getItem(chaveIgnorados(projetoId));
    const lista = bruto ? (JSON.parse(bruto) as unknown) : [];
    // Guardadas antes pela classe crua ("IFCSLAB|IFCWALL"): passam para a chave pelo tipo ("Laje|Parede").
    return new Set(
      Array.isArray(lista) ? lista.filter((x): x is string => typeof x === "string").map(chaveIgnoradaAtual) : [],
    );
  } catch {
    return new Set();
  }
}

function gravarIgnorados(projetoId: string, ignorados: Set<string>) {
  try {
    localStorage.setItem(chaveIgnorados(projetoId), JSON.stringify([...ignorados]));
  } catch {
    /* armazenamento indisponível: vale só nesta sessão */
  }
}

/**
 * Detecção de conflitos (clash) entre 2 disciplinas: escolhe os modelos, roda o
 * núcleo puro (AABB + refino por malha, via engine.detectarConflitos) e lista o
 * resultado AGRUPADO por elemento, com nome e categoria de cada lado. Combinações de
 * categorias inteiras podem ser ignoradas (ex.: laje do ARQ × laje do EST). Cada
 * conflito foca/realça no viewer, vira apontamento ou entra no relatório HTML.
 */
export function ClashPainel({
  engine,
  modelos,
  projetoId,
  projetoCodigo,
  projetoNome,
  podeGerir,
}: {
  engine: ViewerEngine | null;
  modelos: ModeloClash[];
  projetoId: string;
  projetoCodigo: string;
  projetoNome: string;
  podeGerir: boolean;
}) {
  const [modeloAId, setModeloAId] = useState<string | null>(null);
  const [modeloBId, setModeloBId] = useState<string | null>(null);
  const [conflitos, setConflitos] = useState<ConflitoView[]>([]);
  const [detectando, setDetectando] = useState(false);
  const [progresso, setProgresso] = useState<{ feitos: number; total: number } | null>(null);
  const [ativo, setAtivo] = useState<string | null>(null);
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set());
  const [gerandoRelatorio, setGerandoRelatorio] = useState(false);
  /** Progresso no centro da tela: detectar e gerar o relatório levam minutos em modelo grande. */
  const [andamento, setAndamento] = useState<{ tipo: "detectar" | "relatorio"; feitos: number; total: number; inicio: number } | null>(
    null,
  );
  const cancelarRelatorio = useRef(false);
  const gerandoAgora = useRef(false);
  const [escolhendoRelatorio, setEscolhendoRelatorio] = useState(false);
  const [escopoRelatorio, setEscopoRelatorio] = useState<EscopoRelatorio>("um_por_elemento");
  const [toleranciaMm, setToleranciaMm] = useState("1");
  const [refinarPorMalha, setRefinarPorMalha] = useState(true);
  const [ignorados, setIgnorados] = useState<Set<string>>(new Set());
  /** Tipos de elemento escolhidos no filtro ("Janela", "Porta"); vazio = todos. */
  const [tiposFiltro, setTiposFiltro] = useState<Set<string>>(new Set());
  const [abertos, setAbertos] = useState<Set<string>>(new Set());
  const [limiteGrupos, setLimiteGrupos] = useState(GRUPOS_POR_PAGINA);
  const [pending, start] = useTransition();

  useEffect(() => {
    setIgnorados(lerIgnorados(projetoId));
  }, [projetoId]);

  const nomeDe = (uploadId: string) => modelos.find((m) => m.uploadId === uploadId)?.label ?? "—";
  /** O rótulo de cada modelo para o campo fechado (sem isto, o campo mostra o id quando o item some da lista). */
  const rotulosDosModelos = useMemo(() => Object.fromEntries(modelos.map((m) => [m.uploadId, m.label])), [modelos]);

  /** Escolher no lado A o modelo que já está no B (ou o contrário) troca os dois de lado. */
  function escolherModelo(lado: "A" | "B", valor: string | null) {
    const novo = valor || null;
    const outro = lado === "A" ? modeloBId : modeloAId;
    const atual = lado === "A" ? modeloAId : modeloBId;
    const definirEste = lado === "A" ? setModeloAId : setModeloBId;
    const definirOutro = lado === "A" ? setModeloBId : setModeloAId;
    if (novo && novo === outro) definirOutro(atual);
    definirEste(novo);
  }

  const linhas = useMemo<Linha[]>(
    () =>
      conflitos.map((c) => ({
        chave: `${c.localIdA}:${c.localIdB}`,
        view: c,
        a: { modeloId: c.modeloIdA, localId: c.localIdA, categoria: c.categoriaA, nome: c.nomeA },
        b: { modeloId: c.modeloIdB, localId: c.localIdB, categoria: c.categoriaB, nome: c.nomeB },
        profundidade: c.profundidade,
      })),
    [conflitos],
  );
  const pares = useMemo(() => paresDeCategorias(linhas), [linhas]);
  const naoIgnoradas = useMemo(() => linhas.filter((l) => !ignorados.has(chaveParCategorias(l))), [linhas, ignorados]);
  const tipos = useMemo(() => tiposNosConflitos(naoIgnoradas), [naoIgnoradas]);
  const grupos = useMemo(
    () => agruparConflitos(filtrarPorTipo(naoIgnoradas, tiposFiltro), ignorados),
    [naoIgnoradas, tiposFiltro, ignorados],
  );
  const visiveis = useMemo(() => grupos.flatMap((g) => g.conflitos), [grupos]);
  const ocultos = linhas.length - naoIgnoradas.length;
  const foraDoTipo = naoIgnoradas.length - visiveis.length;

  function alternarTipo(tipo: string) {
    setTiposFiltro((atual) => {
      const novo = new Set(atual);
      if (novo.has(tipo)) novo.delete(tipo);
      else novo.add(tipo);
      return novo;
    });
  }

  /** Marca (para o relatório) todos os conflitos que a lista mostra agora — com o filtro de tipo, só os daquele tipo. */
  function marcarVisiveis(marcar: boolean) {
    setSelecionados((atual) => {
      const novo = new Set(atual);
      for (const l of visiveis) {
        if (marcar) novo.add(l.chave);
        else novo.delete(l.chave);
      }
      return novo;
    });
  }

  function ignorarTodas(ignorar: boolean) {
    const novo = ignorar ? new Set(pares.map((p) => p.chave)) : new Set<string>();
    setIgnorados(novo);
    gravarIgnorados(projetoId, novo);
  }
  const qtdMarcadosVisiveis = useMemo(() => visiveis.filter((l) => selecionados.has(l.chave)).length, [visiveis, selecionados]);
  const qtdNoRelatorio = useMemo(
    () => conflitosDoRelatorio(grupos, escopoRelatorio, (l) => selecionados.has(l.chave)).length,
    [grupos, escopoRelatorio, selecionados],
  );

  function alternarIgnorado(chave: string) {
    setIgnorados((atual) => {
      const novo = new Set(atual);
      if (novo.has(chave)) novo.delete(chave);
      else novo.add(chave);
      gravarIgnorados(projetoId, novo);
      return novo;
    });
  }

  async function detectar() {
    if (!engine || !modeloAId || !modeloBId) return;
    const tolerancia = Number(toleranciaMm.replace(",", "."));
    if (!Number.isFinite(tolerancia) || tolerancia < 0 || tolerancia > 1000) {
      toast.error("Informe uma tolerância entre 0 e 1.000 mm.");
      return;
    }
    setDetectando(true);
    setProgresso(null);
    setAndamento({ tipo: "detectar", feitos: 0, total: 0, inicio: performance.now() });
    setAtivo(null);
    setSelecionados(new Set());
    setTiposFiltro(new Set());
    setAbertos(new Set());
    setLimiteGrupos(GRUPOS_POR_PAGINA);
    await engine.limparRealceConflito();
    try {
      const r = await engine.detectarConflitos(modeloAId, modeloBId, {
        tolerancia: tolerancia / 1000,
        refinarPorMalha,
        onProgresso: (feitos, total) => {
          setProgresso({ feitos, total });
          setAndamento((a) => (a ? { ...a, feitos, total } : a));
        },
      });
      setConflitos(r);
      if (r.length === 0) toast.success("Nenhum conflito encontrado entre as disciplinas escolhidas.");
      else if (refinarPorMalha) {
        const semMalha = r.filter((conflito) => conflito.metodo === "aabb").length;
        if (semMalha > 0) {
          toast.warning(
            `${numero.format(semMalha)} conflito(s) não puderam ser conferidos pela malha (elemento muito detalhado, sem ` +
              `triângulos no IFC ou conta inconclusiva). Eles continuam na lista, marcados "só pela caixa" — confira um a um.`,
          );
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao detectar conflitos.");
    } finally {
      setDetectando(false);
      setProgresso(null);
      setAndamento(null);
    }
  }

  async function focar(linha: Linha) {
    if (!engine) return;
    setAtivo(linha.chave);
    await engine.focarConflito(linha.view);
    await engine.realcarConflito(linha.view);
  }

  function alternarSelecionado(chave: string) {
    setSelecionados((s) => {
      const n = new Set(s);
      if (n.has(chave)) n.delete(chave);
      else n.add(chave);
      return n;
    });
  }

  function alternarAberto(chave: string) {
    setAbertos((s) => {
      const n = new Set(s);
      if (n.has(chave)) n.delete(chave);
      else n.add(chave);
      return n;
    });
  }

  function virarApontamento(linha: Linha) {
    if (!engine) return;
    const c = linha.view;
    const modeloA = modelos.find((m) => m.uploadId === c.modeloIdA);
    start(async () => {
      await engine.focarConflito(c);
      await engine.realcarConflito(c);
      const [guidsA, guidsB] = await Promise.all([
        engine.guidsPorLocalIds(c.modeloIdA, [c.localIdA]),
        engine.guidsPorLocalIds(c.modeloIdB, [c.localIdB]),
      ]);
      const camera = engine.capturarCamera();
      const r = await criarApontamentoCoordenacao({
        projetoId,
        disciplinaId: modeloA?.disciplinaId ?? undefined,
        uploadId: c.modeloIdA,
        titulo: `Conflito: ${nomeDoLado(linha.a)} × ${nomeDoLado(linha.b)}`,
        texto:
          `Interferência detectada automaticamente entre ${nomeDe(c.modeloIdA)} e ${nomeDe(c.modeloIdB)} ` +
          `(${rotuloCategoria(c.categoriaA)} × ${rotuloCategoria(c.categoriaB)}, penetração ${formatarMetros(c.profundidade)}).`,
        guids: [...guidsA, ...guidsB],
        camera,
      });
      if (r.ok) toast.success(`Apontamento #${r.data.numero} criado a partir do conflito.`);
      else toast.error(r.error);
    });
  }

  function aoSelecionarAcao(linha: Linha, item: AcaoItemAcao) {
    if (item.id === ACAO_FOCAR_CONFLITO) void focar(linha);
    else if (item.id === ACAO_APONTAR_CONFLITO) virarApontamento(linha);
    else if (item.id === ACAO_IGNORAR_COMBINACAO) alternarIgnorado(chaveParCategorias(linha));
  }

  /** Abre a escolha do que vai no relatório (marcados, um por elemento ou todos). */
  function abrirRelatorio() {
    if (visiveis.length === 0) return;
    setEscopoRelatorio(escopoInicialDoRelatorio(qtdMarcadosVisiveis));
    setEscolhendoRelatorio(true);
  }

  async function gerarRelatorio(escopo: EscopoRelatorio) {
    // Um relatório por vez: o segundo guardaria a câmera da foto como a "de antes".
    if (!engine || gerandoAgora.current) return;
    const alvo = conflitosDoRelatorio(grupos, escopo, (l) => selecionados.has(l.chave));
    if (alvo.length === 0) return;
    gerandoAgora.current = true;
    setEscolhendoRelatorio(false);
    cancelarRelatorio.current = false;
    setGerandoRelatorio(true);
    setAndamento({ tipo: "relatorio", feitos: 0, total: alvo.length, inicio: performance.now() });
    let desfazer: (() => Promise<void>) | null = null;
    try {
      // Um respiro para o diálogo fechar (a animação precisa de quadros que as fotos ocupariam).
      await new Promise((r) => setTimeout(r, 350));
      desfazer = await engine.iniciarFotosDeConflito();
      const itens: ItemRelatorioClash[] = [];
      for (const [indice, linha] of alvo.entries()) {
        if (cancelarRelatorio.current) break;
        setAndamento((a) => (a ? { ...a, feitos: indice } : a));
        const c = linha.view;
        const blob = await engine.fotoDoConflito(c);
        if (!blob) continue;
        const imagemDataUrl = await blobParaDataUrl(blob);
        const planta = await engine.plantaDoConflito(c).catch(() => ({ pavimentos: [] as string[], imagem: null }));
        itens.push({
          numero: indice + 1,
          disciplinaA: nomeDe(c.modeloIdA),
          disciplinaB: nomeDe(c.modeloIdB),
          elementoA: `${nomeDoLado(linha.a)} (${rotuloCategoria(c.categoriaA)})`,
          elementoB: `${nomeDoLado(linha.b)} (${rotuloCategoria(c.categoriaB)})`,
          profundidade: formatarMetros(c.profundidade),
          soPelaCaixa: c.metodo === "aabb",
          pavimento: planta.pavimentos.length > 0 ? planta.pavimentos.join(" / ") : undefined,
          imagemDataUrl,
          plantaDataUrl: planta.imagem ?? undefined,
        });
      }
      if (cancelarRelatorio.current) {
        toast.info("Relatório cancelado.");
        return;
      }
      const html = montarRelatorioClashHtml(itens, {
        projetoCodigo,
        projetoNome,
        geradoEm: formatarDataHora(new Date()),
      });
      // Baixa um arquivo .html (abre em qualquer navegador e imprime em PDF) — sem aba nova esperando o fim.
      baixarHtml(html, nomeDoRelatorio(projetoCodigo));
      toast.success(`Relatório com ${numero.format(itens.length)} conflito(s) baixado.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao gerar o relatório.");
    } finally {
      await desfazer?.().catch(() => undefined);
      gerandoAgora.current = false;
      setAtivo(null);
      setGerandoRelatorio(false);
      setAndamento(null);
    }
  }

  function limpar() {
    setConflitos([]);
    setAtivo(null);
    setSelecionados(new Set());
    setTiposFiltro(new Set());
    void engine?.limparRealceConflito();
  }

  if (modelos.length < 2) return null;

  const textoBotao = !detectando
    ? "Detectar conflitos"
    : progresso && progresso.total > 0
      ? `Conferindo pela malha… ${numero.format(progresso.feitos)} de ${numero.format(progresso.total)}`
      : "Detectando…";

  return (
    <Card>
      {andamento && (
        <ProgressoCentral
          titulo={andamento.tipo === "detectar" ? "Detectando conflitos…" : "Gerando o relatório de conflitos…"}
          feitos={andamento.feitos}
          total={andamento.total}
          inicio={andamento.inicio}
          aviso={
            andamento.tipo === "relatorio"
              ? "Feito aqui no navegador: deixe o SenaHub aberto até o fim (o modelo vai pulando de conflito em conflito); o arquivo é baixado quando terminar."
              : "Feito aqui no navegador: deixe esta aba aberta até o fim."
          }
          onCancelar={andamento.tipo === "relatorio" ? () => (cancelarRelatorio.current = true) : undefined}
        />
      )}
      <Dialog open={escolhendoRelatorio} onOpenChange={setEscolhendoRelatorio}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Relatório de conflitos</DialogTitle>
            <DialogDescription>
              Cada conflito vira uma imagem: o resto do modelo fica translúcido, o elemento de {nomeDe(modeloAId ?? "")} em
              vermelho e o de {nomeDe(modeloBId ?? "")} em azul, com o pavimento e a locação em planta. O arquivo é baixado
              quando terminar.
            </DialogDescription>
          </DialogHeader>
          <fieldset className="space-y-2">
            <legend className="sr-only">O que entra no relatório</legend>
            {(
              [
                {
                  id: "marcados",
                  titulo: `Os marcados na lista (${numero.format(qtdMarcadosVisiveis)})`,
                  ajuda: "Marque a caixa de cada conflito na lista (abra o elemento para ver os conflitos dele).",
                  desabilitado: qtdMarcadosVisiveis === 0,
                },
                {
                  id: "um_por_elemento",
                  titulo: `Um por elemento (${numero.format(grupos.length)})`,
                  ajuda: "O de maior penetração de cada elemento da lista — a laje que bate em 40 vigas vira uma imagem só.",
                  desabilitado: false,
                },
                {
                  id: "todos",
                  titulo: `Todos (${numero.format(visiveis.length)})`,
                  ajuda: "Todos os conflitos que a lista mostra agora (fora as combinações ignoradas e o que o filtro de tipo esconde).",
                  desabilitado: false,
                },
              ] as const
            ).map((o) => (
              <label
                key={o.id}
                className={cn(
                  "flex cursor-pointer gap-2 rounded-md border p-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5",
                  o.desabilitado && "cursor-not-allowed opacity-50",
                )}
              >
                <input
                  type="radio"
                  name="escopo-relatorio"
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  checked={escopoRelatorio === o.id}
                  disabled={o.desabilitado}
                  onChange={() => setEscopoRelatorio(o.id)}
                />
                <span className="min-w-0">
                  <span className="block font-medium">{o.titulo}</span>
                  <span className="block text-xs text-muted-foreground">{o.ajuda}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {qtdNoRelatorio > MUITOS_NO_RELATORIO && (
            <p className="text-xs text-muted-foreground">
              {numero.format(qtdNoRelatorio)} imagens levam alguns minutos, feitas aqui no navegador: deixe o SenaHub aberto
              até o fim (pode usar outra aba).
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEscolhendoRelatorio(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void gerarRelatorio(escopoRelatorio)} disabled={qtdNoRelatorio === 0 || gerandoRelatorio}>
              <FileText className="mr-1.5 size-3.5" />
              Gerar ({numero.format(qtdNoRelatorio)})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-1.5 text-sm">
          <AlertTriangle className="size-4" /> Detecção de conflitos
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2">
          <Select value={modeloAId ?? ""} onValueChange={(v) => escolherModelo("A", v)} items={rotulosDosModelos}>
            <SelectTrigger className="h-8 w-full text-xs">
              <SelectValue placeholder="Disciplina A" />
            </SelectTrigger>
            <SelectContent>
              {modelos.map((m) => (
                <SelectItem key={m.uploadId} value={m.uploadId}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={modeloBId ?? ""} onValueChange={(v) => escolherModelo("B", v)} items={rotulosDosModelos}>
            <SelectTrigger className="h-8 w-full text-xs">
              <SelectValue placeholder="Disciplina B" />
            </SelectTrigger>
            <SelectContent>
              {modelos.map((m) => (
                <SelectItem key={m.uploadId} value={m.uploadId}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-[1fr_auto] items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="clash-tolerancia" className="text-xs">Tolerância (mm)</Label>
            <Input
              id="clash-tolerancia"
              type="number"
              min={0}
              max={1000}
              step={0.5}
              value={toleranciaMm}
              onChange={(evento) => setToleranciaMm(evento.target.value)}
              className="h-8 text-xs"
            />
          </div>
          <label className="flex h-8 cursor-pointer items-center gap-2 text-xs">
            <Checkbox
              checked={refinarPorMalha}
              onCheckedChange={(valor) => setRefinarPorMalha(valor === true)}
            />
            Conferir pela malha
          </label>
        </div>
        <p className="text-[11px] text-muted-foreground">
          Sem conferir pela malha, vale só a caixa de cada elemento — mais rápido, mas com muitos
          falsos conflitos. Ambientes, aberturas e terreno ficam de fora.
        </p>
        <Button
          size="sm"
          className="w-full"
          disabled={!modeloAId || !modeloBId || modeloAId === modeloBId || detectando}
          onClick={detectar}
        >
          <Search className="mr-1.5 size-3.5" />
          {textoBotao}
        </Button>

        {conflitos.length > 0 && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs">
                  {numero.format(visiveis.length)} conflito(s) em {numero.format(grupos.length)} elemento(s)
                </p>
                {ocultos > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    {numero.format(ocultos)} oculto(s) por combinação ignorada
                  </p>
                )}
                {foraDoTipo > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    {numero.format(foraDoTipo)} fora do filtro de tipo
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="outline" onClick={abrirRelatorio} disabled={gerandoRelatorio || visiveis.length === 0}>
                  <FileText className="mr-1.5 size-3.5" />
                  {gerandoRelatorio ? "Gerando…" : "Relatório…"}
                </Button>
                <Button size="sm" variant="ghost" onClick={limpar} title="Limpar resultado" aria-label="Limpar resultado">
                  <X className="size-3.5" />
                </Button>
              </div>
            </div>

            <CollapsibleSection
              titulo={`Combinações (${pares.length})`}
              resumo={ignorados.size > 0 ? `${pares.filter((p) => ignorados.has(p.chave)).length} ignorada(s)` : undefined}
            >
              <div className="mb-2 flex gap-1">
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => ignorarTodas(false)}>
                  Todas
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => ignorarTodas(true)}>
                  Nenhuma
                </Button>
              </div>
              <div className="space-y-1">
                {pares.map((par) => (
                  <label key={par.chave} className="flex cursor-pointer items-center gap-2 text-xs">
                    <Checkbox
                      checked={!ignorados.has(par.chave)}
                      onCheckedChange={() => alternarIgnorado(par.chave)}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {rotuloCategoria(par.categoriaA)} × {rotuloCategoria(par.categoriaB)}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{numero.format(par.total)}</span>
                  </label>
                ))}
              </div>
            </CollapsibleSection>

            <CollapsibleSection
              titulo="Tipo de elemento"
              resumo={tiposFiltro.size > 0 ? [...tiposFiltro].join(", ") : undefined}
            >
              <p className="mb-2 text-[11px] text-muted-foreground">
                Mostra só os conflitos que envolvem o tipo escolhido, de qualquer disciplina (ex.: todas as janelas).
              </p>
              <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar conflitos por tipo de elemento">
                {tipos.map((t) => (
                  <Button
                    key={t.tipo}
                    size="sm"
                    variant={tiposFiltro.has(t.tipo) ? "default" : "outline"}
                    className="h-7 gap-1 px-2 text-xs"
                    aria-pressed={tiposFiltro.has(t.tipo)}
                    onClick={() => alternarTipo(t.tipo)}
                  >
                    {t.tipo}
                    <span className="tabular-nums opacity-70">{numero.format(t.total)}</span>
                  </Button>
                ))}
              </div>
              {tiposFiltro.size > 0 && (
                <Button size="sm" variant="ghost" className="mt-1 h-7 px-2 text-xs" onClick={() => setTiposFiltro(new Set())}>
                  Limpar filtro
                </Button>
              )}
            </CollapsibleSection>

            <div className="flex flex-wrap items-center gap-1">
              <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => marcarVisiveis(true)}>
                Marcar os {numero.format(visiveis.length)} da lista
              </Button>
              {qtdMarcadosVisiveis > 0 && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => marcarVisiveis(false)}>
                  Desmarcar ({numero.format(qtdMarcadosVisiveis)})
                </Button>
              )}
            </div>

            {/* Rolagem nativa: a área de rolagem do base-ui não rola com altura só máxima (a lista passava do fim). */}
            <div
              className="max-h-[40vh] overflow-y-auto overscroll-contain rounded focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              tabIndex={0}
              role="region"
              aria-label="Conflitos encontrados"
            >
              <div className="relative space-y-1 pr-1">
                {grupos.slice(0, limiteGrupos).map((grupo) => {
                  const chaveGrupo = `${grupo.elemento.modeloId}:${grupo.elemento.localId}`;
                  const aberto = abertos.has(chaveGrupo);
                  return (
                    <div key={chaveGrupo} className="rounded border">
                      <button
                        type="button"
                        onClick={() => alternarAberto(chaveGrupo)}
                        className="flex w-full items-center gap-1.5 px-2 py-1.5 text-left text-xs hover:bg-muted/50"
                        aria-expanded={aberto}
                      >
                        <ChevronDown className={cn("size-3.5 shrink-0 transition-transform", !aberto && "-rotate-90")} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{nomeDoLado(grupo.elemento)}</span>
                          <span className="block truncate text-muted-foreground">
                            {rotuloCategoria(grupo.elemento.categoria)} · até {formatarMetros(grupo.maiorProfundidade)}
                          </span>
                        </span>
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          {grupo.conflitos.length}
                        </Badge>
                      </button>
                      {aberto && (
                        <div className="space-y-1 border-t p-1">
                          {grupo.conflitos.map((linha) => (
                            <LinhaConflito
                              key={linha.chave}
                              linha={linha}
                              ativo={ativo === linha.chave}
                              selecionado={selecionados.has(linha.chave)}
                              podeApontar={podeGerir}
                              apontando={pending}
                              onSelecionar={() => alternarSelecionado(linha.chave)}
                              onFocar={() => void focar(linha)}
                              onAcao={(item) => aoSelecionarAcao(linha, item)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {grupos.length > limiteGrupos && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full"
                    onClick={() => setLimiteGrupos((n) => n + GRUPOS_POR_PAGINA)}
                  >
                    Mostrar mais {numero.format(Math.min(GRUPOS_POR_PAGINA, grupos.length - limiteGrupos))} elemento(s)
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** "conflitos-260043-2026-12-05-1430.html" */
function nomeDoRelatorio(projetoCodigo: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const carimbo = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  return `conflitos-${projetoCodigo.replace(/[^\w.-]+/g, "_")}-${carimbo}.html`;
}

function baixarHtml(html: string, nome: string): void {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // O navegador já leu o blob quando o clique volta; um respiro antes de soltar.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Uma linha de conflito dentro do grupo — fora do pai para não remontar e fechar o menu. */
function LinhaConflito({
  linha,
  ativo,
  selecionado,
  podeApontar,
  apontando,
  onSelecionar,
  onFocar,
  onAcao,
}: {
  linha: Linha;
  ativo: boolean;
  selecionado: boolean;
  podeApontar: boolean;
  apontando: boolean;
  onSelecionar: () => void;
  onFocar: () => void;
  onAcao: (item: AcaoItemAcao) => void;
}) {
  const itens = itensDoConflito(linha.view, { podeApontar, apontando });
  const nomeB = nomeDoLado(linha.b);
  return (
    <LinhaComMenu
      itens={itens}
      onSelect={onAcao}
      render={
        <div
          className={cn(
            "flex items-center gap-2 rounded px-1.5 py-1 text-xs data-[popup-open]:bg-muted/50",
            ativo && "bg-destructive/5 ring-1 ring-destructive",
          )}
        />
      }
    >
      <Checkbox checked={selecionado} onCheckedChange={onSelecionar} aria-label={`Selecionar conflito com ${nomeB}`} />
      <button type="button" className="min-w-0 flex-1 text-left" onClick={onFocar}>
        <span className="block truncate">{nomeB}</span>
        <span className="block truncate text-muted-foreground">
          {rotuloCategoria(linha.b.categoria)} · penetração {formatarMetros(linha.profundidade)}
          {linha.view.metodo === "aabb" ? " · só pela caixa" : ""}
        </span>
      </button>
      <BotaoAcoes itens={itens} onSelect={onAcao} rotulo={`Ações do conflito com ${nomeB}`} className="size-7 shrink-0" />
    </LinhaComMenu>
  );
}
