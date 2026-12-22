"use client";

import { useAlturaRestante } from "@/lib/use-altura-restante";
import { ModoFocoBotao } from "@/components/ui/modo-foco-botao";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MapPin, Send, Move3d, FileUp, Globe2, MoreHorizontal, AlertTriangle, X } from "lucide-react";
import type { AcaoItem, AcaoItemAcao } from "@/components/ui/acoes";
import { AcoesMenuItens } from "@/components/ui/acoes-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { PainelLateral } from "@/components/coordenacao/painel-lateral";
import { useTelaLarga } from "@/lib/use-tela-larga";
import type {
  ViewerEngine,
  SelecaoInfo,
  CaixaDeCorte,
  CorteConfig,
  CameraApontamento,
  EtapaPontos,
  ModoPontos,
} from "@/modules/coordenacao/viewer/engine";
import { DESVIO_ESCALA_AVISO } from "@/modules/coordenacao/realinhamento";
import type { ApontamentoView, LocalizacaoDoProjeto, VistaView } from "@/modules/coordenacao/queries";
import {
  criarApontamentoCoordenacao,
  editarApontamentoCoordenacao,
  excluirApontamentoCoordenacao,
  resolverApontamentoCoordenacao,
  reabrirApontamentoCoordenacao,
  fecharApontamentoCoordenacao,
  descartarApontamentoCoordenacao,
  enviarApontamentosCoordenacao,
  realinharModeloIfc,
  criarVistaCoordenacao,
} from "@/modules/coordenacao/actions";
import { enviaveis as apontamentosEnviaveis } from "@/modules/coordenacao/helpers";
import { type ModeloRow } from "@/components/coordenacao/conversao-status-view";
import { PainelArvoreSelecao } from "@/components/coordenacao/conflitos/painel-arvore-selecao";
import { PainelConflitos, type ModeloDoProjeto } from "@/components/coordenacao/conflitos/painel-conflitos";
import { useTestesConflito } from "@/components/coordenacao/conflitos/use-testes-conflito";
import type { AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import type { CriterioSelecao } from "@/modules/coordenacao/conflitos/arvore-selecao";
import type { ConjuntoView, TesteView } from "@/modules/coordenacao/conflitos/queries";
import { CamadaAndar } from "@/components/coordenacao/controle-andar";
import type { PavimentosDoFiltro } from "@/components/coordenacao/filtros-painel";
import { elementosDoPiso, maisBaixoParaAndar, pisoDeEntrada } from "@/modules/coordenacao/viewer/andar";
import { cameraDoApontamentoNaCena, type Vec3 } from "@/modules/coordenacao/viewer/coords";
import { chavePavimento, SEM_PAVIMENTO } from "@/modules/coordenacao/filtros";
import { BcfImportDialog } from "@/components/coordenacao/bcf-import-dialog";
import { DiffPainel } from "@/components/coordenacao/diff-painel";
import { GeorrefDialog } from "@/components/coordenacao/georref-dialog";
import { MarkupEditor } from "@/components/coordenacao/markup-editor";
import { MedicaoToolbar } from "@/components/coordenacao/medicao-toolbar";
import type { GeracaoResumo } from "@/components/coordenacao/modelo-federado-bloco";
import { PainelDisciplinas } from "@/components/coordenacao/painel-disciplinas";
import { PainelPropriedades } from "@/components/coordenacao/painel-propriedades";
import { RealinharIfcDialog } from "@/components/coordenacao/realinhar-ifc-dialog";
import { gerarDxfDoCorte, nomeDoArquivoDeCorte } from "@/modules/coordenacao/corte-dxf";
import { avisosDeOrigem, formatarDistancia, modelosDistantes, type ModeloDistante } from "@/modules/coordenacao/origem";
import { ViewerToolbar, type PainelId } from "@/components/coordenacao/viewer-toolbar";
import {
  baixarImagemDoViewer,
  useEstiloDoViewer,
  useFundoDoViewer,
  useQualidadeDoViewer,
} from "@/components/coordenacao/qualidade-viewer";
import { useProjecaoDoViewer } from "@/components/coordenacao/projecao-viewer";
import { VistasPanel } from "@/components/coordenacao/vistas-painel";
import { ControleSol } from "@/components/coordenacao/controle-sol";
import { ControleSolo } from "@/components/coordenacao/controle-solo";
import { ControlePisos } from "@/components/coordenacao/controle-pisos";
import { corDaDisciplina, hexDaCor, type CorDoModelo } from "@/modules/coordenacao/viewer/cores-modelo";
import { MenuDoViewer } from "@/components/coordenacao/menu-do-viewer";
import { AtalhosViewerDialog, atalhosDeUmaTeclaDesligados } from "@/components/coordenacao/atalhos-viewer-dialog";
import { atalhoDoViewer, type AcaoDoViewer } from "@/modules/coordenacao/viewer/interacao";
import { cameraParaGravar } from "@/modules/coordenacao/viewer/vistas";
import { ApontamentoPins } from "@/components/coordenacao/apontamento-pins";
import { ApontamentosLista } from "@/components/coordenacao/apontamentos-lista";
import { ApontamentoForm, type ApontamentoDraft } from "@/components/coordenacao/apontamento-form";
import { TarefaDialog, type OpcoesUI } from "@/components/tarefas/tarefa-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, rotuloRevisao } from "@/lib/utils";

// Todo o stack 3D (three + @thatopen/fragments) fica atrás deste dynamic import:
// só baixa ao abrir a aba Coordenação, e nunca roda no servidor.
const Viewer3D = dynamic(() => import("@/components/coordenacao/viewer-3d"), {
  ssr: false,
  loading: () => <Skeleton className="size-full" />,
});

type DraftInfo = { uploadId: string; disciplinaId: string | null; guids: string[]; camera: CameraApontamento };

/**
 * Piso de um pavimento (elementos de vários modelos): o menor `pisoDoPavimento` entre os modelos, sem as fundações
 * (`elementosDoPiso`, a mesma regra do portal, com os modelos juntos); sem caixa válida, `+Infinity`.
 */
async function pisoDosElementos(
  engine: ViewerEngine,
  porModelo: ReadonlyMap<string, readonly number[]>,
): Promise<{ pisoY: number; soFundacao: boolean }> {
  const elementos: { modeloId: string; localId: number; category: string | null }[] = [];
  for (const [modeloId, ids] of porModelo) {
    if (ids.length === 0) continue;
    const categoria = new Map((await engine.indiceDoModelo(modeloId)).map((e) => [e.localId, e.category]));
    for (const localId of ids) elementos.push({ modeloId, localId, category: categoria.get(localId) ?? null });
  }
  const piso = elementosDoPiso(elementos);
  const idsDoPiso = new Map<string, number[]>();
  for (const e of piso.elementos) idsDoPiso.set(e.modeloId, [...(idsDoPiso.get(e.modeloId) ?? []), e.localId]);
  let pisoY = Number.POSITIVE_INFINITY;
  for (const [modeloId, ids] of idsDoPiso) pisoY = Math.min(pisoY, await engine.pisoDoPavimento(modeloId, ids));
  return { pisoY, soFundacao: piso.soFundacao };
}

/**
 * Onde o modo andar entra: o piso (Y do three) e a caixa do pavimento (o centro em planta). O pavimento é o dos marcados
 * no filtro (o mais baixo deles; a caixa de todos); sem filtro, o pavimento mais baixo dos modelos na cena que não é só de
 * fundação, unido pelo nome entre as disciplinas como no filtro; sem pavimento algum, o fundo da cena (e o centro dos modelos).
 */
async function entradaDoAndarInterno(
  engine: ViewerEngine,
  filtro: PavimentosDoFiltro | null,
): Promise<{ pisoY: number; caixa: { min: Vec3; max: Vec3 } | null } | null> {
  if (filtro) {
    const { pisoY } = await pisoDosElementos(engine, filtro.porModelo);
    if (Number.isFinite(pisoY)) return { pisoY, caixa: await engine.caixaDosElementos(filtro.porModelo) };
  }
  const grupos = new Map<string, Map<string, number[]>>();
  for (const modeloId of engine.modelosCarregados) {
    for (const e of await engine.indiceDoModelo(modeloId)) {
      const chave = chavePavimento(e.pavimentoNome);
      if (chave === SEM_PAVIMENTO) continue;
      const porModelo = grupos.get(chave) ?? new Map<string, number[]>();
      grupos.set(chave, porModelo);
      const ids = porModelo.get(modeloId) ?? [];
      porModelo.set(modeloId, ids);
      ids.push(e.localId);
    }
  }
  const pavimentos: { pisoY: number; soFundacao: boolean; porModelo: Map<string, number[]> }[] = [];
  for (const porModelo of grupos.values()) pavimentos.push({ ...(await pisoDosElementos(engine, porModelo)), porModelo });
  const maisBaixo = maisBaixoParaAndar(pavimentos);
  if (maisBaixo) return { pisoY: maisBaixo.pisoY, caixa: await engine.caixaDosElementos(maisBaixo.porModelo) };
  const fundo = pisoDeEntrada([], engine.caixasDosModelos());
  return fundo === null ? null : { pisoY: fundo, caixa: null };
}

/** Viewer federado + apontamentos de compatibilização. Nada carrega por padrão. */
export function CoordenacaoView({
  modelos,
  apontamentosIniciais,
  vistasIniciais,
  localizacaoInicial,
  enderecoProjeto,
  projetoId,
  projetoCodigo,
  projetoNome,
  currentUserId,
  ehAdmin,
  perfilGlobal,
  podeGerir,
  minhasDisciplinas,
  colunasTarefa,
  opcoesTarefa,
  apontamentoInicialNumero,
  ultimaGeracao,
  testesConflitoIniciais,
  conjuntosIniciais,
  disciplinasResponsavel,
  ajustesRelatorio,
  conflitoInicial,
  autorNome,
}: {
  modelos: ModeloRow[];
  apontamentosIniciais: ApontamentoView[];
  vistasIniciais: VistaView[];
  /** Onde fica o projeto (insolação); null = ainda não informado. */
  localizacaoInicial: LocalizacaoDoProjeto | null;
  /** Endereço do cadastro do projeto: abre preenchida a busca por endereço do mapa da localização. */
  enderecoProjeto?: string | null;
  projetoId: string;
  projetoCodigo: string;
  projetoNome: string;
  currentUserId: string;
  ehAdmin: boolean;
  perfilGlobal: boolean;
  podeGerir: boolean;
  minhasDisciplinas: string[];
  colunasTarefa: { id: string; nome: string }[];
  opcoesTarefa: OpcoesUI | null;
  apontamentoInicialNumero: number | null;
  ultimaGeracao: GeracaoResumo | null;
  /** Testes de conflito salvos do projeto (Clash Detective). */
  testesConflitoIniciais: TesteView[];
  /** Conjuntos de seleção salvos (Selection Sets). */
  conjuntosIniciais: ConjuntoView[];
  /** Disciplinas do projeto, para o responsável de um conflito. */
  disciplinasResponsavel: { id: string; nome: string }[];
  /** Limites da gravidade e logo do relatório de conflitos. */
  ajustesRelatorio: AjustesRelatorio;
  /** Link do relatório (`?teste=&conflito=`): abre o painel Conflitos já no conflito. */
  conflitoInicial: { testeId: string; numero: number } | null;
  /** Quem está usando (vai no "gerado por" do relatório). */
  autorNome: string;
}) {
  const router = useRouter();
  const engineRef = useRef<ViewerEngine | null>(null);
  const quadroViewer = useAlturaRestante<HTMLDivElement>({ minimo: 560 });
  const [carregados, setCarregados] = useState<Set<string>>(new Set());
  const [carregando, setCarregando] = useState<Set<string>>(new Set());
  const [selecao, setSelecao] = useState<SelecaoInfo | null>(null);
  const [temSelecao, setTemSelecao] = useState(false);
  const [corte, setCorte] = useState<CorteConfig>(null);

  const [apontamentos, setApontamentos] = useState<ApontamentoView[]>(apontamentosIniciais);
  // A lista do servidor chega de novo depois de cada revalidação (importar BCF, enviar…): ela vence o estado local,
  // senão o apontamento importado e os comentários só apareceriam recarregando a página.
  const [apontamentosDoServidor, setApontamentosDoServidor] = useState(apontamentosIniciais);
  if (apontamentosDoServidor !== apontamentosIniciais) {
    setApontamentosDoServidor(apontamentosIniciais);
    setApontamentos(apontamentosIniciais);
  }
  const [apontamentoSelecionadoId, setApontamentoSelecionadoId] = useState<string | null>(null);
  const [draftAberto, setDraftAberto] = useState(false);
  const [draftInfo, setDraftInfo] = useState<DraftInfo | null>(null);
  const [editando, setEditando] = useState<ApontamentoView | null>(null);
  const [enviarAberto, setEnviarAberto] = useState(false);
  const [selecaoExport, setSelecaoExport] = useState<Set<string>>(new Set());
  const [exportando, setExportando] = useState(false);
  const [foco, setFoco] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const minhasDisciplinasSet = useMemo(() => new Set(minhasDisciplinas), [minhasDisciplinas]);

  // ── Dock de painéis (menu do viewer) + medição + vistas salvas ──
  const [painelAtivo, setPainelAtivo] = useState<PainelId | null>(conflitoInicial ? "clash" : null);
  const testesConflito = useTestesConflito(testesConflitoIniciais, painelAtivo === "clash", conflitoInicial?.testeId);
  // O link do relatório vale uma vez por visita (fechar e abrir o painel não volta ao conflito).
  const [conflitoDoLink, setConflitoDoLink] = useState(conflitoInicial);
  const [ajustesDoRelatorio, setAjustesDoRelatorio] = useState(ajustesRelatorio);
  const [conjuntos, setConjuntos] = useState<ConjuntoView[]>(conjuntosIniciais);
  /** A marcação da Árvore de seleção: fica aqui para sobreviver a trocar de painel (e virar a Seleção A de um teste). */
  const [selecaoArvore, setSelecaoArvore] = useState<CriterioSelecao[]>([]);
  const [medicaoAberta, setMedicaoAberta] = useState(false);
  const [andando, setAndando] = useState(false);
  const pavimentosFiltroRef = useRef<PavimentosDoFiltro | null>(null);
  const [vistas, setVistas] = useState<VistaView[]>(vistasIniciais);
  const [localizacao, setLocalizacao] = useState<LocalizacaoDoProjeto | null>(localizacaoInicial);

  // ── Realinhamento (offset de IFC) ──
  const [realinharAberto, setRealinharAberto] = useState(false);
  const [bcfImportAberto, setBcfImportAberto] = useState(false);
  const [georrefAberto, setGeorrefAberto] = useState(false);
  const [realinharUploadId, setRealinharUploadId] = useState<string | null>(null);
  const [vetorRealinhar, setVetorRealinhar] = useState<[number, number, number]>([0, 0, 0]);
  const [rotacaoRealinhar, setRotacaoRealinhar] = useState(0);
  const [etapaPontos, setEtapaPontos] = useState<EtapaPontos>(null);
  const [modoPontos, setModoPontos] = useState<ModoPontos | null>(null);
  const [avisoAlinhamento, setAvisoAlinhamento] = useState<string | null>(null);
  const [historicoRealinhar, setHistoricoRealinhar] = useState({ desfazer: 0, refazer: 0 });
  const [enviandoAvulso, setEnviandoAvulso] = useState(false);
  // Após aplicar: espera a nova versão converter e a troca na cena (novo entra, antigo sai).
  const [trocaPendente, setTrocaPendente] = useState<{ antigo: string; novo: string } | null>(null);
  // Snapshot recém-capturado aguardando marcação (seta/círculo/texto) antes de anexar.
  const [snapshotEditor, setSnapshotEditor] = useState<{ apontamentoId: string; blob: Blob } | null>(null);

  // Só modelos já convertidos (têm .frag) entram em realinhamento — precisam da prévia. Os que a
  // coordenação tirou da Compatibilização ficam de fora (aqui e no diff).
  const modelosRealinhaveis = useMemo(
    () =>
      modelos
        .filter((m) => !m.oculto && m.conversao?.status === "concluido")
        .map((m) => ({
          uploadId: m.uploadId,
          nomeArquivo: m.nomeArquivo,
          disciplinaNome: m.disciplinaNome,
          versao: m.versao,
        })),
    [modelos],
  );

  // Disciplinas onde o usuário pode enviar um IFC avulso (responsável, ou admin em todas).
  const disciplinasUpload = useMemo(() => {
    const m = new Map<string, string>();
    for (const row of modelos) {
      if (!row.disciplinaId) continue; // recebidos (sem disciplina) não são destino de upload avulso
      if (ehAdmin || minhasDisciplinasSet.has(row.disciplinaId)) m.set(row.disciplinaId, row.disciplinaNome);
    }
    return [...m].map(([id, nome]) => ({ id, nome }));
  }, [modelos, ehAdmin, minhasDisciplinasSet]);

  const disciplinaDoUpload = useMemo(() => {
    const m = new Map<string, { id: string; nome: string }>();
    for (const row of modelos) m.set(row.uploadId, { id: row.disciplinaId, nome: row.disciplinaNome });
    return m;
  }, [modelos]);

  // Modelos carregados na cena, com rótulo — alimenta a árvore de elementos (Onda 0).
  const modelosCarregadosInfo = useMemo(
    () =>
      modelos
        .filter((m) => carregados.has(m.uploadId))
        .map((m) => ({ uploadId: m.uploadId, label: `${m.disciplinaNome} · ${m.nomeArquivo}` })),
    [modelos, carregados],
  );

  // Modelos carregados p/ o clash (#1) — precisa do disciplinaId p/ virar apontamento.
  const modelosClash = useMemo(
    () =>
      modelos
        .filter((m) => carregados.has(m.uploadId))
        .map((m) => ({
          uploadId: m.uploadId,
          disciplinaId: m.disciplinaId || null,
          label: `${m.disciplinaNome} · ${m.nomeArquivo}`,
        })),
    [modelos, carregados],
  );

  // Todos os arquivos do projeto na revisão vigente (carregados ou não) — a regra de um teste cita a série.
  const modelosDoProjeto = useMemo<ModeloDoProjeto[]>(
    () =>
      modelos.map((m) => ({
        uploadId: m.uploadId,
        serie: m.serie,
        disciplinaId: m.disciplinaId || null,
        rotulo: `${m.disciplinaNome} · ${m.nomeArquivo}`,
      })),
    [modelos],
  );
  const modelosDaArvore = useMemo(
    () =>
      modelosDoProjeto
        .filter((m) => carregados.has(m.uploadId))
        .map((m) => ({ uploadId: m.uploadId, serie: m.serie, rotulo: m.rotulo })),
    [modelosDoProjeto, carregados],
  );
  const rotuloDaSerie = useCallback(
    (serie: string) => modelosDoProjeto.find((m) => m.serie === serie)?.rotulo ?? "Arquivo que saiu do projeto",
    [modelosDoProjeto],
  );
  const conflitosEmAberto = useMemo(
    () => testesConflito.testes.reduce((s, t) => s + t.contagem.novo + t.contagem.ativo, 0),
    [testesConflito.testes],
  );

  // Modelos convertidos p/ o diff (#4) — só uploads de disciplina (v1), não precisam
  // estar carregados (rodarDiff carrega sob demanda).
  const modelosDiff = useMemo(
    () =>
      modelos
        .filter((m) => !m.oculto && m.tipo === "upload" && m.conversao?.status === "concluido")
        .map((m) => ({ uploadId: m.uploadId, label: `${m.disciplinaNome} · ${m.nomeArquivo} (${rotuloRevisao(m.versao)})` })),
    [modelos],
  );

  // Ícones do dock desabilitados quando o painel correspondente não tem o que mostrar.
  const painelDesabilitado = useMemo(
    () => ({
      elementos: modelosCarregadosInfo.length === 0,
      diff: modelosDiff.length < 2,
    }),
    [modelosCarregadosInfo, modelosDiff],
  );

  // O motor também como estado só para a qualidade da imagem e a projeção (o resto da tela fala com ele pelo ref).
  const [engineDaQualidade, setEngineDaQualidade] = useState<ViewerEngine | null>(null);
  const [qualidade, mudarQualidade, qualidadeBaixouSozinha] = useQualidadeDoViewer(engineDaQualidade);
  const [fundo, mudarFundo] = useFundoDoViewer(engineDaQualidade);
  const [estilo, mudarEstilo] = useEstiloDoViewer(engineDaQualidade, "coordenacao");
  const [girando, setGirando] = useState(false);
  const [podeDesfazerVisibilidade, setPodeDesfazerVisibilidade] = useState(false);
  const [atalhosAbertos, setAtalhosAbertos] = useState(false);
  /** Transparência de cada modelo (0,1 a 1); fora do mapa = opaco. */
  const [opacidades, setOpacidades] = useState<Map<string, number>>(new Map());
  const mudarOpacidade = useCallback((uploadId: string, opacidade: number) => {
    engineRef.current?.definirOpacidadeModelo(uploadId, opacidade);
    setOpacidades((atual) => {
      const novo = new Map(atual);
      if (opacidade >= 1) novo.delete(uploadId);
      else novo.set(uploadId, opacidade);
      return novo;
    });
  }, []);
  /** Cor única de cada modelo (análise por disciplina); fora do mapa = as cores do IFC. */
  const [cores, setCores] = useState<Map<string, CorDoModelo>>(new Map());
  const mudarCor = useCallback((uploadId: string, cor: CorDoModelo | null) => {
    setCores((atual) => {
      const novo = new Map(atual);
      if (cor) novo.set(uploadId, cor);
      else novo.delete(uploadId);
      return novo;
    });
  }, []);
  const coresPorDisciplina = useCallback(() => {
    setCores(new Map(modelos.map((m) => [m.uploadId, corDaDisciplina(m.disciplinaNome)] as const)));
  }, [modelos]);
  const coresDoIfc = useCallback(() => setCores(new Map()), []);
  // O motor esquece a cor do modelo que sai da cena: ao abrir de novo, ela volta daqui.
  useEffect(() => {
    if (!engineDaQualidade) return;
    for (const id of carregados) engineDaQualidade.definirCorModelo(id, hexDaCor(cores.get(id)));
  }, [engineDaQualidade, cores, carregados]);
  const alternarGiro = useCallback(() => {
    const engine = engineRef.current;
    if (engine) engine.definirGiro(!engine.girando);
  }, []);
  const baixarImagem = useCallback(async (largura: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!(await baixarImagemDoViewer(engine, largura))) {
      toast.error("Não foi possível gerar a imagem. Tente a resolução menor.");
    }
  }, []);
  const [projecao, alternarProjecao] = useProjecaoDoViewer(engineDaQualidade, andando);
  const onReady = useCallback((engine: ViewerEngine) => {
    engineRef.current = engine;
    setEngineDaQualidade(engine);
  }, []);

  const telaLarga = useTelaLarga();
  const telaLargaRef = useRef(telaLarga);
  useEffect(() => {
    telaLargaRef.current = telaLarga;
  }, [telaLarga]);

  const onSelecionarViewer = useCallback((info: SelecaoInfo | null) => {
    setSelecao(info);
    setTemSelecao(engineRef.current?.temSelecao ?? false);
    // No celular o painel é uma gaveta que cobre o modelo: abrir sozinha a cada toque atrapalharia.
    if (!telaLargaRef.current) return;
    // Selecionar um elemento mostra Propriedades — mas só quando o dock está vazio ou já
    // nas Propriedades. Nunca rouba um painel aberto de propósito: Apontamentos, Clash e
    // Diff dependem de selecionar elementos e seriam fechados no meio da ação.
    if (info) setPainelAtivo((atual) => (atual === null || atual === "propriedades" ? "propriedades" : atual));
  }, []);

  // ── Modo andar: entra no pavimento do filtro (ou no mais baixo); medição e realinhamento não andam junto ──
  const alternarAndar = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.andando) return void engine.sairAndar();
    setMedicaoAberta(false);
    // Sem pavimento escolhido no filtro, o andar começa onde a pessoa está olhando (o centro da tela).
    if (!pavimentosFiltroRef.current && (await engine.iniciarAndarNaVista())) return;
    // Um segundo clique já pode ter entrado durante a espera: não troca o piso de quem já anda.
    if (engine.andando) return;
    const entrada = await entradaDoAndarInterno(engine, pavimentosFiltroRef.current);
    if (!entrada) return void toast.error("Ligue um modelo em Disciplinas para andar por ele.");
    if (engine.andando) return;
    engine.iniciarAndar(entrada);
  }, []);

  // Trocar o pavimento do filtro enquanto anda leva o olho à altura do novo (só quando os marcados mudam).
  const aoMudarPavimentosFiltro = useCallback((sel: PavimentosDoFiltro | null) => {
    const antes = pavimentosFiltroRef.current;
    pavimentosFiltroRef.current = sel;
    const engine = engineRef.current;
    if (!sel || sel.chave === antes?.chave || !engine?.andando) return;
    void pisoDosElementos(engine, sel.porModelo).then((piso) => engine.trocarPisoDoAndar(piso.pisoY));
  }, []);

  useEffect(() => {
    if (realinharAberto) void engineRef.current?.sairAndar();
  }, [realinharAberto]);

  const alternarPainel = useCallback((id: PainelId) => {
    setPainelAtivo((atual) => (atual === id ? null : id));
  }, []);

  const onToggle = useCallback(async (uploadId: string, ligar: boolean) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!ligar) {
      await engine.descarregarModelo(uploadId);
      setCarregados((s) => {
        const n = new Set(s);
        n.delete(uploadId);
        return n;
      });
      // Desligou a disciplina em destaque → limpa o destaque.
      if (foco === uploadId) {
        setFoco(null);
        void engine.destacarModelo(null);
      }
      return;
    }
    if (carregados.has(uploadId)) return;
    setCarregando((s) => new Set(s).add(uploadId));
    try {
      await engine.carregarModelo(uploadId, `/api/coordenacao/frag/${uploadId}`);
      setCarregados((s) => new Set(s).add(uploadId));
      // Modelo novo entrando com um destaque ativo → aplica o ghost nele também.
      if (foco) void engine.destacarModelo(foco);
    } catch (err) {
      // O motivo vem da rota (sem sessão, fora do projeto, não convertido…); o título diz QUAL modelo.
      const nome = modelos.find((m) => m.uploadId === uploadId)?.nomeArquivo;
      toast.error(nome ? `Não foi possível abrir ${nome}` : "Não foi possível abrir o modelo", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setCarregando((s) => {
        const n = new Set(s);
        n.delete(uploadId);
        return n;
      });
    }
  }, [carregados, foco, modelos]);

  /** Liga em Disciplinas os modelos que um teste de conflito precisa. */
  const carregarModelos = useCallback(
    async (uploadIds: string[]) => {
      for (const id of uploadIds) await onToggle(id, true);
    },
    [onToggle],
  );

  const aplicarCorte = useCallback((config: CorteConfig) => {
    setCorte(config);
    setCaixa(null);
    engineRef.current?.definirCorte(config);
  }, []);
  const [caixa, setCaixa] = useState<CaixaDeCorte | null>(null);
  const aplicarCaixa = useCallback((nova: CaixaDeCorte | null) => {
    setCaixa(nova);
    setCorte(null);
    engineRef.current?.definirCaixaDeCorte(nova);
  }, []);
  // Arrastada na tela, o motor já aplicou: a tela só acompanha (e o plano de corte, se houvesse, saiu).
  const caixaArrastada = useCallback((nova: CaixaDeCorte) => {
    setCaixa(nova);
    setCorte(null);
  }, []);

  // ── Aviso de origem incompatível: modelo carregado longe dos demais ──
  const [distantes, setDistantes] = useState<ModeloDistante[]>([]);
  const [origemDispensada, setOrigemDispensada] = useState<Set<string>>(new Set());
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || carregados.size < 2) {
      setDistantes([]);
      return;
    }
    // Lê as caixas depois do frame em que o modelo entrou na cena.
    const id = requestAnimationFrame(() => setDistantes(modelosDistantes(engine.caixasDosModelos())));
    return () => cancelAnimationFrame(id);
  }, [carregados]);
  // Chave do aviso = ids envolvidos; dispensar vale para aquele aviso nesta sessão.
  const avisosOrigem = avisosDeOrigem(distantes).filter((a) => !origemDispensada.has(a.modeloIds.join("|")));

  // ── Corte → DXF: linhas da seção de cada modelo, no referencial do arquivo, em mm ──
  const [exportandoCorte, setExportandoCorte] = useState(false);
  async function exportarCorteDxf() {
    const engine = engineRef.current;
    if (!engine || !corte) return;
    setExportandoCorte(true);
    try {
      const secao = await engine.segmentosDoCorte();
      if (!secao || secao.modelos.length === 0) {
        toast.error("O plano de corte não cruza nenhum modelo carregado.");
        return;
      }
      const rotulo = new Map(modelosCarregadosInfo.map((m) => [m.uploadId, m.label]));
      const { dxf, linhas } = gerarDxfDoCorte({
        eixo: corte.eixo,
        base: secao.base,
        camadas: secao.modelos.map((m) => ({ nome: rotulo.get(m.modeloId) ?? m.modeloId, segmentos: m.segmentos })),
      });
      const url = URL.createObjectURL(new Blob([dxf], { type: "application/dxf" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeDoArquivoDeCorte(projetoCodigo, corte.eixo);
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      toast.success(`DXF gerado com ${linhas.toLocaleString("pt-BR")} linha(s), em milímetros.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao gerar o DXF do corte.");
    } finally {
      setExportandoCorte(false);
    }
  }

  const focar = useCallback(
    (uploadId: string) => {
      const novo = foco === uploadId ? null : uploadId;
      setFoco(novo);
      void engineRef.current?.destacarModelo(novo);
    },
    [foco],
  );

  // ── Realinhamento: escolher modelo, mexer no vetor, aplicar ──

  const escolherRealinhar = useCallback(
    async (uploadId: string) => {
      if (!carregados.has(uploadId)) await onToggle(uploadId, true);
      const engine = engineRef.current;
      if (!engine) return;
      const inicial: [number, number, number] = [0, 0, 0];
      setVetorRealinhar(inicial);
      setRotacaoRealinhar(0);
      setEtapaPontos(null);
      setModoPontos(null);
      setAvisoAlinhamento(null);
      setRealinharUploadId(uploadId);
      setHistoricoRealinhar({ desfazer: 0, refazer: 0 });
      engine.entrarRealinhamento(uploadId, inicial, (v) => setVetorRealinhar(v), {
        onGiro: setRotacaoRealinhar,
        onHistorico: setHistoricoRealinhar,
      });
    },
    [carregados, onToggle],
  );

  const mudarVetorRealinhar = useCallback((v: [number, number, number]) => {
    setVetorRealinhar(v);
    engineRef.current?.definirVetorRealinhamento(v);
  }, []);

  const mudarRotacaoRealinhar = useCallback((graus: number, origem?: "campo-giro" | "botao-giro") => {
    setRotacaoRealinhar(graus);
    engineRef.current?.definirRotacaoRealinhamento(graus, origem);
  }, []);

  const alternarPontosRealinhar = useCallback((modo: ModoPontos | null) => {
    setModoPontos(modo);
    setAvisoAlinhamento(null);
    if (!modo) setEtapaPontos(null);
    engineRef.current?.moverPorPontos(
      modo,
      (etapa) => {
        setEtapaPontos(etapa);
        if (!etapa) setModoPontos(null);
      },
      (r) => {
        if ("erro" in r) {
          toast.error(r.erro);
          return;
        }
        setRotacaoRealinhar(r.graus);
        const desvio = Math.abs(r.razaoDistancias - 1);
        setAvisoAlinhamento(
          desvio > DESVIO_ESCALA_AVISO
            ? `As distâncias entre os pontos diferem ${(desvio * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%: confira se clicou nos pontos certos ou se os modelos têm escalas diferentes.`
            : null,
        );
      },
    );
  }, []);

  // Volta ao seletor de modelo (sai do modo do engine) mantendo o painel aberto.
  const trocarRealinhar = useCallback(() => {
    engineRef.current?.sairRealinhamento();
    setRealinharUploadId(null);
    setVetorRealinhar([0, 0, 0]);
    setRotacaoRealinhar(0);
    setEtapaPontos(null);
    setModoPontos(null);
    setAvisoAlinhamento(null);
  }, []);

  const fecharRealinhar = useCallback(() => {
    engineRef.current?.sairRealinhamento();
    setRealinharUploadId(null);
    setVetorRealinhar([0, 0, 0]);
    setRotacaoRealinhar(0);
    setEtapaPontos(null);
    setModoPontos(null);
    setAvisoAlinhamento(null);
    setRealinharAberto(false);
  }, []);

  function aplicarRealinhar() {
    if (!realinharUploadId) return;
    const antigo = realinharUploadId;
    const [dx, dy, dz] = vetorRealinhar;
    // Pivô do giro = centro do modelo na prévia, já no referencial do arquivo.
    const [pivoX, pivoY] = engineRef.current?.pivoRealinhamento() ?? [0, 0];
    const rotacaoGraus = rotacaoRealinhar;
    start(async () => {
      const r = await realinharModeloIfc({ uploadId: antigo, dx, dy, dz, rotacaoGraus, pivoX, pivoY });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success(
        `IFC realinhado — nova versão v${r.data.versao} gerada. Assim que a prévia converter, ela troca sozinha na cena.`,
      );
      // Marca a troca: quando a nova versão terminar de converter (o painel de status
      // faz polling e revalida), o efeito abaixo carrega a nova e descarrega a antiga.
      setTrocaPendente({ antigo, novo: r.data.uploadId });
      fecharRealinhar();
      router.refresh();
    });
  }

  // Troca automática pós-realinhamento: assim que a nova versão aparecer convertida na
  // lista (via polling/revalidação do painel de status), carrega-a na cena e remove a
  // versão antiga — sem o usuário precisar atualizar a página nem religar o modelo.
  useEffect(() => {
    if (!trocaPendente) return;
    const novoRow = modelos.find((m) => m.uploadId === trocaPendente.novo);
    if (novoRow?.conversao?.status !== "concluido") return; // ainda na fila/processando
    const engine = engineRef.current;
    if (!engine) return;

    let cancelado = false;
    void (async () => {
      try {
        if (!carregados.has(trocaPendente.novo)) {
          await engine.carregarModelo(trocaPendente.novo, `/api/coordenacao/frag/${trocaPendente.novo}`);
          if (cancelado) return;
          setCarregados((s) => new Set(s).add(trocaPendente.novo));
        }
        if (carregados.has(trocaPendente.antigo)) {
          await engine.descarregarModelo(trocaPendente.antigo);
          setCarregados((s) => {
            const n = new Set(s);
            n.delete(trocaPendente.antigo);
            return n;
          });
          if (foco === trocaPendente.antigo) setFoco(null);
        }
        if (!cancelado) {
          toast.success("Nova versão realinhada carregada na cena.");
          setTrocaPendente(null);
        }
      } catch (err) {
        if (!cancelado) {
          toast.error(err instanceof Error ? err.message : "Falha ao carregar a nova versão.");
          setTrocaPendente(null);
        }
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [modelos, trocaPendente, carregados, foco]);

  function enviarAvulso(file: File, disciplinaId: string) {
    setEnviandoAvulso(true);
    void (async () => {
      try {
        const fd = new FormData();
        fd.append("disciplinaId", disciplinaId);
        fd.append("pacote", "RECEBIDOS");
        fd.append("files", file, file.name);
        const resp = await fetch("/api/uploads", { method: "POST", body: fd });
        const j = (await resp.json().catch(() => null)) as
          | { error?: string; resultados?: { ok: boolean; motivo?: string }[] }
          | null;
        const res0 = j?.resultados?.[0];
        if (!resp.ok || res0?.ok === false) {
          toast.error(res0?.motivo ?? j?.error ?? "Falha ao enviar o IFC.");
          return;
        }
        toast.success("IFC enviado. Quando a conversão terminar, ligue a disciplina e selecione o modelo para realinhar.");
        router.refresh();
      } catch {
        toast.error("Falha ao enviar o IFC.");
      } finally {
        setEnviandoAvulso(false);
      }
    })();
  }

  // ── Vistas salvas (câmera + disciplinas visíveis + corte) ──

  async function salvarVistaAtual(nome: string): Promise<boolean> {
    const engine = engineRef.current;
    if (!engine) return false;
    // Gravada no referencial do primeiro modelo aberto: o portal (que pode abrir os modelos em outra ordem) acha o lugar.
    const referencia = engine.modelosCarregados[0] ?? null;
    const camera = cameraParaGravar(
      engine.capturarCamera(),
      referencia,
      referencia ? engine.deslocamentoDoModelo(referencia) : null,
    );
    const r = await criarVistaCoordenacao({
      projetoId,
      nome,
      camera,
      modelosVisiveis: [...carregados],
      corte,
    });
    if (!r.ok) {
      toast.error(r.error);
      return false;
    }
    setVistas((vs) => [
      {
        id: r.data.id,
        nome,
        camera,
        modelosVisiveis: [...carregados],
        corte,
        noPortal: false,
        autorId: currentUserId,
        autor: "Você",
        autorImage: null,
        createdAt: new Date().toISOString(),
      },
      ...vs,
    ]);
    toast.success(`Vista "${nome}" salva.`);
    return true;
  }

  // ── Criar apontamento (a partir da seleção atual do viewer) ──

  /** Uma ação do visualizador — do menu do botão direito, de um atalho ou da barra. */
  function executarAcaoDoViewer(acao: AcaoDoViewer) {
    const engine = engineRef.current;
    if (!engine) return;
    if (acao === "isolar") void engine.isolarSelecao();
    else if (acao === "ocultar") void engine.ocultarSelecao();
    else if (acao === "mostrar-tudo") void engine.mostrarTudo();
    else if (acao === "enquadrar-selecao") void engine.enquadrarSelecao();
    else if (acao === "limpar-selecao") void engine.limparSelecao();
    else if (acao === "desfazer-visibilidade") void engine.desfazerVisibilidade();
    else if (acao === "propriedades") setPainelAtivo("propriedades");
    else if (acao === "novo-apontamento") {
      if (podeGerir) abrirNovoApontamento();
    } else if (acao === "atalhos") setAtalhosAbertos(true);
  }
  const executarRef = useRef(executarAcaoDoViewer);
  executarRef.current = executarAcaoDoViewer;

  // Teclado do visualizador (I, H, Shift+H, F, Ctrl+Z, Esc, ?): fora de campos e diálogos, e nunca andando.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const alvo = e.target as HTMLElement | null;
      const alvoEditavel =
        !!alvo &&
        (alvo.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName) ||
          !!alvo.closest("[role=dialog],[role=menu],[role=listbox],[role=combobox]"));
      const engine = engineRef.current;
      // Realinhando ou medindo, as teclas são dessas ferramentas (e esconder elementos no meio de uma medida atrapalha).
      if (!engine || engine.realinhamentoAtivo || engine.medindo) return;
      const acao = atalhoDoViewer({
        key: e.key,
        shiftKey: e.shiftKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        alvoEditavel,
        andando: engine.andando,
        umaTeclaDesligada: atalhosDeUmaTeclaDesligados(),
      });
      if (!acao) return;
      if (acao === "limpar-selecao" && !engine.temSelecao) return;
      e.preventDefault();
      executarRef.current(acao);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function abrirNovoApontamento() {
    const engine = engineRef.current;
    if (!engine || !engine.temSelecao) return;
    const modeloId = engine.modeloPrimarioDaSelecao();
    const disciplina = modeloId ? disciplinaDoUpload.get(modeloId) : null;
    if (!modeloId || !disciplina) {
      toast.error("Não foi possível identificar o modelo da seleção.");
      return;
    }
    start(async () => {
      const guids = await engine.guidsDaSelecao();
      const camera = engine.capturarCamera();
      // Recebido do cliente não tem disciplina (id vazio) → apontamento sem disciplina.
      setDraftInfo({ uploadId: modeloId, disciplinaId: disciplina.id || null, guids, camera });
      setDraftAberto(true);
    });
  }

  function salvarNovoApontamento(draft: ApontamentoDraft) {
    if (!draftInfo) return;
    start(async () => {
      const r = await criarApontamentoCoordenacao({
        projetoId,
        disciplinaId: draftInfo.disciplinaId ?? undefined,
        uploadId: draftInfo.uploadId,
        titulo: draft.titulo,
        texto: draft.texto,
        guids: draftInfo.guids,
        camera: draftInfo.camera,
      });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const disciplina = disciplinaDoUpload.get(draftInfo.uploadId);
      const novo: ApontamentoView = {
        id: r.data.id,
        numero: r.data.numero,
        disciplinaId: draftInfo.disciplinaId,
        disciplinaNome: disciplina?.nome ?? "—",
        uploadId: draftInfo.uploadId,
        titulo: draft.titulo,
        texto: draft.texto,
        guids: draftInfo.guids,
        camera: draftInfo.camera,
        referencial: "cena",
        snapshotPath: null,
        status: "aberta",
        autorId: currentUserId,
        autor: "Você",
        autorImage: null,
        tarefaId: null,
        createdAt: new Date().toISOString(),
        comentarios: [],
      };
      setApontamentos((as) => [...as, novo]);
      setApontamentoSelecionadoId(novo.id);
      setDraftAberto(false);
      setDraftInfo(null);
      toast.success(`Apontamento #${novo.numero} criado.`);

      // Snapshot: melhor esforço — falha aqui não invalida o apontamento já criado.
      // Abre o editor de marcações com o snapshot capturado; usuário pode desenhar
      // seta/círculo/texto antes de anexar (ou cancelar e não anexar snapshot algum).
      const blob = await engineRef.current?.capturarSnapshot().catch(() => null);
      if (blob) setSnapshotEditor({ apontamentoId: r.data.id, blob });
    });
  }

  async function salvarSnapshotMarcado(blobFinal: Blob) {
    if (!snapshotEditor) return;
    const fd = new FormData();
    fd.append("apontamentoId", snapshotEditor.apontamentoId);
    fd.append("file", blobFinal, "snapshot.png");
    await fetch("/api/coordenacao/snapshot", { method: "POST", body: fd }).catch(() => {});
    setSnapshotEditor(null);
  }

  function salvarEdicao(draft: ApontamentoDraft) {
    if (!editando) return;
    start(async () => {
      const r = await editarApontamentoCoordenacao({ id: editando.id, titulo: draft.titulo, texto: draft.texto });
      if (r.ok) {
        setApontamentos((as) => as.map((a) => (a.id === editando.id ? { ...a, ...draft } : a)));
        setEditando(null);
        toast.success("Apontamento atualizado.");
      } else toast.error(r.error);
    });
  }

  function excluir(id: string) {
    start(async () => {
      const r = await excluirApontamentoCoordenacao({ id });
      if (r.ok) {
        setApontamentos((as) => as.filter((a) => a.id !== id));
        toast.success("Apontamento excluído.");
      } else toast.error(r.error);
    });
  }

  function mudarStatus(
    id: string,
    fn: (i: { id: string }) => Promise<{ ok: boolean; error?: string }>,
    novo: string,
    msg: string,
  ) {
    start(async () => {
      const r = await fn({ id });
      if (r.ok) {
        setApontamentos((as) => as.map((a) => (a.id === id ? { ...a, status: novo } : a)));
        toast.success(msg);
      } else toast.error(r.error ?? "Erro.");
    });
  }

  // ── Abrir apontamento (lista ou pin): restaura câmera + seleção ──

  const abrirApontamento = useCallback(
    async (a: ApontamentoView) => {
      setApontamentoSelecionadoId(a.id);
      if (!carregados.has(a.uploadId)) await onToggle(a.uploadId, true);
      const engine = engineRef.current;
      // Apontamento do pedido do cliente: câmera no referencial do próprio modelo, que já está aberto aqui.
      await engine?.restaurarCamera(cameraDoApontamentoNaCena(a, engine.deslocamentoDoModelo(a.uploadId)));
      await engineRef.current?.selecionarPorGuids(a.guids);
    },
    [carregados, onToggle],
  );

  // Deep-link ?apontamento=N — roda uma vez, assim que o engine fica pronto.
  const deepLinkAplicado = useRef(false);
  const onEngineReadyEfeito = useCallback(
    (engine: ViewerEngine) => {
      onReady(engine);
      if (apontamentoInicialNumero && !deepLinkAplicado.current) {
        const alvo = apontamentosIniciais.find((a) => a.numero === apontamentoInicialNumero);
        if (alvo) {
          deepLinkAplicado.current = true;
          void abrirApontamento(alvo);
        }
      }
    },
    [onReady, apontamentoInicialNumero, apontamentosIniciais, abrirApontamento],
  );

  // ── Enviar (agrupa abertos sem tarefa em UMA Tarefa) ──

  const listaEnviaveis = apontamentosEnviaveis(apontamentos);

  function aplicarEnvio(data: { tarefaId: string; total: number }) {
    setApontamentos((as) =>
      as.map((a) => (a.status === "aberta" && !a.tarefaId ? { ...a, tarefaId: data.tarefaId } : a)),
    );
    toast.success(`Tarefa criada com ${data.total} apontamento(s).`);
  }

  function enviar() {
    if (listaEnviaveis.length === 0) return;
    if (!opcoesTarefa) {
      start(async () => {
        const r = await enviarApontamentosCoordenacao({ projetoId });
        if (r.ok) aplicarEnvio(r.data);
        else toast.error(r.error);
      });
      return;
    }
    setEnviarAberto(true);
  }

  async function submeterEnvio(payload: {
    titulo: string;
    descricao: string;
    statusId: string;
    prazo: string;
    prioridade: string;
    responsaveisIds: string[];
    dependeDeIds: string[];
  }): Promise<boolean> {
    const r = await enviarApontamentosCoordenacao({
      projetoId,
      titulo: payload.titulo,
      descricao: payload.descricao,
      statusId: payload.statusId,
      prazo: payload.prazo,
      prioridade: payload.prioridade,
      responsaveisIds: payload.responsaveisIds,
      dependeDeIds: payload.dependeDeIds,
    });
    if (r.ok) {
      aplicarEnvio(r.data);
      return true;
    }
    toast.error(r.error);
    return false;
  }

  function toggleExport(id: string) {
    setSelecaoExport((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  function selecionarTodosExport(marcar: boolean) {
    setSelecaoExport(marcar ? new Set(apontamentos.map((a) => a.id)) : new Set());
  }

  function exportarBcf() {
    if (selecaoExport.size === 0) return;
    setExportando(true);
    // Download direto pela rota autenticada (streaming do .bcfzip).
    const ids = [...selecaoExport].join(",");
    const url = `/api/coordenacao/bcf?projeto=${encodeURIComponent(projetoId)}&ids=${encodeURIComponent(ids)}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = "";
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Sem readback do stream: solta o estado após um instante (o browser assume o download).
    window.setTimeout(() => setExportando(false), 1500);
    toast.success(`Exportando ${selecaoExport.size} apontamento(s) em BCF…`);
  }

  const pins = apontamentos.map((a) => ({
    id: a.id,
    numero: a.numero,
    uploadId: a.uploadId,
    guids: a.guids,
    status: a.status,
  }));

  // Ações do modelo no ⋯ (mock aprovado em 2026-10-04): a barra mostra só Novo apontamento (e Enviar
  // quando há o que enviar); o resto entra aqui — o mesmo array no ⋯ do computador e no do celular.
  const ocupado = pending ? "Aguarde a ação em andamento terminar." : undefined;
  const acoesModelo: AcaoItem[] = podeGerir
    ? [
        { tipo: "acao", id: "realinhar", rotulo: "Realinhar IFC", icone: Move3d, desabilitado: realinharAberto ? "O realinhamento já está aberto." : ocupado },
        { tipo: "acao", id: "importar-bcf", rotulo: "Importar BCF", icone: FileUp, desabilitado: ocupado },
        { tipo: "acao", id: "georreferenciar", rotulo: "Georreferenciar", icone: Globe2, desabilitado: ocupado },
      ]
    : [];
  function aoAcaoModelo(item: AcaoItemAcao) {
    if (item.id === "realinhar") setRealinharAberto(true);
    else if (item.id === "importar-bcf") setBcfImportAberto(true);
    else if (item.id === "georreferenciar") setGeorrefAberto(true);
  }

  // Conteúdo do painel aberto: no computador no painel lateral, no celular numa gaveta.
  const conteudoPainel = (
    <>
      {painelAtivo === "disciplinas" && (
        <PainelDisciplinas
          modelos={modelos}
          carregados={carregados}
          carregando={carregando}
          foco={foco}
          onToggle={onToggle}
          onFocar={focar}
          projetoId={projetoId}
          podeGerir={podeGerir}
          ultimaGeracao={ultimaGeracao}
          opacidades={opacidades}
          onOpacidade={mudarOpacidade}
          cores={cores}
          onCor={mudarCor}
          onCoresPorDisciplina={coresPorDisciplina}
          onCoresDoIfc={coresDoIfc}
        />
      )}
      {painelAtivo === "elementos" && (
        <PainelArvoreSelecao
          engine={engineRef.current}
          modelos={modelosDaArvore}
          projetoId={projetoId}
          podeGerir={podeGerir}
          criterios={selecaoArvore}
          onCriterios={setSelecaoArvore}
          conjuntos={conjuntos}
          onConjuntos={setConjuntos}
          rotuloDaSerie={rotuloDaSerie}
          onPavimentosChange={aoMudarPavimentosFiltro}
        />
      )}
      {painelAtivo === "clash" && (
        <PainelConflitos
          engine={engineRef.current}
          estado={testesConflito}
          projetoId={projetoId}
          projetoCodigo={projetoCodigo}
          projetoNome={projetoNome}
          podeGerir={podeGerir}
          modelos={modelosDoProjeto}
          carregados={carregados}
          carregarModelos={carregarModelos}
          selecaoDaArvore={selecaoArvore}
          conjuntos={conjuntos}
          responsaveis={disciplinasResponsavel}
          ajustes={ajustesDoRelatorio}
          onAjustes={setAjustesDoRelatorio}
          autorNome={autorNome}
          conflitoInicial={conflitoDoLink}
          onConflitoInicialAplicado={() => setConflitoDoLink(null)}
        />
      )}
      {painelAtivo === "diff" && <DiffPainel engine={engineRef.current} modelos={modelosDiff} />}
      {painelAtivo === "apontamentos" && (
        <ApontamentosLista
          apontamentos={apontamentos}
          selecionadoId={apontamentoSelecionadoId}
          currentUserId={currentUserId}
          ehAdmin={ehAdmin}
          podeGerir={podeGerir}
          minhasDisciplinas={minhasDisciplinasSet}
          pending={pending}
          selecaoExport={selecaoExport}
          exportando={exportando}
          onToggleExport={toggleExport}
          onSelecionarTodos={selecionarTodosExport}
          onExportar={exportarBcf}
          onSelecionar={(a) => void abrirApontamento(a)}
          onEditar={setEditando}
          onExcluir={excluir}
          onResolver={(id) => mudarStatus(id, resolverApontamentoCoordenacao, "resolvida", "Marcado como resolvido.")}
          onReabrir={(id) => mudarStatus(id, reabrirApontamentoCoordenacao, "aberta", "Reaberto.")}
          onFechar={(id) => mudarStatus(id, fecharApontamentoCoordenacao, "fechada", "Apontamento fechado.")}
          onDescartar={(id) => mudarStatus(id, descartarApontamentoCoordenacao, "descartada", "Apontamento descartado.")}
        />
      )}
      {painelAtivo === "propriedades" &&
        (selecao ? (
          <PainelPropriedades selecao={selecao} />
        ) : (
          <Card>
            <CardContent className="py-4 text-xs text-muted-foreground">
              Selecione um elemento no modelo para ver as propriedades.
            </CardContent>
          </Card>
        ))}
      {painelAtivo === "vistas" && (
        <VistasPanel
          engine={engineRef.current}
          vistas={vistas}
          carregados={carregados}
          onToggleModelo={onToggle}
          onAplicarCorte={aplicarCorte}
          currentUserId={currentUserId}
          podeAdministrarVistas={perfilGlobal}
          podeMostrarNoPortal={podeGerir}
          onVistaNoPortal={(id, noPortal) =>
            setVistas((atuais) => atuais.map((vista) => (vista.id === id ? { ...vista, noPortal } : vista)))
          }
          onSalvarAtual={salvarVistaAtual}
          onVistaRenomeada={(id, nome) =>
            setVistas((atuais) =>
              atuais.map((vista) => (vista.id === id ? { ...vista, nome } : vista)),
            )
          }
        />
      )}
    </>
  );

  return (
    <>
    <div ref={quadroViewer.ref} style={quadroViewer.style} className="relative flex h-[70svh] min-h-[560px] overflow-hidden rounded-lg border bg-muted/20">
      {/* Trilho de abas + painel lateral à esquerda (no jeito do Navisworks, mock aprovado em 2026-12-05); dentro dele,
          a área do modelo com a barra e tudo que flutua sobre o canvas. */}
      <PainelLateral
        habilitado={telaLarga}
        painelAtivo={painelAtivo}
        onPainel={setPainelAtivo}
        desabilitado={painelDesabilitado}
        badges={{ apontamentos: listaEnviaveis.length, clash: conflitosEmAberto }}
        conteudo={conteudoPainel}
      >
        {/* Uma barra só (mock aprovado em 2026-10-04): ferramentas à esquerda, ações à direita; se não
            couber, a direita desce para a linha de baixo — nada fica por cima de nada. Os painéis ficam no
            painel lateral, à esquerda do modelo. */}
        <div className="pointer-events-none absolute inset-3 z-10 flex flex-col gap-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="pointer-events-auto min-w-0 max-w-full">
            <ViewerToolbar
              temSelecao={temSelecao}
              corte={corte}
              onEnquadrar={() => void engineRef.current?.enquadrar()}
              onVista={(vista) => void engineRef.current?.irParaVista(vista)}
              onExportarCorte={() => void exportarCorteDxf()}
              exportandoCorte={exportandoCorte}
              onCorte={aplicarCorte}
              caixa={caixa}
              onCaixa={aplicarCaixa}
              onIsolar={() => void engineRef.current?.isolarSelecao()}
              onEnquadrarSelecao={() => executarAcaoDoViewer("enquadrar-selecao")}
              podeDesfazerVisibilidade={podeDesfazerVisibilidade}
              onDesfazerVisibilidade={() => executarAcaoDoViewer("desfazer-visibilidade")}
              onAtalhos={() => setAtalhosAbertos(true)}
              onOcultar={() => void engineRef.current?.ocultarSelecao()}
              onMostrarTudo={() => void engineRef.current?.mostrarTudo()}
              onLimparSelecao={() => void engineRef.current?.limparSelecao()}
              painelAtivo={painelAtivo}
              onTogglePainel={alternarPainel}
              painelDesabilitado={painelDesabilitado}
              apontamentosAbertos={listaEnviaveis.length}
              medicaoAberta={medicaoAberta}
              onToggleMedicao={() => {
                if (!medicaoAberta) void engineRef.current?.sairAndar();
                setMedicaoAberta((v) => !v);
              }}
              acoesModelo={acoesModelo}
              onAcaoModelo={aoAcaoModelo}
              andando={andando}
              onAndar={() => void alternarAndar()}
              andarDesabilitado={carregados.size === 0 || realinharAberto}
              qualidade={qualidade}
              onQualidade={mudarQualidade}
              projecao={engineDaQualidade ? projecao : null}
              onAlternarProjecao={alternarProjecao}
              fundo={fundo}
              onFundo={mudarFundo}
              estilo={estilo}
              onEstilo={mudarEstilo}
              girando={girando}
              onGiro={alternarGiro}
              onBaixarImagem={(largura) => void baixarImagem(largura)}
              controleSol={
                <>
                  <ControleSol
                    engine={engineDaQualidade}
                    localizacao={localizacao}
                    editar={podeGerir ? { projetoId, onSalva: setLocalizacao, endereco: enderecoProjeto } : undefined}
                  />
                  <ControleSolo engine={engineDaQualidade} projetoId={projetoId} />
                  <ControlePisos engine={engineDaQualidade} />
                </>
              }
            />
            </div>
            <div
              className={cn(
                "pointer-events-auto ml-auto items-center gap-1 rounded-lg border bg-background/90 p-1 shadow-sm backdrop-blur",
                podeGerir ? "flex" : "hidden sm:flex",
              )}
            >
              {podeGerir && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!temSelecao || pending}
                  onClick={abrirNovoApontamento}
                  aria-label="Novo apontamento"
                  title={temSelecao ? "Novo apontamento no elemento selecionado" : "Selecione um elemento no modelo para apontar"}
                  className="gap-1"
                >
                  <MapPin className="size-4" /> <span className="hidden sm:inline">Novo apontamento</span>
                </Button>
              )}
              {podeGerir && listaEnviaveis.length > 0 && (
                <Button size="sm" disabled={pending} onClick={enviar} aria-label={`Enviar ${listaEnviaveis.length} apontamento(s) para uma tarefa`} className="gap-1">
                  <Send className="size-4" /> <span className="hidden sm:inline">Enviar</span> ({listaEnviaveis.length})
                </Button>
              )}
              {acoesModelo.length > 0 && (
                <span className="hidden sm:contents">
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={<Button size="icon" variant="secondary" aria-label="Mais ações do visualizador" />}
                    >
                      <MoreHorizontal className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-auto min-w-52">
                      <AcoesMenuItens itens={acoesModelo} onSelect={aoAcaoModelo} />
                    </DropdownMenuContent>
                  </DropdownMenu>
                </span>
              )}
              <ModoFocoBotao className="hidden sm:inline-flex" />
            </div>
          </div>
        </div>
        {/* No celular o ⋯ da barra liga o modo foco por evento: este é quem escuta. */}
        <ModoFocoBotao semBotao />
        <MenuDoViewer
          engine={engineDaQualidade}
          podeApontar={podeGerir}
          podeDesfazerVisibilidade={podeDesfazerVisibilidade}
          onAcao={executarAcaoDoViewer}
        >
          <Viewer3D
            onReady={onEngineReadyEfeito}
            onSelecionar={onSelecionarViewer}
            onAndar={setAndando}
            onGiro={setGirando}
            onHistoricoVisibilidade={setPodeDesfazerVisibilidade}
            onQualidadeAutomatica={qualidadeBaixouSozinha}
            onCaixaDeCorte={caixaArrastada}
          />
        </MenuDoViewer>
        <AtalhosViewerDialog aberto={atalhosAbertos} onAberto={setAtalhosAbertos} />
        {andando && (
          <CamadaAndar
            onSair={() => void engineRef.current?.sairAndar()}
            onJoystick={(v) => engineRef.current?.definirJoystick(v)}
          />
        )}
        <ApontamentoPins
          engine={engineRef.current}
          pins={pins}
          carregados={carregados}
          selecionadoId={apontamentoSelecionadoId}
          onClickPin={(id) => {
            const a = apontamentos.find((x) => x.id === id);
            if (a) void abrirApontamento(a);
          }}
        />
        {carregados.size === 0 && carregando.size === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="rounded-md bg-background/80 px-4 py-2 text-sm text-muted-foreground backdrop-blur">
              {telaLarga
                ? "Abra a aba Disciplinas, à esquerda, para ligar um modelo e carregar a maquete."
                : "Abra Disciplinas (ícone de camadas, no topo) para ligar um modelo e carregar a maquete."}
            </p>
          </div>
        )}
        {avisosOrigem.length > 0 && (
          <div className="absolute left-1/2 top-16 z-20 w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 space-y-1">
            {avisosOrigem.map((aviso) => {
              // Só o nome do arquivo: "Recebido do cliente · X.ifc" → "X.ifc".
              const arquivo = (id: string | null) =>
                modelosCarregadosInfo.find((m) => m.uploadId === id)?.label.split(" · ").pop() ?? "outro modelo";
              const chave = aviso.modeloIds.join("|");
              const par = aviso.modeloIds.length === 2;
              const texto = par
                ? `${arquivo(aviso.modeloIds[0])} e ${arquivo(aviso.modeloIds[1])} estão a ${formatarDistancia(aviso.distancia)} um do outro. Um deles pode ter sido exportado com outra origem.`
                : `${arquivo(aviso.modeloIds[0])} está a ${formatarDistancia(aviso.distancia)} de ${arquivo(aviso.maisProximoId)}. O IFC pode ter sido exportado com outra origem.`;
              return (
                <div
                  key={chave}
                  role="status"
                  className="flex items-start gap-2 rounded-md border border-amber-500/50 bg-background/95 px-3 py-2 text-xs shadow-sm backdrop-blur"
                >
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
                  <p className="min-w-0 flex-1">
                    <span className="font-medium">Origem incompatível:</span> {texto}
                  </p>
                  {podeGerir && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 shrink-0"
                      title={par ? "Escolha no painel qual dos dois realinhar" : undefined}
                      onClick={() => {
                        setRealinharAberto(true);
                        // No par não dá para saber qual errou: o painel abre para escolher.
                        if (!par) void escolherRealinhar(aviso.modeloIds[0]);
                      }}
                    >
                      Realinhar
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0"
                    aria-label="Dispensar o aviso de origem"
                    onClick={() => setOrigemDispensada((s) => new Set(s).add(chave))}
                  >
                    <X className="size-3.5" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
        {podeGerir && (
          <RealinharIfcDialog
            aberto={realinharAberto}
            onFechar={fecharRealinhar}
            onTrocar={trocarRealinhar}
            modelos={modelosRealinhaveis}
            uploadIdAtivo={realinharUploadId}
            onEscolher={(id) => void escolherRealinhar(id)}
            vetor={vetorRealinhar}
            onVetor={mudarVetorRealinhar}
            rotacao={rotacaoRealinhar}
            onRotacao={mudarRotacaoRealinhar}
            historico={historicoRealinhar}
            onDesfazer={(sentido) => engineRef.current?.desfazerRealinhamento(sentido)}
            etapaPontos={etapaPontos}
            modoPontos={modoPontos}
            avisoAlinhamento={avisoAlinhamento}
            onPontos={alternarPontosRealinhar}
            onAplicar={aplicarRealinhar}
            pending={pending}
            disciplinasUpload={disciplinasUpload}
            onEnviarAvulso={enviarAvulso}
            enviandoAvulso={enviandoAvulso}
          />
        )}
        <MedicaoToolbar engine={engineRef.current} aberto={medicaoAberta} />

        {/* No celular o painel aberto vira uma gaveta que sobe de baixo (mock aprovado em 2026-10-04). */}
        <Sheet open={painelAtivo !== null && !telaLarga} onOpenChange={(aberta) => !aberta && setPainelAtivo(null)}>
          <SheetContent side="bottom" className="max-h-[60svh] gap-0 overflow-y-auto rounded-t-2xl p-3 pt-12">
            <SheetTitle className="sr-only">Painel do visualizador</SheetTitle>
            {conteudoPainel}
          </SheetContent>
        </Sheet>
      </PainelLateral>
    </div>

      <ApontamentoForm
        open={draftAberto}
        onOpenChange={(o) => {
          setDraftAberto(o);
          if (!o) setDraftInfo(null);
        }}
        modo="criar"
        elementosCount={draftInfo?.guids.length}
        pending={pending}
        onSalvar={salvarNovoApontamento}
      />
      <ApontamentoForm
        open={editando != null}
        onOpenChange={(o) => !o && setEditando(null)}
        modo="editar"
        valorInicial={editando ? { titulo: editando.titulo, texto: editando.texto } : undefined}
        pending={pending}
        onSalvar={salvarEdicao}
      />
      <MarkupEditor
        aberto={snapshotEditor != null}
        imagem={snapshotEditor?.blob ?? null}
        onSalvar={(blob) => void salvarSnapshotMarcado(blob)}
        onCancelar={() => setSnapshotEditor(null)}
      />
      <BcfImportDialog
        aberto={bcfImportAberto}
        onFechar={() => setBcfImportAberto(false)}
        engine={engineRef.current}
        modelos={modelosClash}
        projetoId={projetoId}
      />
      <GeorrefDialog aberto={georrefAberto} onFechar={() => setGeorrefAberto(false)} modelos={modelosDiff} />

      {opcoesTarefa && enviarAberto && (
        <TarefaDialog
          open={enviarAberto}
          onOpenChange={setEnviarAberto}
          tarefa={null}
          opcoes={opcoesTarefa}
          colunas={colunasTarefa}
          meId={currentUserId}
          meSuper={ehAdmin}
          // Só cria (tarefa={null}): criar é sempre editável, o par não pesa aqui.
          gereTodasTarefas={false}
          tituloDialog="Confirmar tarefa de compatibilização"
          itensReadonly
          valoresIniciais={{
            titulo: `Compatibilização · ${projetoCodigo} — ${projetoNome}`,
            descricao: `${listaEnviaveis.length} apontamento(s) de coordenação.`,
          }}
          onSubmit={submeterEnvio}
        />
      )}
    </>
  );
}
