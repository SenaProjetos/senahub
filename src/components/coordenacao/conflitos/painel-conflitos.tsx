"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { zipSync } from "fflate";
import { MapPin, Play, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import type { ConflitoView, FormatoImagem, ViewerEngine } from "@/modules/coordenacao/viewer/engine";
import { criarApontamentoCoordenacao } from "@/modules/coordenacao/actions";
import {
  atribuirConflitos,
  comentarConflito,
  criarGrupoConflitos,
  criarTesteConflito,
  editarGrupoConflitos,
  excluirGrupoConflitos,
  excluirTesteConflito,
  moverConflitosParaGrupo,
  mudarSituacaoConflitos,
  registrarExecucaoTeste,
} from "@/modules/coordenacao/conflitos/actions";
import {
  montarArvore,
  resolverSelecao,
  resumoDaSelecao,
  seriesDaSelecao,
  type CriterioSelecao,
} from "@/modules/coordenacao/conflitos/arvore-selecao";
import {
  estadoDoTeste,
  faltaParaRodar,
  juntarAchados,
  montarEnvio,
  MOTIVO_FORA_DO_PROJETO,
  MOTIVO_SEM_SELECAO,
  motivoLadoVazio,
  paresDeModelos,
  type AchadoDaTela,
} from "@/modules/coordenacao/conflitos/execucao";
import { corParaNumero, type PreferenciasExibicao } from "@/modules/coordenacao/conflitos/exibicao";
import { arquivosDoRelatorio } from "@/modules/coordenacao/conflitos/resultados";
import {
  ACAO_APONTAR,
  ACAO_COMENTAR,
  ACAO_EXCLUIR_GRUPO,
  ACAO_EXCLUIR_TESTE,
  ACAO_FOCAR,
  ACAO_NOVO_GRUPO,
  ACAO_RENOMEAR_GRUPO,
  ACAO_RODAR_TESTE,
  ACAO_SELECIONAR_GRUPO,
  ACAO_TIRAR_DO_GRUPO,
  itensDoTeste,
  PREFIXO_GRUPO,
  PREFIXO_RESPONSAVEL,
  PREFIXO_SITUACAO,
  RESPONSAVEL_NENHUM,
} from "@/modules/coordenacao/conflitos/acoes";
import { MAXIMO_CONFLITOS_POR_EXECUCAO } from "@/modules/coordenacao/conflitos/constantes";
import { emAberto, ROTULO_SITUACAO, ROTULO_SITUACAO_PLURAL, SITUACOES, type Situacao } from "@/modules/coordenacao/conflitos/situacao";
import { ARQUIVO_LOGO, ROTULO_LOGO, type AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import { arquivosBcfDosConflitos, type TopicoDoConflito } from "@/modules/coordenacao/conflitos/relatorio/bcf";
import { montarRelatorioHtml } from "@/modules/coordenacao/conflitos/relatorio/html";
import { arquivosDaPlanilha } from "@/modules/coordenacao/conflitos/relatorio/planilha";
import type { ConflitoDoRelatorio, MetaRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import type { ConflitoTesteView, ConjuntoView, GrupoConflitoView, TesteView } from "@/modules/coordenacao/conflitos/queries";
import { rotuloCategoria } from "@/modules/coordenacao/conflitos-lista";
import { formatarMetros } from "@/modules/coordenacao/medicao";
import type { EstadoTestes } from "@/components/coordenacao/conflitos/use-testes-conflito";
import { modeloDaArvore, useModelosDaArvore } from "@/components/coordenacao/conflitos/use-modelos-arvore";
import { EditorRegra } from "@/components/coordenacao/conflitos/editor-regra";
import { ItensDoConflito, ResultadosTeste } from "@/components/coordenacao/conflitos/resultados-teste";
import { RelatorioTeste, type Formato, type OpcoesRelatorio } from "@/components/coordenacao/conflitos/relatorio-teste";
import { EstadoTesteBadge, PONTO_SITUACAO } from "@/components/coordenacao/conflitos/situacao-badge";
import { baixarBytes, baixarHtml, blobParaDataUrl, nomeDoRelatorio } from "@/components/coordenacao/conflitos/baixar";
import { ProgressoCentral } from "@/components/coordenacao/progresso-central";
import type { AcaoItemAcao } from "@/components/ui/acoes";
import { BotaoAcoes } from "@/components/ui/acoes-menu";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LinhaComMenu } from "@/components/ui/linha-com-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSelecao } from "@/components/ui/use-selecao";
import { cn, formatarDataHora } from "@/lib/utils";

const numero = new Intl.NumberFormat("pt-BR");
/** Foto do relatório e do BCF: JPEG de até 1400 px (≈ 35 KB; o PNG da tela passava de 600 KB). */
const FORMATO_FOTO: FormatoImagem = { tipo: "image/jpeg", qualidade: 0.8, larguraMax: 1400 };
const FORMATO_PLANTA: FormatoImagem = { tipo: "image/jpeg", qualidade: 0.85 };
const TIPO_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Erro com frase para a pessoa; qualquer outro (do 3D, da rede) vira uma mensagem fixa. */
class ErroDoTeste extends Error {}

/** Um arquivo do projeto, na revisão vigente (carregado ou não). */
export type ModeloDoProjeto = { uploadId: string; serie: string; disciplinaId: string | null; rotulo: string };

type Andamento = {
  titulo: string;
  feitos: number;
  total: number;
  inicio: number;
  aviso: string;
  cancelavel: boolean;
  /** Gerando o relatório ou o BCF (e não rodando o teste). */
  exportando?: boolean;
};

function paraMotor(e: PreferenciasExibicao) {
  return { isolamento: e.isolamento, corA: corParaNumero(e.corA), corB: corParaNumero(e.corB) };
}

/**
 * Painel "Conflitos" no jeito do Clash Detective do Navisworks: testes salvos no projeto (lista com as contagens), e para
 * o teste escolhido as abas Regra (Seleção A × B), Resultados (tabela com situação, grupos, responsável) e Relatório. A
 * detecção roda aqui no navegador, nos modelos carregados; o servidor só grava e junta com a execução anterior.
 * Spec: docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md.
 */
export function PainelConflitos({
  engine,
  estado,
  projetoId,
  projetoCodigo,
  projetoNome,
  podeGerir,
  modelos,
  carregados,
  carregarModelos,
  selecaoDaArvore,
  conjuntos,
  responsaveis,
  ajustes,
  onAjustes,
  autorNome,
  conflitoInicial,
  onConflitoInicialAplicado,
}: {
  engine: ViewerEngine | null;
  estado: EstadoTestes;
  projetoId: string;
  projetoCodigo: string;
  projetoNome: string;
  podeGerir: boolean;
  modelos: ModeloDoProjeto[];
  carregados: ReadonlySet<string>;
  /** Liga os modelos em Disciplinas (para rodar um teste com modelo desligado). */
  carregarModelos: (uploadIds: string[]) => Promise<void>;
  selecaoDaArvore: CriterioSelecao[];
  conjuntos: ConjuntoView[];
  responsaveis: { id: string; nome: string }[];
  /** Limites da gravidade e logo do relatório (todos os projetos). */
  ajustes: AjustesRelatorio;
  onAjustes: (a: AjustesRelatorio) => void;
  autorNome: string;
  /** Link do relatório: o conflito a abrir quando o teste e o 3D ficam prontos. */
  conflitoInicial: { testeId: string; numero: number } | null;
  onConflitoInicialAplicado: () => void;
}) {
  const { testes, teste, conflitos, grupos, exibicao } = estado;
  const [aba, setAba] = useState<"regra" | "resultados" | "relatorio">(
    teste && teste.contagem.total === 0 && !teste.ultimaExecucaoEm ? "regra" : "resultados",
  );
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const cancelar = useRef(false);
  const [ativoId, setAtivoId] = useState<string | null>(null);
  const viewAtiva = useRef<ConflitoView | null>(null);
  const selecao = useSelecao();
  const [pending, start] = useTransition();
  const confirm = useConfirm();
  const [novoTeste, setNovoTeste] = useState(false);
  const [grupoDialog, setGrupoDialog] = useState<{ ids: string[]; grupo: GrupoConflitoView | null } | null>(null);

  const vigentes = useMemo(() => new Map(modelos.map((m) => [m.serie, m.uploadId] as const)), [modelos]);
  const rotuloDaSerie = useCallback(
    (serie: string) => modelos.find((m) => m.serie === serie)?.rotulo ?? "Arquivo que saiu do projeto",
    [modelos],
  );
  const rotuloDoUpload = useCallback(
    (uploadId: string) => modelos.find((m) => m.uploadId === uploadId)?.rotulo ?? "Revisão anterior do arquivo",
    [modelos],
  );
  const paraArvore = useMemo(
    () => modelos.filter((m) => carregados.has(m.uploadId)).map((m) => ({ uploadId: m.uploadId, serie: m.serie, rotulo: m.rotulo })),
    [modelos, carregados],
  );
  const { modelos: daArvore, carregando: lendoArvore } = useModelosDaArvore(engine, paraArvore);
  const arvore = useMemo(() => montarArvore(daArvore), [daArvore]);
  const seriesCarregadas = useMemo(() => new Set(paraArvore.map((m) => m.serie)), [paraArvore]);
  const ocupado = andamento !== null || pending;

  // Trocou de teste: nada marcado, nada em destaque.
  const testeId = teste?.id ?? null;
  useEffect(() => {
    selecao.limpar();
    setAtivoId(null);
    viewAtiva.current = null;
    void engine?.limparRealceConflito();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testeId]);

  // Fechou o painel: o modelo volta ao normal.
  useEffect(() => {
    return () => {
      void engine?.limparRealceConflito();
    };
  }, [engine]);

  // Mudou a exibição: o conflito em destaque é redesenhado com ela.
  useEffect(() => {
    const v = viewAtiva.current;
    if (v && engine) void engine.realcarConflito(v, paraMotor(exibicao));
  }, [exibicao, engine]);

  async function focar(c: ConflitoTesteView) {
    setAtivoId(c.id);
    if (!engine) return;
    const view = await engine.conflitoDosGuids(c);
    if (!view) {
      viewAtiva.current = null;
      await engine.limparRealceConflito();
      toast.info("Ligue em Disciplinas os modelos deste conflito para vê-lo no 3D.");
      return;
    }
    viewAtiva.current = view;
    if (exibicao.cameraAcompanha) await engine.focarConflito(view);
    await engine.realcarConflito(view, paraMotor(exibicao));
  }

  // ── Rodar ────────────────────────────────────────────────────
  async function rodar(t: TesteView) {
    if (!engine || ocupado) return;
    const falta = faltaParaRodar(t.selecaoA, t.selecaoB, vigentes, carregados);
    if (falta?.tipo === "sem_selecao") return void toast.error(MOTIVO_SEM_SELECAO);
    if (falta?.tipo === "fora_do_projeto") return void toast.error(MOTIVO_FORA_DO_PROJETO);
    cancelar.current = false;
    setAndamento({
      titulo: `Rodando "${t.nome}"…`,
      feitos: 0,
      total: 0,
      inicio: performance.now(),
      aviso: "Feito aqui no navegador: deixe esta aba aberta até o fim.",
      cancelavel: true,
    });
    try {
      if (falta?.tipo === "descarregados") await carregarModelos(falta.uploadIds);
      const series = seriesDaSelecao(t.selecaoA, t.selecaoB);
      const doTeste = series.map((serie) => ({ serie, uploadId: vigentes.get(serie)! }));
      const lidos = [];
      for (const m of doTeste) {
        if (!engine.modelosCarregados.includes(m.uploadId)) throw new ErroDoTeste("Não foi possível abrir um dos modelos do teste.");
        lidos.push(await modeloDaArvore(engine, { ...m, rotulo: rotuloDaSerie(m.serie) }));
      }
      const pavimentoDe = new Map(lidos.map((m) => [m.uploadId, new Map(m.elementos.map((e) => [e.localId, e.pavimento]))]));
      const ladoA = resolverSelecao(t.selecaoA, lidos);
      const ladoB = resolverSelecao(t.selecaoB, lidos);
      const vazio = motivoLadoVazio(ladoA, ladoB);
      if (vazio) {
        toast.error(vazio);
        return;
      }
      const pares = paresDeModelos(ladoA, ladoB);
      const listas: AchadoDaTela[][] = [];
      for (const [i, par] of pares.entries()) {
        if (cancelar.current) break;
        setAndamento((a) => (a ? { ...a, titulo: `Rodando "${t.nome}" — par ${i + 1} de ${pares.length}…` } : a));
        const achados = await engine.detectarConflitos(par.uploadIdA, par.uploadIdB, {
          tolerancia: t.toleranciaMm / 1000,
          refinarPorMalha: t.refinarPorMalha,
          localIdsA: par.localIdsA,
          localIdsB: par.localIdsB,
          onProgresso: (feitos, total) => setAndamento((a) => (a ? { ...a, feitos, total } : a)),
        });
        const guidsA = await engine.mapaDeGuids(par.uploadIdA, [...new Set(achados.map((c) => c.localIdA))]);
        const guidsB = await engine.mapaDeGuids(par.uploadIdB, [...new Set(achados.map((c) => c.localIdB))]);
        listas.push(
          achados.flatMap((c) => {
            const guidA = guidsA.get(c.localIdA);
            const guidB = guidsB.get(c.localIdB);
            if (!guidA || !guidB) return [];
            return [
              {
                guidA,
                guidB,
                uploadIdA: par.uploadIdA,
                uploadIdB: par.uploadIdB,
                nomeA: c.nomeA,
                nomeB: c.nomeB,
                classeA: c.categoriaA,
                classeB: c.categoriaB,
                pavimento:
                  pavimentoDe.get(par.uploadIdA)?.get(c.localIdA) ?? pavimentoDe.get(par.uploadIdB)?.get(c.localIdB) ?? null,
                profundidade: c.profundidade,
                soPelaCaixa: c.metodo === "aabb",
              },
            ];
          }),
        );
      }
      if (cancelar.current) {
        toast.info("Teste interrompido: nada foi gravado.");
        return;
      }
      const achados = juntarAchados(listas);
      if (achados.length > MAXIMO_CONFLITOS_POR_EXECUCAO) {
        toast.error(
          `${numero.format(achados.length)} conflitos: a regra está ampla demais. Divida o teste (por pavimento ou por tipo) — nada foi gravado.`,
        );
        return;
      }
      setAndamento((a) => (a ? { ...a, titulo: "Gravando o resultado…", cancelavel: false } : a));
      const r = await registrarExecucaoTeste({ testeId: t.id, versao: t.versao, ...montarEnvio(achados, doTeste) });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      estado.aplicar(r.data, t.id);
      selecao.limpar();
      setAba("resultados");
      const { novos, ativos, resolvidos, total } = r.data.resumo;
      toast.success(
        total === 0 && resolvidos === 0
          ? "Nenhum conflito encontrado."
          : `${numero.format(total)} conflito(s): ${numero.format(novos)} novo(s), ${numero.format(ativos)} ativo(s)` +
              (resolvidos > 0 ? `, ${numero.format(resolvidos)} resolvido(s) desde a última vez.` : "."),
      );
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof ErroDoTeste ? err.message : "Não foi possível rodar o teste. Confira os modelos ligados e tente de novo.",
      );
    } finally {
      setAndamento(null);
    }
  }

  // ── Ações nos conflitos ─────────────────────────────────────
  function aplicarResultado(r: { ok: true; data: Parameters<EstadoTestes["aplicar"]>[0] } | { ok: false; error: string }) {
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    if (teste) estado.aplicar(r.data, teste.id);
    return true;
  }

  function onAcao(item: AcaoItemAcao, ids: string[]) {
    if (ids.length === 0 || !teste) return;
    const primeiro = conflitos.find((c) => c.id === ids[0]);
    if (item.id === ACAO_FOCAR && primeiro) return void focar(primeiro);
    if (item.id === ACAO_APONTAR && primeiro) return virarApontamento(primeiro);
    if (item.id === ACAO_COMENTAR && primeiro) return void focar(primeiro);
    if (item.id === ACAO_NOVO_GRUPO) return setGrupoDialog({ ids, grupo: null });
    if (item.id.startsWith(PREFIXO_SITUACAO)) {
      const situacao = item.id.slice(PREFIXO_SITUACAO.length) as Situacao;
      start(async () => {
        if (aplicarResultado(await mudarSituacaoConflitos({ ids, situacao: situacao as "revisado" | "aprovado" | "resolvido" }))) {
          toast.success(`${numero.format(ids.length)} conflito(s) como ${ROTULO_SITUACAO[situacao]}.`);
          selecao.limpar();
        }
      });
      return;
    }
    if (item.id.startsWith(PREFIXO_GRUPO) || item.id === ACAO_TIRAR_DO_GRUPO) {
      const grupoId = item.id === ACAO_TIRAR_DO_GRUPO ? null : item.id.slice(PREFIXO_GRUPO.length);
      start(async () => {
        if (aplicarResultado(await moverConflitosParaGrupo({ ids, grupoId }))) selecao.limpar();
      });
      return;
    }
    if (item.id.startsWith(PREFIXO_RESPONSAVEL)) {
      const disciplinaId = item.id === RESPONSAVEL_NENHUM ? null : item.id.slice(PREFIXO_RESPONSAVEL.length);
      start(async () => {
        if (aplicarResultado(await atribuirConflitos({ ids, disciplinaId }))) selecao.limpar();
      });
    }
  }

  async function onAcaoGrupo(item: AcaoItemAcao, grupo: GrupoConflitoView, ids: string[]) {
    if (item.id === ACAO_SELECIONAR_GRUPO) return selecao.definir(ids);
    if (item.id === ACAO_RENOMEAR_GRUPO) return setGrupoDialog({ ids: [], grupo });
    if (item.id === ACAO_EXCLUIR_GRUPO) {
      const ok = await confirm({
        title: `Excluir o grupo "${grupo.nome}"?`,
        description: "Os conflitos do grupo continuam no teste, soltos.",
        confirmLabel: "Excluir grupo",
        variant: "destructive",
      });
      if (!ok) return;
      start(async () => {
        const r = await excluirGrupoConflitos({ grupoId: grupo.id });
        if (r.ok) await estado.recarregar();
        else toast.error(r.error);
      });
    }
  }

  function virarApontamento(c: ConflitoTesteView) {
    if (!engine) return;
    start(async () => {
      await focar(c);
      const view = viewAtiva.current;
      if (!view) return;
      const disciplinaId = modelos.find((m) => m.uploadId === view.modeloIdA)?.disciplinaId ?? undefined;
      const r = await criarApontamentoCoordenacao({
        projetoId,
        disciplinaId,
        uploadId: view.modeloIdA,
        titulo: `Conflito ${teste?.nome ?? ""} #${c.numero}: ${c.nomeA ?? rotuloCategoria(c.classeA)} × ${c.nomeB ?? rotuloCategoria(c.classeB)}`.slice(0, 200),
        texto:
          `Conflito do teste "${teste?.nome ?? ""}" entre ${rotuloDoUpload(c.uploadIdA)} e ${rotuloDoUpload(c.uploadIdB)} ` +
          `(${rotuloCategoria(c.classeA)} × ${rotuloCategoria(c.classeB)}, penetração ${formatarMetros(c.profundidade)}).` +
          (c.comentario ? `\n\n${c.comentario}` : ""),
        guids: [c.guidA, c.guidB],
        camera: engine.capturarCamera(),
      });
      if (r.ok) toast.success(`Apontamento #${r.data.numero} criado a partir do conflito #${c.numero}.`);
      else toast.error(r.error);
    });
  }

  // ── Relatório, BCF e Excel ──────────────────────────────────
  /** O conflito no formato do relatório (sem fotos), com os rótulos da tela e o link que abre ele aqui. */
  function paraRelatorio(c: ConflitoTesteView, secao: string | null, nomeResp: Map<string, string>, comLink: boolean): ConflitoDoRelatorio {
    return {
      id: c.id,
      numero: c.numero,
      guidA: c.guidA,
      guidB: c.guidB,
      nomeA: c.nomeA,
      nomeB: c.nomeB,
      classeA: c.classeA,
      classeB: c.classeB,
      arquivoA: rotuloDoUpload(c.uploadIdA),
      arquivoB: rotuloDoUpload(c.uploadIdB),
      profundidade: c.profundidade,
      soPelaCaixa: c.soPelaCaixa,
      situacao: c.situacao,
      responsavel: c.disciplinaId ? (nomeResp.get(c.disciplinaId) ?? "Responsável") : null,
      secao,
      comentario: c.comentario,
      pavimento: c.pavimento,
      link:
        comLink && teste
          ? `${window.location.origin}/projetos/${encodeURIComponent(projetoId)}/coordenacao?teste=${encodeURIComponent(teste.id)}&conflito=${c.numero}`
          : null,
      foto: null,
      planta: null,
      encontradoEm: c.encontradoEm,
    };
  }

  async function logoDoRelatorio(): Promise<MetaRelatorio["logo"]> {
    try {
      const r = await fetch(ARQUIVO_LOGO[ajustes.logo]);
      if (!r.ok) return null;
      return { dataUrl: await blobParaDataUrl(await r.blob()), alt: ROTULO_LOGO[ajustes.logo] };
    } catch {
      return null; // sem o logo, a faixa escreve o nome
    }
  }

  async function exportar(o: OpcoesRelatorio, formato: Formato) {
    if (!teste || ocupado || (formato !== "xlsx" && !engine)) return;
    const arquivos = arquivosDoRelatorio(conflitos, grupos, {
      situacoes: o.situacoes,
      marcados: o.soMarcados ? selecao.ids : undefined,
      porResponsavel: formato === "html" && o.porResponsavel,
    });
    const total = arquivos.reduce((s, a) => s + a.total, 0);
    if (total === 0) return;
    const nomeResp = new Map(responsaveis.map((r) => [r.id, r.nome]));
    const comSecoes = grupos.length > 0;
    const meta = (responsavel: string | null, logo: MetaRelatorio["logo"]): MetaRelatorio => ({
      projetoCodigo,
      projetoNome,
      geradoEm: formatarDataHora(new Date()),
      autor: autorNome,
      teste: teste.nome,
      selecaoA: resumoDaSelecao(teste.selecaoA, rotuloDaSerie),
      selecaoB: resumoDaSelecao(teste.selecaoB, rotuloDaSerie),
      regra: `tolerância ${numero.format(teste.toleranciaMm)} mm, ${teste.refinarPorMalha ? "conferido pela malha" : "só pelas caixas"}`,
      ultimaExecucao: teste.ultimaExecucaoEm
        ? `${formatarDataHora(teste.ultimaExecucaoEm)} · ${numero.format(teste.contagem.total)} conflitos no teste`
        : null,
      situacoes: SITUACOES.filter((s) => o.situacoes.has(s))
        .map((s) => ROTULO_SITUACAO_PLURAL[s])
        .join(", "),
      soMarcados: o.soMarcados,
      responsavel,
      ajustes,
      logo,
      opcoes: o.montagem,
    });

    if (formato === "xlsx") {
      try {
        const lista = arquivos.flatMap((a) =>
          a.secoes.flatMap((s) => s.conflitos.map((c) => paraRelatorio(c, comSecoes ? (s.grupo?.nome ?? "Sem grupo") : null, nomeResp, true))),
        );
        const zip = zipSync(arquivosDaPlanilha(lista, meta(null, null)));
        baixarBytes(zip, nomeDoRelatorio(projetoCodigo, teste.nome, undefined, "xlsx"), TIPO_XLSX);
        toast.success("Excel baixado.");
      } catch (err) {
        console.error(err);
        toast.error("Não foi possível gerar o Excel. Tente de novo.");
      }
      return;
    }

    cancelar.current = false;
    setAndamento({
      titulo: formato === "bcf" ? "Gerando o BCF dos conflitos…" : "Gerando o relatório de conflitos…",
      feitos: 0,
      total,
      inicio: performance.now(),
      aviso:
        "Feito aqui no navegador: deixe o SenaHub aberto até o fim (o modelo vai pulando de conflito em conflito); cada arquivo é baixado quando fica pronto.",
      cancelavel: true,
      exportando: true,
    });
    let desfazer: (() => Promise<void>) | null = null;
    let feitos = 0;
    let semModelo = 0;
    let semFoto = 0;
    let baixados = 0;
    try {
      const logo = formato === "html" ? await logoDoRelatorio() : null;
      await new Promise((r) => setTimeout(r, 350));
      desfazer = await engine!.iniciarFotosDeConflito();
      for (const arquivo of arquivos) {
        const itens: ConflitoDoRelatorio[] = [];
        const topicos: TopicoDoConflito[] = [];
        for (const secao of arquivo.secoes) {
          for (const c of secao.conflitos) {
            if (cancelar.current) break;
            setAndamento((a) => (a ? { ...a, feitos } : a));
            feitos++;
            const view = await engine!.conflitoDosGuids(c);
            if (!view) {
              semModelo++;
              continue;
            }
            const blob = await engine!.fotoDoConflito(view, FORMATO_FOTO);
            if (!blob) {
              semFoto++;
              continue;
            }
            const item = paraRelatorio(c, comSecoes ? (secao.grupo?.nome ?? "Sem grupo") : null, nomeResp, formato === "bcf" || o.montagem.link);
            if (formato === "bcf") {
              topicos.push({ conflito: item, camera: engine!.capturarCamera(), foto: new Uint8Array(await blob.arrayBuffer()) });
              continue;
            }
            const planta = await engine!.plantaDoConflito(view, FORMATO_PLANTA).catch(() => null);
            itens.push({
              ...item,
              pavimento: planta && planta.pavimentos.length > 0 ? planta.pavimentos.join(" / ") : c.pavimento,
              foto: await blobParaDataUrl(blob),
              planta: planta?.imagem ? { imagem: planta.imagem, zoom: planta.zoom, pavimento: planta.pavimentoDaPlanta } : null,
            });
          }
        }
        if (cancelar.current) break;
        if (formato === "bcf") {
          if (topicos.length === 0) continue;
          const zip = zipSync(arquivosBcfDosConflitos(topicos, { teste: teste.nome, autor: autorNome, ajustes }), { level: 6 });
          baixarBytes(zip, nomeDoRelatorio(projetoCodigo, teste.nome, undefined, "bcfzip"), "application/octet-stream");
          baixados++;
          continue;
        }
        if (itens.length === 0) continue;
        const responsavel = o.porResponsavel
          ? arquivo.responsavelId
            ? (nomeResp.get(arquivo.responsavelId) ?? "Responsável")
            : "Sem responsável"
          : null;
        const html = montarRelatorioHtml(itens, meta(responsavel, logo));
        baixarHtml(html, nomeDoRelatorio(projetoCodigo, teste.nome, responsavel ?? undefined));
        baixados++;
      }
      const ehBcf = formato === "bcf";
      if (cancelar.current) toast.info(ehBcf ? "BCF cancelado." : "Relatório cancelado.");
      else if (baixados === 0) toast.error("Nenhum conflito pôde ser fotografado: ligue em Disciplinas os modelos do teste.");
      else
        toast.success(
          `${baixados > 1 ? `${baixados} arquivos baixados` : ehBcf ? "BCF baixado" : "Relatório baixado"}.` +
            (semModelo > 0 ? ` ${numero.format(semModelo)} conflito(s) ficaram de fora: os modelos deles não estão ligados.` : "") +
            (semFoto > 0 ? ` ${numero.format(semFoto)} conflito(s) ficaram de fora: o 3D não conseguiu fotografá-los.` : ""),
        );
    } catch (err) {
      console.error(err);
      toast.error(
        `Não foi possível gerar ${formato === "bcf" ? "o BCF" : "o relatório"}. Tente de novo; se repetir, recarregue a página e ligue os modelos do teste.`,
      );
    } finally {
      await desfazer?.().catch(() => undefined);
      viewAtiva.current = null;
      setAtivoId(null);
      setAndamento(null);
    }
  }

  // ── Link do relatório (`?teste=&conflito=`): abre o conflito uma vez ──
  const aplicandoLink = useRef(false);
  useEffect(() => {
    const alvo = conflitoInicial;
    if (!alvo || !engine || aplicandoLink.current) return;
    if (!teste || estado.lendo) return;
    // A pessoa escolheu outro teste antes do 3D ficar pronto: o link não vale mais.
    // Ou a leitura dos conflitos falhou (a tela já mostra o erro e o "Tentar de novo").
    if (teste.id !== alvo.testeId || estado.erro) return void onConflitoInicialAplicado();
    aplicandoLink.current = true;
    void (async () => {
      try {
        const c = conflitos.find((x) => x.numero === alvo.numero);
        if (!c) {
          toast.info(`Não há conflito #${alvo.numero} no teste "${teste.nome}" (rode o teste de novo ou escolha na lista).`);
          return;
        }
        setAba("resultados");
        const falta = faltaParaRodar(teste.selecaoA, teste.selecaoB, vigentes, carregados);
        if (falta?.tipo === "descarregados") await carregarModelos(falta.uploadIds);
        await focar(c);
      } catch (err) {
        console.error(err);
        toast.error("Não foi possível abrir o conflito do link. Ligue os modelos em Disciplinas e escolha o conflito na lista.");
      } finally {
        onConflitoInicialAplicado();
      }
    })();
    // focar/carregados mudam a cada render; o link roda uma vez, quando o teste e o 3D estão prontos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conflitoInicial, engine, teste, estado.lendo, estado.erro, conflitos]);

  // ── Testes ───────────────────────────────────────────────────
  async function onAcaoTeste(item: AcaoItemAcao, t: TesteView) {
    if (item.id === ACAO_RODAR_TESTE) return void rodar(t);
    if (item.id === ACAO_EXCLUIR_TESTE) {
      const ok = await confirm({
        title: `Excluir o teste "${t.nome}"?`,
        description: "A regra, os conflitos, as situações, os grupos e os comentários deste teste saem juntos.",
        confirmLabel: "Excluir teste",
        variant: "destructive",
      });
      if (!ok) return;
      start(async () => {
        const r = await excluirTesteConflito({ testeId: t.id });
        if (r.ok) estado.aplicar(r.data);
        else toast.error(r.error);
      });
    }
  }

  const ativo = conflitos.find((c) => c.id === ativoId) ?? null;
  const estadoDoAtual = teste ? estadoDoTeste(teste, vigentes) : null;

  return (
    <div className="@container space-y-3">
      {andamento && (
        <ProgressoCentral
          titulo={andamento.titulo}
          feitos={andamento.feitos}
          total={andamento.total}
          inicio={andamento.inicio}
          aviso={andamento.aviso}
          onCancelar={andamento.cancelavel ? () => (cancelar.current = true) : undefined}
        />
      )}

      <section className="space-y-1.5" aria-label="Testes">
        <div className="flex items-center gap-2">
          <h3 className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Testes</h3>
          {podeGerir && (
            <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs" disabled={ocupado} onClick={() => setNovoTeste(true)}>
              <Plus className="size-3.5" /> Novo teste
            </Button>
          )}
        </div>
        {testes.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            Nenhum teste ainda. Um teste guarda uma regra (o que bate em quê: Seleção A × Seleção B) e os conflitos que ela
            acha, com a situação de cada um — rode de novo a cada revisão dos modelos.
            {!podeGerir && " Quem gerencia a coordenação cria os testes."}
          </p>
        ) : (
          <div className="rounded-md border" role="list" aria-label="Testes de conflito">
            {testes.map((t) => (
              <LinhaTeste
                key={t.id}
                teste={t}
                selecionado={t.id === teste?.id}
                estado={estadoDoTeste(t, vigentes)}
                itens={itensDoTeste({ podeGerir, ocupado })}
                onEscolher={() => estado.setTesteId(t.id)}
                onAcao={(item) => void onAcaoTeste(item, t)}
              />
            ))}
          </div>
        )}
      </section>

      {teste && (
        <section className="space-y-2" aria-label={`Teste ${teste.nome}`}>
          {estadoDoAtual?.tipo === "desatualizado" && podeGerir && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-warning/50 bg-warning/10 px-2 py-1.5 text-xs" role="status">
              <span className="min-w-0 flex-1">
                Revisão nova em {estadoDoAtual.series.map(rotuloDaSerie).join(", ")} desde a última execução.
              </span>
              <Button size="sm" className="h-7 gap-1 px-2 text-xs" disabled={ocupado} onClick={() => void rodar(teste)}>
                <Play className="size-3.5" /> Rodar de novo
              </Button>
            </div>
          )}
          <Tabs value={aba} onValueChange={(v) => setAba(v as typeof aba)}>
            <TabsList className="w-full">
              <TabsTrigger value="regra">Regra</TabsTrigger>
              <TabsTrigger value="resultados">Resultados ({numero.format(teste.contagem.total)})</TabsTrigger>
              <TabsTrigger value="relatorio">Relatório</TabsTrigger>
            </TabsList>
            <TabsContent value="regra" className="pt-2">
              <EditorRegra
                key={`${teste.id}:${teste.versao}`}
                teste={teste}
                arvore={arvore}
                carregandoArvore={lendoArvore}
                rotuloDaSerie={rotuloDaSerie}
                seriesCarregadas={seriesCarregadas}
                conjuntos={conjuntos}
                selecaoDaArvore={selecaoDaArvore}
                podeGerir={podeGerir}
                ocupado={ocupado}
                onSalvo={(t) => estado.aplicar({ testes: t })}
                onRodar={() => void rodar(teste)}
              />
            </TabsContent>
            <TabsContent value="resultados" className="pt-2">
              {estado.erro ? (
                <div role="alert" className="space-y-2 rounded-md border border-destructive/40 p-3 text-xs">
                  <p>{estado.erro}</p>
                  <Button size="sm" variant="secondary" onClick={() => void estado.recarregar()}>
                    Tentar de novo
                  </Button>
                </div>
              ) : estado.lendo ? (
                <p role="status" className="text-xs text-muted-foreground">
                  Lendo os conflitos do teste…
                </p>
              ) : !teste.ultimaExecucaoEm && conflitos.length === 0 ? (
                <div className="space-y-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                  <p>Este teste ainda não rodou.</p>
                  {podeGerir && (
                    <Button size="sm" className="gap-1" disabled={ocupado} onClick={() => void rodar(teste)}>
                      <Play className="size-3.5" /> Rodar teste
                    </Button>
                  )}
                </div>
              ) : (
                <ResultadosTeste
                  conflitos={conflitos}
                  grupos={grupos}
                  responsaveis={responsaveis}
                  rotuloDoUpload={rotuloDoUpload}
                  carregados={carregados}
                  ativoId={ativoId}
                  selecao={selecao}
                  podeGerir={podeGerir}
                  ocupado={ocupado}
                  exibicao={exibicao}
                  onExibicao={estado.setExibicao}
                  onFocar={(c) => void focar(c)}
                  onAcao={onAcao}
                  onAcaoGrupo={(i, g, ids) => void onAcaoGrupo(i, g, ids)}
                  detalhe={
                    ativo && (
                      <DetalheConflito
                        key={ativo.id}
                        conflito={ativo}
                        rotuloDoUpload={rotuloDoUpload}
                        exibicao={exibicao}
                        podeGerir={podeGerir}
                        ocupado={ocupado}
                        onApontar={() => virarApontamento(ativo)}
                        onComentado={(texto) =>
                          estado.setResultados((r) =>
                            r
                              ? { ...r, conflitos: r.conflitos.map((x) => (x.id === ativo.id ? { ...x, comentario: texto || null } : x)) }
                              : r,
                          )
                        }
                      />
                    )
                  }
                />
              )}
              {teste.ultimaExecucaoEm && (
                <p className="mt-2 text-[11px] text-muted-foreground">Última execução em {formatarDataHora(teste.ultimaExecucaoEm)}.</p>
              )}
            </TabsContent>
            <TabsContent value="relatorio" className="pt-2">
              <RelatorioTeste
                conflitos={conflitos}
                grupos={grupos}
                marcados={selecao.ids}
                gerando={andamento?.exportando === true}
                ocupado={ocupado}
                ajustes={ajustes}
                podeGerir={podeGerir}
                onAjustes={onAjustes}
                onGerar={(o, formato) => void exportar(o, formato)}
              />
            </TabsContent>
          </Tabs>
        </section>
      )}

      <NovoTesteDialog
        aberto={novoTeste}
        onAberto={setNovoTeste}
        projetoId={projetoId}
        selecaoDaArvore={selecaoDaArvore}
        onCriado={(t, id) => {
          estado.aplicar({ testes: t });
          estado.setTesteId(id);
          setAba("regra");
        }}
      />
      <GrupoDialog
        estado={grupoDialog}
        onFechar={() => setGrupoDialog(null)}
        testeId={teste?.id ?? null}
        onCriado={(r) => {
          if (teste) estado.aplicar(r, teste.id);
          selecao.limpar();
        }}
        onEditado={() => void estado.recarregar()}
      />
    </div>
  );
}

function LinhaTeste({
  teste: t,
  selecionado,
  estado,
  itens,
  onEscolher,
  onAcao,
}: {
  teste: TesteView;
  selecionado: boolean;
  estado: ReturnType<typeof estadoDoTeste>;
  itens: ReturnType<typeof itensDoTeste>;
  onEscolher: () => void;
  onAcao: (item: AcaoItemAcao) => void;
}) {
  const abertos = t.contagem.novo + t.contagem.ativo + t.contagem.revisado;
  return (
    <LinhaComMenu
      itens={itens}
      onSelect={onAcao}
      render={
        <div
          role="listitem"
          className={cn(
            "flex items-center gap-2 border-b px-2 py-1.5 text-xs last:border-b-0 data-[popup-open]:bg-muted/50",
            selecionado ? "bg-primary/10" : "hover:bg-muted/40",
          )}
        />
      }
    >
      <button
        type="button"
        aria-current={selecionado ? "true" : undefined}
        className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-left"
        onClick={onEscolher}
      >
        <span className="min-w-0 flex-1 truncate font-medium" title={t.nome}>
          {t.nome}
        </span>
        <EstadoTesteBadge estado={estado} />
        <span className="flex shrink-0 items-center gap-2 tabular-nums text-muted-foreground">
          {(["novo", "ativo", "revisado", "aprovado", "resolvido"] as const).map((s) => (
            <span key={s} className={cn("items-center gap-1", emAberto(s) ? "flex" : "hidden @md:flex")} title={ROTULO_SITUACAO_PLURAL[s]}>
              <span className={cn("size-2 rounded-full", PONTO_SITUACAO[s])} aria-hidden />
              <span className="sr-only">{ROTULO_SITUACAO_PLURAL[s]}:</span>
              {numero.format(t.contagem[s])}
            </span>
          ))}
          <span className="sr-only">Em aberto: {numero.format(abertos)}</span>
        </span>
      </button>
      <BotaoAcoes itens={itens} onSelect={onAcao} rotulo={`Ações do teste ${t.nome}`} className="size-7 shrink-0" />
    </LinhaComMenu>
  );
}

/** O conflito escolhido: os dois itens, o comentário e "Virar apontamento". */
function DetalheConflito({
  conflito: c,
  rotuloDoUpload,
  exibicao,
  podeGerir,
  ocupado,
  onApontar,
  onComentado,
}: {
  conflito: ConflitoTesteView;
  rotuloDoUpload: (uploadId: string) => string;
  exibicao: PreferenciasExibicao;
  podeGerir: boolean;
  ocupado: boolean;
  onApontar: () => void;
  onComentado: (texto: string) => void;
}) {
  const [texto, setTexto] = useState(c.comentario ?? "");
  const [pending, start] = useTransition();
  const mudou = texto.trim() !== (c.comentario ?? "");
  return (
    <section className="space-y-2 rounded-md border p-2" aria-label={`Conflito ${c.numero}`}>
      <h3 className="text-xs font-semibold">Conflito #{c.numero}</h3>
      <ItensDoConflito conflito={c} rotuloDoUpload={rotuloDoUpload} exibicao={exibicao} />
      {podeGerir ? (
        <form
          className="space-y-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await comentarConflito({ id: c.id, comentario: texto.trim() });
              if (!r.ok) return void toast.error(r.error);
              onComentado(texto.trim());
              toast.success("Comentário salvo.");
            });
          }}
        >
          <Label htmlFor={`comentario-${c.id}`} className="text-xs">
            Comentário
          </Label>
          <textarea
            id={`comentario-${c.id}`}
            value={texto}
            maxLength={2000}
            rows={2}
            onChange={(e) => setTexto(e.target.value)}
            className="w-full rounded-md border bg-transparent px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-xs"
            placeholder="Ex.: desviar o eletroduto por baixo da viga"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" variant="secondary" className="gap-1" disabled={!mudou || pending || ocupado}>
              <Save className="size-3.5" /> Salvar comentário
            </Button>
            <Button type="button" size="sm" variant="outline" className="gap-1" disabled={ocupado} onClick={onApontar}>
              <MapPin className="size-3.5" /> Virar apontamento
            </Button>
          </div>
        </form>
      ) : (
        c.comentario && <p className="whitespace-pre-wrap text-xs">{c.comentario}</p>
      )}
    </section>
  );
}

function NovoTesteDialog({
  aberto,
  onAberto,
  projetoId,
  selecaoDaArvore,
  onCriado,
}: {
  aberto: boolean;
  onAberto: (v: boolean) => void;
  projetoId: string;
  selecaoDaArvore: CriterioSelecao[];
  onCriado: (testes: TesteView[], id: string) => void;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        onAberto(v);
        if (v) {
          setNome("");
          setErro(null);
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo teste de conflito</DialogTitle>
          <DialogDescription>
            Dê um nome (ex.: &ldquo;Elétrica × Estrutura&rdquo;). Depois escolha na aba Regra o que entra na Seleção A e na
            Seleção B.
            {selecaoDaArvore.length > 0 && " A marcação da Árvore de seleção já entra como Seleção A."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await criarTesteConflito({
                projetoId,
                nome: nome.trim(),
                selecaoA: selecaoDaArvore,
                selecaoB: [],
                toleranciaMm: 1,
                refinarPorMalha: true,
              });
              if (!r.ok) return void setErro(r.fieldErrors?.nome?.[0] ?? r.error);
              onCriado(r.data.testes, r.data.teste.id);
              onAberto(false);
            });
          }}
        >
          <Label htmlFor="novo-teste-nome">Nome do teste</Label>
          <Input
            id="novo-teste-nome"
            value={nome}
            maxLength={120}
            autoFocus
            onChange={(e) => {
              setNome(e.target.value);
              setErro(null);
            }}
            aria-invalid={!!erro}
            aria-describedby={erro ? "novo-teste-erro" : undefined}
          />
          {erro && (
            <p id="novo-teste-erro" className="text-xs text-destructive">
              {erro}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onAberto(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !nome.trim()}>
              Criar teste
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Criar um grupo com os conflitos escolhidos, ou renomear/comentar um grupo. */
function GrupoDialog({
  estado,
  onFechar,
  testeId,
  onCriado,
  onEditado,
}: {
  estado: { ids: string[]; grupo: GrupoConflitoView | null } | null;
  onFechar: () => void;
  testeId: string | null;
  onCriado: (r: { testes: TesteView[]; conflitos: ConflitoTesteView[]; grupos: GrupoConflitoView[] }) => void;
  onEditado: () => void;
}) {
  const [nome, setNome] = useState("");
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [vista, setVista] = useState(estado);
  if (estado !== vista) {
    setVista(estado);
    setNome(estado?.grupo?.nome ?? "");
    setComentario(estado?.grupo?.comentario ?? "");
    setErro(null);
  }
  const editando = !!estado?.grupo;
  return (
    <Dialog open={estado !== null} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{editando ? "Grupo de conflitos" : "Novo grupo"}</DialogTitle>
          <DialogDescription>
            {editando
              ? "O nome e o comentário aparecem na lista e no relatório."
              : `${numero.format(estado?.ids.length ?? 0)} conflito(s) vão para o grupo — ex.: todos os do mesmo shaft.`}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!estado || !testeId) return;
            start(async () => {
              if (estado.grupo) {
                const r = await editarGrupoConflitos({ grupoId: estado.grupo.id, nome: nome.trim(), comentario: comentario.trim() });
                if (!r.ok) return void setErro(r.fieldErrors?.nome?.[0] ?? r.error);
                onEditado();
              } else {
                const r = await criarGrupoConflitos({ testeId, nome: nome.trim(), ids: estado.ids });
                if (!r.ok) return void setErro(r.fieldErrors?.nome?.[0] ?? r.error);
                onCriado(r.data);
              }
              onFechar();
            });
          }}
        >
          <Label htmlFor="grupo-nome">Nome do grupo</Label>
          <Input
            id="grupo-nome"
            value={nome}
            maxLength={120}
            autoFocus
            onChange={(e) => {
              setNome(e.target.value);
              setErro(null);
            }}
            aria-invalid={!!erro}
            aria-describedby={erro ? "grupo-nome-erro" : undefined}
          />
          {erro && (
            <p id="grupo-nome-erro" className="text-xs text-destructive">
              {erro}
            </p>
          )}
          {editando && (
            <>
              <Label htmlFor="grupo-comentario">Comentário</Label>
              <textarea
                id="grupo-comentario"
                value={comentario}
                maxLength={2000}
                rows={3}
                onChange={(e) => setComentario(e.target.value)}
                className="w-full rounded-md border bg-transparent px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring text-sm"
              />
            </>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFechar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={pending || !nome.trim()}>
              {editando ? "Salvar" : "Criar grupo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
