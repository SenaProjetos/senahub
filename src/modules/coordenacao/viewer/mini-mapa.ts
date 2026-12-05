/**
 * Mini-mapa do modo andar (CLIENT-ONLY, só o engine importa): a planta em volta de quem anda (uma janela de 16 m, a
 * escala em que a espessura da parede aparece; norte do modelo para cima), no canto direito, com uma seta na posição e
 * na direção do olhar. Desenhada como planta de arquitetura: o modelo é cortado 40 cm acima do olho e visto de cima; o
 * que fica abaixo do corte sai cinza-claro e o que o corte atravessa (parede, pilar, caixilho) sai como mancha escura
 * cheia. A mancha vem do stencil: ao longo do olhar, cada face de trás soma 1 e cada face da frente tira 1 — saldo
 * positivo é ponto dentro de um sólido cortado, mesmo com a laje passando por baixo da parede (pressupõe sólido fechado;
 * uma face solta pode deixar uma mancha falsa ou faltar). Vidro e ambiente (translúcidos no IFC) ficam de fora. A planta
 * é desenhada num render target de tempos em tempos (desenhar a cena inteira de novo a cada quadro pesaria); a seta, a
 * cada quadro.
 */
import * as THREE from "three";
import { MARCA_FANTASMA } from "@/modules/coordenacao/viewer/aparencia";

/** Lado do mini-mapa na tela (px CSS), a margem até a borda direita e a altura acima do indicador de eixos. */
export const LADO_MINI_MAPA = 180;
const MARGEM = 12;
const ACIMA_DO_INDICADOR = 96;
/** A planta é redesenhada no máximo a cada tanto (ms). */
const INTERVALO_PLANTA_MS = 300;
/** Altura do corte da planta acima do olho (m). */
const CORTE_ACIMA_DO_OLHO_M = 0.4;
/** Cores da planta: o que foi cortado, o que fica abaixo do corte e o vazio (fora do prédio). */
const COR_CORTADO = 0x334155;
const COR_ABAIXO = 0xdde3ea;
const COR_VAZIO = 0xf8fafc;
/**
 * Valor inicial do stencil: a contagem anda em volta dele, então uma face solta (um plano sem espessura) não dá a volta
 * no zero e pinta tudo; só saldo acima dele é corte.
 */
const BASE_STENCIL = 128;

/** Material que só conta no stencil (sem cor nem profundidade): `+1` nas faces de trás, `−1` nas da frente. */
function materialDeContagem(lado: THREE.Side, operacao: THREE.StencilOp): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    side: lado,
    colorWrite: false,
    depthWrite: false,
    depthTest: false,
    stencilWrite: true,
    stencilFunc: THREE.AlwaysStencilFunc,
    stencilZPass: operacao,
  });
}

/** Abaixo desta opacidade (a do IFC, não a do controle de opacidade) o material é vidro ou ambiente. */
const OPACIDADE_TRANSLUCIDA = 0.6;

/**
 * Vidro e ambiente (IfcSpace) vêm translúcidos do IFC: na planta, a face de baixo do ambiente cobriria a sala inteira
 * e esconderia as paredes. O fantasma é o elemento de verdade (só apagado) e fica.
 */
function ehTranslucidoDoModelo(m: THREE.Material): boolean {
  const d = m.userData as { customId?: string; opacidadeOriginal?: { opacity: number; transparent: boolean } };
  if (d.customId === MARCA_FANTASMA) return false;
  const o = d.opacidadeOriginal ?? m;
  return o.transparent && o.opacity < OPACIDADE_TRANSLUCIDA;
}

/** Metade da janela da planta (m) em volta de quem anda. */
const MEIA_JANELA_M = 8;

export class MiniMapa {
  private alvo = new THREE.WebGLRenderTarget(512, 512, { samples: 4, stencilBuffer: true });
  private cameraPlanta = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  private cena = new THREE.Scene();
  private cameraTela = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private seta: THREE.Mesh;
  private quadro: THREE.Mesh;
  private ultimaPlanta = 0;
  private materialAbaixo = new THREE.MeshBasicMaterial({ color: COR_ABAIXO, side: THREE.DoubleSide, toneMapped: false });
  private contaTras = materialDeContagem(THREE.BackSide, THREE.IncrementWrapStencilOp);
  private contaFrente = materialDeContagem(THREE.FrontSide, THREE.DecrementWrapStencilOp);
  /** Quadro do tamanho da planta que pinta o corte onde o stencil passou da base. */
  private cenaCorte = new THREE.Scene();
  /** Onde a planta foi desenhada da última vez (a seta anda em relação a ela até o próximo desenho). */
  private centro = new THREE.Vector2();
  private meio = MEIA_JANELA_M;
  private alturaTopo = 100;
  private alturaBase = -100;

  constructor() {
    const fundo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.08, 2.08),
      new THREE.MeshBasicMaterial({ color: 0x0f172a, toneMapped: false }),
    );
    fundo.position.z = -0.6;
    this.quadro = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({ map: this.alvo.texture, toneMapped: false }),
    );
    this.quadro.position.z = -0.5;
    const forma = new THREE.Shape();
    forma.moveTo(0, 0.12);
    forma.lineTo(0.07, -0.08);
    forma.lineTo(0, -0.04);
    forma.lineTo(-0.07, -0.08);
    forma.closePath();
    this.seta = new THREE.Mesh(
      new THREE.ShapeGeometry(forma),
      new THREE.MeshBasicMaterial({ color: 0xef4444, toneMapped: false, depthTest: false }),
    );
    this.seta.position.z = -0.4;
    this.cena.add(fundo, this.quadro, this.seta);
    const corte = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshBasicMaterial({
        color: COR_CORTADO,
        toneMapped: false,
        depthTest: false,
        depthWrite: false,
        stencilWrite: true,
        stencilWriteMask: 0,
        stencilRef: BASE_STENCIL,
        // Passa onde BASE < stencil, isto é, saldo positivo.
        stencilFunc: THREE.LessStencilFunc,
      }),
    );
    corte.position.z = -1;
    this.cenaCorte.add(corte);
  }

  /** Altura dos modelos (a câmera da planta fica acima do topo e enxerga até a base). */
  ajustarA(caixa: THREE.Box3 | null): void {
    if (!caixa || caixa.isEmpty()) return;
    this.alturaTopo = caixa.max.y;
    this.alturaBase = caixa.min.y;
    this.ultimaPlanta = 0;
  }

  private centrarEm(x: number, z: number): void {
    this.centro.set(x, z);
    const cam = this.cameraPlanta;
    cam.left = -this.meio;
    cam.right = this.meio;
    cam.top = this.meio;
    cam.bottom = -this.meio;
    cam.position.set(x, this.alturaTopo + 10, z);
    cam.up.set(0, 0, -1);
    cam.lookAt(x, this.alturaBase, z);
    cam.near = 0.1;
    cam.far = this.alturaTopo - this.alturaBase + 20;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  /**
   * Desenha o mini-mapa no canto inferior direito, depois da cena: a planta (redesenhada se passou o intervalo) e a seta
   * do olho (`pos` x/y/z do three, `yaw` do andar: 0 olha para −Z).
   */
  desenhar(
    renderer: THREE.WebGLRenderer,
    cenaPrincipal: THREE.Scene,
    planosDeCorte: THREE.Plane[],
    pos: readonly [number, number, number],
    yaw: number,
  ): void {
    const agora = performance.now();
    const planosAntes = renderer.clippingPlanes;
    const autoClearAntes = renderer.autoClear;
    const alvoAntes = renderer.getRenderTarget();
    if (agora - this.ultimaPlanta > INTERVALO_PLANTA_MS) {
      this.ultimaPlanta = agora;
      this.centrarEm(pos[0], pos[2]);
      // Só o pavimento de quem anda: corta tudo acima do olho (mais os cortes que a pessoa já tinha).
      renderer.clippingPlanes = [
        ...planosDeCorte,
        new THREE.Plane(new THREE.Vector3(0, -1, 0), pos[1] + CORTE_ACIMA_DO_OLHO_M),
      ];
      const fundoAntes = cenaPrincipal.background;
      const materialAntes = cenaPrincipal.overrideMaterial;
      // A planta não usa sombra: não redesenha o mapa de sombra do sol só para ela.
      const sombraAntes = renderer.shadowMap.autoUpdate;
      const stencil = renderer.state.buffers.stencil;
      const escondidos: THREE.Object3D[] = [];
      // Tudo o que a planta muda na cena e no renderer volta no finally: um erro no meio (contexto perdido, shader) não
      // pode deixar a cena principal com a cor da planta ou com objetos escondidos.
      try {
        renderer.setRenderTarget(this.alvo);
        renderer.shadowMap.autoUpdate = false;
        cenaPrincipal.traverseVisible((o) => {
          const malha = o as THREE.Mesh;
          if (!malha.isMesh) return;
          const materiais = Array.isArray(malha.material) ? malha.material : [malha.material];
          if (materiais.length > 0 && materiais.every(ehTranslucidoDoModelo)) escondidos.push(malha);
        });
        for (const o of escondidos) o.visible = false;
        // 1. O que fica abaixo do corte, claro sobre o vazio (limpa cor, profundidade e o stencil na base; o clear do
        //    three abre a máscara do stencil inteira antes).
        stencil.setClear(BASE_STENCIL);
        cenaPrincipal.background = new THREE.Color(COR_VAZIO);
        cenaPrincipal.overrideMaterial = this.materialAbaixo;
        renderer.autoClear = true;
        renderer.render(cenaPrincipal, this.cameraPlanta);
        // 2. A contagem das faces no stencil.
        cenaPrincipal.background = null;
        renderer.autoClear = false;
        cenaPrincipal.overrideMaterial = this.contaTras;
        renderer.render(cenaPrincipal, this.cameraPlanta);
        cenaPrincipal.overrideMaterial = this.contaFrente;
        renderer.render(cenaPrincipal, this.cameraPlanta);
        // 3. O corte, onde o saldo é positivo.
        renderer.clippingPlanes = [];
        renderer.render(this.cenaCorte, this.cameraTela);
      } finally {
        // O valor de limpeza do stencil do three é 0 e nada mais no visualizador o muda.
        stencil.setClear(0);
        for (const o of escondidos) o.visible = true;
        renderer.shadowMap.autoUpdate = sombraAntes;
        cenaPrincipal.background = fundoAntes;
        cenaPrincipal.overrideMaterial = materialAntes;
        renderer.autoClear = autoClearAntes;
        renderer.clippingPlanes = planosAntes;
        renderer.setRenderTarget(alvoAntes);
      }
    }
    // Seta: posição na planta (−1 a 1) e direção (yaw 0 = para cima na tela, que é −Z).
    this.seta.position.x = (pos[0] - this.centro.x) / this.meio;
    this.seta.position.y = -(pos[2] - this.centro.y) / this.meio;
    this.seta.rotation.z = yaw;
    renderer.clippingPlanes = [];
    const vp = new THREE.Vector4();
    renderer.getViewport(vp);
    renderer.autoClear = false;
    renderer.clearDepth();
    // Canto inferior direito, acima do indicador de eixos (embaixo, à esquerda, fica a ajuda do andar).
    const largura = renderer.domElement.clientWidth;
    renderer.setViewport(largura - LADO_MINI_MAPA - MARGEM, ACIMA_DO_INDICADOR, LADO_MINI_MAPA, LADO_MINI_MAPA);
    renderer.render(this.cena, this.cameraTela);
    renderer.setViewport(vp.x, vp.y, vp.z, vp.w);
    renderer.autoClear = autoClearAntes;
    renderer.clippingPlanes = planosAntes;
  }

  dispose(): void {
    this.alvo.dispose();
    this.materialAbaixo.dispose();
    this.contaTras.dispose();
    this.contaFrente.dispose();
    this.cenaCorte.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.cena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }
}
