/**
 * Coordenação BIM — adapter do viewer 3D (CLIENT-ONLY, nunca importar no servidor).
 *
 * TODO o contato com three.js / @thatopen/fragments fica confinado AQUI (e no
 * scripts/converter-ifc.ts, lado Node). Componentes React falam só com esta
 * classe — contenção de churn de API do ThatOpen (histórico 1.x→2.x→3.x).
 *
 * Worker: public/fragments-worker.mjs é CÓPIA de
 * node_modules/@thatopen/fragments/dist/Worker/worker.mjs — a versão do worker
 * DEVE casar com a da lib; recopiar ao atualizar o pacote (mesmo padrão do
 * pdf.worker.min.mjs).
 *
 * Convenção de eixos: o fragments converte IFC (Z-up) para o espaço do three
 * (Y-up) ao importar — "altura"/pavimentos = eixo Y aqui dentro.
 */
import * as THREE from "three";
import CameraControls from "camera-controls";
import {
  FragmentsModels,
  LodMode,
  RenderedFaces,
  SnappingClass,
  type FragmentsModel,
  type ItemData,
  type MeshData,
} from "@thatopen/fragments";
import {
  extrairAtributos,
  type AtributoItem,
  type PsetItem,
} from "@/modules/coordenacao/viewer/item-data";
import {
  threeParaIfc,
  ifcParaThree,
  planoCorteIfcParaThree,
  type EixoIfc,
  type Vec3,
} from "@/modules/coordenacao/viewer/coords";
import {
  alinharPorDoisPares,
  arrastePlanoParaIfc,
  normalizarGraus,
  pivoDoMundo,
  type PivoPlanta,
} from "@/modules/coordenacao/realinhamento";
import { cameraDaVistaParaCaixa, vistaDoEixo, type VistaPadrao } from "@/modules/coordenacao/viewer/vistas";
import {
  ALTURA_OLHO_M,
  CLASSES_FORA_DA_PLANTA,
  elementosDoPiso,
  alvoDoOlhar,
  pisoPelaCotaMaisFrequente,
  entradaDoAndar,
  olhar,
  passoDoAndar,
  alturaComGravidade,
  subindoOuDescendo,
  type EstadoAndar,
} from "@/modules/coordenacao/viewer/andar";
import { direcoesDeTela, passoDoTeclado } from "@/modules/coordenacao/teclado-realinhamento";
import { COR_DO_SNAP, ROTULO_DO_SNAP, escolherSnap, svgDoSnap, type TipoSnap } from "@/modules/coordenacao/viewer/snap";
import {
  desfazer as desfazerPasso,
  historicoVazio,
  refazer as refazerPasso,
  registrarAntes,
  type HistoricoRealinhamento,
  type OrigemPasso,
} from "@/modules/coordenacao/historico-realinhamento";
import {
  normalizarNo,
  listarElementos,
  type ElementoIndex,
  type NoArvoreBruto,
} from "@/modules/coordenacao/indice-elementos";
import {
  distancia,
  angulo,
  areaPoligono,
  deltaComponentes,
  formatarMetros,
  formatarAngulo,
  formatarArea,
  type Ponto3D,
} from "@/modules/coordenacao/medicao";
import { detectarConflitos, entraNoClash, type Caixa, type Conflito } from "@/modules/coordenacao/clash";
import {
  criarCederPorTempo,
  refinarComponentesTriangulos,
  triangulosDaMalha,
  type ComponenteTriangulosClash,
  type TrianguloClash,
} from "@/modules/coordenacao/clash-malha";
import { diffVersoes, type CentroPorGuid, type ResultadoDiff } from "@/modules/coordenacao/diff";
import {
  AMOSTRAS_PARA_DECIDIR,
  ESPERA_PARA_REFINAR_MS,
  giroLento,
  nivelAbaixo,
  perfilDaQualidade,
  pixelRatioDoQuadro,
  type QualidadeViewer,
} from "@/modules/coordenacao/viewer/qualidade";
import { MiniMapa, type ModeloDaPlanta } from "@/modules/coordenacao/viewer/mini-mapa";
import { faceDosDoisLados, geometriaDaFace } from "@/modules/coordenacao/viewer/face-corte";
import { PosProcessamento } from "@/modules/coordenacao/viewer/pos-processamento";
import { grausDoAnguloComposto } from "@/modules/coordenacao/viewer/sol";
import {
  dentroDaArea,
  empilharVisibilidade,
  type FotoVisibilidade,
  type Retangulo,
} from "@/modules/coordenacao/viewer/interacao";
import { MARCA_FANTASMA, MARCA_REALCE, type FundoViewer } from "@/modules/coordenacao/viewer/aparencia";
import { planoDoSolo } from "@/modules/coordenacao/viewer/solo";
import {
  baseDaSobreposicao,
  sobreposicaoNaCena,
  type SobreposicaoNaCena,
  type SobreposicaoVento,
} from "@/modules/coordenacao/viewer/vento-sobreposicao";
import {
  NIVEL_EM_TRECHOS,
  idsPorNivel,
  niveisPorAltura,
  passoValido,
  type CaixaVertical,
  type PavimentoMedido,
  type Trecho,
} from "@/modules/coordenacao/viewer/pisos-moveis";
import { TrechosDoModelo, type AmostraDoElemento, type ElementoEmTrechos } from "@/modules/coordenacao/viewer/trechos";
import { chavePavimento } from "@/modules/coordenacao/filtros";
import {
  alcasDaCaixa,
  caixaNoThree,
  fracaoDoPonto,
  moverLadoDaCaixa,
  parametroMaisPerto,
  type AlcaDaCaixa,
} from "@/modules/coordenacao/viewer/caixa-corte";
import {
  CLASSES_POR_FAMILIA,
  localIdsPorFamilia,
  mapaDeFamilias,
  type EstiloViewer,
} from "@/modules/coordenacao/viewer/estilo";
import {
  aplicarTexturaProcedural,
  type UniformNumero,
  type UniformsDoMapa,
  type UniformVetor,
} from "@/modules/coordenacao/viewer/textura-procedural";
import {
  criarLuzDoCeu,
  cssDoFundo,
  fazSombra,
  INTENSIDADE_AMBIENTE,
  materialFisico,
  pintarFundo,
  Sol,
} from "@/modules/coordenacao/viewer/ambiente";
import {
  distanciaDaOrtogonal,
  distanciaEquivalente,
  fovEquivalente,
  frustumOrtogonal,
  meiaAlturaNaDistancia,
  zoomParaDistancia,
  type ProjecaoViewer,
} from "@/modules/coordenacao/viewer/projecao";

CameraControls.install({ THREE });

/** Os materiais vivos do fragments (a lista é dele; o tipo público não expõe o Map). */
function materiaisDoFragments(fragments: FragmentsModels): Iterable<THREE.Material> {
  return (fragments.models.materials.list as unknown as Map<number, THREE.Material>).values();
}

/**
 * A câmera que o fragments recebe na vista ortogonal. Ele só mede o tamanho na tela (detalhe e o que some de tão
 * pequeno) em perspectiva — com uma ortogonal a conta dele vira NaN. Esta é uma perspectiva na pose da ortogonal, com a
 * abertura que mostra a mesma altura no alvo (`fovEquivalente`), mas o frustum (o que fica de fora) é o da ortogonal.
 */
class CameraDoFragments extends THREE.PerspectiveCamera {
  ortogonal: THREE.OrthographicCamera | null = null;

  override updateProjectionMatrix(): void {
    if (!this.ortogonal) return super.updateProjectionMatrix();
    this.projectionMatrix.copy(this.ortogonal.projectionMatrix);
    this.projectionMatrixInverse.copy(this.ortogonal.projectionMatrixInverse);
  }
}

const COR_SELECAO = 0x2563eb; // primário (azul) — highlight de seleção
/** Abertura da câmera do fragments em relação à da tela (perspectiva): carrega uma margem além da borda. */
const MARGEM_DE_CARGA = 1.35;
/** Elemento sob o cursor (antes de clicar): azul bem claro, para não se confundir com a seleção. */
const COR_SOB_CURSOR = 0x93c5fd;
const COR_CONFLITO = 0xdc2626; // destrutivo (vermelho) — realce dos 2 elementos em conflito
/** Na foto do relatório, um elemento de cada cor: o da 1ª disciplina vermelho, o da 2ª azul. */
export const COR_CONFLITO_A = 0xdc2626;
export const COR_CONFLITO_B = 0x2563eb;
/**
 * Fantasma (resto translúcido, branco): destaque de disciplina, "Esmaecer/Ocultar o resto" e a foto do relatório.
 * NUNCA com `preserveOriginalMaterial`: com ele o fragments não reaproveita o material e grava um novo POR ELEMENTO a
 * cada chamada, numa lista do modelo que só cresce (o `resetHighlight` não a limpa). Passados 65.536, o worker recusa
 * com "Fragments: Memory overflow!" — o relatório de conflitos de um modelo grande parava na 1ª ou 2ª foto. Sem ele o
 * worker reaproveita o material igual (cor, opacidade e faces) e a tela fica a mesma: os campos vão todos explícitos.
 */
/** Formato de uma imagem exportada (foto do relatório): tipo, qualidade do JPEG e largura máxima em pixels. */
export type FormatoImagem = { tipo: "image/png" | "image/jpeg"; qualidade?: number; larguraMax?: number };

/** O canvas reduzido para caber em `larguraMax` (mantém a proporção); sem limite ou já menor, o próprio. */
function reduzirCanvas(origem: HTMLCanvasElement, larguraMax?: number): HTMLCanvasElement {
  if (!larguraMax || origem.width <= larguraMax) return origem;
  const escala = larguraMax / origem.width;
  const destino = document.createElement("canvas");
  destino.width = Math.round(origem.width * escala);
  destino.height = Math.round(origem.height * escala);
  const ctx = destino.getContext("2d");
  if (!ctx) return origem;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(origem, 0, 0, destino.width, destino.height);
  return destino;
}

/** Cópia sobre fundo branco: o JPEG não tem transparência (o que é transparente sairia preto). */
function comFundoBranco(origem: HTMLCanvasElement): HTMLCanvasElement {
  const destino = document.createElement("canvas");
  destino.width = origem.width;
  destino.height = origem.height;
  const ctx = destino.getContext("2d");
  if (!ctx) return origem;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, destino.width, destino.height);
  ctx.drawImage(origem, 0, 0);
  return destino;
}

function materialFantasma(opacidade: number) {
  return {
    color: new THREE.Color(0xffffff),
    renderedFaces: RenderedFaces.TWO,
    opacity: opacidade,
    transparent: true,
    // A marca tira o fantasma da regra do vidro (`materialFisicoDe`).
    customId: MARCA_FANTASMA,
  };
}
const COR_DIFF_ADICIONADO = 0x22c55e; // verde — elemento novo na versão atual
const COR_DIFF_MOVIDO = 0xeab308; // âmbar — mesmo guid, centro deslocou > tolerância
/** Face cortada: preenchimento escuro e contorno quase preto, como o corte de um desenho. */
const COR_FACE_CORTE = 0x4b4f56;
const COR_CONTORNO_CORTE = 0x16181c;
/**
 * A face cortada fica este tanto (m) para o lado que continua à mostra: exatamente no plano, o próprio corte
 * (renderer.clippingPlanes vale para todo material) a descartaria pela metade.
 */
const AFASTAMENTO_FACE_CORTE = 0.002;
const LOTE_GEOMETRIAS_CLASH = 25;
const LIMITE_TRIANGULOS_CLASH_POR_ITEM = 20_000;
/** Lado (px CSS) do indicador de eixos no canto inferior direito. */
const TAMANHO_GIZMO = 96;
/** Modo andar: quanto o olhar gira por pixel arrastado (rad/px) — arrastar a largura da tela ≈ uma volta. */
const OLHAR_RAD_POR_PX = 0.004;
/** Modo andar: maior passo de tempo de um quadro (s) — a aba volta do segundo plano sem a câmera dar um salto. */
const DT_MAXIMO_ANDAR = 0.1;
/** Ao sair do andar, a órbita gira em torno de um ponto a esta distância (m) à frente do olho. */
const DISTANCIA_ALVO_SAIDA_ANDAR = 5;
const LOTE_PSETS = 100;
const LIMITE_PROPRIEDADES_POR_ELEMENTO = 256;
const LIMITE_PROPRIEDADES_POR_MODELO = 100_000;
const LIMITE_CARACTERES_PROPRIEDADES_MODELO = 20_000_000;
const LIMITE_CARACTERES_CAMPO_PSET = 512;

export type { AtributoItem, PsetItem };

export type SelecaoInfo = {
  modeloId: string;
  localId: number;
  guid: string | null;
  atributos: AtributoItem[];
  psets: PsetItem[];
  /** Ponto clicado no elemento (espaço IFC, Z para cima) — só na seleção por clique (`selecionarEm`). */
  ponto?: Vec3 | null;
};

export type EixoCorte = EixoIfc;

export type CorteConfig = {
  eixo: EixoCorte;
  /** Posição normalizada 0..1 ao longo do bbox global no eixo. */
  posicao: number;
  /** Inverte o lado mantido do corte. */
  invertido: boolean;
} | null;

export type EngineOpts = {
  /** Chamado após clique: item selecionado (ou null ao clicar no vazio). */
  onSelecionar?: (info: SelecaoInfo | null) => void;
  /** Entrou ou saiu do modo andar — também quando o motor sai sozinho (Esc, vista padrão, realinhamento). */
  onAndar?: (andando: boolean) => void;
  /** O giro automático parou sozinho (a pessoa mexeu na câmera, entrou no andar). */
  onGiro?: (girando: boolean) => void;
  /** Mudou se há visibilidade para desfazer (o botão e o menu acompanham). */
  onHistoricoVisibilidade?: (podeDesfazer: boolean) => void;
  /** O giro travava e o motor baixou a qualidade sozinho (a tela avisa e acompanha). */
  onQualidadeAutomatica?: (qualidade: QualidadeViewer) => void;
  /** A pessoa arrastou um lado da caixa de corte na tela (o motor já aplicou; a tela só acompanha). */
  onCaixaDeCorte?: (caixa: CaixaDeCorte) => void;
  /** Nível de qualidade inicial (a tela lê a escolha guardada; muda depois com `definirQualidade`). */
  qualidade?: QualidadeViewer;
  /** Fundo inicial (a tela lê a escolha guardada; muda depois com `definirFundo`). */
  fundo?: FundoViewer;
  /** Estilo inicial: cores do projeto ou apresentação (muda depois com `definirEstilo`). */
  estilo?: EstiloViewer;
};

/** Face cortada de um modelo: preenchimento + contorno, num grupo com a matriz do modelo do cálculo. */
type FaceDoCorte = { modeloId: string; grupo: THREE.Group; preenchimento: THREE.Mesh; contorno: THREE.LineSegments };

/**
 * Caixa de corte: o que fica à mostra em cada eixo do IFC (X, Y, Z), em fração 0–1 da caixa dos modelos. Seis planos
 * no lugar de um.
 */
export type CaixaDeCorte = { min: Vec3; max: Vec3 };

/** Câmera do Apontamento — persistida em espaço IFC (Z-up, metros). */
export type CameraApontamento = { position: Vec3; target: Vec3 };

/**
 * Etapa do "mover por pontos" / "alinhar por 2 pares" do realinhamento: qual clique
 * falta (null = desligado).
 */
export type EtapaPontos = "origem" | "destino" | "origem2" | "destino2" | null;

/** Modo de pontos do realinhamento: 1 par só desloca; 2 pares deslocam e giram. */
export type ModoPontos = "um-par" | "dois-pares";

/** Resultado do alinhamento por 2 pares, para a tela atualizar o giro e avisar escala. */
export type ResultadoAlinhamento = { graus: number; razaoDistancias: number } | { erro: string };

const ETAPAS: readonly Exclude<EtapaPontos, null>[] = ["origem", "destino", "origem2", "destino2"];

/** Um conflito (clash) entre um elemento do modelo A e um do modelo B. */
export type ConflitoView = {
  modeloIdA: string;
  localIdA: number;
  modeloIdB: string;
  localIdB: number;
  /** Menor penetração entre os 3 eixos (metros). */
  profundidade: number;
  /** Centro do volume de interseção, espaço three (mundo) — âncora de câmera/pin. */
  centro: { x: number; y: number; z: number };
  /** `malha` quando o par foi confirmado por triângulos; `aabb` inclui fallback sem geometria. */
  metodo: "aabb" | "malha";
  /** Classe IFC de cada lado (ex.: "IFCBEAM"), do índice do modelo; null se desconhecida. */
  categoriaA: string | null;
  categoriaB: string | null;
  /** Atributo Name do IFC de cada lado, quando o modelo informa. */
  nomeA: string | null;
  nomeB: string | null;
};

export type OpcoesClash = {
  /** Penetração mínima em metros (broadphase AABB). */
  tolerancia?: number;
  /** Refina os pares AABB por interseção de triângulos quando a geometria está disponível. */
  refinarPorMalha?: boolean;
  /** Progresso do refino por malha (pares conferidos / total) — o refino pode levar minutos. */
  onProgresso?: (feitos: number, total: number) => void;
  /** Só estes elementos do modelo A (Seleção A de um teste salvo); ausente = o modelo inteiro. */
  localIdsA?: readonly number[];
  /** Só estes elementos do modelo B; ausente = o modelo inteiro. */
  localIdsB?: readonly number[];
};

/** Como os dois elementos de um conflito aparecem ao selecioná-lo na lista (barra "Exibição"). */
export type ExibicaoConflito = {
  /** O resto do modelo: translúcido, escondido ou como está. */
  isolamento: "esmaecer" | "ocultar" | "nenhum";
  corA: number;
  corB: number;
};

// ── Medição ──────────────────────────────────────────────────
export type TipoMedicao = "distancia" | "angulo" | "area";

/** Estado exposto ao componente de UI a cada ponto capturado. */
export type ResultadoMedicaoView = {
  tipo: TipoMedicao;
  /** Quantidade de pontos capturados na medição atual. */
  pontos: number;
  /** True quando já dá para calcular (2 p/ distância, 3 p/ ângulo, área após finalizarArea()). */
  completo: boolean;
  /** Valor formatado pt-BR (metros/graus/m²), ou null se ainda não dá pra calcular. */
  rotulo: string | null;
  /** Componentes ΔX/ΔY/ΔZ (espaço IFC, Z-up) — só para "distancia" completa; senão null. */
  componentes: { dx: string; dy: string; dz: string } | null;
};

type EstadoMedicao = {
  tipo: TipoMedicao;
  pontos: Ponto3D[]; // espaço three (mundo)
  grupo: THREE.Group; // marcadores + linhas na cena
  onAtualizar: (r: ResultadoMedicaoView) => void;
  finalizado: boolean; // só relevante p/ "area" (fecha o polígono)
  /** O valor escrito no desenho (meio da linha, vértice do ângulo, centro da área); null = sem valor ainda. */
  rotulo: { texto: string; ponto: THREE.Vector3 } | null;
};

export class ViewerEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  /** A câmera em uso: uma das duas abaixo (`definirProjecao` troca). */
  private camera: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  /** A perspectiva fica sempre com a abertura e a proporção certas: as contas de enquadramento usam ela. */
  private perspectiva: THREE.PerspectiveCamera;
  private ortogonal: THREE.OrthographicCamera;
  private cameraDoFragments = new CameraDoFragments();
  /** Céu que ilumina (IBL) e o sol com sombra (`ambiente.ts`). */
  private luzDoCeu: THREE.WebGLRenderTarget;
  private sol: Sol;
  private _fundo: FundoViewer = "ceu";
  /** Refinar ao parar: quando a câmera mexeu por último, o pixel ratio do nível e o último quadro desenhado parado. */
  private ultimoMovimento = 0;
  private pixelRatioBase = 1;
  /** Giro automático em volta do alvo (rad/s); 0 = parado. */
  private giro = 0;
  /** Estilo da cena inteira para o shader (1 = Apresentação), o mesmo objeto em todo material. */
  private estiloTx: UniformNumero = { value: 0 };
  /** Pisos móveis: quanto cada nível de pavimento sobe (mundo); zero = pisos juntos. */
  private deslocamentoPisos: UniformVetor = { value: new THREE.Vector3() };
  /** Uniforms do mapa de famílias de cada material físico (o material é sempre de um modelo só). */
  private mapaDoMaterial = new Map<THREE.Material, UniformsDoMapa>();
  /** Mapa de famílias de cada modelo já classificado (textura de 1 byte por id local) e os materiais que o usam. */
  private mapaDoModelo = new Map<string, THREE.DataTexture | null>();
  private materiaisDoModelo = new Map<string, Set<THREE.Material>>();
  private controls: CameraControls;
  private clock = new THREE.Clock();
  private fragments: FragmentsModels;
  private modelos = new Map<string, FragmentsModel>();
  /** Índice de elementos por modelo (Onda 0) — computado sob demanda, invalidado ao descarregar. */
  private indiceCache = new Map<string, ElementoIndex[]>();
  /** Mesmo índice enriquecido com Psets, carregado só quando o painel de filtros pede. */
  private indicePsetsCache = new Map<string, ElementoIndex[]>();
  /**
   * Visibilidade é assíncrona no worker. Serializa e coalesce pedidos para uma
   * resposta antiga de filtro/árvore nunca sobrescrever a escolha mais recente.
   */
  private filaVisibilidade: Promise<void> = Promise.resolve();
  private revisaoVisibilidade = 0;
  private medicao: EstadoMedicao | null = null;
  /** Marcador visual do snap (vértice/aresta) sob o mouse — medição e arraste de realinhamento. */
  private snapMarker: THREE.Mesh | null = null;
  /** Evita raycasts de snap concorrentes (pointermove dispara mais rápido que a resposta assíncrona). */
  private snapHoverOcupado = false;
  private selecao = new Map<string, Set<number>>(); // modeloId → localIds
  private planosCorte: THREE.Plane[] = [];
  private raf = 0;
  private resizeObs: ResizeObserver;
  private destruido = false;
  private opts: EngineOpts;
  private frameCallbacks = new Set<() => void>();
  /** UploadIds que o próprio rodarDiff trouxe à cena (não estavam carregados) — descarregados de verdade ao sair do diff. */
  private diffCarregados = new Set<string>();
  // Gizmo de eixos (canto inferior-direito) — cena/câmera próprias, rotulado em
  // convenção IFC (Z para cima), como no AutoCAD. Ver criarGizmoEixos/renderGizmo.
  private gizmoScene: THREE.Scene | null = null;
  private gizmoCamera: THREE.OrthographicCamera | null = null;
  private gizmoRoot: THREE.Group | null = null;
  private _qualidade: QualidadeViewer;
  /** Contorno e sombra nos cantos do nível Alta; null nos outros (desenho direto pelo renderer). */
  private pos: PosProcessamento | null = null;
  /** Face cortada por modelo — só existe com corte ativo. */
  private faces = new Map<string, FaceDoCorte>();
  /** Descarta resultado de cálculo da face já superado por outro corte/visibilidade. */
  private revisaoFace = 0;
  private timerFace: ReturnType<typeof setTimeout> | null = null;
  /** Modelo em destaque (`destacarModelo`) — a face dos outros fica translúcida como eles. */
  private focoDestaque: string | null = null;
  // Só a frente: a geometria da face já traz os dois lados (`faceDosDoisLados`), um de cada vez à mostra.
  private materialFace = new THREE.MeshBasicMaterial({
    color: COR_FACE_CORTE,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  private materialFaceFantasma = new THREE.MeshBasicMaterial({
    color: COR_FACE_CORTE,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
  });
  private materialContorno = new THREE.LineBasicMaterial({ color: COR_CONTORNO_CORTE });

  constructor(container: HTMLElement, opts: EngineOpts = {}) {
    this.container = container;
    this.opts = opts;

    this._qualidade = opts.qualidade ?? "normal";
    const perfil = perfilDaQualidade(this._qualidade);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.pixelRatioBase = Math.min(window.devicePixelRatio, perfil.pixelRatioMaximo);
    this.renderer.setPixelRatio(this.pixelRatioBase);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.localClippingEnabled = true;
    // Tons como os de uma câmera: o branco do reboco não estoura sob o sol e o céu.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    // O mapa de sombra fica sempre ligado; quem decide se há sombra é a luz (o Leve desliga nela).
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.luzDoCeu = criarLuzDoCeu(this.renderer);
    this.scene.environment = this.luzDoCeu.texture;
    this.scene.environmentIntensity = INTENSIDADE_AMBIENTE;
    this.sol = new Sol(this.scene);
    this.sol.definirSombra(perfil.sombra);
    this.definirFundo(opts.fundo ?? "ceu");

    this.perspectiva = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      5000,
    );
    this.perspectiva.position.set(25, 20, 25);
    this.camera = this.perspectiva;
    this.ortogonal = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000);
    this.controls = new CameraControls(this.camera, this.renderer.domElement);
    // A pessoa pegou a câmera: o giro automático para.
    this.controls.addEventListener("controlstart", () => this.definirGiro(false));
    // O giro em volta de um ponto (`setOrbitPoint`) desloca a câmera do alvo (focal offset). Parada a câmera, o
    // deslocamento vira pose comum — senão o andar, as vistas e o enquadrar partem de uma câmera fora do lugar.
    this.controls.addEventListener("sleep", () => this.assentarDeslocamentoFocal());
    this.controls.dollyToCursor = true;

    this.fragments = new FragmentsModels("/fragments-worker.mjs");
    this.fragments.settings.graphicsQuality = perfil.qualidadeGrafica;
    // Todo material que o fragments cria (Lambert, com a cor do IFC) vira físico na própria lista, antes de qualquer
    // malha usá-lo: a seleção, o fantasma e as cores do diff também passam por aqui.
    const materiais = this.fragments.models.materials.list as unknown as Map<number, THREE.Material>;
    this.fragments.models.materials.list.onItemSet.add(({ key, value }) => {
      if (!(value instanceof THREE.MeshLambertMaterial)) return;
      this.quadrosParaConferir = 30;
      const fisico = materialFisico(value);
      const mapa: UniformsDoMapa = {
        mapa: { value: null },
        tamanho: { value: new THREE.Vector2(1, 0) },
        pisos: { value: null },
        tamanhoPisos: { value: new THREE.Vector2(1, 0) },
        cor: { value: new THREE.Vector4(0, 0, 0, 0) },
      };
      aplicarTexturaProcedural(fisico, mapa, this.estiloTx, this.deslocamentoPisos);
      this.mapaDoMaterial.set(fisico, mapa);
      Map.prototype.set.call(materiais, key, fisico);
      value.dispose();
    });
    this.estiloTx.value = opts.estilo === "apresentacao" ? 1 : 0;

    this.resizeObs = new ResizeObserver(() => this.redimensionar());
    this.resizeObs.observe(container);

    this.criarGizmoEixos();
    this.ligarArrasteDaCaixa();
    if (perfil.posProcessamento) this.ligarPosProcessamento();

    const loop = () => {
      if (this.destruido) return;
      this.raf = requestAnimationFrame(loop);
      const delta = this.clock.getDelta();
      if (this.andar) this.quadroDoAndar(Math.min(delta, DT_MAXIMO_ANDAR));
      if (this.giro) void this.controls.rotate(this.giro * Math.min(delta, 0.1), 0, false);
      const mexeu = this.controls.update(delta);
      if (mexeu && !this.giro) this.medirQuadro(delta);
      this.sincronizarCameraDoFragments();
      void this.fragments.update(); // a lib limita a taxa internamente (maxUpdateRate)
      this.conferirMateriaisNovos();
      const agora = performance.now();
      // Ferramentas que mexem na tela sem mexer na câmera (andar, realinhar, medir) contam como movimento.
      if (mexeu || this.andar || this.realinhar || this.medicao) this.ultimoMovimento = agora;
      this.refinarAoParar(agora - this.ultimoMovimento > ESPERA_PARA_REFINAR_MS);
      this.atualizarTrechos();
      this.desenharQuadro(delta);
      this.renderGuiaCaixa();
      this.renderGizmo();
      if (this.medicao) this.posicionarRotuloMedicao();
      if (this.snapMarker?.visible) this.posicionarEtiquetaSnap();
      if (this.andar && this.miniMapa) {
        this.miniMapa.desenhar(this.renderer, this.modelosDaPlanta, this.planosCorte, this.andar.estado.pos, this.andar.estado.yaw);
      }
      this.conferirFacesDoCorte();
      for (const cb of this.frameCallbacks) cb();
    };
    loop();
  }

  // ── Modelos ────────────────────────────────────────────────

  get modelosCarregados(): string[] {
    return [...this.modelos.keys()];
  }

  /** Baixa o .frag (rota autenticada) e adiciona o modelo à cena. */
  async carregarModelo(modeloId: string, url: string): Promise<void> {
    if (this.modelos.has(modeloId) || this.destruido) return;
    const resp = await fetch(url);
    if (!resp.ok) {
      const corpo = (await resp.json().catch(() => null)) as { error?: string } | null;
      throw new Error(corpo?.error ?? `Falha ao baixar o modelo (${resp.status}).`);
    }
    const buffer = await resp.arrayBuffer();
    if (this.destruido) return;

    const model = await this.fragments.load(buffer, { modelId: modeloId, camera: this.cameraParaFragments() });
    if (this.destruido) {
      await this.fragments.disposeModel(modeloId);
      return;
    }
    model.useCamera(this.cameraParaFragments()); // a de agora: a projeção pode ter mudado durante o download
    model.getClippingPlanesEvent = () => this.planosCorte;
    this.scene.add(model.object);
    this.modelos.set(modeloId, model);
    this.ligarMalhasDoModelo(modeloId, model.object);
    await this.fragments.update(true);
    this.aoMudarCaixaDosModelos();
    this.aoMudarModelosDosPisos();
    if (this.estiloTx.value === 1) void this.classificarModelo(modeloId);
    this.agendarFacesDoCorte();
    // Andando, o modelo que entra não mexe na câmera.
    if (this.modelos.size === 1 && !this.andar) await this.enquadrar();
  }

  async descarregarModelo(modeloId: string): Promise<void> {
    const model = this.modelos.get(modeloId);
    if (!model) return;
    this.modelos.delete(modeloId);
    this.selecao.delete(modeloId);
    this.indiceCache.delete(modeloId);
    this.nomesCache.delete(modeloId);
    this.indicePsetsCache.delete(modeloId);
    this.scene.remove(model.object);
    this.removerFacesDoModelo(modeloId);
    await this.fragments.disposeModel(modeloId);
    this.aoMudarCaixaDosModelos();
    this.mapaDePisos.get(modeloId)?.dispose();
    this.mapaDePisos.delete(modeloId);
    const trechos = this.trechosDosModelos.get(modeloId);
    if (trechos) {
      this.scene.remove(trechos.grupo);
      trechos.dispose();
      this.trechosDosModelos.delete(modeloId);
    }
    this.materiaisDoPick.get(modeloId)?.material.dispose();
    this.materiaisDoPick.delete(modeloId);
    this.corDoModelo.delete(modeloId);
    this.aoMudarModelosDosPisos();
    this.desligarMalhas.get(modeloId)?.();
    this.desligarMalhas.delete(modeloId);
    // O fragments descartou os materiais do modelo; o mapa e a referência deles saem daqui.
    this.mapaDoModelo.get(modeloId)?.dispose();
    this.mapaDoModelo.delete(modeloId);
    void this.foraDaPlantaCache.get(modeloId)?.then((f) => f.textura?.dispose());
    this.foraDaPlantaCache.delete(modeloId);
    this.materiaisDoModelo.delete(modeloId);
    this.lodDoModelo.delete(modeloId);
    const vivos = new Set(materiaisDoFragments(this.fragments));
    for (const material of [...this.mapaDoMaterial.keys()]) {
      if (!vivos.has(material)) this.mapaDoMaterial.delete(material);
    }
  }

  // ── Estilo (cores do projeto × apresentação) ─────────────────

  get estilo(): EstiloViewer {
    return this.estiloTx.value === 1 ? "apresentacao" : "projeto";
  }

  /** Liga ou desliga a textura de apresentação (sem recompilar: é um uniform). Classifica o que falta na primeira vez. */
  definirEstilo(estilo: EstiloViewer): void {
    if (this.destruido) return;
    this.estiloTx.value = estilo === "apresentacao" ? 1 : 0;
    if (estilo === "apresentacao") {
      for (const modeloId of this.modelos.keys()) {
        if (!this.mapaDoModelo.has(modeloId)) void this.classificarModelo(modeloId);
      }
    }
  }

  /**
   * Família de cada elemento do modelo (parede, laje, porta…), num mapa por id local que o shader lê. Roda uma vez por
   * modelo, depois de abrir, e só quando a apresentação está (ou fica) ligada.
   */
  private async classificarModelo(modeloId: string): Promise<void> {
    const model = this.modelos.get(modeloId);
    if (!model || this.mapaDoModelo.has(modeloId)) return;
    this.mapaDoModelo.set(modeloId, null);
    let mapa: ReturnType<typeof mapaDeFamilias> = null;
    try {
      const porFamilia = localIdsPorFamilia(await model.getItemsOfCategories(CLASSES_POR_FAMILIA.map((c) => c.classes)));
      // O vértice traz o id do ITEM de geometria (um elemento pode ter vários); o worker do fragments dá os itens de
      // cada id local (`getItemIdsByLocalIds`, sem método público no modelo).
      const itensPorFamilia = new Map<number, number[]>();
      for (const [familia, localIds] of porFamilia) {
        const itens = (await model.threads.invoke(model.modelId, "getItemIdsByLocalIds", [localIds])) as number[];
        if (this.modelos.get(modeloId) !== model) return;
        itensPorFamilia.set(familia, Array.isArray(itens) ? itens : []);
      }
      mapa = mapaDeFamilias(itensPorFamilia);
    } catch {
      // Sem classificação o modelo fica sem textura (as cores continuam); não vale um erro na tela.
    }
    if (this.modelos.get(modeloId) !== model || !mapa) return;
    const textura = new THREE.DataTexture(mapa.dados, mapa.largura, mapa.altura, THREE.RedFormat, THREE.UnsignedByteType);
    textura.needsUpdate = true;
    this.mapaDoModelo.set(modeloId, textura);
    for (const material of this.materiaisDoModelo.get(modeloId) ?? []) this.ligarMapaNoMaterial(material, textura);
  }

  // ── Cor única por modelo ───────────────────────────────────

  /** Cor única de cada modelo (hex); fora do mapa = as cores do IFC. */
  private corDoModelo = new Map<string, number>();

  /**
   * Pinta o modelo inteiro de uma cor (vermelho na estrutura, amarelo na elétrica…) para reconhecer a disciplina e as
   * interferências de relance; null volta às cores do IFC. Seleção, realce, conflito, diff e fantasma ficam nas cores
   * deles (são materiais marcados). O vidro continua translúcido, só que na cor do modelo.
   */
  definirCorModelo(modeloId: string, cor: number | null): void {
    if (cor === null) this.corDoModelo.delete(modeloId);
    else this.corDoModelo.set(modeloId, cor);
    for (const material of this.materiaisDoModelo.get(modeloId) ?? []) this.ligarCorNoMaterial(material, cor);
    for (const material of this.lodDoModelo.get(modeloId) ?? []) this.ligarCorNoLod(material, cor);
  }

  private ligarCorNoMaterial(material: THREE.Material, cor: number | null): void {
    const uniforms = this.mapaDoMaterial.get(material);
    if (!uniforms) return;
    const marca = (material.userData as { customId?: string } | undefined)?.customId;
    if (cor === null || marca) {
      uniforms.cor.value.set(0, 0, 0, 0);
      return;
    }
    const c = new THREE.Color(cor);
    uniforms.cor.value.set(c.r, c.g, c.b, 1);
  }

  private ligarPisosNoMaterial(material: THREE.Material, textura: THREE.DataTexture | null): void {
    const uniforms = this.mapaDoMaterial.get(material);
    if (!uniforms) return;
    uniforms.pisos.value = textura;
    uniforms.tamanhoPisos.value.set(textura?.image.width ?? 1, textura ? textura.image.height : 0);
  }

  private ligarMapaNoMaterial(material: THREE.Material, textura: THREE.DataTexture | null): void {
    const uniforms = this.mapaDoMaterial.get(material);
    if (!uniforms) return;
    uniforms.mapa.value = textura;
    uniforms.tamanho.value.set(textura?.image.width ?? 1, textura ? textura.image.height : 0);
  }


  /**
   * As malhas do modelo (o fragments vai criando conforme a vista): fazem e recebem sombra — a de longe (LOD, shader
   * próprio) fica fora, o vidro recebe mas não faz — e os materiais delas passam a ler o mapa de famílias do modelo.
   */
  private ligarMalhasDoModelo(modeloId: string, objeto: THREE.Object3D): void {
    const ligar = (o: THREE.Object3D) => this.ligarMalha(modeloId, o);
    objeto.traverse(ligar);
    const aoEntrar = (e: { child: THREE.Object3D }) => {
      // Malha que chega depois de o modelo sair não é mais deste engine.
      if (this.modelos.has(modeloId)) e.child.traverse(ligar);
    };
    objeto.addEventListener("childadded", aoEntrar);
    this.desligarMalhas.set(modeloId, () => objeto.removeEventListener("childadded", aoEntrar));
  }

  private ligarMalha(modeloId: string, o: THREE.Object3D): void {
    const malha = o as THREE.Mesh & { geometry?: { isLODGeometry?: boolean } };
    if (!malha.isMesh) return;
    if (malha.geometry?.isLODGeometry) {
      this.ligarMalhaDeLonge(modeloId, malha);
      return;
    }
    malha.castShadow = fazSombra(malha.material);
    malha.receiveShadow = true;
    if (this.pisosAplicados) malha.frustumCulled = false;
    let materiais = this.materiaisDoModelo.get(modeloId);
    if (!materiais) this.materiaisDoModelo.set(modeloId, (materiais = new Set()));
    for (const material of Array.isArray(malha.material) ? malha.material : [malha.material]) {
      if (materiais.has(material)) continue;
      materiais.add(material);
      this.ligarMapaNoMaterial(material, this.mapaDoModelo.get(modeloId) ?? null);
      this.ligarPisosNoMaterial(material, this.mapaDePisos.get(modeloId) ?? null);
      this.ligarCorNoMaterial(material, this.corDoModelo.get(modeloId) ?? null);
      const op = this.opacidadeDoModelo.get(modeloId);
      if (op != null) this.aplicarOpacidade(material, op);
    }
  }

  /** Materiais do desenho de longe (LOD, shader próprio do fragments) de cada modelo: recebem só a cor do modelo. */
  private lodDoModelo = new Map<string, Set<THREE.Material>>();

  private ligarMalhaDeLonge(modeloId: string, malha: THREE.Mesh): void {
    let materiais = this.lodDoModelo.get(modeloId);
    if (!materiais) this.lodDoModelo.set(modeloId, (materiais = new Set()));
    for (const material of Array.isArray(malha.material) ? malha.material : [malha.material]) {
      if (materiais.has(material)) continue;
      materiais.add(material);
      this.ligarCorNoLod(material, this.corDoModelo.get(modeloId) ?? null);
    }
  }

  /** O elemento visto de longe vira linha/caixa no shader do fragments: a cor única do modelo vale lá também. */
  private ligarCorNoLod(material: THREE.Material, cor: number | null): void {
    const lod = material as THREE.Material & { isLodMaterial?: boolean; lodColor?: THREE.Color };
    if (!lod.isLodMaterial || !lod.lodColor) return;
    const dados = lod.userData as { customId?: string; corOriginal?: THREE.Color };
    if (dados.customId) return; // realce, fantasma: ficam nas cores deles
    dados.corOriginal ??= lod.lodColor.clone();
    lod.lodColor = cor === null ? dados.corOriginal.clone() : new THREE.Color(cor);
  }

  /** Quadros que ainda conferem as malhas depois de entrar material novo no fragments. */
  private quadrosParaConferir = 0;

  /**
   * O realce (seleção, conflito, diff) entra como material NOVO numa malha que já existe — sem malha nova, ninguém
   * ligava nele o mapa dos pisos, a cor do modelo nem a família: a seleção aparecia no lugar de verdade com os pisos
   * afastados. Quando entra material novo no fragments, as malhas de todos os modelos são conferidas de novo por alguns
   * quadros (a malha recebe o material na montagem seguinte do fragments, não no mesmo instante).
   */
  private conferirMateriaisNovos(): void {
    if (this.quadrosParaConferir <= 0) return;
    this.quadrosParaConferir--;
    for (const [modeloId, model] of this.modelos) model.object.traverse((o) => this.ligarMalha(modeloId, o));
  }

  /** Tira o ouvinte de malhas novas de cada modelo (sai junto com o modelo). */
  private desligarMalhas = new Map<string, () => void>();

  // ── Seleção ────────────────────────────────────────────────

  /**
   * Raycast no clique (coordenadas de client). Seleciona o item mais próximo
   * entre todos os modelos; `acumular` (shift) adiciona à seleção atual.
   */
  async selecionarEm(clientX: number, clientY: number, acumular = false): Promise<SelecaoInfo | null> {
    const mouse = new THREE.Vector2(clientX, clientY);
    const dom = this.renderer.domElement;

    let melhor: { modeloId: string; localId: number; distancia: number; ponto: Vec3 | null } | null = null;
    if (this.pisosSeparados) {
      // Pisos afastados: o elemento desenhado sob o mouse (sem ponto — o lugar de verdade não é o da tela).
      const sob = await this.elementoSobPixel(clientX, clientY);
      if (sob) melhor = { ...sob, distancia: 0, ponto: null };
    } else {
      for (const [modeloId, model] of this.modelos) {
        const hit = await model.raycast({ camera: this.camera, mouse, dom });
        if (hit && (melhor === null || hit.distance < melhor.distancia)) {
          const p = hit.point;
          melhor = { modeloId, localId: hit.localId, distancia: hit.distance, ponto: p ? threeParaIfc([p.x, p.y, p.z]) : null };
        }
      }
    }

    if (!acumular) await this.limparSelecao(false);
    if (!melhor) {
      this.opts.onSelecionar?.(null);
      return null;
    }

    const ids = this.selecao.get(melhor.modeloId) ?? new Set<number>();
    ids.add(melhor.localId);
    this.selecao.set(melhor.modeloId, ids);

    const model = this.modelos.get(melhor.modeloId)!;
    await model.highlight([melhor.localId], {
      color: new THREE.Color(COR_SELECAO),
      renderedFaces: RenderedFaces.TWO,
      opacity: 1,
      transparent: false,
      customId: MARCA_REALCE,
    });
    await this.fragments.update(true);

    this.atualizarCentroDaSelecao();
    const info = { ...(await this.montarInfo(melhor.modeloId, melhor.localId)), ponto: melhor.ponto };
    this.opts.onSelecionar?.(info);
    return info;
  }

  /** Centro da caixa da seleção: com algo selecionado, o giro é em volta dele (não do ponto sob o cursor). */
  private centroDaSelecao: THREE.Vector3 | null = null;
  private revisaoCentroDaSelecao = 0;

  private atualizarCentroDaSelecao(): void {
    const revisao = ++this.revisaoCentroDaSelecao;
    if (!this.temSelecao) {
      this.centroDaSelecao = null;
      return;
    }
    void (async () => {
      const box = new THREE.Box3();
      try {
        for (const [modeloId, ids] of this.selecao) {
          const model = this.modelos.get(modeloId);
          if (!model || ids.size === 0) continue;
          box.union(await model.getMergedBox([...ids]));
        }
      } catch {
        return;
      }
      if (revisao !== this.revisaoCentroDaSelecao) return;
      this.centroDaSelecao = box.isEmpty() ? null : box.getCenter(new THREE.Vector3());
    })();
  }

  /**
   * O caminho sem ponteiro da seleção (teclado, leitor de tela): o mesmo raycast do clique, no centro do canvas — o que
   * está no meio da vista. Nada ali = `null` (e a seleção é limpa, como um clique no vazio).
   */
  async selecionarNoCentro(): Promise<SelecaoInfo | null> {
    const r = this.renderer.domElement.getBoundingClientRect();
    return this.selecionarEm(r.left + r.width / 2, r.top + r.height / 2);
  }

  async limparSelecao(notificar = true): Promise<void> {
    for (const [modeloId, ids] of this.selecao) {
      const model = this.modelos.get(modeloId);
      if (model && ids.size > 0) await model.resetHighlight([...ids]);
    }
    this.selecao.clear();
    this.atualizarCentroDaSelecao();
    await this.fragments.update(true);
    if (notificar) this.opts.onSelecionar?.(null);
  }

  get temSelecao(): boolean {
    for (const ids of this.selecao.values()) if (ids.size > 0) return true;
    return false;
  }

  /** GUIDs IFC de localIds explícitos de UM modelo — usado pelo clash (#1) pra virar apontamento. */
  async guidsPorLocalIds(modeloId: string, localIds: number[]): Promise<string[]> {
    const model = this.modelos.get(modeloId);
    if (!model || localIds.length === 0) return [];
    const res = await model.getGuidsByLocalIds(localIds);
    return res.filter((g): g is string => g != null);
  }

  /** GUID de cada localId de UM modelo, alinhado (teste de conflito salvo); item sem GUID fica fora do mapa. */
  async mapaDeGuids(modeloId: string, localIds: readonly number[]): Promise<Map<number, string>> {
    const mapa = new Map<number, string>();
    const model = this.modelos.get(modeloId);
    if (!model || localIds.length === 0) return mapa;
    const res = await model.getGuidsByLocalIds([...localIds]);
    localIds.forEach((id, i) => {
      const g = res[i];
      if (g) mapa.set(id, g);
    });
    return mapa;
  }

  /** localId de cada GUID num modelo carregado, alinhado; GUID que o modelo não tem = null. */
  async localIdsDosGuids(modeloId: string, guids: readonly string[]): Promise<(number | null)[]> {
    const model = this.modelos.get(modeloId);
    if (!model || guids.length === 0) return guids.map(() => null);
    const res = await model.getLocalIdsByGuids([...guids]);
    return guids.map((_, i) => res[i] ?? null);
  }

  /**
   * Resolve, entre os modelos CARREGADOS, qual contém mais dos guids informados —
   * usado pelo import BCF (#3) pra ancorar cada tópico automaticamente. Null se
   * nenhum modelo carregado tiver ao menos 1 guid em comum (o chamador cai pro
   * fallback escolhido pelo usuário).
   */
  async resolverModeloPorGuids(guids: string[]): Promise<{ modeloId: string; encontrados: number } | null> {
    if (guids.length === 0) return null;
    let melhor: { modeloId: string; encontrados: number } | null = null;
    for (const [modeloId, model] of this.modelos) {
      const ids = await model.getLocalIdsByGuids(guids);
      const encontrados = ids.filter((id) => id != null).length;
      if (encontrados > 0 && (!melhor || encontrados > melhor.encontrados)) {
        melhor = { modeloId, encontrados };
      }
    }
    return melhor;
  }

  /** GUIDs IFC da seleção atual (âncora dos apontamentos, F3). */
  async guidsDaSelecao(): Promise<string[]> {
    const guids: string[] = [];
    for (const [modeloId, ids] of this.selecao) {
      const model = this.modelos.get(modeloId);
      if (!model || ids.size === 0) continue;
      const res = await model.getGuidsByLocalIds([...ids]);
      for (const g of res) if (g) guids.push(g);
    }
    return guids;
  }

  /** modeloId (== uploadId) do primeiro elemento selecionado — usado para gravar o Apontamento. */
  modeloPrimarioDaSelecao(): string | null {
    for (const [modeloId, ids] of this.selecao) if (ids.size > 0) return modeloId;
    return null;
  }

  /**
   * Seleciona por GUID IFC (deep-link `?apontamento=N`, F3). Procura os GUIDs em
   * TODOS os modelos carregados no momento — por isso o chamador deve garantir
   * que o modelo âncora do apontamento já foi carregado antes de chamar isto.
   */
  async selecionarPorGuids(guids: string[], notificar = true): Promise<SelecaoInfo | null> {
    await this.limparSelecao(false);
    if (guids.length === 0) {
      if (notificar) this.opts.onSelecionar?.(null);
      return null;
    }
    let primeiraInfo: SelecaoInfo | null = null;
    for (const [modeloId, model] of this.modelos) {
      const localIds = (await model.getLocalIdsByGuids(guids)).filter((id): id is number => id != null);
      if (localIds.length === 0) continue;
      const ids = this.selecao.get(modeloId) ?? new Set<number>();
      for (const id of localIds) ids.add(id);
      this.selecao.set(modeloId, ids);
      await model.highlight(localIds, {
        color: new THREE.Color(COR_SELECAO),
        renderedFaces: RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
        customId: MARCA_REALCE,
      });
      if (!primeiraInfo) primeiraInfo = await this.montarInfo(modeloId, localIds[0]);
    }
    this.atualizarCentroDaSelecao();
    await this.fragments.update(true);
    if (notificar) this.opts.onSelecionar?.(primeiraInfo);
    return primeiraInfo;
  }

  // ── Visibilidade ───────────────────────────────────────────

  private enfileirarVisibilidade(operacao: () => Promise<void>): Promise<void> {
    const revisao = ++this.revisaoVisibilidade;
    const atual = this.filaVisibilidade
      .catch(() => {
        // Uma falha anterior é entregue ao seu chamador, mas não envenena a fila.
      })
      .then(async () => {
        if (this.destruido || revisao !== this.revisaoVisibilidade) return;
        await operacao();
        this.agendarFacesDoCorte();
        void this.atualizarOcultosDosTrechos();
      });
    this.filaVisibilidade = atual;
    return atual;
  }

  /** Mostra só a seleção (nos modelos sem seleção, esconde tudo). */
  async isolarSelecao(): Promise<void> {
    if (!this.temSelecao) return;
    const selecao = new Map([...this.selecao].map(([id, ids]) => [id, [...ids]]));
    await this.enfileirarVisibilidade(async () => {
      await this.guardarVisibilidade();
      for (const [modeloId, model] of this.modelos) {
        const ids = selecao.get(modeloId);
        await model.setVisible(undefined, false);
        if (ids && ids.length > 0) await model.setVisible(ids, true);
      }
      await this.fragments.update(true);
    });
  }

  async ocultarSelecao(): Promise<void> {
    if (this.temSelecao) await this.enfileirarVisibilidade(() => this.guardarVisibilidade());
    for (const [modeloId, ids] of this.selecao) {
      const model = this.modelos.get(modeloId);
      if (model && ids.size > 0) await model.setVisible([...ids], false);
    }
    await this.limparSelecao();
    this.agendarFacesDoCorte();
  }

  async mostrarTudo(): Promise<void> {
    await this.enfileirarVisibilidade(async () => {
      await this.guardarVisibilidade();
      for (const model of this.modelos.values()) {
        await model.setVisible(undefined, true);
      }
      await this.fragments.update(true);
    });
  }

  // ── Desfazer visibilidade ─────────────────────────────────

  private historicoVisibilidade: FotoVisibilidade[] = [];

  get podeDesfazerVisibilidade(): boolean {
    return this.historicoVisibilidade.length > 0;
  }

  /** Foto do que está escondido agora (antes de isolar/ocultar/mostrar), para o "Desfazer visibilidade". */
  private async guardarVisibilidade(): Promise<void> {
    const foto = new Map<string, number[]>();
    for (const [modeloId, model] of this.modelos) foto.set(modeloId, await model.getItemsByVisibility(false));
    const antes = this.podeDesfazerVisibilidade;
    this.historicoVisibilidade = empilharVisibilidade(this.historicoVisibilidade, foto);
    if (!antes) this.opts.onHistoricoVisibilidade?.(true);
  }

  /** Volta a visibilidade de antes da última mudança (isolar, ocultar, mostrar tudo, filtro). */
  async desfazerVisibilidade(): Promise<boolean> {
    const foto = this.historicoVisibilidade.pop();
    if (!foto) return false;
    if (!this.podeDesfazerVisibilidade) this.opts.onHistoricoVisibilidade?.(false);
    await this.enfileirarVisibilidade(async () => {
      for (const [modeloId, model] of this.modelos) {
        await model.setVisible(undefined, true);
        const escondidos = foto.get(modeloId);
        if (escondidos && escondidos.length > 0) await model.setVisible([...escondidos], false);
      }
      await this.fragments.update(true);
    });
    return true;
  }

  // ── Enquadrar a seleção, área, passar o mouse ───────────────

  /** Enquadra a seleção (a caixa de todos os elementos selecionados); sem seleção, o modelo. */
  async enquadrarSelecao(): Promise<void> {
    const box = new THREE.Box3();
    for (const [modeloId, ids] of this.selecao) {
      const model = this.modelos.get(modeloId);
      if (!model || ids.size === 0) continue;
      model.object.updateWorldMatrix(true, true);
      box.union(await model.getMergedBox([...ids]));
    }
    if (box.isEmpty()) return this.enquadrar();
    this.encerrarAndar();
    // Folga: elemento pequeno não enche a tela inteira.
    const esfera = box.getBoundingSphere(new THREE.Sphere());
    esfera.radius = Math.max(esfera.radius * 1.4, 0.5);
    await this.controls.fitToSphere(esfera, true);
  }

  /**
   * Seleciona os elementos visíveis cujo centro cai no retângulo da tela (coordenadas de client). `acumular` soma à
   * seleção. Devolve quantos entraram.
   */
  async selecionarArea(r: Retangulo, acumular: boolean): Promise<number> {
    const dom = this.renderer.domElement.getBoundingClientRect();
    if (!acumular) await this.limparSelecao(false);
    let total = 0;
    let primeiro: { modeloId: string; localId: number } | null = null;
    const v = new THREE.Vector3();
    const centro = new THREE.Vector3();
    for (const [modeloId, model] of this.modelos) {
      const ids = await model.getItemsByVisibility(true);
      if (ids.length === 0) continue;
      model.object.updateWorldMatrix(true, true);
      const caixas = await model.getBoxes(ids);
      const centros = caixas.map((c) => {
        if (!c || c.isEmpty()) return null;
        c.getCenter(centro);
        v.copy(centro).project(this.camera);
        if (v.z < -1 || v.z > 1) return null;
        return { x: dom.left + ((v.x + 1) / 2) * dom.width, y: dom.top + ((1 - v.y) / 2) * dom.height };
      });
      const dentro = dentroDaArea(centros, r).map((i) => ids[i]);
      if (dentro.length === 0) continue;
      const selecionados = this.selecao.get(modeloId) ?? new Set<number>();
      for (const id of dentro) selecionados.add(id);
      this.selecao.set(modeloId, selecionados);
      await model.highlight(dentro, {
        color: new THREE.Color(COR_SELECAO),
        renderedFaces: RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
        customId: MARCA_REALCE,
      });
      total += dentro.length;
      primeiro ??= { modeloId, localId: dentro[0] };
    }
    await this.fragments.update(true);
    this.atualizarCentroDaSelecao();
    this.opts.onSelecionar?.(primeiro ? await this.montarInfo(primeiro.modeloId, primeiro.localId) : null);
    return total;
  }

  /** Passar o mouse: o elemento sob o cursor (para o destaque) e o ponto dele (o giro passa a ser em volta dele). */
  private sobCursor: {
    modeloId: string | null;
    localId: number | null;
    ponto: THREE.Vector3 | null;
    x: number;
    y: number;
    t: number;
  } = { modeloId: null, localId: null, ponto: null, x: 0, y: 0, t: 0 };
  private consultandoCursor = false;
  private ultimaConsultaCursor = 0;
  /** Realce de conflito do clash na tela: o destaque do mouse fica fora para não apagar o vermelho dele. */
  private conflitoRealcado = false;

  /** O destaque do mouse só quando nada mais pinta elementos (diff, destaque de disciplina, conflito, ferramentas). */
  private get destaqueDoMouseLivre(): boolean {
    return (
      !this.andar &&
      !this.realinhar &&
      !this.medicao &&
      this.focoDestaque == null &&
      this.diffCarregados.size === 0 &&
      !this.conflitoRealcado
    );
  }

  /**
   * O cursor andou sobre o canvas (coordenadas de client): mede o que está embaixo (no máximo a cada 80 ms, uma medida
   * por vez) e realça o elemento, sem mexer na seleção.
   */
  aoMoverCursor(clientX: number, clientY: number): void {
    const agora = performance.now();
    if (this.pisosSeparados) return;
    if (this.consultandoCursor || agora - this.ultimaConsultaCursor < 80 || this.destruido) return;
    this.consultandoCursor = true;
    this.ultimaConsultaCursor = agora;
    const mouse = new THREE.Vector2(clientX, clientY);
    const dom = this.renderer.domElement;
    void (async () => {
      let melhor: { modeloId: string; localId: number; distancia: number; ponto: THREE.Vector3 } | null = null;
      try {
        for (const [modeloId, model] of this.modelos) {
          const hit = await model.raycast({ camera: this.camera, mouse, dom });
          if (hit && (melhor === null || hit.distance < melhor.distancia)) {
            melhor = { modeloId, localId: hit.localId, distancia: hit.distance, ponto: hit.point.clone() };
          }
        }
        await this.trocarDestaqueDoMouse(melhor?.modeloId ?? null, melhor?.localId ?? null);
        this.sobCursor = {
          modeloId: melhor?.modeloId ?? null,
          localId: melhor?.localId ?? null,
          ponto: melhor?.ponto ?? null,
          x: clientX,
          y: clientY,
          t: performance.now(),
        };
      } catch {
        // Sem medida, fica o destaque anterior.
      } finally {
        this.consultandoCursor = false;
      }
    })();
  }

  /** O cursor saiu do canvas: tira o destaque. */
  aoSairCursor(): void {
    this.sobCursor = { ...this.sobCursor, ponto: null };
    void this.trocarDestaqueDoMouse(null, null);
  }

  private destaqueDoMouse: { modeloId: string; localId: number } | null = null;

  /** As trocas do realce do mouse vão em fila: realçar e tirar no worker podem terminar fora de ordem. */
  private filaDestaqueDoMouse: Promise<void> = Promise.resolve();

  private trocarDestaqueDoMouse(modeloId: string | null, localId: number | null): Promise<void> {
    this.filaDestaqueDoMouse = this.filaDestaqueDoMouse
      .catch(() => {})
      .then(() => this.aplicarDestaqueDoMouse(modeloId, localId));
    return this.filaDestaqueDoMouse;
  }

  private async aplicarDestaqueDoMouse(modeloId: string | null, localId: number | null): Promise<void> {
    if (this.destruido) return;
    const antes = this.destaqueDoMouse;
    const novo = this.destaqueDoMouseLivre && modeloId != null && localId != null ? { modeloId, localId } : null;
    if (antes?.modeloId === novo?.modeloId && antes?.localId === novo?.localId) return;
    this.destaqueDoMouse = novo;
    // Destaque de disciplina, diff e conflito repintam os elementos (e já apagaram o do mouse): tirar o realce agora
    // apagaria o deles. Só as ferramentas (andar, medir, realinhar) deixam o do mouse para trás.
    const outroPinta = this.focoDestaque != null || this.diffCarregados.size > 0 || this.conflitoRealcado;
    if (antes && !outroPinta && !this.selecao.get(antes.modeloId)?.has(antes.localId)) {
      await this.modelos.get(antes.modeloId)?.resetHighlight([antes.localId]);
    }
    if (novo && !this.selecao.get(novo.modeloId)?.has(novo.localId)) {
      await this.modelos.get(novo.modeloId)?.highlight([novo.localId], {
        color: new THREE.Color(COR_SOB_CURSOR),
        renderedFaces: RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
        customId: MARCA_REALCE,
      });
    }
    await this.fragments.update(true);
  }

  /**
   * O botão de girar foi apertado (coordenadas de client): se o cursor estava há pouco sobre um elemento ali, o giro
   * passa a ser em volta desse ponto (como no Revit e no Navisworks), não do alvo antigo, que costuma ficar longe.
   */
  aoApertarParaGirar(clientX: number, clientY: number): void {
    if (this.andar || this.realinhar || this.pisosSeparados) return;
    // Com algo selecionado, o giro é em volta da seleção (examinar o elemento por todos os lados).
    if (this.centroDaSelecao) {
      const p = this.centroDaSelecao;
      this.controls.setOrbitPoint(p.x, p.y, p.z);
      return;
    }
    const c = this.sobCursor;
    if (!c.ponto) return;
    if (performance.now() - c.t > 600 || Math.hypot(clientX - c.x, clientY - c.y) > 12) return;
    this.controls.setOrbitPoint(c.ponto.x, c.ponto.y, c.ponto.z);
  }

  /**
   * Troca o deslocamento focal deixado pelo `setOrbitPoint` pela mesma pose sem ele: mesma posição e direção, alvo à
   * mesma distância, deslocamento zero. Nada muda na tela. Com o deslocamento, a câmera real fica ao lado de onde o
   * camera-controls acha que ela está — o andar põe o olho num lugar e a tela mostra outro, e a gravidade mede o piso
   * embaixo de um ponto que não é o da tela.
   */
  private assentarDeslocamentoFocal(): void {
    if (this.destruido || this.andar) return;
    if (this.controls.getFocalOffset(new THREE.Vector3(), true).lengthSq() < 1e-12) return;
    this.camera.updateMatrixWorld();
    const pos = this.camera.position.clone();
    const alvo = pos.clone().addScaledVector(this.camera.getWorldDirection(new THREE.Vector3()), this.controls.distance);
    void this.controls.setFocalOffset(0, 0, 0, false);
    void this.controls.setLookAt(pos.x, pos.y, pos.z, alvo.x, alvo.y, alvo.z, false);
  }

  /** Liga/desliga a câmera (a seleção por área segura o arraste). */
  set cameraLivre(livre: boolean) {
    this.controls.enabled = livre;
  }

  // ── Transparência por modelo ─────────────────────────────────

  private opacidadeDoModelo = new Map<string, number>();

  opacidadeDe(modeloId: string): number {
    return this.opacidadeDoModelo.get(modeloId) ?? 1;
  }

  /**
   * Deixa um modelo translúcido (0,1 a 1), para ver através dele (a arquitetura sobre as instalações). Mexe só nos
   * materiais do próprio modelo; a seleção e o fantasma continuam por cima.
   */
  definirOpacidadeModelo(modeloId: string, opacidade: number): void {
    const op = Math.min(Math.max(opacidade, 0.1), 1);
    if (op >= 1) this.opacidadeDoModelo.delete(modeloId);
    else this.opacidadeDoModelo.set(modeloId, op);
    for (const material of this.materiaisDoModelo.get(modeloId) ?? []) this.aplicarOpacidade(material, op);
  }

  private aplicarOpacidade(material: THREE.Material, op: number): void {
    const dados = material.userData as { opacidadeOriginal?: { opacity: number; transparent: boolean; depthWrite: boolean } };
    dados.opacidadeOriginal ??= { opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite };
    const o = dados.opacidadeOriginal;
    const transparente = o.transparent || op < 1;
    if (material.transparent !== transparente) material.needsUpdate = true;
    material.transparent = transparente;
    material.opacity = o.opacity * op;
    material.depthWrite = op < 1 ? false : o.depthWrite;
  }

  /**
   * Destaca UMA disciplina (uploadId): deixa as demais translúcidas ("ghost"),
   * mantendo a cor original. `null` remove o destaque. A seleção (azul) é
   * reaplicada por cima para não sumir no fantasma.
   */
  async destacarModelo(focoId: string | null): Promise<void> {
    this.focoDestaque = focoId;
    // O reset abaixo apaga o realce do mouse; ele não deve ser "desfeito" depois por cima do fantasma.
    this.destaqueDoMouse = null;
    for (const face of this.faces.values()) this.aplicarFantasmaNaFace(face.modeloId, face);
    for (const [id, model] of this.modelos) {
      await model.resetHighlight();
      if (focoId && id !== focoId) {
        await model.highlight(undefined, materialFantasma(0.12));
      }
    }
    // Reaplica a seleção por cima do ghost.
    for (const [id, ids] of this.selecao) {
      const model = this.modelos.get(id);
      if (model && ids.size > 0) {
        await model.highlight([...ids], {
          color: new THREE.Color(COR_SELECAO),
          renderedFaces: RenderedFaces.TWO,
          opacity: 1,
          transparent: false,
          customId: MARCA_REALCE,
        });
      }
    }
    await this.fragments.update(true);
  }

  // ── Corte ──────────────────────────────────────────────────

  /** Bbox união de todos os modelos carregados. */
  private bboxGlobal(): THREE.Box3 | null {
    let box: THREE.Box3 | null = null;
    for (const model of this.modelos.values()) {
      const b = model.box;
      if (b.isEmpty()) continue;
      box = box ? box.union(b) : b.clone();
    }
    return box;
  }

  /**
   * Define (ou remove, com null) UM plano de corte por eixo do bbox global.
   * O clipping GPU usa renderer.clippingPlanes; o worker corta tiles via
   * getClippingPlanesEvent (mesma lista).
   */
  definirCorte(config: CorteConfig): void {
    this.planosCorte.length = 0;
    if (config) {
      const box = this.bboxGlobal();
      if (box) {
        const plano = planoCorteIfcParaThree(
          config.eixo,
          config.posicao,
          [box.min.x, box.min.y, box.min.z],
          [box.max.x, box.max.y, box.max.z],
        );
        const normal = new THREE.Vector3(...plano.normal);
        if (config.invertido) normal.negate();
        // O lado onde normal·p + constant ≥ 0 é mantido; o resto é cortado.
        const ponto = new THREE.Vector3(...plano.ponto);
        this.planosCorte.push(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, ponto));
      }
    }
    this.caixaDeCorte = null;
    this.renderer.clippingPlanes = this.planosCorte;
    this.agendarFacesDoCorte();
    this.atualizarGuiaCaixa();
  }

  private caixaDeCorte: CaixaDeCorte | null = null;

  /**
   * Caixa de corte: seis planos, dois por eixo do IFC, mantendo só o que está entre `min` e `max` (frações 0–1 da caixa
   * dos modelos). Null desliga. Substitui o plano de corte (e vice-versa).
   */
  definirCaixaDeCorte(caixa: CaixaDeCorte | null): void {
    if (this.destruido) return;
    this.planosCorte.length = 0;
    this.caixaDeCorte = caixa;
    const box = caixa ? this.bboxGlobal() : null;
    if (caixa && box) {
      const eixos: EixoCorte[] = ["x", "y", "z"];
      eixos.forEach((eixo, i) => {
        const lo = Math.min(caixa.min[i], caixa.max[i]);
        const hi = Math.max(caixa.min[i], caixa.max[i]);
        // Plano de cima/fim: mantém o lado de baixo (como o corte comum); plano de baixo/início: o de cima. Lado na borda
        // da caixa não corta nada: fica de fora (cada plano custa uma seção por modelo).
        const lados: (readonly [number, boolean])[] = [];
        if (hi < 0.999) lados.push([hi, false]);
        if (lo > 0.001) lados.push([lo, true]);
        for (const [posicao, invertido] of lados) {
          const plano = planoCorteIfcParaThree(eixo, posicao, [box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z]);
          const normal = new THREE.Vector3(...plano.normal);
          if (invertido) normal.negate();
          this.planosCorte.push(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, new THREE.Vector3(...plano.ponto)));
        }
      });
    }
    this.renderer.clippingPlanes = this.planosCorte;
    this.agendarFacesDoCorte();
    this.atualizarGuiaCaixa();
  }

  /**
   * A caixa dos modelos mudou (abriu, saiu ou andou um modelo): a sombra acompanha e a caixa de corte, que é fração
   * dessa caixa, volta a ser aplicada (planos e desenho).
   */
  private aoMudarCaixaDosModelos(): void {
    this.sol.ajustarA(this.bboxGlobal());
    if (this.caixaDeCorte) this.definirCaixaDeCorte(this.caixaDeCorte);
    this.posicionarSolo();
  }

  // ── Solo ───────────────────────────────────────────────────

  /** Cota do solo (IFC, m) ou null (desligado). */
  private cotaDoSolo: number | null = null;
  private solo: THREE.Mesh | null = null;

  get soloLigado(): boolean {
    return this.cotaDoSolo !== null;
  }

  /**
   * Liga o solo na cota do IFC (m) — um plano de terreno em volta dos modelos, que recebe a sombra do sol — ou desliga
   * (null). O que está acima dele fica exposto; o enterrado aparece girando a câmera por baixo.
   */
  definirSolo(cota: number | null): void {
    if (this.destruido) return;
    this.cotaDoSolo = cota !== null && Number.isFinite(cota) ? cota : null;
    if (this.cotaDoSolo === null) {
      if (this.solo) this.solo.visible = false;
      return;
    }
    if (!this.solo) {
      const geometria = new THREE.PlaneGeometry(1, 1);
      geometria.rotateX(-Math.PI / 2);
      this.solo = new THREE.Mesh(
        geometria,
        new THREE.MeshStandardMaterial({
          color: 0x8f8170,
          roughness: 1,
          metalness: 0,
          side: THREE.DoubleSide,
          // Uma laje na mesma cota ganha da face do solo.
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
      );
      this.solo.receiveShadow = true;
      this.solo.name = "senahub:solo";
      this.scene.add(this.solo);
    }
    this.solo.visible = true;
    this.posicionarSolo();
  }

  private posicionarSolo(): void {
    if (!this.solo || this.cotaDoSolo === null) return;
    const box = this.bboxGlobal();
    const p = planoDoSolo(
      this.cotaDoSolo,
      box ? { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z] } : null,
      this.fragments.baseCoordinates,
    );
    this.solo.position.set(...p.centro);
    this.solo.scale.set(p.lado, 1, p.lado);
    this.solo.updateMatrixWorld();
  }

  // ── Pisos móveis ───────────────────────────────────────────

  private passoPisos = 0;
  /** Mapa por item de geometria do nível do pavimento (1 byte), por modelo. Vazio = ainda não calculado. */
  private mapaDePisos = new Map<string, THREE.DataTexture | null>();
  /** Nível de cada elemento (id local) por modelo; o que não está aqui fica no nível 0. */
  private niveisDosItens = new Map<string, Map<number, number>>();
  private pisosCalculados = false;
  private sombraAntesDosPisos: boolean | null = null;

  get pisosSeparados(): boolean {
    return this.passoPisos > 0;
  }

  get passoDosPisos(): number {
    return this.passoPisos;
  }

  /**
   * Afasta os pavimentos na vertical: cada elemento sobe o nível do pavimento dele × `passo` (m); 0 junta de novo.
   * Só o desenho se afasta. Enquanto separados: sem LOD nem corte de tiles fora da vista (o fragments decidiria pelo
   * lugar de verdade) e sem o corte de malhas fora da câmera do three, sem sombra do sol, sem pós-processamento, sem face
   * no corte, sem realce ao passar o mouse; andar, medir e realinhar juntam. O clique seleciona o que está desenhado
   * (pick na GPU). Os pedidos entram numa fila: o último vale, mesmo com o cálculo dos níveis no meio.
   * Devolve quantos pavimentos foram achados (0 ou 1 = nada a afastar).
   */
  separarPisos(passo: number): Promise<number> {
    const p = passoValido(passo);
    // O passo vale já (a tela e quem pergunta `pisosSeparados` não esperam a fila); o resto vem em ordem.
    if (p === 0) {
      this.passoPisos = 0;
      this.deslocamentoPisos.value.set(0, 0, 0);
    }
    const tarefa = this.filaPisos.catch(() => undefined).then(() => this.aplicarPisos(p));
    this.filaPisos = tarefa.catch(() => undefined);
    return tarefa.catch(() => this.qtdPavimentos);
  }

  private filaPisos: Promise<unknown> = Promise.resolve();
  private qtdPavimentos = 0;
  /** O que está de fato aplicado (LOD, sombra, culling): muda só pela fila. */
  private pisosAplicados = false;

  private async aplicarPisos(p: number): Promise<number> {
    if (this.destruido) return 0;
    if (p > 0 && !this.pisosCalculados) await this.calcularPisos();
    if (this.destruido) return 0;
    this.passoPisos = p;
    this.deslocamentoPisos.value.set(0, p, 0);
    const separar = p > 0;
    if (separar !== this.pisosAplicados) {
      this.pisosAplicados = separar;
      if (separar) {
        if (this.andar) await this.sairAndar();
        if (this.medicao) this.sairMedicao();
        this.sombraAntesDosPisos = this.sol.luz.castShadow;
        this.sol.luz.castShadow = false;
        this.aoSairCursor();
      } else if (this.sombraAntesDosPisos !== null) {
        this.sol.luz.castShadow = this.sombraAntesDosPisos;
        this.sombraAntesDosPisos = null;
      }
      this.aplicarCullingDosPisos();
      for (const model of this.modelos.values()) {
        await model.setLodMode(separar ? LodMode.ALL_VISIBLE : LodMode.DEFAULT).catch(() => undefined);
      }
      this.agendarFacesDoCorte();
      await this.fragments.update(true).catch(() => undefined);
    }
    return this.qtdPavimentos;
  }

  /**
   * O three deixa de desenhar a malha cuja caixa saiu da câmera — a caixa do lugar de verdade. Afastado, o pavimento de
   * cima sumiria olhando só para ele: todas as malhas dos modelos são desenhadas enquanto os pisos estão afastados.
   */
  private aplicarCullingDosPisos(): void {
    for (const model of this.modelos.values()) {
      model.object.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.frustumCulled = !this.pisosAplicados;
      });
    }
  }

  /**
   * O nível de cada elemento, em todos os modelos abertos, e o mapa por item que o shader lê. O andar vem do piso medido
   * de cada pavimento (as caixas dos elementos, sem fundação — a mesma regra do andar), não do nome nem do Elevation; o
   * elemento sem pavimento entra pela base da caixa dele.
   */
  private async calcularPisos(): Promise<void> {
    const pavimentos: PavimentoMedido[] = [];
    const caixas = new Map<string, Map<number, CaixaVertical>>();
    for (const modeloId of this.modelos.keys()) {
      const indice = await this.indiceDoModelo(modeloId).catch(() => []);
      if (this.destruido) return;
      const grupos = new Map<string, { localId: number; category: string | null }[]>();
      const todos: number[] = [];
      for (const e of indice) {
        todos.push(e.localId);
        if (!e.pavimentoNome?.trim()) continue;
        const chave = chavePavimento(e.pavimentoNome);
        const lista = grupos.get(chave) ?? [];
        lista.push({ localId: e.localId, category: e.category ?? null });
        grupos.set(chave, lista);
      }
      for (const elementos of grupos.values()) {
        const doPiso = elementosDoPiso(elementos).elementos.map((e) => e.localId);
        const pisoY = await this.pisoDoPavimento(modeloId, doPiso).catch(() => Number.POSITIVE_INFINITY);
        if (this.destruido) return;
        pavimentos.push({ modeloId, ids: elementos.map((e) => e.localId), pisoY });
      }
      // A altura de cada elemento: corrige o lançado no pavimento errado e acha quem atravessa andares.
      const ids = [...new Set(todos)];
      const doModelo = await this.bboxesDoModelo(modeloId, ids).catch(() => [] as THREE.Box3[]);
      if (this.destruido) return;
      const mapa = new Map<number, CaixaVertical>();
      // Uma caixa por elemento, na ordem pedida; se não vier assim, cada um fica no nível do pavimento.
      if (doModelo.length === ids.length) {
        doModelo.forEach((c, i) => {
          if (!c.isEmpty()) mapa.set(ids[i], { minY: c.min.y, maxY: c.max.y });
        });
      }
      caixas.set(modeloId, mapa);
    }
    const { andares: qtd, porModelo: niveis, trechos } = niveisPorAltura(pavimentos, caixas);
    const novos = new Map<string, THREE.DataTexture | null>();
    const novosTrechos = new Map<string, TrechosDoModelo>();
    const descartar = () => {
      for (const t of novos.values()) t?.dispose();
      for (const t of novosTrechos.values()) t.dispose();
    };
    for (const modeloId of new Set([...niveis.keys(), ...trechos.keys()])) {
      const model = this.modelos.get(modeloId);
      if (!model) continue;
      const mapaNiveis = new Map(niveis.get(modeloId) ?? []);
      const emTrechos = trechos.get(modeloId);
      let desenho: TrechosDoModelo | null = null;
      if (emTrechos && emTrechos.size > 0) {
        desenho = await this.montarTrechos(model, emTrechos).catch(() => null);
        // Sem a geometria das cópias, o elemento fica inteiro no nível dele (melhor que sumir).
        if (desenho) for (const id of desenho.ids) mapaNiveis.set(id, NIVEL_EM_TRECHOS);
      }
      let textura: THREE.DataTexture | null = null;
      try {
        const itensPorNivel = new Map<number, number[]>();
        for (const [nivel, ids] of idsPorNivel(mapaNiveis)) {
          const itens = (await model.threads.invoke(model.modelId, "getItemIdsByLocalIds", [ids])) as number[];
          itensPorNivel.set(nivel, Array.isArray(itens) ? itens : []);
        }
        const mapa = mapaDeFamilias(itensPorNivel);
        if (mapa) {
          textura = new THREE.DataTexture(mapa.dados, mapa.largura, mapa.altura, THREE.RedFormat, THREE.UnsignedByteType);
          textura.needsUpdate = true;
        }
      } catch {
        // Sem o mapa, o modelo fica parado (os outros se afastam) — e sem cópias, que dobrariam o desenho.
        desenho?.dispose();
        desenho = null;
      }
      if (this.destruido || this.modelos.get(modeloId) !== model) {
        textura?.dispose();
        desenho?.dispose();
        if (this.destruido) {
          descartar();
          return;
        }
        continue;
      }
      novos.set(modeloId, textura);
      if (desenho) novosTrechos.set(modeloId, desenho);
    }
    // Troca tudo de uma vez: liga os mapas novos nos materiais e só então descarta os antigos.
    const antigos = this.mapaDePisos;
    this.mapaDePisos = novos;
    this.niveisDosItens = niveis;
    this.qtdPavimentos = qtd;
    for (const [modeloId, textura] of novos) {
      for (const material of this.materiaisDoModelo.get(modeloId) ?? []) this.ligarPisosNoMaterial(material, textura);
    }
    for (const modeloId of this.modelos.keys()) {
      if (novos.has(modeloId)) continue;
      for (const material of this.materiaisDoModelo.get(modeloId) ?? []) this.ligarPisosNoMaterial(material, null);
    }
    for (const t of antigos.values()) t?.dispose();
    for (const t of this.trechosDosModelos.values()) {
      this.scene.remove(t.grupo);
      t.dispose();
    }
    this.trechosDosModelos = novosTrechos;
    for (const [modeloId, t] of novosTrechos) {
      this.scene.add(t.grupo);
      t.pintar(this.selecao.get(modeloId) ?? new Set(), this.corDoModelo.get(modeloId) ?? null, COR_SELECAO);
    }
    this.assinaturaDaPintura = "";
    void this.atualizarOcultosDosTrechos();
    this.pisosCalculados = true;
  }

  /** O desenho em trechos de cada modelo (grupo na cena). */
  private trechosDosModelos = new Map<string, TrechosDoModelo>();
  private assinaturaDaPintura = "";

  /** A geometria e a cor de cada elemento que atravessa andares, numa malha por trecho. */
  private async montarTrechos(model: FragmentsModel, emTrechos: ReadonlyMap<number, Trecho[]>): Promise<TrechosDoModelo | null> {
    const ids = [...emTrechos.keys()];
    const geometrias = (await model.getItemsGeometry(ids)) as unknown as AmostraDoElemento[][];
    const amostras = new Map<number, AmostraDoElemento[]>();
    // Uma lista por ITEM de geometria (um elemento pode ter vários): o dono vem em `localId` de cada amostra; sem ele,
    // só dá para casar pela ordem quando veio uma lista por id pedido.
    const alinhado = geometrias.length === ids.length;
    for (const [i, lista] of geometrias.entries()) {
      for (const a of lista ?? []) {
        const proprio = (a as { localId?: number }).localId;
        const localId = typeof proprio === "number" ? proprio : alinhado ? ids[i] : undefined;
        if (typeof localId !== "number") continue;
        const atual = amostras.get(localId) ?? [];
        atual.push(a);
        amostras.set(localId, atual);
      }
    }
    const cores = new Map<number, { cor: THREE.Color; opacidade: number }>();
    const definicoes = await model.getItemsMaterialDefinition(ids).catch(() => []);
    for (const { definition, localIds } of definicoes) {
      const c = definition.color as { r: number; g: number; b: number; isColor?: boolean };
      // Do worker vem um objeto simples: com `isColor`, é uma THREE.Color copiada (já linear); sem, a cor crua do IFC
      // (sRGB), como o fragments a trata.
      const cor = c.isColor ? new THREE.Color(c.r, c.g, c.b) : new THREE.Color().setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace);
      for (const id of localIds) if (!cores.has(id)) cores.set(id, { cor, opacidade: definition.opacity ?? 1 });
    }
    const elementos: ElementoEmTrechos[] = [];
    for (const [localId, lista] of emTrechos) {
      const geo = amostras.get(localId);
      if (!geo || geo.length === 0) continue;
      const c = cores.get(localId) ?? { cor: new THREE.Color(0xb8bec6), opacidade: 1 };
      elementos.push({ localId, amostras: geo, cor: c.cor, opacidade: c.opacidade, trechos: lista });
    }
    if (elementos.length === 0) return null;
    const desenho = new TrechosDoModelo(elementos);
    return desenho.ids.length > 0 ? desenho : null;
  }

  /** A cada quadro com os pisos afastados: sobe e corta as cópias e repinta se a seleção mudou. */
  private atualizarTrechos(): void {
    if (this.trechosDosModelos.size === 0) return;
    const ligados = this.pisosSeparados;
    let assinatura = "";
    for (const [modeloId, t] of this.trechosDosModelos) {
      const model = this.modelos.get(modeloId);
      if (!model) continue;
      model.object.updateWorldMatrix(true, false);
      t.atualizar(this.passoPisos, model.object.matrixWorld, this.planosCorte, ligados && model.object.visible);
      t.definirOpacidade(this.opacidadeDoModelo.get(modeloId) ?? 1);
      const sel = this.selecao.get(modeloId);
      let soma = 0;
      if (sel) for (const id of sel) soma = (soma * 31 + id) % 2147483647;
      assinatura += `${modeloId}:${sel?.size ?? 0}:${soma}:${this.corDoModelo.get(modeloId) ?? "-"};`;
    }
    if (assinatura !== this.assinaturaDaPintura) {
      this.assinaturaDaPintura = assinatura;
      for (const [modeloId, t] of this.trechosDosModelos) {
        t.pintar(this.selecao.get(modeloId) ?? new Set(), this.corDoModelo.get(modeloId) ?? null, COR_SELECAO);
      }
    }
  }

  private revisaoOcultosDosTrechos = 0;

  /** O que está escondido no fragments (isolar, esconder) sai também das cópias. Só a leitura mais nova vale. */
  private async atualizarOcultosDosTrechos(): Promise<void> {
    const revisao = ++this.revisaoOcultosDosTrechos;
    for (const [modeloId, t] of this.trechosDosModelos) {
      const model = this.modelos.get(modeloId);
      if (!model) continue;
      const visiveis = await model.getVisible(t.ids).catch(() => null);
      if (revisao !== this.revisaoOcultosDosTrechos) return;
      if (!visiveis || this.trechosDosModelos.get(modeloId) !== t) continue;
      t.definirOcultos(new Set(t.ids.filter((_, i) => visiveis[i] === false)));
    }
  }

  /** Abriu ou saiu um modelo: os níveis valem de novo para todos (o mesmo nome é o mesmo andar). */
  private aoMudarModelosDosPisos(): void {
    this.pisosCalculados = false;
    if (this.passoPisos <= 0) return;
    const tarefa = this.filaPisos
      .catch(() => undefined)
      .then(async () => {
        if (this.destruido || this.passoPisos <= 0) return;
        await this.calcularPisos();
        // O modelo novo entra com LOD e culling como os outros.
        this.aplicarCullingDosPisos();
        for (const model of this.modelos.values()) {
          await model.setLodMode(this.pisosAplicados ? LodMode.ALL_VISIBLE : LodMode.DEFAULT).catch(() => undefined);
        }
      });
    this.filaPisos = tarefa.catch(() => undefined);
  }

  /** Alvo de 1 pixel e um material por modelo para saber o elemento sob o mouse com os pisos afastados. */
  private alvoDoPick: THREE.WebGLRenderTarget | null = null;
  private materiaisDoPick = new Map<
    string,
    {
      material: THREE.MeshBasicMaterial;
      u: { pisos: { value: THREE.Texture | null }; tamanhoPisos: { value: THREE.Vector2 }; modelo: { value: number } };
    }
  >();

  /** O material do pick do modelo: grava o id do item (RGB) e o índice do modelo (A), já subido como na tela. */
  private materialDoPick(modeloId: string, indice: number): THREE.MeshBasicMaterial {
    let pk = this.materiaisDoPick.get(modeloId);
    if (!pk) {
      const u = { pisos: { value: null as THREE.Texture | null }, tamanhoPisos: { value: new THREE.Vector2(1, 0) }, modelo: { value: 0 } };
      const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
      const deslocamento = this.deslocamentoPisos;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.pisosPk = u.pisos;
        shader.uniforms.tamanhoPisosPk = u.tamanhoPisos;
        shader.uniforms.modeloPk = u.modelo;
        shader.uniforms.deslocamentoPk = deslocamento;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
attribute vec4 id;
uniform sampler2D pisosPk;
uniform vec2 tamanhoPisosPk;
uniform vec3 deslocamentoPk;
flat varying float vIdPk;`,
          )
          .replace(
            "#include <project_vertex>",
            `#include <project_vertex>
{
  float idPk = id.w + id.z * 256.0 + id.y * 65536.0 + id.x * 16777216.0;
  vIdPk = idPk;
  float linhaPk = floor(idPk / tamanhoPisosPk.x);
  if (tamanhoPisosPk.y > 0.0 && linhaPk < tamanhoPisosPk.y) {
    float nivelPk = floor(texelFetch(pisosPk, ivec2(int(idPk - linhaPk * tamanhoPisosPk.x), int(linhaPk)), 0).r * 255.0 + 0.5);
    if (nivelPk > 254.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // em trechos: o pick vê as cópias
    } else {
      mvPosition.xyz += (viewMatrix * vec4(deslocamentoPk * nivelPk, 0.0)).xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  }
}`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform float modeloPk;\nflat varying float vIdPk;")
          .replace(
            "#include <opaque_fragment>",
            `float rPk = mod(vIdPk, 256.0);
  float gPk = mod(floor(vIdPk / 256.0), 256.0);
  float bPk = floor(vIdPk / 65536.0);
  gl_FragColor = vec4(rPk / 255.0, gPk / 255.0, bPk / 255.0, modeloPk / 255.0);`,
          );
      };
      material.customProgramCacheKey = () => "senahub-pick-pisos";
      pk = { material, u };
      this.materiaisDoPick.set(modeloId, pk);
    }
    const textura = this.mapaDePisos.get(modeloId) ?? null;
    pk.u.pisos.value = textura;
    pk.u.tamanhoPisos.value.set(textura?.image.width ?? 1, textura ? textura.image.height : 0);
    pk.u.modelo.value = indice;
    return pk.material;
  }

  /**
   * O elemento sob o mouse com os pisos afastados: desenha os modelos num alvo de 1 pixel (a câmera recortada naquele
   * pixel), cada vértice com o id do item e o índice do modelo, já subido como na tela. O raycast do fragments não
   * serve aqui: ele vê os elementos no lugar de verdade, e o pavimento de cima (parado lá) tapa o de baixo.
   */
  private async elementoSobPixel(clientX: number, clientY: number): Promise<{ modeloId: string; localId: number } | null> {
    const dom = this.renderer.domElement;
    const r = dom.getBoundingClientRect();
    const x = Math.floor(clientX - r.left);
    const y = Math.floor(clientY - r.top);
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) return null;
    this.alvoDoPick ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType });
    const camera = this.camera.clone();
    camera.setViewOffset(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), x, y, 1, 1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const ids = [...this.modelos.keys()];
    const trocas: { malha: THREE.Mesh; antes: THREE.Material | THREE.Material[] }[] = [];
    const escondidas: THREE.Object3D[] = [];
    const alvoAntes = this.renderer.getRenderTarget();
    const corAntes = this.renderer.getClearColor(new THREE.Color());
    const alfaAntes = this.renderer.getClearAlpha();
    const autoClear = this.renderer.autoClear;
    const pixel = new Uint8Array(4);
    try {
      ids.forEach((modeloId, i) => {
        const model = this.modelos.get(modeloId)!;
        const material = this.materialDoPick(modeloId, i + 1);
        model.object.traverseVisible((o) => {
          const malha = o as THREE.Mesh & { geometry?: { isLODGeometry?: boolean } };
          if (!malha.isMesh) return;
          if (malha.geometry?.isLODGeometry) {
            escondidas.push(malha);
            return;
          }
          trocas.push({ malha, antes: malha.material });
          malha.material = material;
        });
      });
      for (const o of escondidas) o.visible = false;
      this.renderer.setRenderTarget(this.alvoDoPick);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.autoClear = false;
      this.renderer.clear(true, true, false);
      for (const modeloId of ids) this.renderer.render(this.modelos.get(modeloId)!.object, camera);
      // As cópias em trechos: o id local direto na cor, o índice do modelo + 128 no alfa.
      ids.forEach((modeloId, i) => {
        const t = this.trechosDosModelos.get(modeloId);
        if (!t || !t.grupo.visible) return;
        const restaurar = t.trocarParaPick(128 + i + 1);
        try {
          this.renderer.render(t.grupo, camera);
        } finally {
          restaurar();
        }
      });
      this.renderer.readRenderTargetPixels(this.alvoDoPick, 0, 0, 1, 1, pixel);
    } finally {
      for (const t of trocas) t.malha.material = t.antes;
      for (const o of escondidas) o.visible = true;
      this.renderer.setRenderTarget(alvoAntes);
      this.renderer.setClearColor(corAntes, alfaAntes);
      this.renderer.autoClear = autoClear;
    }
    const marca = pixel[3];
    if (marca === 0) return null;
    const emTrechos = marca > 128;
    const modeloId = ids[(emTrechos ? marca - 128 : marca) - 1];
    const model = modeloId ? this.modelos.get(modeloId) : undefined;
    if (!model) return null;
    const valor = pixel[0] + pixel[1] * 256 + pixel[2] * 65536;
    if (emTrechos) return { modeloId, localId: valor };
    const itemId = valor;
    const locais = (await model.getLocalIdsFromItemIds([itemId]).catch(() => [])) as (number | null | undefined)[];
    const localId = locais[0];
    return typeof localId === "number" ? { modeloId, localId } : null;
  }

  private descartarSolo(): void {
    if (!this.solo) return;
    this.scene.remove(this.solo);
    this.solo.geometry.dispose();
    (this.solo.material as THREE.Material).dispose();
    this.solo = null;
  }

  // ── Caixa de corte na tela ─────────────────────────────────

  /**
   * A caixa desenhada por cima do modelo (sem profundidade nem corte: as arestas ficam sempre à vista) e uma alça
   * redonda no meio de cada face, na cor do eixo (X vermelho, Y verde, Z azul, como o indicador). Cena própria,
   * desenhada depois da principal — não entra na imagem baixada nem no mini-mapa.
   */
  private guiaCaixa: { cena: THREE.Scene; borda: THREE.LineSegments; alcas: THREE.Mesh[]; info: AlcaDaCaixa[] } | null =
    null;
  private arrasteCaixa: {
    alca: AlcaDaCaixa;
    inicio: THREE.Vector3;
    pointerId: number;
    /** A câmera estava solta antes do arraste (volta assim no fim). */
    cameraAntes: boolean;
    /** Caixa nova que espera o próximo quadro (um arraste aplica no máximo uma por quadro). */
    pendente: CaixaDeCorte | null;
    quadro: number | null;
  } | null = null;
  private alcaSobCursor: THREE.Mesh | null = null;

  private atualizarGuiaCaixa(): void {
    const caixa = this.caixaDeCorte;
    const box = caixa ? this.bboxGlobal() : null;
    if (!caixa || !box) {
      if (this.guiaCaixa) this.guiaCaixa.cena.visible = false;
      if (this.alcaSobCursor) this.renderer.domElement.style.cursor = "";
      this.alcaSobCursor = null;
      return;
    }
    if (!this.guiaCaixa) {
      const cena = new THREE.Scene();
      const borda = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
        new THREE.LineBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }),
      );
      cena.add(borda);
      const geometria = new THREE.SphereGeometry(1, 20, 12);
      const cores = [0xef4444, 0x22c55e, 0x3b82f6];
      const alcas = [0, 1, 2].flatMap((eixo) =>
        [0, 1].map(() => {
          const m = new THREE.Mesh(
            geometria,
            new THREE.MeshBasicMaterial({ color: cores[eixo], depthTest: false, transparent: true, toneMapped: false }),
          );
          m.renderOrder = 1;
          cena.add(m);
          return m;
        }),
      );
      this.guiaCaixa = { cena, borda, alcas, info: [] };
    }
    const g = this.guiaCaixa;
    const min: Vec3 = [box.min.x, box.min.y, box.min.z];
    const max: Vec3 = [box.max.x, box.max.y, box.max.z];
    const c = caixaNoThree(caixa, min, max);
    g.borda.position.set((c.min[0] + c.max[0]) / 2, (c.min[1] + c.max[1]) / 2, (c.min[2] + c.max[2]) / 2);
    g.borda.scale.set(
      Math.max(c.max[0] - c.min[0], 1e-3),
      Math.max(c.max[1] - c.min[1], 1e-3),
      Math.max(c.max[2] - c.min[2], 1e-3),
    );
    g.info = alcasDaCaixa(caixa, min, max);
    g.info.forEach((alca, i) => {
      g.alcas[i].position.set(...alca.posicao);
      g.alcas[i].userData.indice = i;
    });
    g.cena.visible = true;
  }

  /** Metros por pixel da tela à distância `d` da câmera (perspectiva) ou no zoom atual (ortogonal). */
  private metrosPorPixel(ponto: THREE.Vector3): number {
    const altura = Math.max(this.renderer.domElement.clientHeight, 1);
    if (this.camera === this.ortogonal) return (this.ortogonal.top - this.ortogonal.bottom) / this.ortogonal.zoom / altura;
    const d = this.camera.position.distanceTo(ponto);
    return (2 * d * Math.tan(THREE.MathUtils.degToRad(this.perspectiva.fov) / 2)) / altura;
  }

  private renderGuiaCaixa(): void {
    const g = this.guiaCaixa;
    if (!g?.cena.visible || this.andar) return;
    for (const m of g.alcas) {
      const realce = m === this.alcaSobCursor || m.userData.indice === this.indiceArrastado();
      m.scale.setScalar(this.metrosPorPixel(m.position) * (realce ? 9 : 7));
      (m.material as THREE.MeshBasicMaterial).opacity = realce ? 1 : 0.85;
    }
    const planos = this.renderer.clippingPlanes;
    const autoClear = this.renderer.autoClear;
    this.renderer.clippingPlanes = [];
    this.renderer.autoClear = false;
    this.renderer.render(g.cena, this.camera);
    this.renderer.autoClear = autoClear;
    this.renderer.clippingPlanes = planos;
  }

  private indiceArrastado(): number {
    const a = this.arrasteCaixa;
    return a && this.guiaCaixa ? this.guiaCaixa.info.indexOf(a.alca) : -1;
  }

  /** A alça sob o ponteiro (coordenadas de client), ou null. */
  private alcaEm(clientX: number, clientY: number): THREE.Mesh | null {
    const g = this.guiaCaixa;
    if (!g?.cena.visible || this.andar) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const raio = new THREE.Raycaster();
    raio.setFromCamera(ndc, this.camera);
    g.cena.updateMatrixWorld();
    return (raio.intersectObjects(g.alcas, false)[0]?.object as THREE.Mesh | undefined) ?? null;
  }

  /**
   * Arrastar uma alça move aquele lado da caixa ao longo do eixo dela (o ponto da reta do eixo mais perto do raio do
   * mouse). Ouve na captura do canvas e para o evento ali: a câmera, a seleção e o realce não veem o arraste da alça.
   */
  private ligarArrasteDaCaixa(): void {
    const dom = this.renderer.domElement;
    const livre = () => !this.andar && !this.realinhar && !this.medicao;
    const down = (e: PointerEvent) => {
      // Câmera presa (seleção por área em curso) ou outra ferramenta: a alça não pega.
      if (e.button !== 0 || !livre() || !this.controls.enabled) return;
      const m = this.alcaEm(e.clientX, e.clientY);
      const g = this.guiaCaixa;
      if (!m || !g) return;
      const alca = g.info[m.userData.indice as number];
      if (!alca) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      this.arrasteCaixa = {
        alca,
        inicio: new THREE.Vector3(...alca.posicao),
        pointerId: e.pointerId,
        cameraAntes: this.controls.enabled,
        pendente: null,
        quadro: null,
      };
      this.controls.enabled = false;
      dom.style.cursor = "grabbing";
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        /* ponteiro já solto */
      }
    };
    const move = (e: PointerEvent) => {
      const a = this.arrasteCaixa;
      if (!a) {
        if (!livre()) {
          if (this.alcaSobCursor) dom.style.cursor = "";
          this.alcaSobCursor = null;
          return;
        }
        if (e.buttons !== 0) return;
        const m = this.alcaEm(e.clientX, e.clientY);
        if (m !== this.alcaSobCursor) {
          this.alcaSobCursor = m;
          dom.style.cursor = m ? "grab" : "";
        }
        return;
      }
      if (e.pointerId !== a.pointerId) return;
      e.stopImmediatePropagation();
      const caixa = this.caixaDeCorte;
      const box = this.bboxGlobal();
      if (!caixa || !box) return;
      const r = dom.getBoundingClientRect();
      const raio = new THREE.Raycaster();
      raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
      const o = raio.ray.origin;
      const d = raio.ray.direction;
      const t = parametroMaisPerto([a.inicio.x, a.inicio.y, a.inicio.z], a.alca.direcao, [o.x, o.y, o.z], [d.x, d.y, d.z]);
      if (t === null) return;
      const p: Vec3 = [
        a.inicio.x + a.alca.direcao[0] * t,
        a.inicio.y + a.alca.direcao[1] * t,
        a.inicio.z + a.alca.direcao[2] * t,
      ];
      const f = fracaoDoPonto(a.alca.eixo, p, [box.min.x, box.min.y, box.min.z], [box.max.x, box.max.y, box.max.z]);
      // Um movimento do mouse pode vir várias vezes por quadro: os planos, as faces e a tela mudam uma vez só.
      a.pendente = moverLadoDaCaixa(caixa, a.alca.eixo, a.alca.lado, f);
      a.quadro ??= requestAnimationFrame(() => this.aplicarArrasteDaCaixa());
    };
    const up = (e: PointerEvent) => {
      const a = this.arrasteCaixa;
      if (!a || e.pointerId !== a.pointerId) return;
      e.stopImmediatePropagation();
      this.encerrarArrasteDaCaixa();
    };
    dom.addEventListener("pointerdown", down, { capture: true });
    dom.addEventListener("pointermove", move, { capture: true });
    dom.addEventListener("pointerup", up, { capture: true });
    dom.addEventListener("pointercancel", up, { capture: true });
    dom.addEventListener("lostpointercapture", up, { capture: true });
    this.desligarArrasteDaCaixa = () => {
      dom.removeEventListener("lostpointercapture", up, { capture: true });
      dom.removeEventListener("pointerdown", down, { capture: true });
      dom.removeEventListener("pointermove", move, { capture: true });
      dom.removeEventListener("pointerup", up, { capture: true });
      dom.removeEventListener("pointercancel", up, { capture: true });
    };
  }

  private desligarArrasteDaCaixa: (() => void) | null = null;

  /** Aplica a caixa que o arraste deixou esperando (uma vez por quadro). */
  private aplicarArrasteDaCaixa(): void {
    const a = this.arrasteCaixa;
    if (!a) return;
    a.quadro = null;
    const nova = a.pendente;
    a.pendente = null;
    if (!nova) return;
    this.definirCaixaDeCorte(nova);
    // A alça é recriada por `atualizarGuiaCaixa`: o arraste segue a mesma (eixo e lado), na posição nova.
    const mesma = this.guiaCaixa?.info.find((x) => x.eixo === a.alca.eixo && x.lado === a.alca.lado);
    if (mesma) a.alca = mesma;
    this.opts.onCaixaDeCorte?.(nova);
  }

  /** Fim do arraste da alça (soltou, cancelou, outra ferramenta entrou): aplica o que faltou e solta a câmera. */
  private encerrarArrasteDaCaixa(): void {
    const a = this.arrasteCaixa;
    if (!a) return;
    if (a.quadro !== null) cancelAnimationFrame(a.quadro);
    a.quadro = null;
    this.aplicarArrasteDaCaixa();
    this.arrasteCaixa = null;
    this.controls.enabled = a.cameraAntes;
    const dom = this.renderer.domElement;
    dom.style.cursor = this.alcaSobCursor ? "grab" : "";
    try {
      if (dom.hasPointerCapture(a.pointerId)) dom.releasePointerCapture(a.pointerId);
    } catch {
      /* ponteiro já solto */
    }
  }

  private descartarGuiaCaixa(): void {
    const a = this.arrasteCaixa;
    if (a?.quadro != null) cancelAnimationFrame(a.quadro);
    this.arrasteCaixa = null;
    this.desligarArrasteDaCaixa?.();
    this.desligarArrasteDaCaixa = null;
    const g = this.guiaCaixa;
    if (!g) return;
    g.borda.geometry.dispose();
    (g.borda.material as THREE.Material).dispose();
    g.alcas[0]?.geometry.dispose();
    for (const m of g.alcas) (m.material as THREE.Material).dispose();
    this.guiaCaixa = null;
  }

  /**
   * Linhas onde o plano de corte ativo cruza cada modelo carregado (para exportar em
   * DXF), em espaço three/mundo, e as coordenadas-base do viewer para voltar ao
   * referencial do arquivo. Null quando não há corte. O fragments calcula a seção no
   * espaço do modelo; o plano vai e os pontos voltam pela matriz do objeto (que inclui
   * o deslocamento do realinhamento/coordenação).
   */
  async segmentosDoCorte(): Promise<{
    base: number[] | null;
    modelos: { modeloId: string; segmentos: [Vec3, Vec3][] }[];
  } | null> {
    const plano = this.planosCorte[0];
    if (!plano) return null;
    const modelos: { modeloId: string; segmentos: [Vec3, Vec3][] }[] = [];
    for (const [modeloId, model] of this.modelos) {
      model.object.updateWorldMatrix(true, false);
      const matriz = model.object.matrixWorld;
      const planoLocal = plano.clone().applyMatrix4(matriz.clone().invert());
      const secao = await model.getSection(planoLocal).catch(() => null);
      if (!secao) continue;
      const segmentos: [Vec3, Vec3][] = [];
      const p = new THREE.Vector3();
      const q = new THREE.Vector3();
      for (let i = 0; i + 1 < secao.index; i += 2) {
        p.fromArray(secao.buffer, i * 3).applyMatrix4(matriz);
        q.fromArray(secao.buffer, (i + 1) * 3).applyMatrix4(matriz);
        segmentos.push([
          [p.x, p.y, p.z],
          [q.x, q.y, q.z],
        ]);
      }
      if (segmentos.length > 0) modelos.push({ modeloId, segmentos });
    }
    return { base: this.fragments.baseCoordinates, modelos };
  }

  // ── Face cortada (tampa do corte) ─────────────────────────────
  //
  // O clipping só descarta o que está do lado cortado: sem tampa, a parede cortada mostra o miolo oco. O fragments
  // calcula no worker, com a geometria completa, os contornos onde o plano cruza cada elemento visível e os
  // triângulos que os preenchem (`getSection`, o mesmo do "Exportar corte (DXF)"); aqui vira uma malha escura com
  // contorno, presa à matriz do modelo. Recalcula quando o plano, a visibilidade ou a posição de um modelo mudam —
  // com espera (o arraste do controle do corte dispara a cada passo) e descartando o resultado já superado.

  /** Pede o recálculo das faces; enquanto isso as antigas somem (estariam no plano anterior). */
  private agendarFacesDoCorte(): void {
    if (this.destruido) return;
    if (this.timerFace) clearTimeout(this.timerFace);
    this.timerFace = null;
    this.revisaoFace++;
    if (this.planosCorte.length === 0) {
      for (const id of [...this.faces.keys()]) this.removerFace(id);
      this.matrizesDaFace.clear();
      return;
    }
    for (const face of this.faces.values()) face.grupo.visible = false;
    // A posição de agora vira a referência: só um movimento DEPOIS deste pedido pede outro cálculo.
    this.matrizesDaFace.clear();
    for (const [modeloId, model] of this.modelos) this.matrizesDaFace.set(modeloId, model.object.matrixWorld.clone());
    this.timerFace = setTimeout(() => {
      this.timerFace = null;
      void this.atualizarFacesDoCorte().catch(() => {
        // Sem face cortada o corte continua funcionando como antes; não vale um erro na tela.
      });
    }, perfilDaQualidade(this._qualidade).esperaDaFaceDoCorte);
  }

  /** Matriz de cada modelo no último cálculo — um modelo que andou (realinhamento) pede outro. */
  private matrizesDaFace = new Map<string, THREE.Matrix4>();

  private conferirFacesDoCorte(): void {
    if (this.planosCorte.length === 0 || this.timerFace) return;
    for (const [modeloId, matriz] of this.matrizesDaFace) {
      const model = this.modelos.get(modeloId);
      if (model && !model.object.matrixWorld.equals(matriz)) {
        this.agendarFacesDoCorte();
        return;
      }
    }
  }

  private async atualizarFacesDoCorte(): Promise<void> {
    // Pisos afastados: a face sairia no lugar de verdade, longe do pavimento desenhado.
    if (this.pisosSeparados) {
      for (const face of this.faces.values()) face.grupo.visible = false;
      return;
    }
    const revisao = this.revisaoFace;
    const planos = [...this.planosCorte];
    if (planos.length === 0) return;
    const superado = () => this.destruido || revisao !== this.revisaoFace;

    const resultados: {
      chave: string;
      modeloId: string;
      matriz: THREE.Matrix4;
      plano: THREE.Plane;
      normal: [number, number, number];
      geometria: ReturnType<typeof geometriaDaFace>;
    }[] = [];
    for (const [modeloId, model] of this.modelos) {
      model.object.updateWorldMatrix(true, false);
      const matriz = model.object.matrixWorld.clone();
      // Só o que está à mostra ganha face (isolado/oculto/filtro). Nada oculto = o modelo inteiro, sem lista.
      const ocultos = await model.getItemsByVisibility(false);
      if (superado()) return;
      let visiveis: number[] | undefined;
      if (ocultos.length > 0) {
        visiveis = await model.getItemsByVisibility(true);
        if (superado()) return;
      }
      // Um plano (corte) ou seis (caixa de corte): uma face por modelo e plano; os outros planos recortam ela.
      for (let i = 0; i < planos.length; i++) {
        const plano = planos[i];
        const planoLocal = plano.clone().applyMatrix4(matriz.clone().invert());
        const secao =
          visiveis && visiveis.length === 0 ? null : await model.getSection(planoLocal, visiveis).catch(() => null);
        if (superado()) return;
        const normal: [number, number, number] = [planoLocal.normal.x, planoLocal.normal.y, planoLocal.normal.z];
        resultados.push({ chave: `${modeloId}#${i}`, modeloId, matriz, plano, normal, geometria: secao ? geometriaDaFace(secao) : null });
      }
    }

    for (const id of [...this.faces.keys()]) this.removerFace(id);
    for (const { chave, modeloId, matriz, plano, normal, geometria } of resultados) {
      if (!this.modelos.has(modeloId) || !geometria) continue;
      const afastamento = new THREE.Matrix4().makeTranslation(plano.normal.clone().multiplyScalar(AFASTAMENTO_FACE_CORTE));

      const doisLados = faceDosDoisLados(geometria.posicoes, geometria.triangulos, normal);
      const posicoes = new THREE.BufferAttribute(doisLados.posicoes, 3);
      const geoPreenchimento = new THREE.BufferGeometry();
      geoPreenchimento.setAttribute("position", posicoes);
      geoPreenchimento.setAttribute("normal", new THREE.BufferAttribute(doisLados.normais, 3));
      geoPreenchimento.setIndex(new THREE.BufferAttribute(doisLados.triangulos, 1));
      const preenchimento = new THREE.Mesh(geoPreenchimento, this.materialFace);
      preenchimento.visible = geometria.triangulos.length > 0;
      const geoContorno = new THREE.BufferGeometry();
      geoContorno.setAttribute("position", posicoes);
      geoContorno.setDrawRange(0, geometria.pontosDasLinhas);
      const contorno = new THREE.LineSegments(geoContorno, this.materialContorno);
      // Fora do raycast: clicar na face seleciona o elemento do modelo, não a tampa.
      preenchimento.raycast = () => {};
      contorno.raycast = () => {};

      const grupo = new THREE.Group();
      grupo.matrixAutoUpdate = false;
      grupo.matrix.multiplyMatrices(afastamento, matriz);
      grupo.add(preenchimento, contorno);
      grupo.updateMatrixWorld(true);
      const face: FaceDoCorte = { modeloId, grupo, preenchimento, contorno };
      this.aplicarFantasmaNaFace(modeloId, face);
      this.scene.add(grupo);
      this.faces.set(chave, face);
    }
  }

  private aplicarFantasmaNaFace(modeloId: string, face: FaceDoCorte): void {
    const fantasma = this.focoDestaque != null && this.focoDestaque !== modeloId;
    face.preenchimento.material = fantasma ? this.materialFaceFantasma : this.materialFace;
    face.contorno.visible = !fantasma;
  }

  private removerFace(chave: string): void {
    const face = this.faces.get(chave);
    if (!face) return;
    this.faces.delete(chave);
    this.scene.remove(face.grupo);
    face.preenchimento.geometry.dispose();
    face.contorno.geometry.dispose();
  }

  /** Todas as faces de um modelo (uma por plano). */
  private removerFacesDoModelo(modeloId: string): void {
    for (const [chave, face] of [...this.faces]) if (face.modeloId === modeloId) this.removerFace(chave);
  }

  // ── Qualidade e luz ─────────────────────────────────────────

  get qualidade(): QualidadeViewer {
    return this._qualidade;
  }

  // ── Qualidade automática ─────────────────────────────────────

  /** Durações (ms) dos últimos quadros com a câmera andando; a qualidade escolhida à mão desliga a automática. */
  private quadrosEmMovimento: number[] = [];
  private qualidadeAutomatica = true;
  private ultimaTrocaAutomatica = performance.now();

  private medirQuadro(delta: number): void {
    if (!this.qualidadeAutomatica || delta <= 0 || delta > 1) return;
    this.quadrosEmMovimento.push(delta * 1000);
    if (this.quadrosEmMovimento.length > AMOSTRAS_PARA_DECIDIR) this.quadrosEmMovimento.shift();
    // Nunca nos primeiros segundos (o modelo ainda abrindo) nem logo depois de outra troca.
    if (performance.now() - this.ultimaTrocaAutomatica < 8000 || !giroLento(this.quadrosEmMovimento)) return;
    const abaixo = nivelAbaixo(this._qualidade);
    if (!abaixo) {
      this.qualidadeAutomatica = false;
      return;
    }
    this.ultimaTrocaAutomatica = performance.now();
    this.quadrosEmMovimento = [];
    this.definirQualidade(abaixo, { automatica: true });
    this.opts.onQualidadeAutomatica?.(abaixo);
  }

  /**
   * Troca o nível na hora: resolução do canvas e detalhe do fragments (a próxima atualização da vista já usa). Escolhido
   * pela pessoa (não `automatica`), a qualidade automática não mexe mais nesta sessão.
   */
  definirQualidade(qualidade: QualidadeViewer, opcoes: { automatica?: boolean } = {}): void {
    if (!opcoes.automatica) this.qualidadeAutomatica = false;
    if (this.destruido || qualidade === this._qualidade) return;
    this._qualidade = qualidade;
    const perfil = perfilDaQualidade(qualidade);
    this.pixelRatioBase = Math.min(window.devicePixelRatio, perfil.pixelRatioMaximo);
    this.renderer.setPixelRatio(this.pixelRatioBase);
    this.ultimoMovimento = performance.now();
    this.sol.definirSombra(perfil.sombra);
    // Pisos afastados: a sombra fica desligada; a escolha nova vale quando juntarem.
    if (this.pisosAplicados) {
      this.sombraAntesDosPisos = this.sol.luz.castShadow;
      this.sol.luz.castShadow = false;
    }
    if (perfil.posProcessamento && !this.pos) this.ligarPosProcessamento();
    if (!perfil.posProcessamento && this.pos) {
      this.pos.dispose();
      this.pos = null;
    }
    this.redimensionar();
    this.fragments.settings.graphicsQuality = perfil.qualidadeGrafica;
    for (const model of this.modelos.values()) model.graphicsQuality = perfil.qualidadeGrafica;
    void this.fragments.update(true);
  }

  /**
   * Com a câmera parada, sobe a resolução pelo fator do nível (Normal 1,5×, Alta 2×); ao mexer, volta.
   */
  private refinarAoParar(parado: boolean): void {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    const alvo = pixelRatioDoQuadro({
      base: this.pixelRatioBase,
      fator: perfilDaQualidade(this._qualidade).fatorAoParar,
      parado,
      larguraCss: w,
      alturaCss: h,
      maiorLadoDaPlaca: this.renderer.capabilities.maxTextureSize,
    });
    if (Math.abs(alvo - this.renderer.getPixelRatio()) < 1e-3) return;
    this.renderer.setPixelRatio(alvo);
    this.renderer.setSize(w, h);
    this.pos?.redimensionar(w, h, alvo);
  }

  // ── Giro automático e imagem em alta resolução ───────────────

  get girando(): boolean {
    return this.giro !== 0;
  }

  /** Gira devagar em volta do alvo (uma volta a cada ~40 s). Qualquer mexida na câmera para o giro. */
  definirGiro(girar: boolean): void {
    if (this.destruido) return;
    if (girar && this.andar) return;
    const antes = this.girando;
    this.giro = girar ? (2 * Math.PI) / 40 : 0;
    if (antes !== this.girando) this.opts.onGiro?.(this.girando);
  }

  /**
   * Desenha um quadro com `largura` px (a altura segue a proporção da tela), com o fundo, o nível e a câmera de
   * agora, e devolve o PNG. A tela volta ao tamanho dela em seguida.
   */
  async imagemEmAlta(largura: number): Promise<Blob | null> {
    if (this.destruido) return null;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    const limite = this.renderer.capabilities.maxTextureSize;
    const larg = Math.max(1, Math.min(Math.round(largura), limite));
    const alt = Math.max(1, Math.min(Math.round((larg * h) / w), limite));
    const prAntes = this.renderer.getPixelRatio();
    let imagem: HTMLCanvasElement;
    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(larg, alt, false);
      this.pos?.redimensionar(larg, alt, 1);
      imagem = this.quadroComFundo();
    } finally {
      this.renderer.setPixelRatio(prAntes);
      this.redimensionar();
    }
    return new Promise((resolve) => imagem.toBlob((b) => resolve(b), "image/png"));
  }

  /**
   * Insolação: o sol vindo de `direcaoIfc` (espaço IFC, do chão para o sol; `direcaoDoSol` em `sol.ts`) com a força
   * dada (0 = noite). Null volta ao sol de sempre.
   */
  definirSol(direcaoIfc: Vec3 | null, forca = 1): void {
    if (this.destruido) return;
    this.sol.definirDirecao(direcaoIfc ? new THREE.Vector3(...ifcParaThree(direcaoIfc)) : null);
    this.sol.definirForca(direcaoIfc ? forca : 1);
    this.ultimoMovimento = performance.now();
  }

  /**
   * Latitude e longitude do IfcSite dos modelos abertos (RefLatitude/RefLongitude), quando o arquivo traz. Para
   * sugerir a localização do projeto; nunca grava nada.
   */
  async localizacaoDoIfc(): Promise<{ latitude: number; longitude: number } | null> {
    for (const model of this.modelos.values()) {
      try {
        const sites = (await model.getItemsOfCategories([/^IFCSITE$/])).IFCSITE ?? [];
        if (sites.length === 0) continue;
        const dados = await model.getItemsData(sites, { attributesDefault: true });
        for (const item of dados as unknown as Record<string, { value?: unknown } | undefined>[]) {
          const latitude = grausDoAnguloComposto(item.RefLatitude?.value);
          const longitude = grausDoAnguloComposto(item.RefLongitude?.value);
          if (latitude != null && longitude != null && !(latitude === 0 && longitude === 0)) {
            return { latitude, longitude };
          }
        }
      } catch {
        // IFC sem IfcSite legível: segue para o próximo modelo.
      }
    }
    return null;
  }

  get fundo(): FundoViewer {
    return this._fundo;
  }

  /** Troca o fundo (o céu que ilumina não muda; a imagem do apontamento sai com o fundo). */
  definirFundo(fundo: FundoViewer): void {
    if (this.destruido) return;
    this._fundo = fundo;
    this.renderer.domElement.style.background = cssDoFundo(fundo);
  }

  private ligarPosProcessamento(): void {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    try {
      this.pos = new PosProcessamento(this.renderer, this.scene, this.camera, w, h);
    } catch {
      // Placa sem o que o pós-processamento pede (render target de meia precisão, MSAA): fica o desenho do Normal.
      this.pos = null;
    }
  }

  private desenharQuadro(delta: number): void {
    // Pisos afastados: o AO e as arestas do pós-processamento desenham a geometria no lugar de verdade (não sabem do
    // afastamento) — fica o desenho direto.
    if (this.pos && !this.pisosSeparados) {
      if (this.camera === this.ortogonal) {
        this.pos.distanciaOrtogonal = distanciaEquivalente(this.ortogonal.top, this.ortogonal.zoom, this.perspectiva.fov);
      }
      this.pos.render(delta);
    }
    else this.renderer.render(this.scene, this.camera);
  }


  /**
   * Deslocamento do modelo na cena (espaço IFC): o fragments põe cada modelo aberto depois do primeiro no referencial do
   * primeiro (`autoCoordinate`), então o mesmo ponto tem números diferentes conforme a ordem de abertura. O pedido do
   * cliente no 3D grava a marcação sem esse deslocamento (como se o modelo dela tivesse aberto primeiro). Null = não aberto.
   */
  deslocamentoDoModelo(modeloId: string): Vec3 | null {
    const p = this.modelos.get(modeloId)?.object.position;
    return p ? threeParaIfc([p.x, p.y, p.z]) : null;
  }

  /** Caixa de cada modelo carregado no mundo do viewer (metros) — aviso de origem. */
  caixasDosModelos(): { modeloId: string; min: Vec3; max: Vec3 }[] {
    const caixas: { modeloId: string; min: Vec3; max: Vec3 }[] = [];
    for (const [modeloId, model] of this.modelos) {
      const b = model.box;
      if (b.isEmpty()) continue;
      caixas.push({ modeloId, min: [b.min.x, b.min.y, b.min.z], max: [b.max.x, b.max.y, b.max.z] });
    }
    return caixas;
  }

  // ── Câmera ─────────────────────────────────────────────────

  async enquadrar(): Promise<void> {
    this.encerrarAndar();
    const box = this.bboxGlobal();
    if (!box) return;
    const esfera = box.getBoundingSphere(new THREE.Sphere());
    await this.controls.fitToSphere(esfera, true);
  }

  /**
   * Vai para uma vista padrão (superior, frontal, laterais…) enquadrando os modelos
   * carregados, com transição animada.
   */
  async irParaVista(vista: VistaPadrao): Promise<void> {
    this.encerrarAndar();
    const box = this.bboxGlobal();
    if (!box) return;
    const { posicao, alvo } = cameraDaVistaParaCaixa(
      vista,
      [box.min.x, box.min.y, box.min.z],
      [box.max.x, box.max.y, box.max.z],
      this.perspectiva.fov,
      this.perspectiva.aspect,
    );
    const zoom = this.zoomOrtogonalPara(posicao, alvo, true);
    await this.controls.setLookAt(...this.recuoOrtogonal(posicao, alvo), ...alvo, true);
    await zoom;
  }

  /**
   * Clique no indicador de eixos (canto inferior direito): devolve a vista da letra
   * clicada, ou null se o clique não caiu numa letra. Quem chama decide ir para ela.
   */
  vistaNoIndicador(clientX: number, clientY: number): VistaPadrao | null {
    if (!this.gizmoRoot || !this.gizmoCamera) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const dim = TAMANHO_GIZMO;
    const x = clientX - (rect.right - dim);
    const y = clientY - (rect.bottom - dim);
    if (x < 0 || y < 0 || x > dim || y > dim) return null;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((x / dim) * 2 - 1, -(y / dim) * 2 + 1), this.gizmoCamera);
    const sprites = this.gizmoRoot.children.filter((o): o is THREE.Sprite => o instanceof THREE.Sprite);
    const acerto = ray.intersectObjects(sprites, false)[0];
    const letra = acerto?.object.userData.letra as string | undefined;
    return letra ? vistaDoEixo(letra) : null;
  }

  /** Captura a câmera atual em espaço IFC (Z-up) — o que o Apontamento persiste. */
  capturarCamera(): CameraApontamento {
    const alvo = this.controls.getTarget(new THREE.Vector3());
    // Na ortogonal, a posição que a perspectiva teria para mostrar o mesmo (o apontamento e o BCF guardam perspectiva).
    const pos =
      this.camera === this.ortogonal
        ? alvo
            .clone()
            .addScaledVector(
              this.ortogonal.getWorldDirection(new THREE.Vector3()),
              -distanciaEquivalente(this.ortogonal.top, this.ortogonal.zoom, this.perspectiva.fov),
            )
        : this.camera.position;
    return {
      position: threeParaIfc([pos.x, pos.y, pos.z]),
      target: threeParaIfc([alvo.x, alvo.y, alvo.z]),
    };
  }

  /** Restaura uma câmera gravada (espaço IFC) — usado no deep-link `?apontamento=N`. */
  async restaurarCamera(camera: CameraApontamento): Promise<void> {
    this.encerrarAndar();
    const [px, py, pz] = ifcParaThree(camera.position);
    const [tx, ty, tz] = ifcParaThree(camera.target);
    const zoom = this.zoomOrtogonalPara([px, py, pz], [tx, ty, tz], true);
    await this.controls.setLookAt(...this.recuoOrtogonal([px, py, pz], [tx, ty, tz]), tx, ty, tz, true);
    await zoom;
  }

  private cameraParaFragments(): THREE.PerspectiveCamera {
    return this.cameraDoFragments;
  }

  /**
   * Põe a câmera do fragments na pose da câmera da tela. Na perspectiva, com a abertura MAIOR que a da tela
   * (`MARGEM_DE_CARGA`): o fragments carrega e mantém os pedaços logo além da borda, e girar rápido não mostra o modelo
   * "se montando". Na ortogonal, a abertura que mostra a mesma altura no alvo.
   */
  private sincronizarCameraDoFragments(): void {
    const c = this.cameraDoFragments;
    if (this.camera === this.perspectiva) {
      const p = this.perspectiva;
      c.ortogonal = null;
      c.position.copy(p.position);
      c.quaternion.copy(p.quaternion);
      c.aspect = p.aspect;
      c.near = p.near;
      c.far = p.far;
      c.zoom = p.zoom;
      c.fov = Math.min(p.fov * MARGEM_DE_CARGA, 150);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      return;
    }
    const o = this.ortogonal;
    c.ortogonal = o;
    c.position.copy(o.position);
    c.quaternion.copy(o.quaternion);
    c.aspect = this.perspectiva.aspect;
    c.fov = fovEquivalente(o.top / o.zoom, o.position.distanceTo(this.controls.getTarget(this.alvoTemp)));
    c.updateMatrixWorld();
    c.updateProjectionMatrix();
  }

  private alvoTemp = new THREE.Vector3();

  /** Na ortogonal, a mesma direção com a câmera fora dos modelos (`distanciaDaOrtogonal`); na perspectiva, igual. */
  private recuoOrtogonal(posicao: Vec3, alvo: Vec3): Vec3 {
    const box = this.camera === this.ortogonal ? this.bboxGlobal() : null;
    if (!box) return posicao;
    const esfera = box.getBoundingSphere(new THREE.Sphere());
    const a = new THREE.Vector3(...alvo);
    const direcao = new THREE.Vector3(...posicao).sub(a);
    const distancia = direcao.length();
    if (distancia < 1e-9) return posicao;
    const recuo = distanciaDaOrtogonal(distancia, a.distanceTo(esfera.center), esfera.radius);
    const p = a.addScaledVector(direcao.normalize(), recuo);
    return [p.x, p.y, p.z];
  }

  /** Na ortogonal, leva o zoom ao tamanho que a perspectiva mostraria dessa posição para esse alvo. */
  private zoomOrtogonalPara(posicao: Vec3, alvo: Vec3, animar: boolean): Promise<void> {
    if (this.camera !== this.ortogonal) return Promise.resolve();
    const distancia = Math.hypot(posicao[0] - alvo[0], posicao[1] - alvo[1], posicao[2] - alvo[2]);
    return this.controls.zoomTo(zoomParaDistancia(this.ortogonal.top, distancia, this.perspectiva.fov), animar);
  }

  // ── Projeção (perspectiva × vista ortogonal) ─────────────────

  get projecao(): ProjecaoViewer {
    return this.camera === this.ortogonal ? "ortogonal" : "perspectiva";
  }

  /**
   * Troca entre perspectiva e vista ortogonal sem mudar o enquadramento: mesmo alvo, mesma direção e a mesma altura
   * de tela no plano do alvo. O modo andar é só na perspectiva (pedir a ortogonal andando não faz nada).
   */
  definirProjecao(projecao: ProjecaoViewer): void {
    if (this.destruido || projecao === this.projecao) return;
    if (projecao === "ortogonal" && this.andar) return;
    const alvo = this.controls.getTarget(new THREE.Vector3());
    const fov = this.perspectiva.fov;
    const aspecto = this.perspectiva.aspect;
    const p = this.perspectiva;
    const o = this.ortogonal;
    if (projecao === "ortogonal") {
      const f = frustumOrtogonal(meiaAlturaNaDistancia(p.position.distanceTo(alvo), fov), aspecto);
      o.left = f.esquerda;
      o.right = f.direita;
      o.top = f.topo;
      o.bottom = f.base;
      o.zoom = 1;
      o.position.copy(p.position);
      o.up.copy(p.up);
      o.quaternion.copy(p.quaternion);
      o.updateProjectionMatrix();
      this.camera = o;
    } else {
      const direcao = o.getWorldDirection(new THREE.Vector3());
      p.position.copy(alvo).addScaledVector(direcao, -distanciaEquivalente(o.top, o.zoom, fov));
      p.up.copy(o.up);
      p.quaternion.copy(o.quaternion);
      p.zoom = 1;
      p.updateProjectionMatrix();
      this.camera = p;
    }
    this.controls.camera = this.camera;
    // Roda e pinça: na ortogonal aproximar é zoom (a distância não muda o tamanho); na perspectiva, dolly.
    const ehOrto = this.camera === o;
    this.controls.mouseButtons.wheel = ehOrto ? CameraControls.ACTION.ZOOM : CameraControls.ACTION.DOLLY;
    this.controls.mouseButtons.middle = ehOrto ? CameraControls.ACTION.ZOOM : CameraControls.ACTION.DOLLY;
    this.controls.touches.two = ehOrto ? CameraControls.ACTION.TOUCH_ZOOM_TRUCK : CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
    const pos = this.recuoOrtogonal([this.camera.position.x, this.camera.position.y, this.camera.position.z], [
      alvo.x,
      alvo.y,
      alvo.z,
    ]);
    void this.controls.zoomTo(1, false);
    void this.controls.setLookAt(...pos, alvo.x, alvo.y, alvo.z, false);
    // O fragments escolhe detalhe e o que some pela câmera; o GTAO decide o tipo de câmera ao nascer.
    this.sincronizarCameraDoFragments();
    for (const model of this.modelos.values()) model.useCamera(this.cameraParaFragments());
    void this.fragments.update(true);
    if (this.pos) {
      this.pos.dispose();
      this.pos = null;
      this.ligarPosProcessamento();
    }
  }

  /**
   * Renderiza um frame e captura o canvas como PNG (snapshot do apontamento).
   * Funciona sem `preserveDrawingBuffer` porque o readback acontece na mesma
   * task síncrona do render, antes do navegador limpar o back buffer.
   */
  capturarSnapshot(formato?: FormatoImagem): Promise<Blob | null> {
    // A imagem do apontamento sai como a tela mostra (com contorno e sombra, no nível Alta, e com o fundo).
    const imagem = reduzirCanvas(this.quadroComFundo(), formato?.larguraMax);
    return new Promise((resolve) => imagem.toBlob((b) => resolve(b), formato?.tipo ?? "image/png", formato?.qualidade));
  }

  /**
   * Desenha um quadro e o copia, com o fundo pintado atrás, num canvas 2D. A cópia acontece na mesma tarefa do
   * desenho (sem `preserveDrawingBuffer`, o navegador limpa o canvas do WebGL depois).
   */
  private quadroComFundo(): HTMLCanvasElement {
    this.desenharQuadro(0);
    const origem = this.renderer.domElement;
    const imagem = document.createElement("canvas");
    imagem.width = origem.width;
    imagem.height = origem.height;
    const ctx = imagem.getContext("2d");
    if (!ctx) return origem;
    pintarFundo(ctx, this._fundo, imagem.width, imagem.height);
    ctx.drawImage(origem, 0, 0);
    return imagem;
  }

  // ── Índice de elementos (Onda 0) ─────────────────────────────
  //
  // Deriva do .frag já carregado (client fragments API) — sem persistência, sem
  // web-ifc (decisão do spike, ver docs/superpowers/plans/2026-07-21-…). Base para
  // filtros (#5), broadphase de clash (#1) e diff (#4). Cache por modelo — só
  // recalcula se o modelo for recarregado (descarregarModelo invalida).

  /**
   * Índice de itens que de fato têm geometria no .frag, com pavimento resolvido
   * quando a árvore espacial do IFC o informa.
   *
   * Alguns exportadores MEP deixam a árvore espacial vazia/incompleta, embora
   * as malhas e seus localIds estejam corretos. Por isso a geometria é a fonte
   * de verdade para a lista; a árvore só complementa o pavimento dos itens.
   */
  async indiceDoModelo(modeloId: string): Promise<ElementoIndex[]> {
    const cache = this.indiceCache.get(modeloId);
    if (cache) return cache;
    const model = this.modelos.get(modeloId);
    if (!model) return [];

    const [elementosEspaciais, idsComGeometria, categoriasComGeometria] = await Promise.all([
      model
        .getSpatialStructure()
        .then((bruto) => listarElementos(normalizarNo(bruto as unknown as NoArvoreBruto)))
        // A árvore é complementar: uma falha nela não pode esconder as malhas
        // já carregadas no viewer.
        .catch(() => [] as ElementoIndex[]),
      model.getItemsIdsWithGeometry(),
      // Categoria é apenas o rótulo de fallback para itens fora da árvore.
      model.getItemsWithGeometryCategories().catch(() => [] as (string | null)[]),
    ]);
    const espacialPorLocalId = new Map(elementosEspaciais.map((elemento) => [elemento.localId, elemento]));
    const vistos = new Set<number>();
    let elementos: ElementoIndex[] = [];

    for (let indice = 0; indice < idsComGeometria.length; indice += 1) {
      const localId = idsComGeometria[indice];
      if (vistos.has(localId)) continue;
      vistos.add(localId);

      // A hierarquia espacial, quando disponível, continua sendo a fonte do
      // pavimento e prevalece para a categoria já associada ao item.
      const espacial = espacialPorLocalId.get(localId);
      elementos.push(
        espacial ?? {
          localId,
          category: categoriasComGeometria[indice] ?? "IFCPRODUCT",
          pavimentoLocalId: null,
          pavimentoNome: null,
        },
      );
    }

    // A árvore só traz a CATEGORIA do pavimento (ex.: "IFCBUILDINGSTOREY"); resolve o
    // Name real (ex.: "Pavimento 2") e a cota (Elevation, ordena a lista) via
    // getItemsData, igual ao painel de propriedades.
    const pavIds = [...new Set(elementos.map((e) => e.pavimentoLocalId).filter((id): id is number => id != null))];
    if (pavIds.length > 0) {
      const dados = await model.getItemsData(pavIds, { attributesDefault: true }).catch(() => []);
      const nomes = new Map<number, string>();
      const elevacoes = new Map<number, number>();
      pavIds.forEach((id, i) => {
        const { atributos } = extrairAtributos(dados[i]);
        const nome = atributos.find((a) => a.nome === "Name")?.valor;
        if (nome) nomes.set(id, nome);
        const elevacao = Number(atributos.find((a) => a.nome === "Elevation")?.valor);
        if (Number.isFinite(elevacao)) elevacoes.set(id, elevacao);
      });
      if (nomes.size > 0 || elevacoes.size > 0) {
        elementos = elementos.map((e) =>
          e.pavimentoLocalId == null
            ? e
            : {
                ...e,
                pavimentoNome: nomes.get(e.pavimentoLocalId) ?? e.pavimentoNome,
                pavimentoElevacao: elevacoes.get(e.pavimentoLocalId) ?? null,
              },
        );
      }
    }

    this.indiceCache.set(modeloId, elementos);
    return elementos;
  }

  /**
   * Índice enriquecido com Property Sets IFC. A leitura é sob demanda e em lotes
   * para não criar uma mensagem gigante para o worker em modelos grandes.
   */
  async indiceComPsetsDoModelo(modeloId: string): Promise<ElementoIndex[]> {
    const cache = this.indicePsetsCache.get(modeloId);
    if (cache) return cache;
    const model = this.modelos.get(modeloId);
    if (!model) return [];

    const base = await this.indiceDoModelo(modeloId);
    // Anotação explícita evita `propriedades: never[]` em compilações incrementais
    // que ainda não contextualizaram o array vazio pelo tipo de ElementoIndex.
    const enriquecidos: ElementoIndex[] = base.map((elemento) => ({
      ...elemento,
      propriedades: [],
    }));
    const porLocalId = new Map(enriquecidos.map((elemento) => [elemento.localId, elemento]));
    const processados = new Set<number>();
    let totalPropriedades = 0;
    let totalCaracteres = 0;
    let limiteGlobalAtingido = false;

    const limitarCampo = (valor: string) => {
      if (valor.length <= LIMITE_CARACTERES_CAMPO_PSET) return { valor, parcial: false };
      return {
        valor: `${valor.slice(0, LIMITE_CARACTERES_CAMPO_PSET - 1)}…`,
        parcial: true,
      };
    };

    for (let inicio = 0; inicio < base.length && !limiteGlobalAtingido; inicio += LOTE_PSETS) {
      const ids = base.slice(inicio, inicio + LOTE_PSETS).map((elemento) => elemento.localId);
      const dados = await model
        .getItemsData(ids, {
          attributesDefault: false,
          relations: { IsDefinedBy: { attributes: true, relations: true } },
        })
        .catch(() => [] as ItemData[]);
      for (let indice = 0; indice < ids.length; indice++) {
        const localId = ids[indice];
        const alvo = porLocalId.get(localId);
        if (!alvo) continue;
        processados.add(localId);
        if (!dados[indice]) {
          alvo.propriedadesParciais = true;
          continue;
        }
        const { psets } = extrairAtributos(dados[indice]);
        let propriedadesDoElemento = 0;
        for (const pset of psets) {
          for (const propriedade of pset.props) {
            if (
              propriedadesDoElemento >= LIMITE_PROPRIEDADES_POR_ELEMENTO ||
              totalPropriedades >= LIMITE_PROPRIEDADES_POR_MODELO
            ) {
              alvo.propriedadesParciais = true;
              if (totalPropriedades >= LIMITE_PROPRIEDADES_POR_MODELO) limiteGlobalAtingido = true;
              break;
            }
            const psetLimitado = limitarCampo(pset.nome);
            const nomeLimitado = limitarCampo(propriedade.nome);
            const valorLimitado = limitarCampo(propriedade.valor);
            const caracteres =
              psetLimitado.valor.length + nomeLimitado.valor.length + valorLimitado.valor.length;
            if (totalCaracteres + caracteres > LIMITE_CARACTERES_PROPRIEDADES_MODELO) {
              alvo.propriedadesParciais = true;
              limiteGlobalAtingido = true;
              break;
            }
            alvo.propriedades!.push({
              pset: psetLimitado.valor,
              nome: nomeLimitado.valor,
              valor: valorLimitado.valor,
            });
            if (psetLimitado.parcial || nomeLimitado.parcial || valorLimitado.parcial) {
              alvo.propriedadesParciais = true;
            }
            propriedadesDoElemento += 1;
            totalPropriedades += 1;
            totalCaracteres += caracteres;
          }
          if (alvo.propriedadesParciais && (
            propriedadesDoElemento >= LIMITE_PROPRIEDADES_POR_ELEMENTO ||
            limiteGlobalAtingido
          )) break;
        }
        if (limiteGlobalAtingido) break;
      }
    }

    if (limiteGlobalAtingido) {
      for (const elemento of enriquecidos) {
        if (!processados.has(elemento.localId)) elemento.propriedadesParciais = true;
      }
    }
    if (this.modelos.get(modeloId) !== model) return [];
    this.indicePsetsCache.set(modeloId, enriquecidos);
    return enriquecidos;
  }

  /**
   * ItemData CRU de localIds (mesma relação `IsDefinedBy` de `indiceComPsetsDoModelo`, sem
   * achatar em Psets) — usado por custos/quantitativos (`quantidades-ifc.ts#extrairQuantidades`)
   * para ler `IfcElementQuantity`, que `item-data.ts#extrairAtributos` nunca leu (só lê
   * `HasProperties`/Pset). Aditivo de propósito: não reaproveita `indiceComPsetsDoModelo` porque
   * aquele já descarta a forma de Quantities ao achatar; sem cache (chamado sob demanda, um
   * conjunto de localIds por vez, não o modelo inteiro).
   */
  async dadosBrutosPorLocalIds(modeloId: string, localIds: number[]): Promise<unknown[]> {
    const model = this.modelos.get(modeloId);
    if (!model || localIds.length === 0) return [];

    const resultado: unknown[] = [];
    for (let inicio = 0; inicio < localIds.length; inicio += LOTE_PSETS) {
      const lote = localIds.slice(inicio, inicio + LOTE_PSETS);
      const dados = await model
        .getItemsData(lote, {
          attributesDefault: false,
          relations: { IsDefinedBy: { attributes: true, relations: true } },
        })
        .catch(() => lote.map(() => null));
      resultado.push(...dados);
    }
    return resultado;
  }

  /** Bounding boxes (espaço mundo, three) dos localIds informados — usado por clash/diff. */
  async bboxesDoModelo(modeloId: string, localIds: number[]): Promise<THREE.Box3[]> {
    const model = this.modelos.get(modeloId);
    if (!model || localIds.length === 0) return [];
    model.object.updateWorldMatrix(true, true);
    return model.getBoxes(localIds);
  }

  /**
   * Piso de um pavimento no mundo do viewer (Y, metros): a cota mais frequente das bases dos elementos informados
   * (`pisoPelaCotaMaisFrequente` sobre o menor Y da caixa de cada um; quem chama já tirou as fundações com
   * `elementosDoPiso`). Nunca o atributo Elevation do IFC — a unidade dele muda de arquivo para arquivo. Sem caixa válida =
   * `+Infinity` (quem ordena põe o pavimento por último).
   */
  async pisoDoPavimento(modeloId: string, localIds: number[]): Promise<number> {
    const caixas = await this.bboxesDoModelo(modeloId, localIds);
    const bases: number[] = [];
    for (const caixa of caixas) if (!caixa.isEmpty()) bases.push(caixa.min.y);
    return pisoPelaCotaMaisFrequente(bases);
  }

  /**
   * Isola um conjunto explícito de elementos (por localId) de UM modelo — esconde
   * tudo nos modelos carregados e mostra só os informados. Independente da seleção
   * de clique (`this.selecao`); usado pela árvore de elementos/filtros. `mostrarTudo()`
   * reverte.
   */
  async isolarElementos(modeloId: string, localIds: number[]): Promise<void> {
    const ids = [...localIds];
    await this.enfileirarVisibilidade(async () => {
      await this.guardarVisibilidade();
      for (const model of this.modelos.values()) await model.setVisible(undefined, false);
      const model = this.modelos.get(modeloId);
      if (model && ids.length > 0) await model.setVisible(ids, true);
      await this.fragments.update(true);
    });
  }

  /**
   * Isola elementos de VÁRIOS modelos de uma vez (filtro por pavimento entre
   * disciplinas): esconde tudo e mostra, em cada modelo, só os localIds informados.
   * Modelo carregado que não está no mapa fica todo escondido.
   */
  async isolarPorModelo(visiveis: ReadonlyMap<string, readonly number[]>): Promise<void> {
    const copia = new Map([...visiveis].map(([id, ids]) => [id, [...ids]]));
    await this.enfileirarVisibilidade(async () => {
      await this.guardarVisibilidade();
      for (const model of this.modelos.values()) await model.setVisible(undefined, false);
      for (const [modeloId, ids] of copia) {
        const model = this.modelos.get(modeloId);
        if (model && ids.length > 0) await model.setVisible(ids, true);
      }
      await this.fragments.update(true);
    });
  }

  /** Esconde os elementos informados (o resto fica como está) — "Ocultar" da árvore de seleção; Ctrl+Z desfaz. */
  async ocultarPorModelo(ocultos: ReadonlyMap<string, readonly number[]>): Promise<void> {
    const copia = new Map([...ocultos].map(([id, ids]) => [id, [...ids]]));
    await this.enfileirarVisibilidade(async () => {
      await this.guardarVisibilidade();
      for (const [modeloId, ids] of copia) {
        const model = this.modelos.get(modeloId);
        if (model && ids.length > 0) await model.setVisible(ids, false);
      }
      await this.fragments.update(true);
    });
  }

  // ── Clash (detecção de conflitos) ────────────────────────────
  //
  // v1 = AABB + tolerância, client-side (decisão do F0, ver docs/superpowers/plans/
  // 2026-07-21-…). Junta os itens com geometria+boxes de cada modelo e roda o núcleo
  // puro de clash.ts. A árvore espacial não é usada: exportadores MEP podem omitir
  // produtos dessa hierarquia mesmo quando eles têm geometria renderizável.

  /** Número de triângulos declarados no buffer, antes de alocar vértices transformados. */
  private totalTriangulosDaMalha(malha: MeshData): number {
    if (malha.indices) return Math.floor(malha.indices.length / 3);
    return Math.floor((malha.positions?.length ?? 0) / 9);
  }

  /**
   * Extrai componentes em espaço-mundo, em lotes pequenos. Um item acima do
   * limite defensivo não é refinado (permanece AABB) para não congelar/alocar
   * centenas de MB na main thread.
   */
  private async componentesTriangulosPorItem(
    model: FragmentsModel,
    localIds: number[],
  ): Promise<Map<number, ComponenteTriangulosClash[]>> {
    const resultado = new Map<number, ComponenteTriangulosClash[]>();
    if (localIds.length === 0) return resultado;
    model.object.updateWorldMatrix(true, true);

    for (let inicio = 0; inicio < localIds.length; inicio += LOTE_GEOMETRIAS_CLASH) {
      const idsLote = localIds.slice(inicio, inicio + LOTE_GEOMETRIAS_CLASH);
      const geometrias = await model.getItemsGeometry(idsLote);

      idsLote.forEach((localId, indice) => {
        const malhas = (geometrias[indice] ?? []) as MeshData[];
        const totalDeclarado = malhas.reduce(
          (total, malha) => total + this.totalTriangulosDaMalha(malha),
          0,
        );
        if (totalDeclarado === 0 || totalDeclarado > LIMITE_TRIANGULOS_CLASH_POR_ITEM) return;

        const componentes: ComponenteTriangulosClash[] = [];
        for (const malha of malhas) {
          if (!malha.positions || malha.positions.length < 9) continue;
          const matrizMundo = model.object.matrixWorld.clone().multiply(malha.transform);
          const triangulos: TrianguloClash[] = triangulosDaMalha({
            positions: malha.positions,
            indices: malha.indices,
            matriz: matrizMundo.elements,
          });
          if (triangulos.length > 0) componentes.push(triangulos);
        }
        if (componentes.length > 0) resultado.set(localId, componentes);
      });

      // A conversão dos buffers acima é síncrona; uma task por lote mantém a UI viva.
      if (inicio + LOTE_GEOMETRIAS_CLASH < localIds.length) {
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    }
    return resultado;
  }

  /**
   * Detecta conflitos entre todos os elementos de dois modelos carregados.
   * O AABB é sempre o broadphase. Quando solicitado, a malha confirma cada par;
   * se um item não expuser triângulos (LOD/IFC sem geometria), preserva o AABB.
   */
  async detectarConflitos(
    modeloIdA: string,
    modeloIdB: string,
    opcoes: OpcoesClash = {},
  ): Promise<ConflitoView[]> {
    const [modelA, modelB] = [this.modelos.get(modeloIdA), this.modelos.get(modeloIdB)];
    if (!modelA || !modelB) return [];
    // O índice já lista todo item com geometria, com a categoria — base para tirar do
    // clash o que não é físico (ambiente, abertura, terreno…) e rotular a lista.
    const [indiceA, indiceB] = await Promise.all([
      this.indiceDoModelo(modeloIdA),
      this.indiceDoModelo(modeloIdB),
    ]);
    const categoriaA = new Map(indiceA.map((e) => [e.localId, e.category]));
    const categoriaB = new Map(indiceB.map((e) => [e.localId, e.category]));
    const soA = opcoes.localIdsA ? new Set(opcoes.localIdsA) : null;
    const soB = opcoes.localIdsB ? new Set(opcoes.localIdsB) : null;
    const localIdsA = [...new Set(indiceA.map((e) => e.localId))].filter(
      (id) => entraNoClash(categoriaA.get(id)) && (!soA || soA.has(id)),
    );
    const localIdsB = [...new Set(indiceB.map((e) => e.localId))].filter(
      (id) => entraNoClash(categoriaB.get(id)) && (!soB || soB.has(id)),
    );
    if (localIdsA.length === 0 || localIdsB.length === 0) return [];
    const [boxesA, boxesB] = await Promise.all([
      this.bboxesDoModelo(modeloIdA, localIdsA),
      this.bboxesDoModelo(modeloIdB, localIdsB),
    ]);

    const caixasA: Caixa[] = localIdsA.map((localId, i) => ({
      localId,
      min: [boxesA[i].min.x, boxesA[i].min.y, boxesA[i].min.z],
      max: [boxesA[i].max.x, boxesA[i].max.y, boxesA[i].max.z],
    }));
    const caixasB: Caixa[] = localIdsB.map((localId, i) => ({
      localId,
      min: [boxesB[i].min.x, boxesB[i].min.y, boxesB[i].min.z],
      max: [boxesB[i].max.x, boxesB[i].max.y, boxesB[i].max.z],
    }));

    let conflitos: Conflito[] = detectarConflitos(caixasA, caixasB, opcoes.tolerancia);
    // Teste do modelo com ele mesmo (elétrica × elétrica): o elemento com ele mesmo não é conflito, e o par (x, y) é o
    // mesmo que (y, x) quando os dois lados se cruzam.
    if (modeloIdA === modeloIdB) {
      const vistos = new Set<string>();
      conflitos = conflitos.filter((c) => {
        if (c.localIdA === c.localIdB) return false;
        const chave = c.localIdA < c.localIdB ? `${c.localIdA}:${c.localIdB}` : `${c.localIdB}:${c.localIdA}`;
        if (vistos.has(chave)) return false;
        vistos.add(chave);
        return true;
      });
    }
    let metodoPorPar = new Map<string, "aabb" | "malha">();
    let conflitosFinais = conflitos;

    if (opcoes.refinarPorMalha && conflitos.length > 0) {
      const modelA = this.modelos.get(modeloIdA);
      const modelB = this.modelos.get(modeloIdB);
      if (modelA && modelB) {
        try {
          const idsA = [...new Set(conflitos.map((c) => c.localIdA))];
          const idsB = [...new Set(conflitos.map((c) => c.localIdB))];
          const [componentesA, componentesB] = await Promise.all([
            this.componentesTriangulosPorItem(modelA, idsA),
            this.componentesTriangulosPorItem(modelB, idsB),
          ]);
          const refinados: Conflito[] = [];
          // Uma cessão por tempo para a detecção inteira: a tela segue viva sem pagar
          // a espera do relógio a cada par.
          const ceder = criarCederPorTempo();
          for (let indice = 0; indice < conflitos.length; indice++) {
            const conflito = conflitos[indice];
            const chave = `${conflito.localIdA}:${conflito.localIdB}`;
            const a = componentesA.get(conflito.localIdA);
            const b = componentesB.get(conflito.localIdB);
            if (!a || !b) {
              metodoPorPar.set(chave, "aabb");
              refinados.push(conflito);
              continue;
            }
            const refino = await refinarComponentesTriangulos(a, b, { cederControle: ceder });
            if (refino.status === "intersecta") {
              metodoPorPar.set(chave, "malha");
              refinados.push(conflito);
            } else if (refino.status === "inconclusiva") {
              metodoPorPar.set(chave, "aabb");
              refinados.push(conflito);
            }
            if (indice % 50 === 0) opcoes.onProgresso?.(indice, conflitos.length);
            await ceder();
          }
          opcoes.onProgresso?.(conflitos.length, conflitos.length);
          conflitosFinais = refinados;
        } catch {
          // Falha de worker/LOD não pode apagar clashes: mantém todo o broadphase.
          metodoPorPar = new Map();
        }
      }
    }

    const [nomesA, nomesB] = await Promise.all([
      this.nomesDosItens(modeloIdA, [...new Set(conflitosFinais.map((c) => c.localIdA))]),
      this.nomesDosItens(modeloIdB, [...new Set(conflitosFinais.map((c) => c.localIdB))]),
    ]);

    return conflitosFinais.map((c) => ({
      modeloIdA,
      localIdA: c.localIdA,
      modeloIdB,
      localIdB: c.localIdB,
      profundidade: c.profundidade,
      centro: { x: c.centro[0], y: c.centro[1], z: c.centro[2] },
      metodo: metodoPorPar.get(`${c.localIdA}:${c.localIdB}`) ?? "aabb",
      categoriaA: categoriaA.get(c.localIdA) ?? null,
      categoriaB: categoriaB.get(c.localIdB) ?? null,
      nomeA: nomesA.get(c.localIdA) ?? null,
      nomeB: nomesB.get(c.localIdB) ?? null,
    }));
  }

  /** Name do IFC de cada elemento do modelo (árvore de seleção) — lido uma vez por modelo carregado. */
  private nomesCache = new Map<string, Promise<Map<number, string>>>();

  async nomesDoModelo(modeloId: string): Promise<Map<number, string>> {
    const cache = this.nomesCache.get(modeloId);
    if (cache) return cache;
    const promessa = this.indiceDoModelo(modeloId).then((indice) =>
      this.nomesDosItens(modeloId, [...new Set(indice.map((e) => e.localId))]),
    );
    this.nomesCache.set(modeloId, promessa);
    // Falhou (modelo saiu no meio): a próxima chamada tenta de novo.
    promessa.catch(() => this.nomesCache.delete(modeloId));
    return promessa;
  }

  /** Atributo Name do IFC dos itens informados (em lotes); falha de leitura = sem nome. */
  private async nomesDosItens(modeloId: string, localIds: number[]): Promise<Map<number, string>> {
    const nomes = new Map<number, string>();
    const model = this.modelos.get(modeloId);
    if (!model) return nomes;
    for (let inicio = 0; inicio < localIds.length; inicio += LOTE_PSETS) {
      const lote = localIds.slice(inicio, inicio + LOTE_PSETS);
      const dados = await model.getItemsData(lote, { attributesDefault: true }).catch(() => [] as ItemData[]);
      lote.forEach((id, i) => {
        const nome = extrairAtributos(dados[i]).atributos.find((a) => a.nome === "Name")?.valor;
        if (nome) nomes.set(id, nome);
      });
    }
    return nomes;
  }

  /**
   * Realça os 2 elementos de um conflito (vermelho, opaco) — some qualquer realce
   * anterior de conflito primeiro. Independente de `this.selecao`/destaque de disciplina.
   */
  async realcarConflito(c: ConflitoView, exibicao?: ExibicaoConflito): Promise<void> {
    await this.limparRealceConflito();
    await this.trocarDestaqueDoMouse(null, null);
    this.conflitoRealcado = true;
    const realce = (cor: number) => ({
      color: new THREE.Color(cor),
      renderedFaces: RenderedFaces.TWO,
      opacity: 1,
      transparent: false,
      customId: MARCA_REALCE,
    });
    if (exibicao && exibicao.isolamento !== "nenhum") {
      // Como na foto do relatório: o resto num conjunto à parte (realce por cima do fantasma no mesmo item não vale).
      const resto = materialFantasma(exibicao.isolamento === "ocultar" ? 0 : 0.1);
      for (const [modeloId, model] of this.modelos) {
        const alvos = new Set<number>();
        if (modeloId === c.modeloIdA) alvos.add(c.localIdA);
        if (modeloId === c.modeloIdB) alvos.add(c.localIdB);
        const ids = [...new Set((await this.indiceDoModelo(modeloId)).map((e) => e.localId))].filter((id) => !alvos.has(id));
        if (ids.length > 0) await model.highlight(ids, resto);
      }
    }
    const corA = exibicao?.corA ?? COR_CONFLITO;
    const corB = exibicao?.corB ?? COR_CONFLITO;
    await this.modelos.get(c.modeloIdA)?.highlight([c.localIdA], realce(corA));
    await this.modelos.get(c.modeloIdB)?.highlight([c.localIdB], realce(corB));
    await this.fragments.update(true);
  }

  /**
   * Começa as fotos do relatório de conflitos: guarda a câmera e junta os pisos. Devolve quem desfaz tudo no fim (realce,
   * fantasma, destaque de disciplina e seleção de antes, e a câmera).
   */
  async iniciarFotosDeConflito(): Promise<() => Promise<void>> {
    this.encerrarAndar();
    // Tudo o que muda é guardado antes de mudar: falhou no meio, o desfazer ainda volta o que já tinha mudado.
    const ortogonal = this.camera === this.ortogonal;
    const passo = this.passoPisos;
    const posicao = this.controls.getPosition(new THREE.Vector3());
    const alvo = this.controls.getTarget(new THREE.Vector3());
    const desfazer = async () => {
      if (this.destruido) return;
      this.pisosDoRelatorio.clear();
      if (!this.pisosAplicados) {
        for (const model of this.modelos.values()) await model.setLodMode(LodMode.DEFAULT).catch(() => undefined);
      }
      await this.limparRealceConflito();
      await this.destacarModelo(this.focoDestaque); // refaz o fantasma da disciplina destacada e a seleção
      await this.controls.setLookAt(posicao.x, posicao.y, posicao.z, alvo.x, alvo.y, alvo.z, false);
      this.controls.update(0);
      if (ortogonal) this.definirProjecao("ortogonal");
      if (passo > 0) await this.separarPisos(passo);
    };
    try {
      if (passo > 0) await this.separarPisos(0); // a foto é no lugar de verdade
      // A foto é em perspectiva (a distância é que enquadra); a ortogonal volta no fim.
      if (ortogonal) this.definirProjecao("perspectiva");
      // A planta de locação desenha o pavimento inteiro: sem o corte de tiles fora da vista da câmera da foto.
      for (const model of this.modelos.values()) await model.setLodMode(LodMode.ALL_VISIBLE).catch(() => undefined);
    } catch (err) {
      await desfazer().catch(() => undefined);
      throw err;
    }
    return desfazer;
  }

  /**
   * A foto de UM conflito para o relatório: o resto do modelo translúcido (nada tapa o problema), o elemento da 1ª
   * disciplina em vermelho e o da 2ª em azul — cores que não se confundem com as "Cores por disciplina" porque o resto
   * fica fantasma —, e a câmera em perspectiva de cima, em diagonal, centrada no ponto do conflito (não no elemento
   * inteiro: um pilar de 30 m com uma janela virava a fachada toda). Sem animação: a aba pode estar em segundo plano.
   */
  async fotoDoConflito(c: ConflitoView, formato?: FormatoImagem): Promise<Blob | null> {
    const [boxesA, boxesB] = [await this.bboxesDoModelo(c.modeloIdA, [c.localIdA]), await this.bboxesDoModelo(c.modeloIdB, [c.localIdB])];
    const diagonal = (b: THREE.Box3 | undefined) => (b && !b.isEmpty() ? b.getSize(new THREE.Vector3()).length() : Infinity);
    const menor = Math.min(diagonal(boxesA[0]), diagonal(boxesB[0]));
    const raio = Math.min(Math.max(Number.isFinite(menor) ? menor * 0.6 : 2, 1.2), 5);
    this.conflitoRealcado = true;
    this.destaqueDoMouse = null;
    const fantasma = materialFantasma(0.1);
    const realce = (cor: number) => ({
      color: new THREE.Color(cor),
      renderedFaces: RenderedFaces.TWO,
      opacity: 1,
      transparent: false,
      customId: MARCA_REALCE,
    });
    // Realce e fantasma em conjuntos separados: um realce por cima do fantasma no mesmo item não vale no fragments.
    for (const [modeloId, model] of this.modelos) {
      await model.resetHighlight();
      const alvo = modeloId === c.modeloIdA ? c.localIdA : modeloId === c.modeloIdB ? c.localIdB : null;
      const resto = [...new Set((await this.indiceDoModelo(modeloId)).map((e) => e.localId))].filter((id) => id !== alvo);
      if (resto.length > 0) await model.highlight(resto, fantasma);
    }
    await this.modelos.get(c.modeloIdA)?.highlight([c.localIdA], realce(COR_CONFLITO_A));
    await this.modelos.get(c.modeloIdB)?.highlight([c.localIdB], realce(COR_CONFLITO_B));
    const centro = new THREE.Vector3(c.centro.x, c.centro.y, c.centro.z);
    const meiaAbertura = THREE.MathUtils.degToRad(this.perspectiva.fov / 2);
    const distancia = (raio / Math.sin(meiaAbertura)) * 1.15;
    const direcao = new THREE.Vector3(1, 0.9, 1).normalize();
    const olho = centro.clone().addScaledVector(direcao, distancia);
    void this.controls.setLookAt(olho.x, olho.y, olho.z, centro.x, centro.y, centro.z, false);
    this.controls.update(0);
    this.sincronizarCameraDoFragments();
    // O fragments remonta as malhas com o realce em seguida, não dentro do update: espera ele assentar.
    for (let i = 0; i < 3; i++) {
      await this.fragments.update(true);
      await new Promise((r) => setTimeout(r, 60));
    }
    return this.capturarSnapshot(formato);
  }

  /** Piso medido de cada pavimento durante o relatório (`modeloId|pavimentoLocalId`). */
  private pisosDoRelatorio = new Map<string, number>();

  /**
   * O pavimento de cada lado do conflito (nome do IFC) e a planta de locação: o pavimento do elemento da 1ª
   * disciplina inteiro, cortado a 1,20 m do piso dele (como uma planta baixa), com a marca no ponto do conflito.
   * Sem pavimento no IFC, o corte fica logo acima do conflito. Com `formato`, sai também o `zoom` (8 m em volta do
   * ponto, na mesma resolução) e as duas imagens no formato pedido, sobre fundo branco. `pavimentoDaPlanta` = o pavimento
   * em que o corte foi feito. Chamar entre `iniciarFotosDeConflito` e o desfazer.
   */
  async plantaDoConflito(
    c: ConflitoView,
    formato?: FormatoImagem,
  ): Promise<{ pavimentos: string[]; pavimentoDaPlanta: string | null; imagem: string | null; zoom: string | null }> {
    const pavimentos: string[] = [];
    let pavimentoDaPlanta: string | null = null;
    let corteY: number | null = null;
    for (const [modeloId, localId] of [
      [c.modeloIdA, c.localIdA],
      [c.modeloIdB, c.localIdB],
    ] as const) {
      const indice = await this.indiceDoModelo(modeloId).catch(() => [] as ElementoIndex[]);
      const el = indice.find((e) => e.localId === localId);
      const nome = el?.pavimentoNome?.trim();
      if (nome && !pavimentos.includes(nome)) pavimentos.push(nome);
      if (corteY === null && el?.pavimentoLocalId != null) {
        const chave = `${modeloId}|${el.pavimentoLocalId}`;
        let piso = this.pisosDoRelatorio.get(chave);
        if (piso === undefined) {
          const doPavimento = indice.filter((e) => e.pavimentoLocalId === el.pavimentoLocalId);
          const ids = elementosDoPiso(doPavimento).elementos.map((e) => e.localId);
          piso = await this.pisoDoPavimento(modeloId, ids).catch(() => Number.POSITIVE_INFINITY);
          this.pisosDoRelatorio.set(chave, piso);
        }
        // Conflito acima do pé-direito (viga sob a laje de cima) ainda fica marcado: a planta é do pavimento.
        if (Number.isFinite(piso)) {
          corteY = piso + 1.2;
          pavimentoDaPlanta = nome ?? null;
        }
      }
    }
    const caixa = this.bboxGlobal();
    if (!caixa || this.destruido) return { pavimentos, pavimentoDaPlanta, imagem: null, zoom: null };
    const centro = caixa.getCenter(new THREE.Vector3());
    const tamanho = caixa.getSize(new THREE.Vector3());
    const modelos: ModeloDaPlanta[] = [];
    for (const [modeloId, model] of this.modelos) {
      if (!model.object.visible) continue;
      modelos.push({ objeto: model.object, fora: (await this.foraDaPlanta(modeloId)).textura });
    }
    this.miniMapa ??= new MiniMapa();
    this.miniMapa.ajustarA(caixa);
    await this.fragments.update(true);
    const corte = corteY ?? c.centro.y + 0.3;
    const marca = [c.centro.x, c.centro.z] as const;
    const paraTexto = (canvas: HTMLCanvasElement) =>
      formato ? comFundoBranco(canvas).toDataURL(formato.tipo, formato.qualidade) : canvas.toDataURL("image/png");
    let imagem: string | null = null;
    try {
      const canvas = this.miniMapa.imagemDaPlanta(this.renderer, modelos, {
        cx: centro.x,
        cz: centro.z,
        meio: (Math.max(tamanho.x, tamanho.z) / 2) * 1.06 + 1,
        corteY: corte,
        marca,
      });
      imagem = paraTexto(canvas);
    } catch {
      return { pavimentos, pavimentoDaPlanta, imagem: null, zoom: null };
    }
    let zoom: string | null = null;
    if (formato) {
      try {
        const canvas = this.miniMapa.imagemDaPlanta(this.renderer, modelos, { cx: c.centro.x, cz: c.centro.z, meio: 4, corteY: corte, marca });
        zoom = paraTexto(canvas);
      } catch {
        // Sem o zoom a planta inteira ainda serve.
      }
    }
    return { pavimentos, pavimentoDaPlanta, imagem, zoom };
  }

  /**
   * Um conflito gravado (teste salvo, por GUID) de volta ao formato do motor, nos modelos carregados agora: procura cada
   * GUID primeiro no modelo em que foi achado e depois nos outros (a revisão nova do mesmo arquivo tem os mesmos GUIDs).
   * O centro é o da interseção das caixas (ou do meio das duas, se não se tocam mais). null = algum lado não está
   * carregado.
   */
  async conflitoDosGuids(g: {
    guidA: string;
    guidB: string;
    uploadIdA: string;
    uploadIdB: string;
    profundidade: number;
    soPelaCaixa: boolean;
    classeA: string | null;
    classeB: string | null;
    nomeA: string | null;
    nomeB: string | null;
  }): Promise<ConflitoView | null> {
    const achar = async (guid: string, preferido: string): Promise<{ modeloId: string; localId: number } | null> => {
      const ordem = [preferido, ...[...this.modelos.keys()].filter((id) => id !== preferido)];
      for (const modeloId of ordem) {
        const model = this.modelos.get(modeloId);
        if (!model) continue;
        const [localId] = await model.getLocalIdsByGuids([guid]);
        if (localId != null) return { modeloId, localId };
      }
      return null;
    };
    const a = await achar(g.guidA, g.uploadIdA);
    const b = await achar(g.guidB, g.uploadIdB);
    if (!a || !b) return null;
    const [boxA] = await this.bboxesDoModelo(a.modeloId, [a.localId]);
    const [boxB] = await this.bboxesDoModelo(b.modeloId, [b.localId]);
    const centro = new THREE.Vector3();
    if (boxA && boxB) {
      const inter = boxA.clone().intersect(boxB);
      if (!inter.isEmpty()) inter.getCenter(centro);
      else boxA.clone().union(boxB).getCenter(centro);
    } else (boxA ?? boxB)?.getCenter(centro);
    return {
      modeloIdA: a.modeloId,
      localIdA: a.localId,
      modeloIdB: b.modeloId,
      localIdB: b.localId,
      profundidade: g.profundidade,
      centro: { x: centro.x, y: centro.y, z: centro.z },
      metodo: g.soPelaCaixa ? "aabb" : "malha",
      categoriaA: g.classeA,
      categoriaB: g.classeB,
      nomeA: g.nomeA,
      nomeB: g.nomeB,
    };
  }

  /** Remove o realce de conflito — reset total é barato (1 par por vez, poucos modelos). */
  async limparRealceConflito(): Promise<void> {
    this.conflitoRealcado = false;
    for (const model of this.modelos.values()) await model.resetHighlight();
    await this.fragments.update(true);
  }

  /**
   * Enquadra a câmera no centro do conflito (usa o bbox dos 2 elementos, com folga). `animar` = false pula direto (o
   * relatório): a animação só termina com a tela desenhando, e o navegador para de desenhar a aba que não está à vista
   * — o relatório parava em cada conflito enquanto a pessoa estava em outra aba.
   */
  async focarConflito(c: ConflitoView, animar = true): Promise<void> {
    const box = new THREE.Box3();
    const [boxesA, boxesB] = await Promise.all([
      this.bboxesDoModelo(c.modeloIdA, [c.localIdA]),
      this.bboxesDoModelo(c.modeloIdB, [c.localIdB]),
    ]);
    if (boxesA[0]) box.union(boxesA[0]);
    if (boxesB[0]) box.union(boxesB[0]);
    if (box.isEmpty()) return;
    this.encerrarAndar();
    const folga = { paddingLeft: 1, paddingRight: 1, paddingTop: 1, paddingBottom: 1 };
    if (animar) {
      await this.controls.fitToBox(box, true, folga);
      return;
    }
    void this.controls.fitToBox(box, false, folga);
    this.controls.update(0);
    this.sincronizarCameraDoFragments();
    // Os tiles da vista nova carregados antes da imagem.
    await this.fragments.update(true);
  }

  // ── Diff de versões (#4) ─────────────────────────────────────
  //
  // v1 = por IfcGuid + centro do bbox (decisão do F0). Dual-load client-side: carrega
  // as 2 versões (se ainda não estiverem), compara pelo núcleo puro (diff.ts), e
  // coloriza — nova: adicionados (verde) + movidos (âmbar); antiga: escondida exceto
  // os removidos (vermelho, mesma cor do clash). `sairDiff` reverte tudo.

  /** guid → centro do bbox (espaço-mundo) de todo elemento "de obra" do modelo (via índice da Onda 0). */
  private async centrosPorGuid(modeloId: string): Promise<CentroPorGuid> {
    const mapa: CentroPorGuid = new Map();
    const model = this.modelos.get(modeloId);
    if (!model) return mapa;
    const elementos = await this.indiceDoModelo(modeloId);
    const localIds = elementos.map((e) => e.localId);
    if (localIds.length === 0) return mapa;
    const [guids, boxes] = await Promise.all([
      model.getGuidsByLocalIds(localIds),
      this.bboxesDoModelo(modeloId, localIds),
    ]);
    localIds.forEach((_, i) => {
      const guid = guids[i];
      const box = boxes[i];
      if (!guid || !box) return;
      mapa.set(guid, [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2]);
    });
    return mapa;
  }

  private async colorirDiff(uploadIdAntigo: string, uploadIdNovo: string, resultado: ResultadoDiff): Promise<void> {
    const modelNovo = this.modelos.get(uploadIdNovo);
    if (modelNovo) {
      await modelNovo.resetHighlight();
      const idsAdicionados = (await modelNovo.getLocalIdsByGuids(resultado.adicionados)).filter(
        (id): id is number => id != null,
      );
      const idsMovidos = (await modelNovo.getLocalIdsByGuids(resultado.movidos.map((m) => m.guid))).filter(
        (id): id is number => id != null,
      );
      if (idsAdicionados.length > 0) {
        await modelNovo.highlight(idsAdicionados, {
          color: new THREE.Color(COR_DIFF_ADICIONADO),
          renderedFaces: RenderedFaces.TWO,
          opacity: 1,
          transparent: false,
          customId: MARCA_REALCE,
        });
      }
      if (idsMovidos.length > 0) {
        await modelNovo.highlight(idsMovidos, {
          color: new THREE.Color(COR_DIFF_MOVIDO),
          renderedFaces: RenderedFaces.TWO,
          opacity: 1,
          transparent: false,
          customId: MARCA_REALCE,
        });
      }
    }

    const modelAntigo = this.modelos.get(uploadIdAntigo);
    if (modelAntigo) {
      await modelAntigo.resetHighlight();
      const idsRemovidos = (await modelAntigo.getLocalIdsByGuids(resultado.removidos)).filter(
        (id): id is number => id != null,
      );
      // Versão antiga: some tudo, mostra só os removidos (o que ela tinha e a nova não tem mais).
      await modelAntigo.setVisible(undefined, false);
      if (idsRemovidos.length > 0) {
        await modelAntigo.setVisible(idsRemovidos, true);
        await modelAntigo.highlight(idsRemovidos, {
          color: new THREE.Color(COR_CONFLITO),
          renderedFaces: RenderedFaces.TWO,
          opacity: 1,
          transparent: false,
          customId: MARCA_REALCE,
        });
      }
    }
    await this.fragments.update(true);
    this.agendarFacesDoCorte();
  }

  /**
   * Roda o diff entre duas versões (uploadId antigo × novo, ambas já convertidas):
   * carrega as 2 (se preciso), compara por guid+centro e coloriza a cena.
   */
  async rodarDiff(uploadIdAntigo: string, uploadIdNovo: string): Promise<ResultadoDiff> {
    this.destaqueDoMouse = null;
    // Marca quem NÃO estava na cena: foi o diff que trouxe → descarregar de verdade ao sair
    // (senão a versão fica sobreposta à atual — o "modelo duplicado").
    if (!this.modelos.has(uploadIdAntigo)) {
      await this.carregarModelo(uploadIdAntigo, `/api/coordenacao/frag/${uploadIdAntigo}`);
      this.diffCarregados.add(uploadIdAntigo);
    }
    if (!this.modelos.has(uploadIdNovo)) {
      await this.carregarModelo(uploadIdNovo, `/api/coordenacao/frag/${uploadIdNovo}`);
      this.diffCarregados.add(uploadIdNovo);
    }
    const [centrosAntigo, centrosNovo] = await Promise.all([
      this.centrosPorGuid(uploadIdAntigo),
      this.centrosPorGuid(uploadIdNovo),
    ]);
    const resultado = diffVersoes(centrosAntigo, centrosNovo);
    await this.colorirDiff(uploadIdAntigo, uploadIdNovo, resultado);
    return resultado;
  }

  /** Enquadra a câmera num guid específico de um modelo carregado (item da lista de diff/clash). */
  async focarGuid(modeloId: string, guid: string): Promise<void> {
    const model = this.modelos.get(modeloId);
    if (!model) return;
    const [localId] = await model.getLocalIdsByGuids([guid]);
    if (localId == null) return;
    const [box] = await this.bboxesDoModelo(modeloId, [localId]);
    if (!box) return;
    this.encerrarAndar();
    await this.controls.fitToBox(box, true, { paddingLeft: 1, paddingRight: 1, paddingTop: 1, paddingBottom: 1 });
  }

  /**
   * Sai do diff. Para cada versão: se foi o próprio diff que a trouxe à cena,
   * descarrega de verdade (era só para comparar — evita duplicata na cena); se já
   * estava carregada como disciplina do usuário, só restaura highlight/visibilidade.
   */
  async sairDiff(uploadIdAntigo: string, uploadIdNovo: string): Promise<void> {
    for (const id of [uploadIdAntigo, uploadIdNovo]) {
      if (this.diffCarregados.has(id)) {
        this.diffCarregados.delete(id);
        await this.descarregarModelo(id);
        continue;
      }
      const model = this.modelos.get(id);
      if (model) {
        await model.resetHighlight();
        await model.resetVisible();
      }
    }
    await this.fragments.update(true);
    this.agendarFacesDoCorte();
  }

  // ── Medição (distância/ângulo/área) ─────────────────────────
  //
  // Clique-para-marcar: quem decide se um clique vira "ponto de medição" ou
  // "seleção normal" é o chamador (viewer-3d.tsx), consultando `medindo` antes de
  // chamar `selecionarEm` ou `registrarPontoMedicao` — evita listener duplicado e
  // reusa a distinção clique-vs-arraste (>5px) que o viewer-3d já faz.

  /** True enquanto uma medição está ativa (o chamador deve rotear cliques p/ registrarPontoMedicao). */
  get medindo(): boolean {
    return this.medicao != null;
  }

  private pontosNecessarios(tipo: TipoMedicao): number {
    return tipo === "distancia" ? 2 : tipo === "angulo" ? 3 : Infinity;
  }

  private calcularResultadoMedicao(): ResultadoMedicaoView {
    const m = this.medicao!;
    const completo = m.tipo === "area" ? m.finalizado : m.pontos.length >= this.pontosNecessarios(m.tipo);
    let rotulo: string | null = null;
    let componentes: ResultadoMedicaoView["componentes"] = null;
    if (completo) {
      if (m.tipo === "distancia" && m.pontos.length >= 2) {
        rotulo = formatarMetros(distancia(m.pontos[0], m.pontos[1]));
        // Componentes em espaço IFC (Z-up) — mesmo referencial do vetor de realinhamento.
        const [dx, dy, dz] = threeParaIfc(deltaComponentes(m.pontos[0], m.pontos[1]));
        componentes = { dx: formatarMetros(dx), dy: formatarMetros(dy), dz: formatarMetros(dz) };
      } else if (m.tipo === "angulo" && m.pontos.length >= 3) {
        const a = angulo(m.pontos[0], m.pontos[1], m.pontos[2]);
        rotulo = a != null ? formatarAngulo(a) : null;
      } else if (m.tipo === "area" && m.pontos.length >= 3) {
        rotulo = formatarArea(areaPoligono(m.pontos));
      }
    }
    return { tipo: m.tipo, pontos: m.pontos.length, completo, rotulo, componentes };
  }

  /** Descarta e recria o grupo de marcadores/linhas da medição atual, a partir de `m.pontos`. */
  private redesenharMedicao(): void {
    const m = this.medicao;
    if (!m) return;
    this.scene.remove(m.grupo);
    for (const obj of m.grupo.children) {
      const item = obj as THREE.Mesh | THREE.Line;
      item.geometry.dispose();
      (item.material as THREE.Material).dispose();
    }

    const grupo = new THREE.Group();
    const cor = 0xf59e0b; // aviso — chamativo sobre o modelo, não colide com a seleção (azul)
    const esferaGeo = new THREE.SphereGeometry(0.04, 12, 12);
    for (const [x, y, z] of m.pontos) {
      const esfera = new THREE.Mesh(esferaGeo, new THREE.MeshBasicMaterial({ color: cor, depthTest: false }));
      esfera.position.set(x, y, z);
      esfera.renderOrder = 999;
      grupo.add(esfera);
    }
    const linhaPontos = m.tipo === "area" && m.finalizado ? [...m.pontos, m.pontos[0]] : m.pontos;
    if (linhaPontos.length >= 2) {
      const geo = new THREE.BufferGeometry().setFromPoints(linhaPontos.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
      const linha = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: cor, depthTest: false }));
      linha.renderOrder = 999;
      grupo.add(linha);
    }
    m.grupo = grupo;
    this.scene.add(grupo);
    m.rotulo = this.rotuloNoDesenho(m);
    this.posicionarRotuloMedicao();
  }

  /** Onde e o que escrever no desenho da medição: o mesmo valor do painel. */
  private rotuloNoDesenho(m: EstadoMedicao): EstadoMedicao["rotulo"] {
    const texto = this.calcularResultadoMedicao().rotulo;
    if (!texto || m.pontos.length < 2) return null;
    const v = m.pontos.map(([x, y, z]) => new THREE.Vector3(x, y, z));
    if (m.tipo === "distancia") return { texto, ponto: v[0].clone().add(v[1]).multiplyScalar(0.5) };
    if (m.tipo === "angulo") return { texto, ponto: v[1] };
    const centro = new THREE.Vector3();
    for (const p of v) centro.add(p);
    return { texto, ponto: centro.divideScalar(v.length) };
  }

  /** Etiqueta da medição sobre o 3D (HTML: texto nítido em qualquer fundo), reposta a cada quadro. */
  private etiquetaMedicao: HTMLDivElement | null = null;

  private posicionarRotuloMedicao(): void {
    const rotulo = this.medicao?.rotulo ?? null;
    if (!rotulo) {
      if (this.etiquetaMedicao) this.etiquetaMedicao.style.display = "none";
      return;
    }
    if (!this.etiquetaMedicao) {
      const div = document.createElement("div");
      div.setAttribute("aria-hidden", "true"); // o valor já está no painel da medição
      Object.assign(div.style, {
        position: "absolute",
        left: "0",
        top: "0",
        pointerEvents: "none",
        whiteSpace: "nowrap",
        padding: "2px 6px",
        borderRadius: "4px",
        background: "#f59e0b", // a cor da linha da medição
        color: "#111827",
        font: "600 12px ui-monospace, SFMono-Regular, Menlo, monospace",
        boxShadow: "0 1px 3px rgba(0,0,0,.35)",
        zIndex: "5",
      } satisfies Partial<CSSStyleDeclaration>);
      this.container.appendChild(div);
      this.etiquetaMedicao = div;
    }
    const div = this.etiquetaMedicao;
    const t = rotulo.ponto.clone().project(this.camera);
    // Atrás da câmera (ou fora do alcance dela) a projeção vira do avesso: some.
    if (t.z < -1 || t.z > 1) {
      div.style.display = "none";
      return;
    }
    if (div.textContent !== rotulo.texto) div.textContent = rotulo.texto;
    const x = ((t.x + 1) / 2) * this.container.clientWidth;
    const y = ((1 - t.y) / 2) * this.container.clientHeight;
    div.style.display = "block";
    div.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -130%)`;
  }

  /**
   * Raycast (ponto 3D exato) contra todos os modelos carregados; mais próximo vence.
   * Prioriza SNAP em vértice/aresta (mesma precisão que o indicador visual mostra) —
   * só cai pro raycast puro na face se não houver vértice/aresta perto o bastante.
   */
  private async raycastPonto(clientX: number, clientY: number): Promise<THREE.Vector3 | null> {
    const snap = await this.raycastSnap(clientX, clientY);
    if (snap) return snap.ponto;
    const mouse = new THREE.Vector2(clientX, clientY);
    const dom = this.renderer.domElement;
    let melhor: { point: THREE.Vector3; distance: number } | null = null;
    for (const model of this.modelos.values()) {
      const hit = await model.raycast({ camera: this.camera, mouse, dom });
      if (hit && (melhor === null || hit.distance < melhor.distance)) {
        melhor = { point: hit.point, distance: hit.distance };
      }
    }
    return melhor?.point ?? null;
  }

  /**
   * Raycast só de SNAP contra todos os modelos (mais próximo vence), ou null: vértice,
   * PONTO MÉDIO da aresta quando o cursor está perto dele, ou ponto sobre a aresta.
   */
  private async raycastSnap(
    clientX: number,
    clientY: number,
  ): Promise<{ ponto: THREE.Vector3; tipo: TipoSnap; aresta: [THREE.Vector3, THREE.Vector3] | null } | null> {
    const mouse = new THREE.Vector2(clientX, clientY);
    const dom = this.renderer.domElement;
    let melhor: {
      point: THREE.Vector3;
      distance: number;
      classe: number;
      p1?: THREE.Vector3;
      p2?: THREE.Vector3;
    } | null = null;
    for (const model of this.modelos.values()) {
      const hits = await model.raycastWithSnapping({
        camera: this.camera,
        mouse,
        dom,
        snappingClasses: [SnappingClass.POINT, SnappingClass.LINE],
      });
      const hit = hits?.[0];
      if (hit && (melhor === null || hit.distance < melhor.distance)) {
        melhor = {
          point: hit.point,
          distance: hit.distance,
          classe: hit.snappingClass,
          p1: hit.snappedEdgeP1,
          p2: hit.snappedEdgeP2,
        };
      }
    }
    if (!melhor) return null;
    const rect = dom.getBoundingClientRect();
    const v = (p: THREE.Vector3): Vec3 => [p.x, p.y, p.z];
    const escolhido = escolherSnap(
      {
        ponto: v(melhor.point),
        classe: melhor.classe,
        aresta: melhor.p1 && melhor.p2 ? { p1: v(melhor.p1), p2: v(melhor.p2) } : undefined,
      },
      (p) => {
        const t = new THREE.Vector3(...p).project(this.camera);
        return [rect.left + ((t.x + 1) / 2) * rect.width, rect.top + ((1 - t.y) / 2) * rect.height];
      },
      [clientX, clientY],
    );
    return {
      ponto: new THREE.Vector3(...escolhido.ponto),
      tipo: escolhido.tipo,
      aresta: melhor.p1 && melhor.p2 && escolhido.tipo !== "vertice" ? [melhor.p1.clone(), melhor.p2.clone()] : null,
    };
  }

  /**
   * O ponto do snap fica num objeto da cena (quem puxa a linha elástica do realinhamento lê a posição e o `visible`
   * dele), mas o desenho é o símbolo HTML (`etiquetaSnap`) e a aresta realçada (`linhaSnap`).
   */
  private garantirSnapMarker(): THREE.Mesh {
    if (!this.snapMarker) {
      const geo = new THREE.SphereGeometry(0.06, 4, 4);
      const mat = new THREE.MeshBasicMaterial({ visible: false });
      this.snapMarker = new THREE.Mesh(geo, mat);
      this.snapMarker.visible = false;
      this.scene.add(this.snapMarker);
    }
    return this.snapMarker;
  }

  /** O símbolo do snap (quadrado no vértice, triângulo no meio, X na aresta) e o nome, sobre o 3D. */
  private etiquetaSnap: HTMLDivElement | null = null;
  private tipoDaEtiquetaSnap: TipoSnap | null = null;
  /** A aresta onde o snap está grudando, realçada por cima do modelo. */
  private linhaSnap: THREE.Line | null = null;

  private desenharSnap(snap: { ponto: THREE.Vector3; tipo: TipoSnap; aresta: [THREE.Vector3, THREE.Vector3] | null } | null): void {
    if (!snap) {
      if (this.etiquetaSnap) this.etiquetaSnap.style.display = "none";
      if (this.linhaSnap) this.linhaSnap.visible = false;
      return;
    }
    if (!this.etiquetaSnap) {
      const div = document.createElement("div");
      div.setAttribute("aria-hidden", "true"); // ajuda visual do cursor; o resultado vai para o painel da medição
      Object.assign(div.style, {
        position: "absolute",
        left: "0",
        top: "0",
        pointerEvents: "none",
        display: "none",
        alignItems: "center",
        gap: "4px",
        whiteSpace: "nowrap",
        font: "600 11px system-ui, sans-serif",
        color: "#fff",
        textShadow: "0 0 2px #0b1220, 0 0 2px #0b1220, 0 0 3px #0b1220",
        zIndex: "6",
      } satisfies Partial<CSSStyleDeclaration>);
      this.container.appendChild(div);
      this.etiquetaSnap = div;
    }
    if (this.tipoDaEtiquetaSnap !== snap.tipo) {
      this.tipoDaEtiquetaSnap = snap.tipo;
      this.etiquetaSnap.innerHTML = `${svgDoSnap(snap.tipo)}<span></span>`;
      (this.etiquetaSnap.lastChild as HTMLSpanElement).textContent = ROTULO_DO_SNAP[snap.tipo];
    }
    if (snap.aresta) {
      if (!this.linhaSnap) {
        const material = new THREE.LineBasicMaterial({ color: COR_DO_SNAP.aresta, depthTest: false, transparent: true });
        this.linhaSnap = new THREE.Line(new THREE.BufferGeometry(), material);
        this.linhaSnap.renderOrder = 1000;
        this.scene.add(this.linhaSnap);
      }
      this.linhaSnap.geometry.setFromPoints(snap.aresta);
      (this.linhaSnap.material as THREE.LineBasicMaterial).color.set(COR_DO_SNAP[snap.tipo]);
      this.linhaSnap.visible = true;
    } else if (this.linhaSnap) {
      this.linhaSnap.visible = false;
    }
    this.posicionarEtiquetaSnap();
  }

  /** A cada quadro (a câmera anda): o símbolo no ponto do snap, o nome logo à direita. */
  private posicionarEtiquetaSnap(): void {
    const div = this.etiquetaSnap;
    const marcador = this.snapMarker;
    if (!div || !marcador?.visible) return;
    const t = marcador.position.clone().project(this.camera);
    if (t.z < -1 || t.z > 1) {
      div.style.display = "none";
      return;
    }
    const x = ((t.x + 1) / 2) * this.container.clientWidth;
    const y = ((1 - t.y) / 2) * this.container.clientHeight;
    div.style.display = "flex";
    // O centro do símbolo (16 px) no ponto.
    div.style.transform = `translate(${Math.round(x) - 8}px, ${Math.round(y) - 8}px)`;
  }

  /**
   * Mostra/atualiza o indicador visual de snap (vértice/aresta mais próximo do mouse);
   * some se não houver nenhum por perto. Chamado em pointermove durante medição e
   * durante o arraste de realinhamento — puramente visual (não altera a matemática
   * do deslocamento por plano do realinhamento).
   */
  async atualizarSnapHover(clientX: number, clientY: number): Promise<void> {
    if (this.snapHoverOcupado) return; // evita respostas fora de ordem sobrescreverem uma mais nova
    this.snapHoverOcupado = true;
    try {
      const snap = await this.raycastSnap(clientX, clientY);
      if (this.destruido) return;
      const marker = this.garantirSnapMarker();
      marker.visible = snap != null;
      if (snap) marker.position.copy(snap.ponto);
      this.desenharSnap(snap);
    } finally {
      this.snapHoverOcupado = false;
    }
  }

  /** Esconde o indicador de snap (saída de modo medição/realinhamento). */
  ocultarSnapHover(): void {
    if (this.snapMarker) this.snapMarker.visible = false;
    this.desenharSnap(null);
  }

  /** Entra em modo medição (`tipo`). `onAtualizar` é chamado a cada ponto capturado. */
  iniciarMedicao(tipo: TipoMedicao, onAtualizar: (r: ResultadoMedicaoView) => void): void {
    this.encerrarArrasteDaCaixa();
    // Medir é no lugar de verdade: os pisos voltam a ficar juntos.
    if (this.pisosSeparados) void this.separarPisos(0);
    if (this.medicao) this.sairMedicao();
    const grupo = new THREE.Group();
    this.scene.add(grupo);
    this.medicao = { tipo, pontos: [], grupo, onAtualizar, finalizado: false, rotulo: null };
    onAtualizar(this.calcularResultadoMedicao());
  }

  /**
   * Registra um clique como ponto de medição (chamado pelo viewer-3d quando `medindo`).
   * Sem hit na malha → ignora. Ao completar a contagem fixa (distância/ângulo), o
   * PRÓXIMO clique começa uma medição nova em vez de acumular pontos extras.
   */
  async registrarPontoMedicao(clientX: number, clientY: number): Promise<void> {
    const m = this.medicao;
    if (!m) return;
    const ponto = await this.raycastPonto(clientX, clientY);
    if (!ponto || this.medicao !== m) return; // saiu do modo enquanto o raycast rodava

    if (m.tipo !== "area" && m.pontos.length >= this.pontosNecessarios(m.tipo)) {
      m.pontos = [];
      m.finalizado = false;
    }
    m.pontos.push([ponto.x, ponto.y, ponto.z]);
    this.redesenharMedicao();
    m.onAtualizar(this.calcularResultadoMedicao());
  }

  /** Fecha a medição de ÁREA (mínimo 3 pontos): calcula e fecha o polígono no desenho. */
  finalizarArea(): void {
    const m = this.medicao;
    if (!m || m.tipo !== "area" || m.pontos.length < 3) return;
    m.finalizado = true;
    this.redesenharMedicao();
    m.onAtualizar(this.calcularResultadoMedicao());
  }

  /** Descarta os pontos da medição atual e recomeça do zero, no mesmo modo. */
  reiniciarMedicao(): void {
    const m = this.medicao;
    if (!m) return;
    m.pontos = [];
    m.finalizado = false;
    this.redesenharMedicao();
    m.onAtualizar(this.calcularResultadoMedicao());
  }

  /** Sai do modo medição: remove marcadores/linhas da cena e libera a geometria. */
  sairMedicao(): void {
    const m = this.medicao;
    if (!m) return;
    this.scene.remove(m.grupo);
    for (const obj of m.grupo.children) {
      const item = obj as THREE.Mesh | THREE.Line;
      item.geometry.dispose();
      (item.material as THREE.Material).dispose();
    }
    this.medicao = null;
    this.posicionarRotuloMedicao();
    this.ocultarSnapHover();
  }

  // ── Realinhamento (offset) — prévia ao vivo ─────────────────
  //
  // Move UM modelo na cena por um vetor (espaço IFC, metros) e um giro em planta sem
  // tocar no .frag: só mexe em model.object.position/rotation. O giro é em torno do
  // centro do modelo (pivô, fixado ao entrar); o vetor é quanto esse centro anda. O
  // arraste é sobre o plano horizontal (raycast) → dá dx,dy; altura (dz) e ângulo vêm
  // de campo. Enquanto ativo, o botão esquerdo do mouse ARRASTA o modelo (orbitar passa
  // para o direito); ao sair, o modelo volta à posição de antes (a persistência real é
  // o novo IFC gerado no servidor, não esta transformação visual).

  private realinhar: {
    modeloId: string;
    vetor: Vec3; // IFC (Z-up), metros — estado atual da prévia
    graus: number; // giro em planta (anti-horário visto de cima, convenção IFC)
    posicaoBase: THREE.Vector3; // model.object.position ao entrar (o viewer já usa p/ coordenar modelos)
    pivo: THREE.Vector3; // centro do modelo (three, mundo) ao entrar — eixo do giro
    planeY: number; // altura (three, mundo) do plano de arraste
    onVetor: (v: Vec3) => void;
    /** Giro mudou por fora dos campos (desfazer/refazer, 2 pares) — a tela acompanha. */
    onGiro: (graus: number) => void;
    /** Quantos passos dá para desfazer/refazer — habilita os botões do painel. */
    onHistorico: (n: { desfazer: number; refazer: number }) => void;
    historico: HistoricoRealinhamento;
    /** O arraste atual já guardou o estado de antes (um passo por arraste, não por movimento). */
    arrasteRegistrado: boolean;
    arrastando: boolean;
    origem: THREE.Vector3 | null; // ponto no plano no início do movimento atual
    /** Pontos clicados (mundo three) no modo de pontos; null = desligado. */
    pontos: {
      modo: ModoPontos;
      cliques: THREE.Vector3[];
      grupo: THREE.Group;
      onEtapa: (e: EtapaPontos) => void;
      onAlinhado: (r: ResultadoAlinhamento) => void;
    } | null;
    leftAcaoAntes: CameraControls["mouseButtons"]["left"];
    rightAcaoAntes: CameraControls["mouseButtons"]["right"];
    down: (e: PointerEvent) => void;
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
  } | null = null;

  get realinhamentoAtivo(): boolean {
    return this.realinhar != null;
  }

  /** True enquanto "mover por pontos" espera um clique (o chamador roteia o clique p/ cá). */
  get pegandoPontoRealinhamento(): boolean {
    return this.realinhar?.pontos != null;
  }

  /**
   * Liga/desliga o modo de pontos. "um-par": o 1º clique marca um ponto (com snap em
   * vértice/aresta), o 2º o destino, e o vetor anda exatamente a diferença — o 1º
   * ponto cai em cima do 2º, nos três eixos. "dois-pares": mais 2 cliques (outro
   * ponto do modelo e o destino dele) e a direção entre os pontos do modelo gira, em
   * planta, até a direção entre os destinos. Ao terminar, desliga sozinho.
   */
  moverPorPontos(
    modo: ModoPontos | null,
    onEtapa: (e: EtapaPontos) => void = () => {},
    onAlinhado: (r: ResultadoAlinhamento) => void = () => {},
  ): void {
    const r = this.realinhar;
    if (!r) return;
    this.limparPontosRealinhamento();
    if (!modo) return;
    const grupo = new THREE.Group();
    this.scene.add(grupo);
    r.pontos = { modo, cliques: [], grupo, onEtapa, onAlinhado };
    onEtapa("origem");
  }

  /** Clique no modo de pontos (chamado pelo viewer-3d em vez de selecionar). */
  async registrarPontoRealinhamento(clientX: number, clientY: number): Promise<void> {
    const r = this.realinhar;
    if (!r?.pontos) return;
    const p = await this.raycastPonto(clientX, clientY);
    const pontos = this.realinhar?.pontos;
    if (!p || !pontos) return; // clique no vazio: segue esperando
    pontos.cliques.push(p.clone());
    const total = pontos.modo === "um-par" ? 2 : 4;
    if (pontos.cliques.length < total) {
      this.desenharPontosRealinhamento(p, pontos.cliques.length % 2 === 1);
      pontos.onEtapa(ETAPAS[pontos.cliques.length]);
      return;
    }

    const { onEtapa, onAlinhado, cliques, modo } = pontos;
    this.limparPontosRealinhamento();
    // Pontos e pivô na orientação IFC (Z para cima), mesmo referencial do mundo.
    const ifc = (v: THREE.Vector3) => threeParaIfc([v.x, v.y, v.z]);
    if (modo === "um-par") {
      this.registrarPasso("pontos");
      // O vetor é somado DEPOIS do giro: somar o delta move o modelo inteiro exatamente
      // essa diferença (o 1º ponto cai sobre o 2º).
      const [dx, dy, dz] = threeParaIfc([
        cliques[1].x - cliques[0].x,
        cliques[1].y - cliques[0].y,
        cliques[1].z - cliques[0].z,
      ]);
      r.vetor = [r.vetor[0] + dx, r.vetor[1] + dy, r.vetor[2] + dz];
    } else {
      const alinhado = alinharPorDoisPares({
        vetorAtual: r.vetor,
        grausAtual: r.graus,
        pivo: ifc(r.pivo),
        a1: ifc(cliques[0]),
        b1: ifc(cliques[1]),
        a2: ifc(cliques[2]),
        b2: ifc(cliques[3]),
      });
      if (!alinhado.ok) {
        onAlinhado({ erro: alinhado.motivo });
        onEtapa(null);
        return;
      }
      this.registrarPasso("pontos");
      r.vetor = alinhado.vetor;
      r.graus = alinhado.graus;
      onAlinhado({ graus: alinhado.graus, razaoDistancias: alinhado.razaoDistancias });
    }
    this.aplicarPreview(r);
    r.onVetor([...r.vetor] as Vec3);
    onEtapa(null);
  }

  /**
   * Marcador do ponto clicado. Ponto do MODELO (laranja) puxa uma linha elástica até
   * o cursor; ponto de DESTINO (verde) fecha a linha do par.
   */
  private desenharPontosRealinhamento(ponto: THREE.Vector3, doModelo: boolean): void {
    const grupo = this.realinhar?.pontos?.grupo;
    if (!grupo) return;
    const cor = doModelo ? 0xf59e0b : 0x22c55e;
    const esfera = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 12),
      new THREE.MeshBasicMaterial({ color: cor, depthTest: false }),
    );
    esfera.position.copy(ponto);
    esfera.renderOrder = 999;
    grupo.add(esfera);
    const anterior = grupo.getObjectByName("elastico");
    if (anterior) anterior.name = "par"; // a linha do par anterior fica fixa
    if (doModelo) {
      const linha = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([ponto, ponto]),
        new THREE.LineBasicMaterial({ color: 0xf59e0b, depthTest: false }),
      );
      linha.renderOrder = 999;
      linha.name = "elastico";
      grupo.add(linha);
    }
  }

  /** Puxa a ponta da linha elástica para o snap (ou o ponto no plano) sob o cursor. */
  private atualizarElastico(clientX: number, clientY: number): void {
    const r = this.realinhar;
    const pontos = r?.pontos;
    // Só depois de um ponto do modelo (clique ímpar) há linha elástica a puxar.
    if (!r || !pontos || pontos.cliques.length % 2 === 0) return;
    const origem = pontos.cliques[pontos.cliques.length - 1];
    const linha = pontos.grupo.getObjectByName("elastico") as THREE.Line | undefined;
    if (!linha) return;
    const ponta =
      this.snapMarker?.visible ? this.snapMarker.position.clone() : this.pontoNoPlano(clientX, clientY, origem.y);
    if (!ponta) return;
    linha.geometry.setFromPoints([origem, ponta]);
  }

  /** Desliga "mover por pontos" e descarta marcadores (não mexe no vetor). */
  private limparPontosRealinhamento(): void {
    const r = this.realinhar;
    const pontos = r?.pontos;
    if (!r || !pontos) return;
    this.scene.remove(pontos.grupo);
    for (const obj of pontos.grupo.children) {
      const item = obj as THREE.Mesh | THREE.Line;
      item.geometry.dispose();
      (item.material as THREE.Material).dispose();
    }
    r.pontos = null;
  }

  /** Ponto de interseção do raio da câmera (no pixel) com o plano horizontal y=planeY. */
  private pontoNoPlano(clientX: number, clientY: number, planeY: number): THREE.Vector3 | null {
    const dom = this.renderer.domElement;
    const rect = dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
    const p = new THREE.Vector3();
    return ray.ray.intersectPlane(plano, p) ? p : null;
  }

  /**
   * Aplica a prévia ao model.object: gira em torno do pivô (eixo vertical) e desloca
   * pelo vetor IFC, a partir da posição que o modelo tinha ao entrar — NÃO de zero: o
   * FragmentsModels desloca cada modelo depois do primeiro para o referencial comum, e
   * zerar a posição tiraria o modelo do lugar. Giro de θ em torno do Z do IFC = giro de
   * θ em torno do Y do three (ifcParaThree troca y por −z), então o sinal é o mesmo.
   * mundo' = R·(local + base − pivô) + pivô + T  ⇒  posição = R·(base − pivô) + pivô + T.
   */
  private aplicarPreview(r: NonNullable<ViewerEngine["realinhar"]>): void {
    const m = this.modelos.get(r.modeloId);
    if (!m) return;
    const rad = (r.graus * Math.PI) / 180;
    const [tx, ty, tz] = ifcParaThree(r.vetor);
    const pos = r.posicaoBase
      .clone()
      .sub(r.pivo)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), rad)
      .add(r.pivo)
      .add(new THREE.Vector3(tx, ty, tz));
    m.object.position.copy(pos);
    m.object.rotation.set(0, rad, 0);
    m.object.updateWorldMatrix(true, false);
    // A sombra acompanha o modelo que andou.
    this.aoMudarCaixaDosModelos();
  }

  /** Pivô do giro em espaço IFC do ARQUIVO (metros) — vai junto na action ao aplicar. */
  pivoRealinhamento(): PivoPlanta | null {
    const r = this.realinhar;
    if (!r) return null;
    return pivoDoMundo([r.pivo.x, r.pivo.y, r.pivo.z], this.fragments.baseCoordinates);
  }

  /**
   * Entra no modo realinhamento de um modelo. `onVetor` é chamado quando o ARRASTE
   * altera o vetor (para os campos numéricos acompanharem). O vetor inicial é aplicado
   * de imediato como prévia.
   */
  entrarRealinhamento(
    modeloId: string,
    vetorInicial: Vec3,
    onVetor: (v: Vec3) => void,
    extras: {
      onGiro?: (graus: number) => void;
      onHistorico?: (n: { desfazer: number; refazer: number }) => void;
    } = {},
  ): void {
    if (this.realinhar) this.sairRealinhamento();
    this.encerrarArrasteDaCaixa();
    if (this.pisosSeparados) void this.separarPisos(0);
    // O realinhamento troca os botões do mouse: nunca junto com o andar.
    this.encerrarAndar();
    const box = this.bboxGlobal();
    const planeY = box ? (box.min.y + box.max.y) / 2 : 0;
    const modelo = this.modelos.get(modeloId);
    const posicaoBase = modelo ? modelo.object.position.clone() : new THREE.Vector3();
    const caixaModelo = modelo?.box;
    const pivo = caixaModelo && !caixaModelo.isEmpty() ? caixaModelo.getCenter(new THREE.Vector3()) : new THREE.Vector3();
    const dom = this.renderer.domElement;

    const down = (e: PointerEvent) => {
      const r = this.realinhar;
      if (!r || e.button !== 0 || r.pontos) return; // "mover por pontos": clique, não arraste
      const p = this.pontoNoPlano(e.clientX, e.clientY, r.planeY);
      if (!p) return;
      r.arrastando = true;
      r.arrasteRegistrado = false;
      r.origem = p;
      dom.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      // Indicador visual de snap, sempre (arrastando ou não); no "mover por pontos" a
      // linha elástica segue o snap depois que ele responde.
      void this.atualizarSnapHover(e.clientX, e.clientY).then(() => this.atualizarElastico(e.clientX, e.clientY));
      const r = this.realinhar;
      if (!r?.arrastando || !r.origem) return;
      const p = this.pontoNoPlano(e.clientX, e.clientY, r.planeY);
      if (!p) return;
      const { dx, dy } = arrastePlanoParaIfc(p.x - r.origem.x, p.z - r.origem.z);
      if (!r.arrasteRegistrado) {
        // Só no primeiro movimento: um clique sem arrastar não vira passo vazio.
        this.registrarPasso("arraste");
        r.arrasteRegistrado = true;
      }
      r.vetor = [r.vetor[0] + dx, r.vetor[1] + dy, r.vetor[2]];
      r.origem = p; // incremental: nova origem a cada movimento
      this.aplicarPreview(r);
      r.onVetor([...r.vetor] as Vec3);
    };
    const up = (e: PointerEvent) => {
      const r = this.realinhar;
      if (!r) return;
      r.arrastando = false;
      r.origem = null;
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        /* ponteiro já solto */
      }
    };

    const leftAcaoAntes = this.controls.mouseButtons.left;
    const rightAcaoAntes = this.controls.mouseButtons.right;
    // Esquerda deixa de orbitar (passa a arrastar o modelo); direita passa a orbitar
    // (por padrão faz pan) para o usuário ainda girar a câmera; a roda segue o zoom.
    this.controls.mouseButtons.left = CameraControls.ACTION.NONE;
    this.controls.mouseButtons.right = CameraControls.ACTION.ROTATE;
    dom.addEventListener("pointerdown", down);
    dom.addEventListener("pointermove", move);
    dom.addEventListener("pointerup", up);

    this.realinhar = {
      modeloId,
      vetor: [...vetorInicial] as Vec3,
      graus: 0,
      posicaoBase,
      pivo,
      planeY,
      onVetor,
      onGiro: extras.onGiro ?? (() => {}),
      onHistorico: extras.onHistorico ?? (() => {}),
      historico: historicoVazio(),
      arrasteRegistrado: false,
      arrastando: false,
      origem: null,
      pontos: null,
      leftAcaoAntes,
      rightAcaoAntes,
      down,
      move,
      up,
    };
    this.aplicarPreview(this.realinhar);
    this.realinhar.onHistorico({ desfazer: 0, refazer: 0 });
  }

  /** Guarda o estado de ANTES de uma mudança na prévia (desfazer). */
  private registrarPasso(origem: OrigemPasso): void {
    const r = this.realinhar;
    if (!r) return;
    r.historico = registrarAntes(r.historico, { vetor: r.vetor, graus: r.graus }, origem, performance.now());
    r.onHistorico({ desfazer: r.historico.desfazer.length, refazer: r.historico.refazer.length });
  }

  /** Volta (ou refaz) um passo da prévia — Ctrl+Z / Ctrl+Shift+Z. False se não havia. */
  desfazerRealinhamento(sentido: "desfazer" | "refazer" = "desfazer"): boolean {
    const r = this.realinhar;
    if (!r || r.arrastando) return false;
    const atual = { vetor: r.vetor, graus: r.graus };
    const passo = sentido === "desfazer" ? desfazerPasso(r.historico, atual) : refazerPasso(r.historico, atual);
    if (!passo) return false;
    r.historico = passo.historico;
    r.vetor = passo.estado.vetor;
    r.graus = passo.estado.graus;
    this.aplicarPreview(r);
    r.onVetor([...r.vetor] as Vec3);
    r.onGiro(r.graus);
    r.onHistorico({ desfazer: r.historico.desfazer.length, refazer: r.historico.refazer.length });
    return true;
  }

  /**
   * Move a prévia pelo teclado (setas relativas à tela, PageUp/PageDown, Q/E). True
   * se a tecla era de movimento — quem chama então impede o comportamento padrão.
   */
  moverRealinhamentoPeloTeclado(evento: {
    key: string;
    shiftKey: boolean;
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
  }): boolean {
    const r = this.realinhar;
    if (!r || r.arrastando || r.pontos) return false;
    const frente = this.camera.getWorldDirection(new THREE.Vector3());
    const cima = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const passo = passoDoTeclado(
      evento,
      direcoesDeTela(threeParaIfc([frente.x, frente.y, frente.z]), threeParaIfc([cima.x, cima.y, cima.z])),
    );
    if (!passo) return false;
    this.registrarPasso("teclado");
    r.vetor = [r.vetor[0] + passo.delta[0], r.vetor[1] + passo.delta[1], r.vetor[2] + passo.delta[2]];
    if (passo.graus !== 0) r.graus = normalizarGraus(r.graus + passo.graus);
    this.aplicarPreview(r);
    r.onVetor([...r.vetor] as Vec3);
    if (passo.graus !== 0) r.onGiro(r.graus);
    return true;
  }

  /** Define o vetor da prévia a partir dos campos numéricos (não dispara onVetor). */
  definirVetorRealinhamento(v: Vec3): void {
    const r = this.realinhar;
    if (!r) return;
    this.registrarPasso("campo-vetor");
    r.vetor = [...v] as Vec3;
    this.aplicarPreview(r);
  }

  /** Define o giro em planta da prévia (graus, anti-horário visto de cima). */
  definirRotacaoRealinhamento(graus: number, origem: "campo-giro" | "botao-giro" = "campo-giro"): void {
    const r = this.realinhar;
    if (!r || !Number.isFinite(graus)) return;
    this.registrarPasso(origem);
    r.graus = graus;
    this.aplicarPreview(r);
  }

  /** Sai do modo realinhamento: restaura câmera/listeners e zera a translação visual. */
  sairRealinhamento(): void {
    const r = this.realinhar;
    if (!r) return;
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", r.down);
    dom.removeEventListener("pointermove", r.move);
    dom.removeEventListener("pointerup", r.up);
    this.limparPontosRealinhamento();
    this.controls.mouseButtons.left = r.leftAcaoAntes;
    this.controls.mouseButtons.right = r.rightAcaoAntes;
    const m = this.modelos.get(r.modeloId);
    if (m) {
      // Volta o modelo exatamente para onde estava ao entrar.
      m.object.position.copy(r.posicaoBase);
      m.object.rotation.set(0, 0, 0);
      m.object.updateWorldMatrix(true, false);
      this.aoMudarCaixaDosModelos();
    }
    this.realinhar = null;
    this.ocultarSnapHover();
  }

  // ── Modo andar (primeira pessoa) ────────────────────────────
  //
  // Câmera em primeira pessoa a 1,60 m do piso (contas puras em `andar.ts`). A camera-controls continua dona da
  // câmera: os botões do mouse, a roda e os toques ficam em NONE (sem órbita) e cada quadro com movimento manda a
  // posição e o alvo por `setLookAt`. Arrastar gira o olhar; o clique curto continua selecionando (regra dos 5 px do
  // Viewer3D, que mede o mesmo arraste). Sem colisão nem gravidade.

  private andar: {
    estado: EstadoAndar;
    teclas: ReadonlySet<string>;
    joystick: { x: number; y: number } | null;
    /** O estado mudou fora do quadro (olhar, troca de piso): aplicar no próximo. */
    sujo: boolean;
    botoesAntes: CameraControls["mouseButtons"];
    toquesAntes: CameraControls["touches"];
    olhando: { id: number; x: number; y: number } | null;
    down: (e: PointerEvent) => void;
    move: (e: PointerEvent) => void;
    up: (e: PointerEvent) => void;
    /** Gravidade: o piso medido abaixo do olho (null = nada embaixo ou ainda sem medida) e a velocidade da queda. */
    piso: number | null;
    vy: number;
    medindoPiso: boolean;
    ultimaMedida: number;
    /** Ao entrar (ou trocar de pavimento), a primeira medida põe o olho direto no piso, mesmo acima de um degrau. */
    encaixar: boolean;
    /** Sobe a cada troca de pavimento: medida que chega de uma troca anterior é descartada. */
    geracaoPiso: number;
  } | null = null;

  get andando(): boolean {
    return this.andar !== null;
  }

  /** Caixa (mundo do three) que envolve os elementos informados de cada modelo — o pavimento onde o andar entra. */
  async caixaDosElementos(porModelo: ReadonlyMap<string, readonly number[]>): Promise<{ min: Vec3; max: Vec3 } | null> {
    const uniao = new THREE.Box3();
    for (const [modeloId, ids] of porModelo) {
      for (const caixa of await this.bboxesDoModelo(modeloId, [...ids])) if (!caixa.isEmpty()) uniao.union(caixa);
    }
    if (uniao.isEmpty()) return null;
    return { min: [uniao.min.x, uniao.min.y, uniao.min.z], max: [uniao.max.x, uniao.max.y, uniao.max.z] };
  }

  /**
   * Entra no modo andar com o olho 1,60 m acima de `pisoY` (Y do three, metros), no centro em planta de `caixa` (a do
   * pavimento, `caixaDosElementos`) ou, sem ela, dos modelos; olhando na horizontal para onde a câmera já olhava. Já
   * andando, só troca o piso.
   */
  iniciarAndar(opts: { pisoY: number; caixa?: { min: Vec3; max: Vec3 } | null }): void {
    if (this.destruido) return;
    if (this.andar) {
      this.trocarPisoDoAndar(opts.pisoY);
      return;
    }
    this.encerrarArrasteDaCaixa();
    // Andar é no lugar de verdade: os pisos voltam a ficar juntos.
    if (this.pisosSeparados) void this.separarPisos(0);
    if (this.realinhar) this.sairRealinhamento();
    this.definirGiro(false);
    // Medindo, o clique curto marcaria ponto em vez de selecionar e o cartão da medição cobriria a ajuda do andar.
    if (this.medicao) this.sairMedicao();
    // Andar é olhar de pessoa: só na perspectiva (a tela volta o botão da vista ortogonal ao entrar).
    this.definirProjecao("perspectiva");
    // O andar manda na câmera pela pose do olho: deslocamento focal de um giro anterior a tiraria do lugar.
    void this.controls.setFocalOffset(0, 0, 0, false);
    const box = this.bboxGlobal();
    const cam = this.camera.position;
    const caixa =
      opts.caixa ??
      (box
        ? { min: [box.min.x, box.min.y, box.min.z] as Vec3, max: [box.max.x, box.max.y, box.max.z] as Vec3 }
        : { min: [cam.x, cam.y, cam.z] as Vec3, max: [cam.x, cam.y, cam.z] as Vec3 });
    const direcao = this.camera.getWorldDirection(new THREE.Vector3());
    const yaw = Math.hypot(direcao.x, direcao.z) > 1e-6 ? Math.atan2(-direcao.x, -direcao.z) : 0;
    const dom = this.renderer.domElement;

    const down = (e: PointerEvent) => {
      const a = this.andar;
      if (!a || a.olhando || (e.pointerType === "mouse" && e.button !== 0)) return;
      a.olhando = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        /* ponteiro já solto */
      }
    };
    const move = (e: PointerEvent) => {
      const a = this.andar;
      if (!a?.olhando || a.olhando.id !== e.pointerId) return;
      this.olharAndar(e.clientX - a.olhando.x, e.clientY - a.olhando.y);
      a.olhando = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => {
      const a = this.andar;
      if (!a?.olhando || a.olhando.id !== e.pointerId) return;
      a.olhando = null;
      try {
        dom.releasePointerCapture(e.pointerId);
      } catch {
        /* ponteiro já solto */
      }
    };

    const botoesAntes = { ...this.controls.mouseButtons };
    const toquesAntes = { ...this.controls.touches };
    const nada = CameraControls.ACTION.NONE;
    this.controls.mouseButtons.left = nada;
    this.controls.mouseButtons.middle = nada;
    this.controls.mouseButtons.right = nada;
    this.controls.mouseButtons.wheel = nada;
    this.controls.touches.one = nada;
    this.controls.touches.two = nada;
    this.controls.touches.three = nada;
    dom.addEventListener("pointerdown", down);
    dom.addEventListener("pointermove", move);
    dom.addEventListener("pointerup", up);
    dom.addEventListener("pointercancel", up);

    this.andar = {
      estado: { ...entradaDoAndar(caixa, opts.pisoY), yaw },
      teclas: new Set(),
      joystick: null,
      sujo: true,
      botoesAntes,
      toquesAntes,
      olhando: null,
      down,
      move,
      up,
      piso: null,
      vy: 0,
      medindoPiso: false,
      ultimaMedida: 0,
      encaixar: true,
      geracaoPiso: 0,
    };
    this.quadroDoAndar(0);
    // Mini-mapa do pavimento no canto, enquanto anda.
    this.miniMapa ??= new MiniMapa();
    this.miniMapa.ajustarA(this.bboxGlobal());
    this.modelosDaPlanta = [...this.modelos.values()].map((m) => ({ objeto: m.object, fora: null }));
    void this.prepararModelosDaPlanta();
    this.opts.onAndar?.(true);
  }

  /**
   * Entra no modo andar a partir da vista atual: no ponto que está no centro da tela (um passo para trás, na direção da
   * câmera, para não nascer dentro da parede que estava sendo olhada), olhando para o mesmo lado. A gravidade encaixa o
   * olho no piso logo abaixo. Nada no centro da tela: devolve false (quem chama usa a entrada pelo pavimento).
   */
  async iniciarAndarNaVista(): Promise<boolean> {
    if (this.destruido || this.andar) return false;
    const dom = this.renderer.domElement;
    const r = dom.getBoundingClientRect();
    const mouse = new THREE.Vector2(r.left + r.width / 2, r.top + r.height / 2);
    let melhor: { distancia: number; ponto: THREE.Vector3 } | null = null;
    for (const [modeloId, model] of this.modelos) {
      const hit = await model.raycast({ camera: this.camera, mouse, dom }).catch(() => null);
      // Topo de um ambiente (IfcSpace) não é piso: aí entra pelo pavimento.
      if (hit && (await this.foraDaPlanta(modeloId)).ids.has(hit.localId)) continue;
      if (hit && (melhor === null || hit.distance < melhor.distancia)) melhor = { distancia: hit.distance, ponto: hit.point.clone() };
    }
    if (!melhor || this.destruido || this.andar) return false;
    const recuo = this.camera.position.clone().sub(melhor.ponto).setY(0);
    if (recuo.lengthSq() > 1e-6) melhor.ponto.add(recuo.normalize().multiplyScalar(0.6));
    const p = melhor.ponto;
    this.iniciarAndar({ pisoY: p.y, caixa: { min: [p.x, p.y, p.z], max: [p.x, p.y, p.z] } });
    return true;
  }

  /** Leva o olho à altura de outro pavimento (1,60 m acima de `pisoY`), no mesmo ponto em planta. */
  trocarPisoDoAndar(pisoY: number): void {
    const a = this.andar;
    if (!a || !Number.isFinite(pisoY)) return;
    a.estado = { ...a.estado, pos: [a.estado.pos[0], pisoY + ALTURA_OLHO_M, a.estado.pos[2]] };
    // A medida do piso antigo não vale no pavimento novo; a primeira do novo encaixa o olho.
    a.piso = null;
    a.vy = 0;
    a.encaixar = true;
    a.geracaoPiso++;
    a.sujo = true;
  }

  /** Teclas apertadas agora (`KeyboardEvent.code`) — quem escuta o teclado é o Viewer3D. */
  definirTeclasAndar(teclas: ReadonlySet<string>): void {
    if (this.andar) this.andar.teclas = new Set(teclas);
  }

  /** Controle de direção da tela (toque): x para a direita, y para baixo, cada um em −1…1; null = solto. */
  definirJoystick(v: { x: number; y: number } | null): void {
    if (this.andar) this.andar.joystick = v;
  }

  /** Gira o olhar por um arraste de (dx, dy) pixels: arrastar para a direita olha para a direita. */
  olharAndar(dx: number, dy: number): void {
    const a = this.andar;
    if (!a) return;
    a.estado = olhar(a.estado, -dx * OLHAR_RAD_POR_PX, -dy * OLHAR_RAD_POR_PX);
    a.sujo = true;
  }

  /** Sai do modo andar: devolve a órbita em torno de um ponto à frente de onde o olho estava. */
  async sairAndar(): Promise<void> {
    const a = this.andar;
    if (!a) return;
    const { pos } = a.estado;
    const alvo = alvoDoOlhar(a.estado);
    const d = DISTANCIA_ALVO_SAIDA_ANDAR;
    this.encerrarAndar();
    await this.controls.setLookAt(
      pos[0],
      pos[1],
      pos[2],
      pos[0] + (alvo[0] - pos[0]) * d,
      pos[1] + (alvo[1] - pos[1]) * d,
      pos[2] + (alvo[2] - pos[2]) * d,
      false,
    );
  }

  /** Um quadro do andar: anda pelo teclado/joystick e, se algo mudou, manda a câmera para o estado novo. */
  private quadroDoAndar(dt: number): void {
    const a = this.andar;
    if (!a) return;
    let novo = passoDoAndar(a.estado, a.teclas, dt, a.joystick ?? undefined);
    // Gravidade: o olho segue o piso medido (escada, rampa, terreno); Q/E apertado manda na altura.
    const manual = subindoOuDescendo(a.teclas);
    if (manual) a.piso = null;
    if (a.encaixar && a.piso != null && !manual) {
      a.encaixar = false;
      novo = { ...novo, pos: [novo.pos[0], a.piso + ALTURA_OLHO_M, novo.pos[2]] };
    }
    const g = alturaComGravidade(novo.pos[1], a.piso, a.vy, dt, manual);
    a.vy = g.vy;
    if (g.y !== novo.pos[1]) novo = { ...novo, pos: [novo.pos[0], g.y, novo.pos[2]] };
    this.medirPisoDoAndar();
    if (novo === a.estado && !a.sujo) return;
    a.estado = novo;
    a.sujo = false;
    const alvo = alvoDoOlhar(novo);
    void this.controls.setLookAt(novo.pos[0], novo.pos[1], novo.pos[2], alvo[0], alvo[1], alvo[2], false);
  }

  private miniMapa: MiniMapa | null = null;

  /**
   * O que não é construção em cada modelo (`CLASSES_FORA_DA_PLANTA`: ambiente, abertura…): os ids locais (o andar não
   * entra em cima de um ambiente) e o mapa por item de geometria que o mini-mapa lê para não desenhar esses itens.
   * Uma vez por modelo; falhou, fica vazio (o mini-mapa só perde o filtro).
   */
  private foraDaPlantaCache = new Map<string, Promise<{ ids: Set<number>; textura: THREE.DataTexture | null }>>();

  private foraDaPlanta(modeloId: string): Promise<{ ids: Set<number>; textura: THREE.DataTexture | null }> {
    const existente = this.foraDaPlantaCache.get(modeloId);
    if (existente) return existente;
    const calculo = (async () => {
      const model = this.modelos.get(modeloId);
      if (!model) return { ids: new Set<number>(), textura: null };
      try {
        const porClasse = await model.getItemsOfCategories([CLASSES_FORA_DA_PLANTA]);
        const ids = Object.values(porClasse).flat();
        if (ids.length === 0) return { ids: new Set<number>(), textura: null };
        const itens = (await model.threads.invoke(model.modelId, "getItemIdsByLocalIds", [ids])) as number[];
        const mapa = mapaDeFamilias(new Map([[255, Array.isArray(itens) ? itens : []]]));
        let textura: THREE.DataTexture | null = null;
        if (mapa && this.modelos.get(modeloId) === model) {
          textura = new THREE.DataTexture(mapa.dados, mapa.largura, mapa.altura, THREE.RedFormat, THREE.UnsignedByteType);
          textura.needsUpdate = true;
        }
        return { ids: new Set(ids), textura };
      } catch {
        return { ids: new Set<number>(), textura: null };
      }
    })();
    this.foraDaPlantaCache.set(modeloId, calculo);
    return calculo;
  }

  /** Os modelos para o mini-mapa: o objeto de cada um e o mapa do que fica fora (null enquanto não calculado). */
  private modelosDaPlanta: { objeto: THREE.Object3D; fora: THREE.Texture | null }[] = [];

  private async prepararModelosDaPlanta(): Promise<void> {
    const lista: { objeto: THREE.Object3D; fora: THREE.Texture | null }[] = [];
    for (const [modeloId, model] of this.modelos) {
      lista.push({ objeto: model.object, fora: (await this.foraDaPlanta(modeloId)).textura });
    }
    if (this.andar) this.modelosDaPlanta = lista;
  }

  /** Câmera auxiliar que olha para baixo, do olho, para medir o piso (o raycast do fragments é por câmera e tela). */
  private cameraDoPiso = new THREE.PerspectiveCamera(20, 1, 0.05, 50);

  /**
   * Mede o piso logo abaixo do olho (no máximo a cada 100 ms, uma medida por vez): raio para baixo em todos os modelos,
   * o acerto mais alto que ainda está abaixo do olho. Nada embaixo: fica o último piso medido.
   */
  private medirPisoDoAndar(): void {
    const a = this.andar;
    const agora = performance.now();
    if (!a || a.medindoPiso || agora - a.ultimaMedida < 100) return;
    a.medindoPiso = true;
    a.ultimaMedida = agora;
    const [x, y, z] = a.estado.pos;
    const dom = this.renderer.domElement;
    const r = dom.getBoundingClientRect();
    const cam = this.cameraDoPiso;
    cam.aspect = r.width / Math.max(r.height, 1);
    cam.position.set(x, y, z);
    cam.up.set(0, 0, -1);
    cam.lookAt(x, y - 1, z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const centro = new THREE.Vector2(r.left + r.width / 2, r.top + r.height / 2);
    const geracao = a.geracaoPiso;
    // Raycast que não volta não pode congelar a gravidade: a medida seguinte sai depois de 1 s.
    const limite = setTimeout(() => {
      if (this.andar === a && a.geracaoPiso === geracao) a.medindoPiso = false;
    }, 1000);
    void (async () => {
      let piso: number | null = null;
      try {
        for (const model of this.modelos.values()) {
          const hit = await model.raycast({ camera: cam, mouse: centro, dom });
          if (hit && hit.point.y <= y && (piso === null || hit.point.y > piso)) piso = hit.point.y;
        }
      } catch {
        // Sem medida, a gravidade fica parada neste quadro.
      } finally {
        clearTimeout(limite);
        // Medida de antes de uma troca de pavimento (ou de outro andar) não vale mais.
        if (this.andar === a && a.geracaoPiso === geracao) {
          // Nada embaixo (fora do prédio, vão sem nada abaixo): segue no último piso, não flutua no meio de uma queda.
          if (subindoOuDescendo(a.teclas)) a.piso = null;
          else if (piso !== null) a.piso = piso;
          a.medindoPiso = false;
        }
      }
    })();
  }

  /** Desfaz o modo andar sem mexer na câmera (quem chama decide para onde ela vai). */
  private encerrarAndar(notificar = true): void {
    const a = this.andar;
    if (!a) return;
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", a.down);
    dom.removeEventListener("pointermove", a.move);
    dom.removeEventListener("pointerup", a.up);
    dom.removeEventListener("pointercancel", a.up);
    Object.assign(this.controls.mouseButtons, a.botoesAntes);
    Object.assign(this.controls.touches, a.toquesAntes);
    this.andar = null;
    this.miniMapa?.dispose();
    this.miniMapa = null;
    this.modelosDaPlanta = [];
    if (notificar) this.opts.onAndar?.(false);
  }

  // ── Pins (marcadores 3D dos apontamentos) ───────────────────

  /** Registra um callback rodado a cada frame (após o render) — usado p/ reprojetar pins na tela. */
  onFrame(cb: () => void): () => void {
    this.frameCallbacks.add(cb);
    return () => this.frameCallbacks.delete(cb);
  }

  /** Centroide (espaço three, mundo) da união dos bboxes dos GUIDs — âncora do pin do apontamento. */
  async ancoraDeGuids(modeloId: string, guids: string[]): Promise<{ x: number; y: number; z: number } | null> {
    const model = this.modelos.get(modeloId);
    if (!model || guids.length === 0) return null;
    const localIds = (await model.getLocalIdsByGuids(guids)).filter((id): id is number => id != null);
    if (localIds.length === 0) return null;
    // getBoxes multiplica pela model.object.matrixWorld — que só é atualizada no
    // render. Se a âncora for calculada logo após o load (antes do 1º frame), a
    // matriz estaria desatualizada e o box viria em coordenadas IFC cruas (pin
    // parava longe do modelo). Forçar a atualização aqui garante espaço-mundo.
    model.object.updateWorldMatrix(true, true);
    const boxes = await model.getBoxes(localIds);
    if (!boxes || boxes.length === 0) return null;
    const uniao = new THREE.Box3();
    for (const b of boxes) if (!b.isEmpty()) uniao.union(b);
    if (uniao.isEmpty()) return null;
    const centro = uniao.getCenter(new THREE.Vector3());
    if (!Number.isFinite(centro.x) || !Number.isFinite(centro.y) || !Number.isFinite(centro.z)) return null;
    return { x: centro.x, y: centro.y, z: centro.z };
  }

  /** Projeta um ponto do mundo (espaço three) para pixels do container. `dentro` = na frente da câmera. */
  projetar(pos: { x: number; y: number; z: number }): { x: number; y: number; dentro: boolean } | null {
    const v = new THREE.Vector3(pos.x, pos.y, pos.z).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, dentro: v.z > -1 && v.z < 1 };
  }

  // ── Gizmo de eixos (guia X/Y/Z, canto inferior-direito) ─────
  //
  // Cena/câmera próprias renderizadas num viewport 96px no canto, girando com a
  // orientação da câmera (mesma técnica do ViewHelper do three). Rotulado em
  // convenção IFC (Z para cima) — o fragments importa IFC Z-up como three Y-up,
  // então mapeamos: three +X→"X", three +Y(cima)→"Z", three −Z→"Y".

  private criarGizmoEixos() {
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);

    const L = 1;
    const origem = new THREE.Vector3(0, 0, 0);
    const eixos: { dir: THREE.Vector3; cor: number; letra: string }[] = [
      { dir: new THREE.Vector3(1, 0, 0), cor: 0xef4444, letra: "X" },
      { dir: new THREE.Vector3(0, 0, -1), cor: 0x22c55e, letra: "Y" },
      { dir: new THREE.Vector3(0, 1, 0), cor: 0x3b82f6, letra: "Z" },
    ];
    for (const { dir, cor, letra } of eixos) {
      root.add(new THREE.ArrowHelper(dir, origem, L, cor, 0.3, 0.18));
      const sprite = this.criarSpriteLetra(letra, cor);
      sprite.position.copy(dir).multiplyScalar(L + 0.28);
      sprite.userData.letra = letra; // clique na letra → vista daquele lado (vistaNoIndicador)
      root.add(sprite);
    }

    const cam = new THREE.OrthographicCamera(-2, 2, 2, -2, 0, 4);
    cam.position.set(0, 0, 2);

    this.gizmoScene = scene;
    this.gizmoCamera = cam;
    this.gizmoRoot = root;
  }

  private criarSpriteLetra(letra: string, cor: number): THREE.Sprite {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = `#${cor.toString(16).padStart(6, "0")}`;
    ctx.font = "bold 46px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letra, size / 2, size / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    sprite.scale.setScalar(0.55);
    return sprite;
  }

  /** Renderiza o gizmo num viewport pequeno no canto, por cima da cena (chamado no fim do loop). */
  private renderGizmo() {
    if (!this.gizmoScene || !this.gizmoCamera || !this.gizmoRoot) return;
    // Gira o gizmo com a orientação atual da câmera (inverso do quaternion da câmera).
    this.gizmoRoot.quaternion.copy(this.camera.quaternion).invert();
    this.gizmoRoot.updateMatrixWorld();

    const dim = TAMANHO_GIZMO;
    const w = this.renderer.domElement.offsetWidth || this.container.clientWidth;
    const vp = new THREE.Vector4();
    this.renderer.getViewport(vp);
    // autoClear off só nesta passada: preserva a cor da cena principal já renderizada;
    // clearDepth garante que o gizmo fique por cima. Restaura tudo ao final.
    this.renderer.autoClear = false;
    this.renderer.clearDepth();
    this.renderer.setViewport(w - dim, 0, dim, dim); // canto inferior-direito (y=0 é o fundo em WebGL)
    this.renderer.render(this.gizmoScene, this.gizmoCamera);
    this.renderer.setViewport(vp.x, vp.y, vp.z, vp.w);
    this.renderer.autoClear = true;
  }

  private descartarGizmo() {
    this.gizmoScene?.traverse((o) => {
      const alvo = o as Partial<THREE.Mesh> & { material?: THREE.Material & { map?: THREE.Texture } };
      alvo.geometry?.dispose();
      if (alvo.material) {
        alvo.material.map?.dispose();
        alvo.material.dispose();
      }
    });
    this.gizmoScene = null;
    this.gizmoCamera = null;
    this.gizmoRoot = null;
  }

  // ── Sobreposição do estudo de vento ─────────────────────────
  //
  // Caixas das faixas, setas por laje, eixos U/V, Norte e rosa (montados em `vento-sobreposicao.ts`, puro) num grupo
  // próprio da cena: entram no quadro desenhado e na "Baixar imagem", nunca no pick nem nas caixas dos modelos. O
  // referencial é o da cena NO MOMENTO do desenho (`baseCoordinates`): quem abre modelo depois redesenha.

  private ventoGrupo: THREE.Group | null = null;
  private ventoCena: SobreposicaoNaCena | null = null;

  /** Desenha (ou troca) a sobreposição do vento. Sem modelo aberto, o centro do prédio vai para o zero da cena. */
  desenharSobreposicaoVento(s: SobreposicaoVento): void {
    this.limparSobreposicaoVento();
    if (this.destruido) return;
    const cena = sobreposicaoNaCena(s, baseDaSobreposicao(this.fragments.baseCoordinates, s));
    const grupo = new THREE.Group();
    grupo.name = "senahub:vento";
    const e = cena.escala;
    const texto = 0.05 * e;

    for (const c of cena.caixas) {
      const cor = new THREE.Color(c.cor);
      const geo = new THREE.BoxGeometry(c.tamanho[0], c.tamanho[1], c.tamanho[2]);
      const caixa = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
      );
      const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: cor, toneMapped: false }));
      for (const o of [caixa, arestas]) {
        o.position.set(...c.centro);
        o.rotation.y = c.giroY;
        o.renderOrder = 10;
        grupo.add(o);
      }
      const rotulo = this.spriteDeTexto(c.rotulo, c.cor, texto, true);
      rotulo.position.set(c.rotuloEm[0], c.rotuloEm[1] + texto, c.rotuloEm[2]);
      grupo.add(rotulo);
    }

    for (const seta of cena.setas) {
      grupo.add(this.setaVento(seta.origem, seta.direcao, seta.comprimento, cena.cores.seta, e));
      const rotulo = this.spriteDeTexto(seta.rotulo, cena.cores.seta, texto * 0.85, false);
      const [dx, , dz] = seta.direcao;
      // Na cauda, um pouco mais para fora: o texto não cobre a seta.
      rotulo.position.set(seta.origem[0] - dx * texto * 2.2, seta.origem[1], seta.origem[2] - dz * texto * 2.2);
      grupo.add(rotulo);
    }

    const { origem } = cena.eixos;
    const eixos: [Vec3, string, string][] = [
      [cena.eixos.u, cena.cores.u, "U"],
      [cena.eixos.v, cena.cores.v, "V"],
      [cena.norte, cena.cores.norte, "N"],
    ];
    for (const [vetor, cor, letra] of eixos) {
      const v = new THREE.Vector3(...vetor);
      const comprimento = v.length();
      if (comprimento <= 0) continue;
      v.normalize();
      grupo.add(this.setaVento(origem, [v.x, v.y, v.z], comprimento, cor, e * 0.6));
      const rotulo = this.spriteDeTexto(letra, cor, texto * 1.2, true);
      rotulo.position.set(origem[0] + v.x * (comprimento + texto), origem[1] + texto * 0.6, origem[2] + v.z * (comprimento + texto));
      grupo.add(rotulo);
    }

    for (const r of cena.rosa) {
      const rotulo = this.spriteDeTexto(r.rotulo, r.ativa ? cena.cores.rosaAtiva : cena.cores.rosa, texto * (r.ativa ? 1.5 : 1.1), r.ativa);
      rotulo.position.set(r.posicao[0], r.posicao[1] + texto * 0.6, r.posicao[2]);
      grupo.add(rotulo);
    }

    this.scene.add(grupo);
    this.ventoGrupo = grupo;
    this.ventoCena = cena;
  }

  /** Tira a sobreposição do vento e libera a memória dela. */
  limparSobreposicaoVento(): void {
    const grupo = this.ventoGrupo;
    this.ventoGrupo = null;
    this.ventoCena = null;
    if (!grupo) return;
    this.scene.remove(grupo);
    grupo.traverse((o) => {
      const alvo = o as Partial<THREE.Mesh> & { material?: THREE.Material & { map?: THREE.Texture | null } };
      alvo.geometry?.dispose();
      if (alvo.material) {
        alvo.material.map?.dispose();
        alvo.material.dispose();
      }
    });
  }

  /** Leva a câmera à vista inicial da sobreposição (de lado, perpendicular ao vento). */
  async olharSobreposicaoVento(animar = true): Promise<void> {
    const c = this.ventoCena?.camera;
    if (!c || this.destruido) return;
    this.encerrarAndar();
    if (this.camera === this.ortogonal) this.definirProjecao("perspectiva");
    await this.controls.setLookAt(...c.position, ...c.target, animar);
  }

  /** Seta sólida (haste + ponta), da `origem` no sentido `direcao` (unitário), no mundo do three. */
  private setaVento(origem: Vec3, direcao: Vec3, comprimento: number, cor: string, escala: number): THREE.Group {
    const seta = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(cor), toneMapped: false });
    const ponta = Math.min(comprimento * 0.4, 0.05 * escala);
    const raio = 0.007 * escala;
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, Math.max(comprimento - ponta, 1e-3), 10), material);
    haste.position.y = (comprimento - ponta) / 2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(raio * 2.8, ponta, 14), material.clone());
    cone.position.y = comprimento - ponta / 2;
    seta.add(haste, cone);
    seta.position.set(...origem);
    seta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...direcao));
    seta.renderOrder = 11;
    return seta;
  }

  /** Texto sempre de frente para a câmera e por cima do modelo, com `altura` em metros (entra na imagem baixada). */
  private spriteDeTexto(texto: string, cor: string, altura: number, negrito: boolean): THREE.Sprite {
    const px = 48;
    const fonte = `${negrito ? "700" : "500"} ${px}px "Segoe UI", Arial, sans-serif`;
    const canvas = document.createElement("canvas");
    const medir = canvas.getContext("2d")!;
    medir.font = fonte;
    const largura = Math.ceil(medir.measureText(texto).width) + px * 0.6;
    canvas.width = largura;
    canvas.height = Math.ceil(px * 1.4);
    const ctx = canvas.getContext("2d")!;
    ctx.font = fonte;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Contorno claro: o texto lê sobre o céu, o fantasma e a caixa.
    ctx.lineWidth = px * 0.18;
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.strokeText(texto, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = cor;
    ctx.fillText(texto, canvas.width / 2, canvas.height / 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
    sprite.scale.set((altura * canvas.width) / canvas.height, altura, 1);
    sprite.renderOrder = 12;
    return sprite;
  }

  // ── Ciclo de vida ──────────────────────────────────────────

  private redimensionar() {
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.perspectiva.aspect = w / h;
    this.perspectiva.updateProjectionMatrix();
    const f = frustumOrtogonal(this.ortogonal.top, w / h);
    this.ortogonal.left = f.esquerda;
    this.ortogonal.right = f.direita;
    this.ortogonal.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.pos?.redimensionar(w, h, this.renderer.getPixelRatio());
  }

  async dispose(): Promise<void> {
    if (this.destruido) return;
    if (this.realinhar) this.sairRealinhamento();
    if (this.medicao) this.sairMedicao();
    this.encerrarAndar(false);
    if (this.snapMarker) {
      this.snapMarker.geometry.dispose();
      (this.snapMarker.material as THREE.Material).dispose();
    }
    if (this.linhaSnap) {
      this.linhaSnap.geometry.dispose();
      (this.linhaSnap.material as THREE.Material).dispose();
    }
    this.etiquetaSnap?.remove();
    this.etiquetaSnap = null;
    this.destruido = true;
    cancelAnimationFrame(this.raf);
    this.etiquetaMedicao?.remove();
    this.etiquetaMedicao = null;
    if (this.timerFace) clearTimeout(this.timerFace);
    for (const id of [...this.faces.keys()]) this.removerFace(id);
    this.materialFace.dispose();
    this.materialFaceFantasma.dispose();
    this.materialContorno.dispose();
    this.pos?.dispose();
    this.pos = null;
    this.sol.dispose();
    this.luzDoCeu.dispose();
    for (const textura of this.mapaDoModelo.values()) textura?.dispose();
    this.mapaDoModelo.clear();
    for (const f of this.foraDaPlantaCache.values()) void f.then((x) => x.textura?.dispose());
    this.foraDaPlantaCache.clear();
    for (const desligar of this.desligarMalhas.values()) desligar();
    this.desligarMalhas.clear();
    this.mapaDoMaterial.clear();
    this.materiaisDoModelo.clear();
    this.resizeObs.disconnect();
    this.controls.dispose();
    this.descartarGizmo();
    this.descartarGuiaCaixa();
    this.descartarSolo();
    this.limparSobreposicaoVento();
    for (const textura of this.mapaDePisos.values()) textura?.dispose();
    this.mapaDePisos.clear();
    for (const t of this.trechosDosModelos.values()) t.dispose();
    this.trechosDosModelos.clear();
    for (const m of this.materiaisDoPick.values()) m.material.dispose();
    this.materiaisDoPick.clear();
    this.alvoDoPick?.dispose();
    this.alvoDoPick = null;
    await this.fragments.dispose().catch(() => {});
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.modelos.clear();
    this.selecao.clear();
    this.indiceCache.clear();
    this.indicePsetsCache.clear();
    this.diffCarregados.clear();
  }

  // ── Dados do item ──────────────────────────────────────────

  private async montarInfo(modeloId: string, localId: number): Promise<SelecaoInfo> {
    const model = this.modelos.get(modeloId)!;
    const [guids, dados] = await Promise.all([
      model.getGuidsByLocalIds([localId]),
      model
        .getItemsData([localId], {
          attributesDefault: true,
          relations: { IsDefinedBy: { attributes: true, relations: true } },
        })
        .catch(() => [] as ItemData[]),
    ]);
    const { atributos, psets } = extrairAtributos(dados[0]);
    return { modeloId, localId, guid: guids[0] ?? null, atributos, psets };
  }
}
