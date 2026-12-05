/**
 * Textura procedural do estilo "Apresentação" (CLIENT-ONLY, só o engine importa): desenhada no shader do material
 * físico, em coordenadas de mundo (o IFC não traz coordenada de textura), sem arquivo de imagem. A família de cada
 * elemento vem de um mapa (textura de 1 byte por item, `mapaDeFamilias` em `estilo.ts`), lido no vértice pelo id
 * interno que o fragments grava em cada vértice (4 bytes, `id` — não é o id local). O estilo é um uniform da cena inteira — trocar de estilo ou
 * reclassificar não recompila nada. O detalhe fino some quando o pixel cobre mais que ele (sem moiré).
 */
import type * as THREE from "three";

export type UniformNumero = { value: number };
/** Mapa de famílias do modelo do material (o material do fragments é sempre de um modelo só). */
export type UniformsDoMapa = {
  mapa: { value: THREE.Texture | null };
  tamanho: { value: THREE.Vector2 };
  /** Pisos móveis: nível do pavimento de cada item (1 byte por item; 0 = não sobe) — mesmo índice do mapa acima. */
  pisos: { value: THREE.Texture | null };
  tamanhoPisos: { value: THREE.Vector2 };
  /** Cor única do modelo (rgb linear; w = 1 liga). Material de realce nunca recebe. */
  cor: { value: THREE.Vector4 };
};
/** Pisos móveis: quanto cada nível sobe, no mundo (o mesmo objeto para todos os materiais). */
export type UniformVetor = { value: THREE.Vector3 };

const CHAVE_PROGRAMA = "senahub-textura-procedural-6";

const DECLARACOES_VERTICE = /* glsl */ `
attribute vec4 id;
uniform sampler2D mapaFamiliasTx;
uniform vec2 tamanhoMapaTx;
uniform sampler2D mapaPisosTx;
uniform vec2 tamanhoPisosTx;
uniform vec3 deslocamentoPisosTx;
varying vec3 vPosMundoTx;
varying vec3 vNormalMundoTx;
varying float vFamiliaTx;
`;

const CALCULO_VERTICE = /* glsl */ `
{
  // Id interno do item: 4 bytes, o primeiro é o MAIS significativo (visto no .frag: 5302 vem como 0, 0, 20, 182).
  float idTx = id.w + id.z * 256.0 + id.y * 65536.0 + id.x * 16777216.0;
  float linhaTx = floor(idTx / tamanhoMapaTx.x);
  vFamiliaTx = 0.0;
  if (tamanhoMapaTx.y > 0.0 && linhaTx < tamanhoMapaTx.y) {
    vFamiliaTx = texelFetch(mapaFamiliasTx, ivec2(int(idTx - linhaTx * tamanhoMapaTx.x), int(linhaTx)), 0).r * 255.0;
  }
  vec4 posTx = vec4(transformed, 1.0);
  vec3 nrmTx = objectNormal;
  #ifdef USE_INSTANCING
    posTx = instanceMatrix * posTx;
    nrmTx = mat3(instanceMatrix) * nrmTx;
  #endif
  vPosMundoTx = (modelMatrix * posTx).xyz;
  vNormalMundoTx = normalize(mat3(modelMatrix) * nrmTx);
  // Pisos móveis: o item sobe o nível do pavimento dele × o passo (depois da projeção, no espaço da câmera — a textura
  // e a luz do sol seguem o lugar de verdade do elemento).
  if (tamanhoPisosTx.y > 0.0 && dot(deslocamentoPisosTx, deslocamentoPisosTx) > 0.0) {
    float linhaPx = floor(idTx / tamanhoPisosTx.x);
    if (linhaPx < tamanhoPisosTx.y) {
      float nivelPx = floor(texelFetch(mapaPisosTx, ivec2(int(idTx - linhaPx * tamanhoPisosTx.x), int(linhaPx)), 0).r * 255.0 + 0.5);
      if (nivelPx > 254.5) {
        // Em trechos: as cópias cortadas por andar desenham este elemento; o original sai da tela.
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      } else if (nivelPx > 0.5) {
        mvPosition.xyz += (viewMatrix * vec4(deslocamentoPisosTx * nivelPx, 0.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    }
  }
}
`;

const DECLARACOES_FRAGMENTO = /* glsl */ `
uniform float estiloTx;
uniform vec4 corModeloTx;
varying vec3 vPosMundoTx;
varying vec3 vNormalMundoTx;
varying float vFamiliaTx;

float hashTx(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float ruidoTx(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hashTx(i), hashTx(i + vec3(1, 0, 0)), f.x), mix(hashTx(i + vec3(0, 1, 0)), hashTx(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hashTx(i + vec3(0, 0, 1)), hashTx(i + vec3(1, 0, 1)), f.x), mix(hashTx(i + vec3(0, 1, 1)), hashTx(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
float fbmTx(vec3 p) {
  float v = ruidoTx(p) * 0.5;
  v += ruidoTx(p * 2.03) * 0.25;
  v += ruidoTx(p * 4.01) * 0.125;
  return v / 0.875;
}
// Quanto do detalhe de tamanho "tam" (m) ainda cabe no pixel: 1 perto, 0 quando o pixel cobre o detalhe.
float cabeTx(float tam, float pegada) { return 1.0 - smoothstep(tam * 0.25, tam, pegada); }

vec3 texturaTx(vec3 cor) {
  if (estiloTx < 0.5 || vFamiliaTx < 0.5) return cor;
  vec3 p = vPosMundoTx;
  vec3 n = normalize(vNormalMundoTx);
  float pegada = length(fwidth(p));
  int f = int(vFamiliaTx + 0.5);
  float manchas = fbmTx(p * 0.9) - 0.5;
  float grao = (ruidoTx(p * 38.0) - 0.5) * cabeTx(0.04, pegada);
  if (f == 1) { // reboco: granulado e variação suave
    return cor * (1.0 + manchas * 0.16 + grao * 0.22);
  }
  if (f == 2) { // piso: em cima, acabamento liso com variação larga (e brilho, em rugosidadeTx); de lado, concreto.
    // Sem grade de placas: o modelo pode estar girado no mundo e a grade sairia torta em relação às paredes.
    if (n.y > 0.7) return cor * (1.0 + (fbmTx(p * 0.35) - 0.5) * 0.14 + grao * 0.05);
    return cor * (1.0 + manchas * 0.2 + grao * 0.14);
  }
  if (f == 3) { // concreto: manchas maiores e poros
    float poros = step(0.8, ruidoTx(p * 60.0)) * cabeTx(0.03, pegada);
    return cor * (1.0 + manchas * 0.28 + grao * 0.16 - poros * 0.14);
  }
  if (f == 4) { // madeira: veio vertical ondulado
    float veio = sin((p.x + p.z) * 70.0 + fbmTx(p * vec3(3.0, 0.25, 3.0)) * 10.0) * 0.5 + 0.5;
    return cor * (0.86 + veio * 0.24 * cabeTx(0.03, pegada) + manchas * 0.08);
  }
  if (f == 5) { // metal: escovado
    float escovado = (ruidoTx(p * vec3(120.0, 2.0, 120.0)) - 0.5) * cabeTx(0.015, pegada);
    return cor * (1.0 + escovado * 0.16 + manchas * 0.05);
  }
  if (f == 6) { // terreno: grama
    vec3 grama = mix(vec3(0.07, 0.14, 0.035), vec3(0.16, 0.22, 0.06), fbmTx(p * 0.35));
    vec3 base = mix(cor, grama, 0.8);
    float tufos = (ruidoTx(p * 25.0) - 0.5) * cabeTx(0.06, pegada);
    return base * (1.0 + tufos * 0.4 + manchas * 0.3);
  }
  if (f == 7) { // telhado: desgaste
    return cor * (1.0 + manchas * 0.22 + grao * 0.1);
  }
  return cor;
}

// Piso visto de cima ganha brilho (reflete o céu); o resto fica como o material.
float rugosidadeTx(float r) {
  if (estiloTx < 0.5 || int(vFamiliaTx + 0.5) != 2 || normalize(vNormalMundoTx).y <= 0.7) return r;
  return min(r, 0.45);
}
`;

/**
 * Liga a textura no material: `mapa` é o do modelo do material (sem mapa = sem textura), `estilo` é o mesmo objeto
 * para todos (1 = Apresentação). Todos os materiais assim dividem o mesmo programa.
 */
export function aplicarTexturaProcedural(
  material: THREE.MeshStandardMaterial,
  mapa: UniformsDoMapa,
  estilo: UniformNumero,
  deslocamentoPisos: UniformVetor,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.mapaFamiliasTx = mapa.mapa;
    shader.uniforms.tamanhoMapaTx = mapa.tamanho;
    shader.uniforms.estiloTx = estilo;
    shader.uniforms.mapaPisosTx = mapa.pisos;
    shader.uniforms.tamanhoPisosTx = mapa.tamanhoPisos;
    shader.uniforms.deslocamentoPisosTx = deslocamentoPisos;
    shader.uniforms.corModeloTx = mapa.cor;
    shader.vertexShader = DECLARACOES_VERTICE + shader.vertexShader.replace(
      "#include <project_vertex>",
      `#include <project_vertex>\n${CALCULO_VERTICE}`,
    );
    shader.fragmentShader = DECLARACOES_FRAGMENTO + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n  diffuseColor.rgb = texturaTx(diffuseColor.rgb);\n  if (corModeloTx.w > 0.5) diffuseColor.rgb = corModeloTx.rgb;",
    ).replace(
      "#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\n  roughnessFactor = rugosidadeTx(roughnessFactor);",
    );
  };
  material.customProgramCacheKey = () => CHAVE_PROGRAMA;
}
