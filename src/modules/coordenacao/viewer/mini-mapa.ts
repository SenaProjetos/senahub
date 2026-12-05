/**
 * Mini-mapa do modo andar (CLIENT-ONLY, só o engine importa): a planta vista de cima em volta de quem anda (uma janela
 * de 30 m, norte do modelo para cima), cortada um pouco acima do olho (só o pavimento dele), no canto direito, com uma
 * seta na posição e na direção do olhar. A planta é desenhada
 * num render target de tempos em tempos (desenhar a cena inteira de novo a cada quadro pesaria); a seta, a cada quadro.
 */
import * as THREE from "three";

/** Lado do mini-mapa na tela (px CSS), a margem até a borda direita e a altura acima do indicador de eixos. */
export const LADO_MINI_MAPA = 180;
const MARGEM = 12;
const ACIMA_DO_INDICADOR = 96;
/** A planta é redesenhada no máximo a cada tanto (ms). */
const INTERVALO_PLANTA_MS = 300;
/** Corte da planta acima do olho (m): paredes e portas do pavimento aparecem, a laje de cima não. */
const CORTE_ACIMA_DO_OLHO_M = 0.4;
/** Metade da janela da planta (m) em volta de quem anda. */
const MEIA_JANELA_M = 15;

export class MiniMapa {
  private alvo = new THREE.WebGLRenderTarget(256, 256, { samples: 4 });
  private cameraPlanta = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  private cena = new THREE.Scene();
  private cameraTela = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  private seta: THREE.Mesh;
  private quadro: THREE.Mesh;
  private ultimaPlanta = 0;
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
      cenaPrincipal.background = new THREE.Color(0xe8edf2);
      renderer.setRenderTarget(this.alvo);
      renderer.autoClear = true;
      renderer.render(cenaPrincipal, this.cameraPlanta);
      cenaPrincipal.background = fundoAntes;
      renderer.setRenderTarget(alvoAntes);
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
    this.cena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }
}
