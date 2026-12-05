/**
 * Pisos móveis — os elementos que atravessam andares (o pilar contínuo do Revit, a parede de dois pés-direitos),
 * desenhados em TRECHOS: uma cópia da geometria por andar, cortada nas alturas dos andares e subida com o nível de cada
 * pedaço. O original some do desenho do fragments (nível `NIVEL_EM_TRECHOS` no mapa por item) enquanto os pisos estão
 * afastados. CLIENT-ONLY (three).
 *
 * Por modelo, uma malha por combinação de nível × cortes × translucidez (os elementos do mesmo trecho juntos numa
 * geometria só, com o id local em cada vértice): poucas chamadas de desenho mesmo com centenas de pilares. A cor de cada
 * vértice vem do material do IFC; a seleção e a cor única do modelo repintam as cores, esconder um elemento tira os
 * índices dele. O pick (clique com os pisos afastados) desenha estas malhas com o id local na cor.
 */
import * as THREE from "three";
import type { Trecho } from "@/modules/coordenacao/viewer/pisos-moveis";

/** A geometria de um elemento como o fragments devolve (`getItemsGeometry`): uma lista por amostra. */
export type AmostraDoElemento = {
  transform: { elements: ArrayLike<number> };
  positions?: ArrayLike<number>;
  indices?: ArrayLike<number>;
  normals?: ArrayLike<number>;
};

export type ElementoEmTrechos = {
  localId: number;
  amostras: readonly AmostraDoElemento[];
  /** Cor do IFC (linear) e opacidade. */
  cor: THREE.Color;
  opacidade: number;
  trechos: readonly Trecho[];
};

type Faixa = { localId: number; vertice: number; vertices: number; indice: number; indices: number };

type MalhaDoTrecho = {
  malha: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  nivel: number;
  de: number | null;
  ate: number | null;
  faixas: Faixa[];
  /** Os índices completos (todos os elementos), para refazer quando algum é escondido. */
  indicesTodos: Uint32Array;
  /** O índice desenhado: os visíveis no começo, o resto fora do `drawRange` (o mesmo buffer, sem vazar outro). */
  indicesAtivos: Uint32Array;
  coresIfc: Float32Array;
  planos: THREE.Plane[];
  pick: THREE.MeshBasicMaterial | null;
};

/** Pedaço de geometria: posições já no espaço do modelo, normais, índices. */
type Bloco = { posicoes: Float32Array; normais: Float32Array; indices: Uint32Array };

function blocosDoElemento(amostras: readonly AmostraDoElemento[]): Bloco[] {
  const blocos: Bloco[] = [];
  const m = new THREE.Matrix4();
  const n = new THREE.Matrix3();
  const v = new THREE.Vector3();
  for (const a of amostras) {
    if (!a.positions || a.positions.length < 9) continue;
    m.fromArray(Array.from(a.transform.elements));
    n.getNormalMatrix(m);
    const qtd = Math.floor(a.positions.length / 3);
    const posicoes = new Float32Array(qtd * 3);
    const normais = new Float32Array(qtd * 3);
    for (let i = 0; i < qtd; i++) {
      v.set(a.positions[i * 3], a.positions[i * 3 + 1], a.positions[i * 3 + 2]).applyMatrix4(m);
      posicoes[i * 3] = v.x;
      posicoes[i * 3 + 1] = v.y;
      posicoes[i * 3 + 2] = v.z;
      if (a.normals && a.normals.length >= (i + 1) * 3) {
        // Int16 normalizado (o formato do fragments).
        v.set(a.normals[i * 3] / 32767, a.normals[i * 3 + 1] / 32767, a.normals[i * 3 + 2] / 32767)
          .applyMatrix3(n)
          .normalize();
        normais[i * 3] = v.x;
        normais[i * 3 + 1] = v.y;
        normais[i * 3 + 2] = v.z;
      }
    }
    const indices = a.indices && a.indices.length >= 3 ? Uint32Array.from(a.indices) : Uint32Array.from({ length: qtd }, (_, i) => i);
    blocos.push({ posicoes, normais, indices });
  }
  return blocos;
}

/** Um plano que guarda o que fica acima (`acima`) ou abaixo de y. */
function planoHorizontal(y: number, acima: boolean): THREE.Plane {
  return acima ? new THREE.Plane(new THREE.Vector3(0, 1, 0), -y) : new THREE.Plane(new THREE.Vector3(0, -1, 0), y);
}

export class TrechosDoModelo {
  readonly grupo = new THREE.Group();
  private malhas: MalhaDoTrecho[] = [];
  /** Os ids locais desenhados em trechos neste modelo (só quem tem geometria — sem cópia, o elemento fica inteiro). */
  readonly ids: number[] = [];

  constructor(elementos: readonly ElementoEmTrechos[]) {
    this.grupo.name = "senahub:trechos";
    this.grupo.matrixAutoUpdate = false;
    const porChave = new Map<string, { nivel: number; de: number | null; ate: number | null; transp: boolean; itens: { e: ElementoEmTrechos; blocos: Bloco[] }[] }>();
    for (const e of elementos) {
      const blocos = blocosDoElemento(e.amostras);
      if (blocos.length === 0 || e.trechos.length === 0) continue;
      this.ids.push(e.localId);
      const transp = e.opacidade < 1;
      for (const t of e.trechos) {
        const chave = `${t.nivel}|${t.de ?? "-"}|${t.ate ?? "-"}|${transp ? 1 : 0}`;
        let g = porChave.get(chave);
        if (!g) porChave.set(chave, (g = { nivel: t.nivel, de: t.de, ate: t.ate, transp, itens: [] }));
        g.itens.push({ e, blocos });
      }
    }
    for (const g of porChave.values()) this.malhas.push(this.montar(g));
  }

  private montar(g: {
    nivel: number;
    de: number | null;
    ate: number | null;
    transp: boolean;
    itens: { e: ElementoEmTrechos; blocos: Bloco[] }[];
  }): MalhaDoTrecho {
    let vertices = 0;
    let indices = 0;
    for (const { blocos } of g.itens) {
      for (const b of blocos) {
        vertices += b.posicoes.length / 3;
        indices += b.indices.length;
      }
    }
    const pos = new Float32Array(vertices * 3);
    const nrm = new Float32Array(vertices * 3);
    const cor = new Float32Array(vertices * 3);
    const ids = new Float32Array(vertices);
    const idx = new Uint32Array(indices);
    const faixas: Faixa[] = [];
    let v0 = 0;
    let i0 = 0;
    for (const { e, blocos } of g.itens) {
      const faixa: Faixa = { localId: e.localId, vertice: v0, vertices: 0, indice: i0, indices: 0 };
      for (const b of blocos) {
        const qtd = b.posicoes.length / 3;
        pos.set(b.posicoes, v0 * 3);
        nrm.set(b.normais, v0 * 3);
        for (let k = 0; k < qtd; k++) {
          cor[(v0 + k) * 3] = e.cor.r;
          cor[(v0 + k) * 3 + 1] = e.cor.g;
          cor[(v0 + k) * 3 + 2] = e.cor.b;
          ids[v0 + k] = e.localId;
        }
        for (let k = 0; k < b.indices.length; k++) idx[i0 + k] = b.indices[k] + v0;
        v0 += qtd;
        i0 += b.indices.length;
        faixa.vertices += qtd;
        faixa.indices += b.indices.length;
      }
      faixas.push(faixa);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(cor.slice(), 3));
    geo.setAttribute("idLocal", new THREE.BufferAttribute(ids, 1));
    const ativos = idx.slice();
    geo.setIndex(new THREE.BufferAttribute(ativos, 1));
    geo.computeBoundingSphere();
    const planos: THREE.Plane[] = [];
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      metalness: 0,
      side: THREE.DoubleSide, // a ponta cortada fica aberta: o lado de dentro aparece em vez de um buraco
      transparent: g.transp,
      opacity: g.transp ? 0.4 : 1,
      depthWrite: !g.transp,
      clippingPlanes: planos,
    });
    const malha = new THREE.Mesh(geo, material);
    malha.matrixAutoUpdate = false;
    malha.frustumCulled = false; // a esfera é do lugar de verdade; a malha é desenhada subida
    this.grupo.add(malha);
    return {
      malha,
      nivel: g.nivel,
      de: g.de,
      ate: g.ate,
      faixas,
      indicesTodos: idx,
      indicesAtivos: ativos,
      coresIfc: cor,
      planos,
      pick: null,
    };
  }

  /**
   * A cada quadro: cada malha sobe `nível × passo` (Y do mundo) sobre a matriz do modelo e fica cortada nos andares
   * (subidos junto) e nos planos de corte da cena (a caixa de corte vale para o que está desenhado).
   */
  atualizar(passo: number, matrizDoModelo: THREE.Matrix4, planosCorte: readonly THREE.Plane[], visivel: boolean): void {
    this.grupo.visible = visivel;
    for (const m of this.malhas) {
      const sobe = m.nivel * passo;
      m.malha.matrix.makeTranslation(0, sobe, 0).multiply(matrizDoModelo);
      m.malha.matrixWorld.copy(m.malha.matrix);
      m.planos.length = 0;
      if (m.de !== null) m.planos.push(planoHorizontal(m.de + sobe, true));
      if (m.ate !== null) m.planos.push(planoHorizontal(m.ate + sobe, false));
      for (const p of planosCorte) m.planos.push(p);
    }
  }

  /** Cor de cada elemento: selecionado → cor da seleção; senão a cor única do modelo, ou a do IFC. */
  pintar(selecionados: ReadonlySet<number>, corDoModelo: number | null, corSelecao: number): void {
    const sel = new THREE.Color(corSelecao);
    const unica = corDoModelo === null ? null : new THREE.Color(corDoModelo);
    for (const m of this.malhas) {
      const attr = m.malha.geometry.getAttribute("color") as THREE.BufferAttribute;
      const cores = attr.array as Float32Array;
      for (const f of m.faixas) {
        const c = selecionados.has(f.localId) ? sel : unica;
        for (let k = f.vertice; k < f.vertice + f.vertices; k++) {
          cores[k * 3] = c ? c.r : m.coresIfc[k * 3];
          cores[k * 3 + 1] = c ? c.g : m.coresIfc[k * 3 + 1];
          cores[k * 3 + 2] = c ? c.b : m.coresIfc[k * 3 + 2];
        }
      }
      attr.needsUpdate = true;
    }
  }

  /** Tira do desenho os elementos escondidos (isolar, esconder): refaz os índices só com os visíveis. */
  definirOcultos(ocultos: ReadonlySet<number>): void {
    for (const m of this.malhas) {
      let total = 0;
      for (const f of m.faixas) {
        if (ocultos.has(f.localId)) continue;
        m.indicesAtivos.set(m.indicesTodos.subarray(f.indice, f.indice + f.indices), total);
        total += f.indices;
      }
      const attr = m.malha.geometry.getIndex();
      if (attr) attr.needsUpdate = true;
      m.malha.geometry.setDrawRange(0, total);
    }
  }

  /** Opacidade do modelo (fantasma, transparência por modelo) sobre a do elemento. */
  definirOpacidade(opacidade: number): void {
    for (const m of this.malhas) {
      const base = m.malha.material.userData.opacidadeBase ?? m.malha.material.opacity;
      m.malha.material.userData.opacidadeBase = base;
      const o = base * opacidade;
      m.malha.material.opacity = o;
      const transp = o < 1;
      if (m.malha.material.transparent !== transp) {
        m.malha.material.transparent = transp;
        m.malha.material.depthWrite = !transp;
        m.malha.material.needsUpdate = true;
      }
    }
  }

  /**
   * As malhas com o material de pick (id local na cor, `marca` no alfa) — para o pick na GPU desenhar e devolver;
   * `restaurar` volta os materiais.
   */
  trocarParaPick(marca: number): () => void {
    const antes: [THREE.Mesh, THREE.Material][] = [];
    for (const m of this.malhas) {
      m.pick ??= materialDePick(m.planos);
      (m.pick.userData.marca as { value: number }).value = marca;
      antes.push([m.malha, m.malha.material]);
      (m.malha as THREE.Mesh).material = m.pick;
    }
    return () => {
      for (const [malha, material] of antes) malha.material = material;
    };
  }

  dispose(): void {
    for (const m of this.malhas) {
      m.malha.geometry.dispose();
      m.malha.material.dispose();
      m.pick?.dispose();
    }
    this.malhas = [];
    this.grupo.clear();
  }
}

/** Grava o id local do vértice (RGB, 24 bits) e a marca (A); os mesmos planos de corte da malha. */
function materialDePick(planos: THREE.Plane[]): THREE.MeshBasicMaterial {
  const marca = { value: 0 };
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, clippingPlanes: planos });
  material.userData.marca = marca;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.marcaTr = marca;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float idLocal;\nflat varying float vIdTr;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvIdTr = idLocal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float marcaTr;\nflat varying float vIdTr;")
      .replace(
        "#include <opaque_fragment>",
        `gl_FragColor = vec4(mod(vIdTr, 256.0) / 255.0, mod(floor(vIdTr / 256.0), 256.0) / 255.0, floor(vIdTr / 65536.0) / 255.0, marcaTr / 255.0);`,
      );
  };
  material.customProgramCacheKey = () => "senahub-pick-trechos";
  return material;
}
