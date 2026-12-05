/**
 * Pós-processamento do nível "Alta" do visualizador 3D (CLIENT-ONLY, só o engine importa): sombra nos cantos
 * (oclusão ambiente, GTAO do three) e contorno nas arestas (detecção de borda por normal e profundidade), como o
 * contorno do Revit/Navisworks. Tudo em cima da imagem já desenhada; nenhum material do fragments é tocado.
 *
 * Ordem: cena → GTAO (ele mesmo desenha normais e profundidade num buffer próprio) → arestas, lendo ESSE buffer →
 * saída (sRGB). O buffer de normais deixa de fora o que não é superfície sólida: linhas e pontos (já era assim no
 * GTAO), malha translúcida (o "fantasma" do destaque, vidro) e a geometria simplificada de longe do fragments (LOD),
 * que tem material próprio e sairia torta com o material de normais.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/** Raio da oclusão em metros: o canto entre parede e piso escurece até ~60 cm. */
const RAIO_OCLUSAO_M = 0.6;
/** Força da oclusão (escala do GTAO): sobre a luz do céu, 1 quase não se via. */
const FORCA_OCLUSAO = 1.2;
/** Contorno: quase preto, a 85% (linear — a saída converte para sRGB). */
const COR_ARESTA = new THREE.Color(0x101216);
const FORCA_ARESTA = 0.85;
/**
 * Ângulo mínimo entre faces vizinhas para virar aresta (1 − cos; 0,5 = 60°): o canto de 90° entre parede e piso
 * entra; a telha ondulada e a curva facetada não viram um tapete de linhas.
 */
const LIMIAR_NORMAL = 0.5;
/** Contorno inteiro até 20 m da câmera, some aos poucos até 30% em 80 m (longe, tudo vira linha). */
const ARESTA_PERTO_M = 20;
const ARESTA_LONGE_M = 80;
const ARESTA_FORCA_LONGE = 0.3;
/**
 * Quebra de profundidade (degrau) relativa. Usa a segunda diferença de 1/z, que é ZERO num plano qualquer na tela —
 * o piso visto de lado não vira um monte de linhas.
 */
const LIMIAR_PROFUNDIDADE = 0.02;

type ObjetoComMaterial = THREE.Object3D & {
  material?: THREE.Material | THREE.Material[];
  geometry?: { isLODGeometry?: boolean };
};

function foraDoBufferDeNormais(objeto: ObjetoComMaterial): boolean {
  if (objeto.geometry?.isLODGeometry) return true;
  const m = objeto.material;
  if (!m) return false;
  const lista = Array.isArray(m) ? m : [m];
  return lista.length > 0 && lista.every((x) => x.transparent && x.opacity < 1);
}

/** O GTAO do three já esconde linhas e pontos no buffer de normais; aqui esconde também o translúcido e o LOD. */
class GtaoSoSolidos extends GTAOPass {
  _overrideVisibility(): void {
    const base = GTAOPass.prototype as unknown as { _overrideVisibility?: () => void };
    base._overrideVisibility?.call(this);
    const cache = (this as unknown as { _visibilityCache: THREE.Object3D[] })._visibilityCache;
    this.scene.traverse((objeto) => {
      if (objeto.visible && (objeto as THREE.Mesh).isMesh && foraDoBufferDeNormais(objeto as ObjetoComMaterial)) {
        objeto.visible = false;
        cache.push(objeto);
      }
    });
  }
}

const SHADER_ARESTAS = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    tNormal: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    resolucao: { value: new THREE.Vector2(1, 1) },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 1000 },
    corAresta: { value: new THREE.Color() },
    forca: { value: FORCA_ARESTA },
    limiarNormal: { value: LIMIAR_NORMAL },
    limiarProfundidade: { value: LIMIAR_PROFUNDIDADE },
    /** 1 = câmera ortogonal: a profundidade já é linear e a distância do contorno vem de fora (`distanciaOrtogonal`). */
    ortogonal: { value: 0 },
    /** Na ortogonal, a distância da perspectiva que mostraria o mesmo tamanho (o zoom dela não muda a posição). */
    distanciaOrtogonal: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tNormal;
    uniform sampler2D tDepth;
    uniform vec2 resolucao;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform vec3 corAresta;
    uniform float forca;
    uniform float limiarNormal;
    uniform float limiarProfundidade;
    uniform int ortogonal;
    uniform float distanciaOrtogonal;
    varying vec2 vUv;

    // textureLod (nível 0, sem derivada): estas leituras ficam dentro de laço e de desvio, onde a derivada que o
    // texture2D usa fica indefinida (o ANGLE/D3D avisa X3595). Os buffers não têm mipmap, então o resultado é o mesmo.
    float profundidade(vec2 uv) { return textureLod(tDepth, uv, 0.0).x; }
    // Grandeza linear na tela sobre um plano: 1/z na perspectiva; na ortogonal, o próprio z.
    float inversoZ(float d) {
      if (ortogonal == 1) return -orthographicDepthToViewZ(d, cameraNear, cameraFar);
      return 1.0 / -perspectiveDepthToViewZ(d, cameraNear, cameraFar);
    }
    vec3 normalEm(vec2 uv) { return unpackRGBToNormal(textureLod(tNormal, uv, 0.0).xyz); }

    // Aresta no ponto uv, no eixo (passo): fundo × objeto, dobra (normal) ou degrau (profundidade).
    float arestaEm(vec2 uv, vec2 passo) {
      float dc = profundidade(uv);
      float da = profundidade(uv - passo);
      float db = profundidade(uv + passo);
      bool fundoC = dc >= 1.0;
      bool fundoA = da >= 1.0;
      bool fundoB = db >= 1.0;
      if (fundoC) return (fundoA && fundoB) ? 0.0 : 1.0;
      if (fundoA || fundoB) return 1.0;
      float ic = inversoZ(dc);
      float ia = inversoZ(da);
      float ib = inversoZ(db);
      // Relativo à distância: na perspectiva Δ(1/z)/(1/z) ≈ Δz/z; na ortogonal, Δz sobre a distância equivalente (a
      // câmera dela fica recuada para fora dos modelos, então o z não diz o tamanho na tela).
      float degrau = ortogonal == 1 ? abs(ia + ib - 2.0 * ic) / distanciaOrtogonal : abs(ia + ib - 2.0 * ic) / ic;
      vec3 nc = normalEm(uv);
      float dobra = max(1.0 - dot(nc, normalEm(uv - passo)), 1.0 - dot(nc, normalEm(uv + passo)));
      // A dobra só conta onde a profundidade também quebra um pouco: normal interpolada numa superfície curva
      // (telha ondulada, tubo) cruza o limiar ao acaso e vira moiré; uma quina de verdade quebra os dois.
      float quinaDeVerdade = step(limiarProfundidade * 0.2, degrau);
      return max(step(limiarProfundidade, degrau), step(limiarNormal, dobra) * quinaDeVerdade);
    }

    // Aresta no eixo, mais fraca onde ela se repete a cada poucos pixels (hachura): detalhe menor que o pixel
    // (telha ondulada, grade, brise) vira um tapete escuro. Uma linha de verdade tem no máximo o vizinho colado.
    float arestaNoEixo(vec2 passo) {
      float e = arestaEm(vUv, passo);
      if (e == 0.0) return 0.0;
      float repetidas = 0.0;
      for (int k = 2; k <= 4; k++) {
        repetidas += arestaEm(vUv + float(k) * passo, passo) + arestaEm(vUv - float(k) * passo, passo);
      }
      return e * (1.0 - 0.85 * smoothstep(1.0, 3.0, repetidas));
    }

    // Distância (m) do pixel à câmera; no fundo, a do vizinho mais perto (a silhueta segue o objeto).
    float distanciaDoPixel(float dc, vec2 px) {
      if (ortogonal == 1) return distanciaOrtogonal;
      float d = dc;
      if (d >= 1.0) {
        d = min(
          min(profundidade(vUv + vec2(px.x, 0.0)), profundidade(vUv - vec2(px.x, 0.0))),
          min(profundidade(vUv + vec2(0.0, px.y)), profundidade(vUv - vec2(0.0, px.y)))
        );
      }
      if (d >= 1.0) return 1.0e6;
      return -perspectiveDepthToViewZ(d, cameraNear, cameraFar);
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 px = 1.0 / resolucao;
      float dc = profundidade(vUv);
      float aresta = max(arestaNoEixo(vec2(px.x, 0.0)), arestaNoEixo(vec2(0.0, px.y)));
      float dist = distanciaDoPixel(dc, px);
      float longe = smoothstep(${ARESTA_PERTO_M.toFixed(1)}, ${ARESTA_LONGE_M.toFixed(1)}, dist);
      float a = aresta * forca * mix(1.0, ${ARESTA_FORCA_LONGE.toFixed(2)}, longe);
      gl_FragColor = vec4(mix(base.rgb, corAresta, a), max(base.a, a));
    }
  `,
};

export type CameraDoPos = THREE.PerspectiveCamera | THREE.OrthographicCamera;

export class PosProcessamento {
  private composer: EffectComposer;
  private gtao: GtaoSoSolidos | null = null;
  private arestas: ShaderPass | null = null;
  private saida: OutputPass | null = null;
  /** Na ortogonal, a distância equivalente da perspectiva (quem tem a câmera informa a cada quadro). */
  distanciaOrtogonal = 1;

  /**
   * Lança se a placa não desenha em render target de meia precisão (sem isso o quadro sairia preto, e o WebGL só
   * acusa na hora de desenhar). A câmera fica presa ao objeto: trocou de câmera (perspectiva × ortogonal), crie outro
   * — o GTAO decide o tipo de câmera na construção.
   */
  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    private camera: CameraDoPos,
    largura: number,
    altura: number,
  ) {
    if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
      throw new Error("Render target de meia precisão indisponível.");
    }
    // MSAA no buffer da cena: sem isto o composer perde a suavização de bordas do renderer.
    const alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, alvo);
    try {
      this.composer.addPass(new RenderPass(scene, camera));

      this.gtao = new GtaoSoSolidos(scene, camera, largura, altura);
      this.gtao.updateGtaoMaterial({
        radius: RAIO_OCLUSAO_M,
        distanceExponent: 1,
        thickness: 1,
        scale: FORCA_OCLUSAO,
        samples: 16,
      });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, rings: 2, samples: 16 });
      this.gtao.blendIntensity = 1;
      this.composer.addPass(this.gtao);

      this.arestas = new ShaderPass(SHADER_ARESTAS);
      this.arestas.uniforms.corAresta.value.copy(COR_ARESTA);
      this.composer.addPass(this.arestas);

      this.saida = new OutputPass();
      this.composer.addPass(this.saida);
      this.redimensionar(largura, altura, renderer.getPixelRatio());
    } catch (erro) {
      // Nada criado até aqui fica para trás: quem chama segue sem pós-processamento.
      this.dispose();
      throw erro;
    }
  }

  redimensionar(largura: number, altura: number, pixelRatio: number): void {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(largura, altura);
    this.arestas?.uniforms.resolucao.value.set(Math.max(1, largura * pixelRatio), Math.max(1, altura * pixelRatio));
  }

  /** Desenha o quadro na tela (no lugar de `renderer.render`). */
  render(delta: number): void {
    if (!this.arestas || !this.gtao) return;
    const u = this.arestas.uniforms;
    // O GTAO renova o buffer de normais a cada quadro; as texturas são as mesmas, mas leia sempre dele.
    u.tNormal.value = this.gtao.normalTexture;
    u.tDepth.value = this.gtao.depthTexture;
    u.cameraNear.value = this.camera.near;
    u.cameraFar.value = this.camera.far;
    u.ortogonal.value = (this.camera as THREE.OrthographicCamera).isOrthographicCamera ? 1 : 0;
    u.distanciaOrtogonal.value = this.distanciaOrtogonal;
    this.composer.render(delta);
  }

  dispose(): void {
    // O dispose do GTAO não solta o material da mistura, nem o do composer solta os passes.
    if (this.gtao) {
      (this.gtao as unknown as { blendMaterial?: THREE.Material }).blendMaterial?.dispose();
      this.gtao.dispose();
    }
    this.arestas?.dispose();
    this.saida?.dispose();
    this.composer.dispose();
  }
}
