/**
 * Luz e ambiente do visualizador 3D (CLIENT-ONLY, só o engine importa): céu que ilumina (IBL), sol com sombra,
 * fundo da cena e a troca dos materiais do fragments por material físico. As regras (quando é vidro, que fundo) ficam
 * em `aparencia.ts`, puro.
 */
import * as THREE from "three";
import { materialFisicoDe, normalBiasDaSombra, type FundoViewer } from "@/modules/coordenacao/viewer/aparencia";

/** Cores do céu que ilumina (linear depois da conversão): zênite azul claro, horizonte quase branco, chão terroso. */
const ZENITE = new THREE.Color(0x9cc3ec);
const HORIZONTE = new THREE.Color(0xf2f4f5);
const CHAO = new THREE.Color(0x7a7268);
/** Fundo "Céu": mais saturado que o céu que ilumina (é o que a pessoa vê atrás do modelo). */
const FUNDO_TOPO = "#5f93cf";
const FUNDO_HORIZONTE = "#e4ecf3";
const FUNDO_CLARO = "#eceff2";
/** O Claro também vai como degradê (de uma cor só): o Chrome não repinta o canvas ao trocar cor lisa por degradê. */
const CSS_CLARO = `linear-gradient(${FUNDO_CLARO}, ${FUNDO_CLARO})`;
const VIDRO = new THREE.Color(0x9fc3d8);

/**
 * Sol e céu calibrados com o tom Neutral: a face ao sol e a face à sombra saem em tons bem diferentes e o reboco
 * branco ainda é branco. Sol de lado (não de trás da câmera inicial), para as fachadas não saírem iguais.
 */
export const INTENSIDADE_SOL = 2.4;
export const INTENSIDADE_AMBIENTE = 0.5;
const DIRECAO_SOL_PADRAO = new THREE.Vector3(0.7, 0.8, -0.4).normalize();

/**
 * Céu em degradê desenhado numa esfera e filtrado pelo PMREM: é a luz que vem de todo lado. Devolve o render target
 * (quem cria descarta ele inteiro, não só a textura).
 */
export function criarLuzDoCeu(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const cena = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      zenite: { value: ZENITE.clone() },
      horizonte: { value: HORIZONTE.clone() },
      chao: { value: CHAO.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 zenite;
      uniform vec3 horizonte;
      uniform vec3 chao;
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        vec3 cor = y >= 0.0 ? mix(horizonte, zenite, pow(y, 0.6)) : mix(horizonte, chao, pow(-y, 0.35));
        gl_FragColor = vec4(cor, 1.0);
      }
    `,
  });
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material);
  cena.add(esfera);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const alvo = pmrem.fromScene(cena, 0.02);
  pmrem.dispose();
  esfera.geometry.dispose();
  material.dispose();
  return alvo;
}

/**
 * O fundo fica no CSS do canvas, atrás dos pixels vazios — não na cena: assim ele não passa pelo tom nem pelo
 * pós-processamento e sai igual nos três níveis. "Escuro" = nada (o azul da página aparece pelo canvas).
 */
export function cssDoFundo(fundo: FundoViewer): string {
  if (fundo === "claro") return CSS_CLARO;
  if (fundo === "escuro") return "";
  return `linear-gradient(to bottom, ${FUNDO_TOPO} 0%, ${FUNDO_HORIZONTE} 75%, ${FUNDO_HORIZONTE} 100%)`;
}

/** Pinta o fundo num canvas 2D (imagem do apontamento), igual ao CSS. "Escuro" fica transparente, como sempre foi. */
export function pintarFundo(ctx: CanvasRenderingContext2D, fundo: FundoViewer, largura: number, altura: number): void {
  if (fundo === "escuro") return;
  if (fundo === "claro") {
    ctx.fillStyle = FUNDO_CLARO;
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, altura);
    g.addColorStop(0, FUNDO_TOPO);
    g.addColorStop(0.75, FUNDO_HORIZONTE);
    g.addColorStop(1, FUNDO_HORIZONTE);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, largura, altura);
}

/**
 * O material do fragments (Lambert, cor e opacidade do IFC) como material físico: recebe a luz do céu e reflete; o
 * translúcido vira vidro. Mesmo `userData` (o fragments guarda o id do material ali).
 */
export function materialFisico(original: THREE.MeshLambertMaterial): THREE.MeshStandardMaterial {
  const marca = (original.userData as { customId?: string } | undefined)?.customId;
  const regra = materialFisicoDe(original.transparent ? original.opacity : 1, marca);
  const cor = original.color.clone();
  if (regra.tintaDeVidro > 0) cor.lerp(VIDRO, regra.tintaDeVidro);
  const fisico = new THREE.MeshStandardMaterial({
    color: cor,
    roughness: regra.rugosidade,
    metalness: regra.metalico,
    transparent: original.transparent,
    opacity: original.transparent ? regra.opacidade : 1,
    side: original.side,
    depthTest: original.depthTest,
    depthWrite: regra.tintaDeVidro > 0 ? false : original.depthWrite,
  });
  fisico.userData = { ...original.userData, fazSombra: regra.fazSombra };
  return fisico;
}

/** Um material que veio do fragments e já virou físico. */
export function fazSombra(material: THREE.Material | THREE.Material[]): boolean {
  const lista = Array.isArray(material) ? material : [material];
  const base = lista[0] as THREE.Material | undefined;
  return (base?.userData as { fazSombra?: boolean } | undefined)?.fazSombra !== false;
}

/**
 * O sol: direcional com sombra, a câmera de sombra cobrindo a caixa dos modelos (de qualquer direção do sol) com a
 * direção pedida. Sem sombra (Leve), continua iluminando.
 */
export class Sol {
  readonly luz = new THREE.DirectionalLight(0xffffff, INTENSIDADE_SOL);
  private direcao = DIRECAO_SOL_PADRAO.clone();
  private esfera = new THREE.Sphere(new THREE.Vector3(), 30);

  constructor(cena: THREE.Scene) {
    this.luz.shadow.bias = -0.0005;
    this.luz.shadow.radius = 2;
    cena.add(this.luz);
    cena.add(this.luz.target);
    this.reposicionar();
  }

  /** Lado do mapa de sombra em px; 0 desliga a sombra. */
  definirSombra(tamanho: number): void {
    const liga = tamanho > 0;
    this.luz.castShadow = liga;
    if (liga && this.luz.shadow.mapSize.x !== tamanho) {
      this.luz.shadow.mapSize.set(tamanho, tamanho);
      this.luz.shadow.map?.dispose();
      this.luz.shadow.map = null;
      this.reposicionar();
    }
  }

  /** Direção de onde a luz vem (do chão para o sol), no espaço do three (Y para cima); null = a de sempre. */
  definirDirecao(direcao: THREE.Vector3 | null): void {
    if (direcao && direcao.lengthSq() < 1e-9) return;
    this.direcao.copy(direcao ?? DIRECAO_SOL_PADRAO).normalize();
    this.reposicionar();
  }

  /** Força do sol, 0 a 1 (insolação: some ao pôr do sol). A sombra some junto, com a luz. */
  definirForca(forca: number): void {
    this.luz.intensity = INTENSIDADE_SOL * Math.min(Math.max(forca, 0), 1);
  }

  /** Ajusta a câmera de sombra à esfera que envolve os modelos. */
  ajustarA(caixa: THREE.Box3 | null): void {
    if (!caixa || caixa.isEmpty()) return;
    caixa.getBoundingSphere(this.esfera);
    this.reposicionar();
  }

  private reposicionar(): void {
    const { center, radius } = this.esfera;
    const r = Math.max(radius, 1);
    this.luz.target.position.copy(center);
    this.luz.position.copy(center).addScaledVector(this.direcao, r * 2);
    const cam = this.luz.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 0.1;
    cam.far = r * 4;
    cam.updateProjectionMatrix();
    // Contra a "acne" (listras finas na diagonal de uma face sombreando ela mesma): o recuo pela normal acompanha o
    // tamanho do texel do mapa, que cresce com o modelo (2048 px num prédio de 100 m = 10 cm por texel).
    this.luz.shadow.normalBias = normalBiasDaSombra(r, this.luz.shadow.mapSize.x);
    this.luz.target.updateMatrixWorld();
    this.luz.updateMatrixWorld();
  }

  dispose(): void {
    this.luz.shadow.map?.dispose();
    this.luz.dispose();
  }
}
