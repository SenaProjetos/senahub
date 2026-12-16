/**
 * Geometria lida dos IFCs (estrutura e arquitetura) para o estudo de vento: pareamento dos pavimentos pela cota e
 * montagem dos pavimentos do estudo. Puro: nada de Prisma, `server-only`, Next nem `node:`.
 * Comprimentos em m, no espaço do IFC (Z para cima), na origem do próprio arquivo.
 */
import type { PavimentoGeo, Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";

export type PavimentoIfc = {
  globalId: string;
  nome: string;
  /** Cota da base do pavimento (m). */
  cota: number;
  /** Borda externa da planta (polígono simples, anti-horário); vazio se o pavimento não tem elementos. */
  contorno: Ponto2[];
  zMin: number;
  zMax: number;
  /** Avisos sobre a COTA (sem Elevation, Elevation diferente da posição no modelo…). */
  avisosCota: string[];
  /** Avisos sobre o CONTORNO (grade aumentada, fecho convexo, partes separadas, sem elementos…). */
  avisosContorno: string[];
};

export type PredioIfc = { globalId: string; nome: string; pavimentos: PavimentoIfc[]; topo: number };

export type GeometriaIfc = { uploadId: string; predios: PredioIfc[] };

/** Uma linha por pavimento estrutural, na ordem recebida; índices nos arrays passados a `parearPorCota`. */
export type Pareamento = { estrutural: number; arquitetura: number | null; diferenca: number | null }[];

export const MOTIVO_ORIGENS_DIFERENTES =
  "As cotas dos pavimentos da arquitetura e da estrutura não batem. Os modelos parecem estar em origens diferentes: alinhe-os na Coordenação (realinhamento) e leia de novo.";

/** Frase genérica de falha da leitura (o detalhe técnico fica no log do servidor). */
export const MOTIVO_LEITURA_IFC = "Não foi possível ler o modelo IFC.";

const FALTA_PLATIBANDA = "platibanda e reservatório podem faltar";

/**
 * Pareia cada pavimento estrutural com o da arquitetura de cota mais próxima, até `tolerancia` (m). Cada pavimento
 * da arquitetura serve a um só: os pares mais próximos são escolhidos primeiro. `diferenca` = cota da arquitetura −
 * cota da estrutura.
 */
export function parearPorCota(est: PavimentoIfc[], arq: PavimentoIfc[], tolerancia = 0.2): Pareamento {
  const candidatos: { e: number; a: number; d: number }[] = [];
  est.forEach((pe, e) =>
    arq.forEach((pa, a) => {
      const d = pa.cota - pe.cota;
      if (Math.abs(d) <= tolerancia + 1e-9) candidatos.push({ e, a, d });
    }),
  );
  candidatos.sort((x, y) => Math.abs(x.d) - Math.abs(y.d) || x.e - y.e || x.a - y.a);

  const resultado: Pareamento = est.map((_, e) => ({ estrutural: e, arquitetura: null, diferenca: null }));
  const arqUsada = new Set<number>();
  for (const c of candidatos) {
    if (resultado[c.e].arquitetura !== null || arqUsada.has(c.a)) continue;
    resultado[c.e] = { estrutural: c.e, arquitetura: c.a, diferenca: c.d };
    arqUsada.add(c.a);
  }
  return resultado;
}

/** Menos da metade dos pavimentos estruturais achou par: os dois modelos não estão na mesma origem. */
export function origensDiferentes(p: Pareamento): boolean {
  const pares = p.filter((x) => x.arquitetura !== null).length;
  return pares < p.length / 2;
}

/**
 * Pavimentos do estudo: cota da estrutura (laje) e contorno da arquitetura do pavimento pareado (a fachada é dela).
 * Sem par, sem arquitetura ou com o pavimento da arquitetura vazio: contorno da estrutura e aviso, porque platibanda e
 * reservatório costumam estar só na arquitetura. Com origens diferentes a arquitetura é ignorada inteira (inclusive
 * no topo) e o motivo vai para os avisos. Topo = o maior `zMax` dos modelos usados.
 */
export function geometriaDoEstudo(
  est: PredioIfc,
  arq: PredioIfc | null,
  pareamento: Pareamento,
): { pavimentos: PavimentoGeo[]; topo: number; avisos: string[] } {
  const avisos: string[] = [];
  let arqUsada = arq;
  if (!arq) {
    avisos.push(`Sem modelo de arquitetura: usados os contornos da estrutura (${FALTA_PLATIBANDA}).`);
  } else if (origensDiferentes(pareamento)) {
    avisos.push(MOTIVO_ORIGENS_DIFERENTES);
    avisos.push(`Arquitetura ignorada: usados os contornos da estrutura (${FALTA_PLATIBANDA}).`);
    arqUsada = null;
  }

  const pavimentos = est.pavimentos.map((pe, e): PavimentoGeo => {
    // A cota é sempre da estrutura: os avisos de cota dela valem com qualquer contorno; os da arquitetura nunca.
    for (const a of pe.avisosCota) avisos.push(`${pe.nome} (estrutura): ${a}`);
    const doEstrutural = () => {
      for (const a of pe.avisosContorno) avisos.push(`${pe.nome} (estrutura): ${a}`);
      return { nome: pe.nome, cota: pe.cota, contorno: pe.contorno };
    };
    if (!arqUsada) return doEstrutural();

    const j = pareamento.find((x) => x.estrutural === e)?.arquitetura ?? null;
    const pa = j === null ? undefined : arqUsada.pavimentos[j];
    if (!pa) {
      avisos.push(
        `${pe.nome}: sem pavimento correspondente na arquitetura; usado o contorno da estrutura (${FALTA_PLATIBANDA}).`,
      );
      return doEstrutural();
    }
    if (pa.contorno.length < 3) {
      avisos.push(
        `${pe.nome}: o pavimento da arquitetura não tem elementos; usado o contorno da estrutura (${FALTA_PLATIBANDA}).`,
      );
      return doEstrutural();
    }
    for (const a of pa.avisosContorno) avisos.push(`${pe.nome} (arquitetura): ${a}`);
    return { nome: pe.nome, cota: pe.cota, contorno: pa.contorno };
  });

  const topo = arqUsada ? Math.max(est.topo, arqUsada.topo) : est.topo;
  return { pavimentos, topo, avisos };
}
