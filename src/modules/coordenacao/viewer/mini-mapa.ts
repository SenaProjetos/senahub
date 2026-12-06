/**
 * Mini-mapa do modo andar (CLIENT-ONLY, só o engine importa): a planta em volta de quem anda (uma janela de 16 m, a
 * escala em que a espessura da parede aparece; norte do modelo para cima), no canto direito, com uma seta na posição e
 * na direção do olhar. Desenhada como planta de arquitetura: o modelo é cortado 40 cm acima do olho e visto de cima; o
 * que fica abaixo do corte sai cinza-claro e o que o corte atravessa (parede, pilar, caixilho) sai como mancha escura
 * cheia. A mancha vem do stencil: ao longo do olhar, cada face de trás soma 1 e cada face da frente tira 1 — saldo
 * positivo é ponto dentro de um sólido cortado, mesmo com a laje passando por baixo da parede (pressupõe sólido fechado;
 * uma face solta pode deixar uma mancha falsa ou faltar). Ficam de fora o vidro (translúcido no IFC), o que não é
 * construção — ambiente (IfcSpace), abertura, anotação: um mapa por item de geometria, como o do estilo, descarta esses
 * itens no shader — e a geometria simplificada dos elementos distantes (LOD), que não é sólida. A planta é desenhada num render target de tempos em tempos (desenhar a cena inteira de novo a cada quadro pesaria); a seta, a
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

/** Uniforms do mapa do que fica fora da planta, um conjunto por modelo (o fragments numera os itens por modelo). */
type UniformsFora = { fora: { value: THREE.Texture | null }; tamanho: { value: THREE.Vector2 } };

/**
 * Lê o mapa do modelo pelo id do item de geometria (atributo `id`, 4 bytes, o primeiro é o mais significativo — o
 * mesmo do estilo de apresentação) e descarta o pixel do que não é construção.
 */
function comFiltroDoModelo(material: THREE.MeshBasicMaterial, u: UniformsFora, chave: string): THREE.MeshBasicMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.foraPlanta = u.fora;
    shader.uniforms.tamanhoForaPlanta = u.tamanho;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
attribute vec4 id;
uniform sampler2D foraPlanta;
uniform vec2 tamanhoForaPlanta;
varying float vForaPlanta;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
{
  float idP = id.w + id.z * 256.0 + id.y * 65536.0 + id.x * 16777216.0;
  float linhaP = floor(idP / tamanhoForaPlanta.x);
  vForaPlanta = 0.0;
  if (tamanhoForaPlanta.y > 0.0 && linhaP < tamanhoForaPlanta.y) {
    vForaPlanta = texelFetch(foraPlanta, ivec2(int(idP - linhaP * tamanhoForaPlanta.x), int(linhaP)), 0).r;
  }
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vForaPlanta;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n  if (vForaPlanta > 0.5) discard;");
  };
  material.customProgramCacheKey = () => `senahub-mini-mapa-${chave}`;
  return material;
}

/** Os três materiais da planta de um modelo: o de baixo do corte e os dois que contam no stencil. */
type MateriaisDaPlanta = {
  u: UniformsFora;
  abaixo: THREE.MeshBasicMaterial;
  tras: THREE.MeshBasicMaterial;
  frente: THREE.MeshBasicMaterial;
};

function materiaisDaPlanta(): MateriaisDaPlanta {
  const u: UniformsFora = { fora: { value: null }, tamanho: { value: new THREE.Vector2(1, 0) } };
  /** Só conta no stencil (sem cor nem profundidade): `+1` nas faces de trás, `−1` nas da frente. */
  const contagem = (lado: THREE.Side, operacao: THREE.StencilOp) =>
    new THREE.MeshBasicMaterial({
      side: lado,
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilFunc: THREE.AlwaysStencilFunc,
      stencilZPass: operacao,
    });
  return {
    u,
    abaixo: comFiltroDoModelo(
      new THREE.MeshBasicMaterial({ color: COR_ABAIXO, side: THREE.DoubleSide, toneMapped: false }),
      u,
      "abaixo",
    ),
    tras: comFiltroDoModelo(contagem(THREE.BackSide, THREE.IncrementWrapStencilOp), u, "tras"),
    frente: comFiltroDoModelo(contagem(THREE.FrontSide, THREE.DecrementWrapStencilOp), u, "frente"),
  };
}

/** Um modelo para a planta: o objeto dele na cena e o mapa do que fica fora (null = ainda sem mapa, nada sai). */
export type ModeloDaPlanta = { objeto: THREE.Object3D; fora: THREE.Texture | null };

/** Abaixo desta opacidade (a do IFC, não a do controle de opacidade) o material é vidro. */
const OPACIDADE_TRANSLUCIDA = 0.6;

/**
 * Vidro vem translúcido do IFC e não é parede: fica fora da planta (o ambiente sai pela classe, no mapa do modelo, e
 * também por aqui quando vem translúcido). O fantasma é o elemento de verdade (só apagado) e fica.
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
  private materiais = new Map<THREE.Object3D, MateriaisDaPlanta>();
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
   * do olho (`pos` x/y/z do three, `yaw` do andar: 0 olha para −Z). Só os modelos entram na planta (nada de corte,
   * apontamento ou ajuda da cena), cada um com os seus materiais.
   */
  desenhar(
    renderer: THREE.WebGLRenderer,
    modelos: readonly ModeloDaPlanta[],
    planosDeCorte: THREE.Plane[],
    pos: readonly [number, number, number],
    yaw: number,
  ): void {
    const agora = performance.now();
    const planosAntes = renderer.clippingPlanes;
    const autoClearAntes = renderer.autoClear;
    if (agora - this.ultimaPlanta > INTERVALO_PLANTA_MS) {
      this.ultimaPlanta = agora;
      this.centrarEm(pos[0], pos[2]);
      // Só o pavimento de quem anda: corta tudo acima do olho (mais os cortes que a pessoa já tinha).
      this.desenharPlanta(renderer, modelos, planosDeCorte, pos[1] + CORTE_ACIMA_DO_OLHO_M);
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

  /**
   * A planta na textura `alvo`, com a câmera já centrada: o que fica abaixo de `corteY` em cinza claro, o corte
   * (saldo do stencil) em cinza escuro. Tudo o que muda nas malhas e no renderer volta no fim.
   */
  private desenharPlanta(
    renderer: THREE.WebGLRenderer,
    modelos: readonly ModeloDaPlanta[],
    planosDeCorte: readonly THREE.Plane[],
    corteY: number,
  ): void {
    const planosAntes = renderer.clippingPlanes;
    const autoClearAntes = renderer.autoClear;
    const alvoAntes = renderer.getRenderTarget();
    renderer.clippingPlanes = [...planosDeCorte, new THREE.Plane(new THREE.Vector3(0, -1, 0), corteY)];
    // A planta não usa sombra: não redesenha o mapa de sombra do sol só para ela.
    const sombraAntes = renderer.shadowMap.autoUpdate;
    const corAntes = renderer.getClearColor(new THREE.Color());
    const alfaAntes = renderer.getClearAlpha();
    const stencil = renderer.state.buffers.stencil;
    // Malhas que entram e o material delas antes (para devolver); as que ficam de fora, escondidas durante a planta.
    const entram: { malha: THREE.Mesh; antes: THREE.Material | THREE.Material[]; m: MateriaisDaPlanta }[] = [];
    const escondidos: THREE.Object3D[] = [];
    const passo = (qual: "abaixo" | "tras" | "frente") => {
      for (const e of entram) e.malha.material = e.m[qual];
      for (const { objeto } of modelos) renderer.render(objeto, this.cameraPlanta);
    };
    // Tudo o que a planta muda nas malhas e no renderer volta no finally: um erro no meio (contexto perdido, shader)
    // não pode deixar a cena com o material da planta ou com objetos escondidos.
    try {
      renderer.setRenderTarget(this.alvo);
      renderer.shadowMap.autoUpdate = false;
      for (const { objeto, fora } of modelos) {
        let m = this.materiais.get(objeto);
        if (!m) this.materiais.set(objeto, (m = materiaisDaPlanta()));
        if (m.u.fora.value !== fora) {
          m.u.fora.value = fora;
          const img = fora?.image as { width: number; height: number } | undefined;
          m.u.tamanho.value.set(img?.width ?? 1, img ? img.height : 0);
        }
        objeto.traverseVisible((o) => {
          const malha = o as THREE.Mesh & { geometry?: { isLODGeometry?: boolean } };
          if (!malha.isMesh) return;
          const materiais = Array.isArray(malha.material) ? malha.material : [malha.material];
          // Longe (LOD) é geometria simplificada, não sólida; vidro é translúcido no IFC.
          if (malha.geometry?.isLODGeometry || (materiais.length > 0 && materiais.every(ehTranslucidoDoModelo))) {
            escondidos.push(malha);
          } else {
            entram.push({ malha, antes: malha.material, m: m! });
          }
        });
      }
      for (const o of escondidos) o.visible = false;
      // 1. O que fica abaixo do corte, claro sobre o vazio (limpa cor, profundidade e o stencil na base; o clear do
      //    three abre a máscara do stencil inteira antes).
      renderer.autoClear = false;
      stencil.setClear(BASE_STENCIL);
      renderer.setClearColor(COR_VAZIO, 1);
      renderer.clear(true, true, true);
      passo("abaixo");
      // 2. A contagem das faces no stencil.
      passo("tras");
      passo("frente");
      // 3. O corte, onde o saldo é positivo.
      renderer.clippingPlanes = [];
      renderer.render(this.cenaCorte, this.cameraTela);
    } finally {
      // O valor de limpeza do stencil do three é 0 e nada mais no visualizador o muda.
      stencil.setClear(0);
      renderer.setClearColor(corAntes, alfaAntes);
      for (const e of entram) e.malha.material = e.antes;
      for (const o of escondidos) o.visible = true;
      renderer.shadowMap.autoUpdate = sombraAntes;
      renderer.autoClear = autoClearAntes;
      renderer.clippingPlanes = planosAntes;
      renderer.setRenderTarget(alvoAntes);
    }
  }

  /** Alvo comum (sem multiamostragem) e quadro para copiar a planta e ler os pixels dela. */
  private copia: { alvo: THREE.WebGLRenderTarget; cena: THREE.Scene } | null = null;

  /**
   * A planta de um pavimento inteiro numa imagem (relatório de conflitos): janela quadrada de `meio` metros para cada
   * lado em volta de (cx, cz), cortada em `corteY`, com a marca vermelha no ponto `marca` (x, z do three). O mini-mapa
   * do andar redesenha a dele no próximo quadro.
   */
  imagemDaPlanta(
    renderer: THREE.WebGLRenderer,
    modelos: readonly ModeloDaPlanta[],
    opcoes: { cx: number; cz: number; meio: number; corteY: number; marca: readonly [number, number] },
  ): HTMLCanvasElement {
    const meioAntes = this.meio;
    const centroAntes = this.centro.clone();
    const lado = this.alvo.width;
    const pixels = new Uint8Array(lado * lado * 4);
    const alvoAntes = renderer.getRenderTarget();
    try {
      this.meio = Math.max(1, opcoes.meio);
      this.centrarEm(opcoes.cx, opcoes.cz);
      this.desenharPlanta(renderer, modelos, [], opcoes.corteY);
      if (!this.copia) {
        const cena = new THREE.Scene();
        cena.add(
          new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: this.alvo.texture, toneMapped: false })),
        );
        this.copia = { alvo: new THREE.WebGLRenderTarget(lado, lado), cena };
      }
      renderer.setRenderTarget(this.copia.alvo);
      renderer.render(this.copia.cena, this.cameraTela);
      renderer.readRenderTargetPixels(this.copia.alvo, 0, 0, lado, lado, pixels);
    } finally {
      renderer.setRenderTarget(alvoAntes);
      this.meio = meioAntes;
      this.centro.copy(centroAntes);
      this.ultimaPlanta = 0;
    }
    const canvas = document.createElement("canvas");
    canvas.width = lado;
    canvas.height = lado;
    const ctx = canvas.getContext("2d");
    if (!ctx) return canvas;
    // Os pixels do WebGL vêm de baixo para cima.
    const img = ctx.createImageData(lado, lado);
    for (let y = 0; y < lado; y++) {
      img.data.set(pixels.subarray((lado - 1 - y) * lado * 4, (lado - y) * lado * 4), y * lado * 4);
    }
    ctx.putImageData(img, 0, 0);
    // A marca: +X para a direita, +Z para baixo (a planta olha de cima com −Z para o alto, como a seta do andar).
    const mx = ((opcoes.marca[0] - opcoes.cx) / this.meioDe(opcoes.meio) + 1) * (lado / 2);
    const my = ((opcoes.marca[1] - opcoes.cz) / this.meioDe(opcoes.meio) + 1) * (lado / 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#dc2626";
    ctx.fillStyle = "rgba(220, 38, 38, 0.35)";
    ctx.beginPath();
    ctx.arc(mx, my, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(mx - 18, my);
    ctx.lineTo(mx + 18, my);
    ctx.moveTo(mx, my - 18);
    ctx.lineTo(mx, my + 18);
    ctx.stroke();
    return canvas;
  }

  private meioDe(meio: number): number {
    return Math.max(1, meio);
  }

  dispose(): void {
    this.alvo.dispose();
    if (this.copia) {
      this.copia.alvo.dispose();
      this.copia.cena.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
      this.copia = null;
    }
    for (const m of this.materiais.values()) {
      m.abaixo.dispose();
      m.tras.dispose();
      m.frente.dispose();
    }
    this.materiais.clear();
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
