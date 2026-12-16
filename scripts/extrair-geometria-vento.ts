/**
 * Extrai do IFC os prédios, pavimentos (cota, contorno da planta, zMin/zMax) e topo para o estudo de vento — rodado
 * em CHILD PROCESS por `src/modules/estudos/vento/extracao.ts`. Mesmo isolamento de `scripts/converter-ifc.ts`: o
 * web-ifc (WASM) é CPU-bound e pode alocar vários GB; o child libera a memória ao sair e um crash não derruba o
 * servidor. Só lê o arquivo.
 *
 * Contrato:
 *   npx tsx --tsconfig tsconfig.server.json scripts/extrair-geometria-vento.ts <caminhoRelativo>
 *   npx tsx --tsconfig tsconfig.server.json scripts/extrair-geometria-vento.ts --absoluto <caminho>   (teste local)
 * stdout, última linha:
 *   {"ok":true,"geometria":{"predios":[…]},"duracaoMs":N}
 *   {"ok":false,"erro":"<frase para a pessoa>","detalhe":"<texto cru, só para o log>"}
 * Exit 0 no sucesso, 1 no erro.
 *
 * Regras:
 * - `COORDINATE_TO_ORIGIN: false`: as coordenadas ficam na origem do arquivo (o pareamento estrutura × arquitetura
 *   depende disso, e o realinhamento da Coordenação move essa origem).
 * - Malhas do web-ifc já vêm em metros, com Y para cima: IFC (X, Y, Z) = (x, −z, y).
 * - Cota do pavimento = z do referencial do `IfcBuilding` + `Elevation` × fator da unidade de comprimento do projeto
 *   (MILLI → 0,001; FOOT → 0,3048; sem prefixo → 1). Com o referencial do prédio a cota acompanha o realinhamento e
 *   fica no mesmo espaço das malhas. Sem `Elevation`: o menor zMin dos elementos do pavimento.
 * - Contorno = borda externa da projeção XY dos triângulos dos elementos do pavimento (`contornoDaPlanta`).
 * - Pavimentos agrupados por `IfcBuilding` (via `IfcRelAggregates`). Elemento ligado direto ao prédio só conta no topo.
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import {
  IfcAPI,
  IFCBEAM,
  IFCBEAMSTANDARDCASE,
  IFCBUILDING,
  IFCBUILDINGELEMENTPROXY,
  IFCBUILDINGSTOREY,
  IFCCOLUMN,
  IFCCOLUMNSTANDARDCASE,
  IFCCONVERSIONBASEDUNIT,
  IFCCOVERING,
  IFCCURTAINWALL,
  IFCDOOR,
  IFCDOORSTANDARDCASE,
  IFCMEMBER,
  IFCMEMBERSTANDARDCASE,
  IFCPLATE,
  IFCPLATESTANDARDCASE,
  IFCPROJECT,
  IFCRAILING,
  IFCRELAGGREGATES,
  IFCRELCONTAINEDINSPATIALSTRUCTURE,
  IFCROOF,
  IFCSIUNIT,
  IFCSLAB,
  IFCSLABELEMENTEDCASE,
  IFCSLABSTANDARDCASE,
  IFCWALL,
  IFCWALLELEMENTEDCASE,
  IFCWALLSTANDARDCASE,
  IFCWINDOW,
  IFCWINDOWSTANDARDCASE,
} from "web-ifc";
import { resolverCaminho } from "../src/lib/storage";
import { TAMANHO_MAX_IFC, validarHeaderIfc } from "../src/modules/coordenacao/conversao-estado";
import { corrigirPerfisIfc } from "../src/modules/coordenacao/perfis-ifc";
import { contornoDaPlanta } from "../src/modules/estudos/vento/contorno-planta";
import { MOTIVO_LEITURA_IFC, type PavimentoIfc, type PredioIfc } from "../src/modules/estudos/vento/geometria-ifc";

/** Elementos que formam a fachada. Fora de propósito: IfcSpace, IfcOpeningElement, IfcFurnishingElement, IfcSite,
 *  IfcGeographicElement e anotações (nenhum deles está na lista). */
const TIPOS_CONSIDERADOS = [
  IFCWALL,
  IFCWALLSTANDARDCASE,
  IFCWALLELEMENTEDCASE,
  IFCCURTAINWALL,
  IFCSLAB,
  IFCSLABSTANDARDCASE,
  IFCSLABELEMENTEDCASE,
  IFCROOF,
  IFCRAILING,
  IFCCOLUMN,
  IFCCOLUMNSTANDARDCASE,
  IFCBEAM,
  IFCBEAMSTANDARDCASE,
  IFCPLATE,
  IFCPLATESTANDARDCASE,
  IFCMEMBER,
  IFCMEMBERSTANDARDCASE,
  IFCWINDOW,
  IFCWINDOWSTANDARDCASE,
  IFCDOOR,
  IFCDOORSTANDARDCASE,
  IFCCOVERING,
  IFCBUILDINGELEMENTPROXY,
];

const FATOR_PREFIXO: Record<string, number> = { MILLI: 0.001, CENTI: 0.01, DECI: 0.1, KILO: 1000 };
/** Diferença entre a cota pela Elevation e a posição do pavimento no modelo que vira aviso (m). */
const LIMITE_DIVERGENCIA_COTA = 0.01;

/** Erro com frase para a pessoa (sai em `erro`); qualquer outro vira a frase genérica e o texto cru vai em `detalhe`. */
class ErroDeLeitura extends Error {}

function emitir(obj: Record<string, unknown>) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

/** ExpressID referenciado (Handle → .value) ou null. */
function refId(x: unknown): number | null {
  if (x == null) return null;
  if (typeof x === "number") return x;
  if (typeof x === "object" && "value" in (x as Record<string, unknown>)) {
    const v = (x as { value: unknown }).value;
    return typeof v === "number" ? v : null;
  }
  return null;
}

/** Valor de um measure/enum/texto do web-ifc (.value) ou o valor cru. */
function valor(x: unknown): unknown {
  if (x != null && typeof x === "object" && "value" in (x as Record<string, unknown>)) {
    return (x as { value: unknown }).value;
  }
  return x;
}
const num = (x: unknown): number | null => {
  const v = valor(x);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};
const txt = (x: unknown): string | null => {
  const v = valor(x);
  return typeof v === "string" ? v : null;
};
const ids = (lista: unknown): number[] =>
  Array.isArray(lista) ? lista.map(refId).filter((n): n is number => n != null) : [];

/** Metros por unidade de comprimento do PROJETO (IfcProject.UnitsInContext); sem declaração = metro. */
function fatorDoComprimento(api: IfcAPI, modelo: number): number {
  const projetos = api.GetLineIDsWithType(modelo, IFCPROJECT);
  if (projetos.size() === 0) return 1;
  const atribuicao = refId(api.GetLine(modelo, projetos.get(0))?.UnitsInContext);
  if (atribuicao == null) return 1;
  for (const u of ids(api.GetLine(modelo, atribuicao)?.Units)) {
    const tipo = api.GetLineType(modelo, u);
    const linha = api.GetLine(modelo, u);
    if (!String(txt(linha?.UnitType) ?? "").toUpperCase().endsWith("LENGTHUNIT")) continue;
    if (tipo === IFCSIUNIT) {
      const prefixo = txt(linha?.Prefix);
      return prefixo ? (FATOR_PREFIXO[prefixo.toUpperCase()] ?? 1) : 1;
    }
    if (tipo === IFCCONVERSIONBASEDUNIT) {
      // Ex.: FOOT = 0,3048 × METRE. O componente é um IfcSIUnit (com prefixo ou não).
      const medida = api.GetLine(modelo, refId(linha?.ConversionFactor) ?? -1);
      const fator = num(medida?.ValueComponent);
      const base = api.GetLine(modelo, refId(medida?.UnitComponent) ?? -1);
      const prefixo = txt(base?.Prefix);
      if (fator != null) return fator * (prefixo ? (FATOR_PREFIXO[prefixo.toUpperCase()] ?? 1) : 1);
    }
  }
  return 1;
}

type Mat = number[]; // 4×4, coluna principal (mesma convenção do flatTransformation do web-ifc)

function multiplicar(a: Mat, b: Mat): Mat {
  const r = new Array<number>(16).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let l = 0; l < 4; l++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k];
      r[c * 4 + l] = s;
    }
  }
  return r;
}

const IDENTIDADE: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Matriz absoluta (em metros, espaço do IFC) de um IfcLocalPlacement; null se a cadeia não for de placements locais. */
function criarPlacements(api: IfcAPI, modelo: number, fator: number) {
  const cache = new Map<number, Mat | null>();
  const vetor = (id: number | null): number[] | null => {
    if (id == null) return null;
    const l = api.GetLine(modelo, id);
    const lista = (l?.DirectionRatios ?? l?.Coordinates) as unknown[] | undefined;
    if (!Array.isArray(lista)) return null;
    const v = lista.map(num);
    return v.every((n) => n != null) ? (v as number[]) : null;
  };
  const relativa = (eixoId: number | null): Mat | null => {
    if (eixoId == null) return IDENTIDADE;
    const eixo = api.GetLine(modelo, eixoId);
    const loc = vetor(refId(eixo?.Location));
    if (!loc) return null;
    const [ox, oy, oz = 0] = loc;
    const z0 = vetor(refId(eixo?.Axis)) ?? [0, 0, 1];
    const x0 = vetor(refId(eixo?.RefDirection)) ?? [1, 0, 0];
    const z = normalizar([z0[0], z0[1], z0[2] ?? 0]);
    const xr = [x0[0], x0[1], x0[2] ?? 0];
    const d = xr[0] * z[0] + xr[1] * z[1] + xr[2] * z[2];
    const x = normalizar([xr[0] - d * z[0], xr[1] - d * z[1], xr[2] - d * z[2]]);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return [...x, 0, ...y, 0, ...z, 0, ox * fator, oy * fator, oz * fator, 1];
  };
  const absoluta = (placementId: number | null, profundidade = 0): Mat | null => {
    if (placementId == null) return IDENTIDADE;
    if (cache.has(placementId)) return cache.get(placementId)!;
    if (profundidade > 64) return null;
    const lp = api.GetLine(modelo, placementId);
    if (!lp || !("RelativePlacement" in lp)) {
      cache.set(placementId, null);
      return null;
    }
    const pai = absoluta(refId(lp.PlacementRelTo), profundidade + 1);
    const rel = relativa(refId(lp.RelativePlacement));
    const m = pai && rel ? multiplicar(pai, rel) : null;
    cache.set(placementId, m);
    return m;
  };
  return absoluta;
}

function normalizar(v: number[]): number[] {
  const n = Math.hypot(v[0], v[1], v[2]);
  return n > 0 ? [v[0] / n, v[1] / n, v[2] / n] : [0, 0, 1];
}

/** Buffer de doubles que cresce (Float64: em UTM o float32 do web-ifc perderia o metro). */
class Doubles {
  dados = new Float64Array(1024);
  tamanho = 0;
  push6(a: number, b: number, c: number, d: number, e: number, f: number) {
    if (this.tamanho + 6 > this.dados.length) {
      const novo = new Float64Array(this.dados.length * 2);
      novo.set(this.dados);
      this.dados = novo;
    }
    const o = this.tamanho;
    this.dados[o] = a;
    this.dados[o + 1] = b;
    this.dados[o + 2] = c;
    this.dados[o + 3] = d;
    this.dados[o + 4] = e;
    this.dados[o + 5] = f;
    this.tamanho += 6;
  }
  vista() {
    return this.dados.subarray(0, this.tamanho);
  }
}

type Acumulado = { triangulos: Doubles; zMin: number; zMax: number };

const virgula = (n: number) => n.toFixed(2).replace(".", ",");

async function main() {
  const inicio = performance.now();
  const absoluto = process.argv[2] === "--absoluto";
  const arg = absoluto ? process.argv[3] : process.argv[2];
  if (!arg) throw new Error("Uso: extrair-geometria-vento.ts <caminhoRelativo> | --absoluto <caminho>");
  const caminho = absoluto ? path.resolve(arg) : resolverCaminho(arg);

  const stat = await fs.stat(caminho);
  if (stat.size > TAMANHO_MAX_IFC) {
    throw new ErroDeLeitura(
      `IFC de ${(stat.size / 1024 / 1024).toFixed(0)} MB excede o limite de leitura ` +
        `(${(TAMANHO_MAX_IFC / 1024 / 1024 / 1024).toFixed(0)} GB). Exporte por setor no programa de origem.`,
    );
  }
  const lidos = new Uint8Array(await fs.readFile(caminho));
  const check = validarHeaderIfc(Buffer.from(lidos.slice(0, 4096)).toString("latin1"));
  if (!check.ok) throw new ErroDeLeitura(check.motivo ?? MOTIVO_LEITURA_IFC);
  // Perfis que o web-ifc gera achatados (ver perfis-ifc.ts): só a cópia em memória muda.
  const { bytes } = corrigirPerfisIfc(lidos);

  const api = new IfcAPI();
  api.SetWasmPath(path.resolve("node_modules/web-ifc/") + path.sep, true);
  await api.Init();
  const modelo = api.OpenModel(bytes, { COORDINATE_TO_ORIGIN: false });
  try {
    const fator = fatorDoComprimento(api, modelo);
    const placementAbsoluto = criarPlacements(api, modelo, fator);

    // Estrutura espacial: agregação (prédio → pavimentos, peça → conjunto) e contenção (elemento → espaço).
    const paiAgregado = new Map<number, number>();
    for (const r of iterar(api.GetLineIDsWithType(modelo, IFCRELAGGREGATES))) {
      const rel = api.GetLine(modelo, r);
      const pai = refId(rel?.RelatingObject);
      if (pai == null) continue;
      for (const filho of ids(rel?.RelatedObjects)) paiAgregado.set(filho, pai);
    }
    const contidoEm = new Map<number, number>();
    for (const r of iterar(api.GetLineIDsWithType(modelo, IFCRELCONTAINEDINSPATIALSTRUCTURE))) {
      const rel = api.GetLine(modelo, r);
      const estrutura = refId(rel?.RelatingStructure);
      if (estrutura == null) continue;
      for (const el of ids(rel?.RelatedElements)) contidoEm.set(el, estrutura);
    }
    const edificios = iterar(api.GetLineIDsWithType(modelo, IFCBUILDING));
    const pavimentosIds = iterar(api.GetLineIDsWithType(modelo, IFCBUILDINGSTOREY));
    const ehEdificio = new Set(edificios);
    const ehPavimento = new Set(pavimentosIds);

    /** Sobe pela agregação até um pavimento ou prédio (com limite contra ciclos). */
    const subirAte = (id: number): number | null => {
      let atual: number | undefined = id;
      for (let i = 0; i < 32 && atual != null; i++) {
        if (ehPavimento.has(atual) || ehEdificio.has(atual)) return atual;
        atual = paiAgregado.get(atual);
      }
      return null;
    };
    /** Pavimento ou prédio do elemento: a contenção dele ou a do conjunto a que pertence (painel → fachada-cortina). */
    const espacoDoElemento = (id: number): number | null => {
      let atual: number | undefined = id;
      for (let i = 0; i < 32 && atual != null; i++) {
        const c = contidoEm.get(atual);
        if (c != null) return subirAte(c);
        atual = paiAgregado.get(atual);
      }
      return null;
    };

    const acumulados = new Map<number, Acumulado>();
    const acumulado = (espaco: number) => {
      let a = acumulados.get(espaco);
      if (!a) {
        a = { triangulos: new Doubles(), zMin: Infinity, zMax: -Infinity };
        acumulados.set(espaco, a);
      }
      return a;
    };

    api.StreamAllMeshesWithTypes(modelo, TIPOS_CONSIDERADOS, (malha) => {
      const espaco = espacoDoElemento(malha.expressID);
      if (espaco == null) return;
      const ac = acumulado(espaco);
      const comPlanta = ehPavimento.has(espaco); // elemento ligado direto ao prédio só entra no topo
      for (let g = 0; g < malha.geometries.size(); g++) {
        const colocada = malha.geometries.get(g);
        const geo = api.GetGeometry(modelo, colocada.geometryExpressID);
        try {
          const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
          const ind = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize());
          const m = colocada.flatTransformation;
          const n = v.length / 6;
          // Vértice → mundo do web-ifc (Y para cima) → espaço do IFC: X = x, Y = −z, Z = y.
          const xs = new Float64Array(n);
          const ys = new Float64Array(n);
          for (let k = 0; k < n; k++) {
            const px = v[k * 6];
            const py = v[k * 6 + 1];
            const pz = v[k * 6 + 2];
            const wx = m[0] * px + m[4] * py + m[8] * pz + m[12];
            const wy = m[1] * px + m[5] * py + m[9] * pz + m[13];
            const wz = m[2] * px + m[6] * py + m[10] * pz + m[14];
            xs[k] = wx;
            ys[k] = -wz;
            if (wy < ac.zMin) ac.zMin = wy;
            if (wy > ac.zMax) ac.zMax = wy;
          }
          if (comPlanta) {
            for (let t = 0; t + 2 < ind.length; t += 3) {
              const a = ind[t];
              const b = ind[t + 1];
              const c = ind[t + 2];
              ac.triangulos.push6(xs[a], ys[a], xs[b], ys[b], xs[c], ys[c]);
            }
          }
        } finally {
          geo.delete();
        }
      }
    });

    const predios: PredioIfc[] = [];
    for (const ed of edificios) {
      const linhaEd = api.GetLine(modelo, ed);
      const mEd = placementAbsoluto(refId(linhaEd?.ObjectPlacement));
      const zEdificio = mEd ? mEd[14] : 0;
      const pavimentos: PavimentoIfc[] = [];
      let topo = acumulados.get(ed)?.zMax ?? -Infinity;

      for (const pv of pavimentosIds) {
        if (subirAte(paiAgregado.get(pv) ?? -1) !== ed) continue;
        const linha = api.GetLine(modelo, pv);
        const nome = txt(linha?.Name) || txt(linha?.LongName) || `Pavimento ${pavimentos.length + 1}`;
        const ac = acumulados.get(pv);
        // Separados na origem: o estudo usa a cota da estrutura e o contorno da arquitetura (geometriaDoEstudo).
        const avisosCota: string[] = [];
        const avisosContorno: string[] = [];
        const temElementos = !!ac && ac.zMin <= ac.zMax;

        const mPav = placementAbsoluto(refId(linha?.ObjectPlacement));
        const zPlacement = mPav ? mPav[14] : null;
        const elevacao = num(linha?.Elevation);
        let cota: number;
        if (elevacao != null) {
          cota = zEdificio + elevacao * fator;
          if (zPlacement != null && Math.abs(zPlacement - cota) > LIMITE_DIVERGENCIA_COTA) {
            avisosCota.push(
              `a cota pela Elevation (${virgula(cota)} m) difere da posição do pavimento no modelo (${virgula(zPlacement)} m); usada a Elevation`,
            );
          }
        } else if (temElementos) {
          cota = ac!.zMin;
          avisosCota.push("pavimento sem Elevation: cota pelo elemento mais baixo");
        } else {
          cota = zPlacement ?? zEdificio;
          avisosCota.push("pavimento sem Elevation e sem elementos: cota pela posição do pavimento");
        }

        let contorno: PavimentoIfc["contorno"] = [];
        if (temElementos) {
          const r = contornoDaPlanta(ac!.triangulos.vista());
          contorno = r.contorno;
          avisosContorno.push(...r.avisos);
          if (contorno.length < 3) avisosContorno.push("os elementos do pavimento não têm área em planta");
          topo = Math.max(topo, ac!.zMax);
        } else {
          avisosContorno.push("pavimento sem elementos de fachada");
        }
        pavimentos.push({
          globalId: txt(linha?.GlobalId) ?? String(pv),
          nome,
          cota,
          contorno,
          zMin: temElementos ? ac!.zMin : cota,
          zMax: temElementos ? ac!.zMax : cota,
          avisosCota,
          avisosContorno,
        });
      }
      pavimentos.sort((a, b) => a.cota - b.cota);
      if (!Number.isFinite(topo)) topo = pavimentos.length ? pavimentos[pavimentos.length - 1].cota : zEdificio;
      predios.push({
        globalId: txt(linhaEd?.GlobalId) ?? String(ed),
        nome: txt(linhaEd?.Name) || txt(linhaEd?.LongName) || `Edifício ${predios.length + 1}`,
        pavimentos,
        topo,
      });
    }

    if (!predios.some((p) => p.pavimentos.length > 0)) {
      throw new ErroDeLeitura(
        "O modelo IFC não tem pavimentos (IfcBuildingStorey) ligados a um edifício (IfcBuilding). Confira a exportação.",
      );
    }
    emitir({ ok: true, geometria: { predios }, duracaoMs: Math.round(performance.now() - inicio) });
  } finally {
    api.CloseModel(modelo);
  }
  process.exit(0);
}

function iterar(v: { size(): number; get(i: number): number }): number[] {
  const out: number[] = [];
  for (let i = 0; i < v.size(); i++) out.push(v.get(i));
  return out;
}

main().catch((e) => {
  const detalhe = e instanceof Error ? e.message : String(e);
  if (e instanceof ErroDeLeitura) emitir({ ok: false, erro: e.message });
  else emitir({ ok: false, erro: MOTIVO_LEITURA_IFC, detalhe });
  process.exit(1);
});
