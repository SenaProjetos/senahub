/**
 * Geometria lida dos IFCs (estrutura e arquitetura) para o estudo de vento: pareamento dos pavimentos pela cota e
 * montagem dos pavimentos do estudo. Puro: nada de Prisma, `server-only`, Next nem `node:`.
 * Comprimentos em m, no espaço do IFC (Z para cima), na origem do próprio arquivo.
 */
import { areaDoPoligono, fechoConvexo, FOLGA_DE_COTA, type PavimentoGeo, type Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";

/**
 * Faixas que o documento do estudo aceita. Fica aqui (puro) porque a proposta de faixas, que roda no navegador sem
 * Zod, nunca pode passar do que o esquema (`conteudo.ts`) salva.
 */
export const MAX_FAIXAS = 40;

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

const cotaBR = (n: number) => n.toFixed(2).replace(".", ",").replace("-", "−");

/** O fecho convexo de `fora` contém todos os pontos de `dentro`, com a folga dada (m). */
function fechoContem(fora: Ponto2[], dentro: Ponto2[], folga: number): boolean {
  const fecho = fechoConvexo(fora); // anti-horário: o lado de dentro fica à esquerda de cada lado
  if (fecho.length < 3) return false;
  return fecho.every((a, i) => {
    const b = fecho[(i + 1) % fecho.length];
    const comprimento = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return dentro.every((p) => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / comprimento >= -folga - 1e-9);
  });
}

/** Planta de dois pavimentos da mesma cota: a maior, se envolve a outra; senão o fecho convexo das duas. */
function unirContornos(a: Ponto2[], b: Ponto2[]): { contorno: Ponto2[]; como: string } {
  if (a.length < 3 || b.length < 3) return { contorno: a.length < 3 ? b : a, como: "com a planta do que tem elementos" };
  const [maior, menor] = areaDoPoligono(a) >= areaDoPoligono(b) ? [a, b] : [b, a];
  if (fechoContem(maior, menor, FOLGA_DE_COTA)) return { contorno: maior, como: "com a planta maior, que envolve a outra" };
  return { contorno: fechoConvexo([...a, ...b]), como: "com o contorno que envolve as duas plantas" };
}

/**
 * Pavimentos seguidos da lista no mesmo nível (até 0,05 m do primeiro do grupo) viram um só: o motor pede cotas
 * crescentes, e o projetista costuma criar dois níveis na mesma laje (cobertura e fundo da piscina). Fica a cota mais
 * baixa; cada junção vira aviso.
 */
function juntarMesmaCota(pavimentos: PavimentoGeo[], avisos: string[]): PavimentoGeo[] {
  const saida: PavimentoGeo[] = [];
  for (const p of pavimentos) {
    const anterior = saida[saida.length - 1];
    const diferenca = anterior ? p.cota - anterior.cota : Infinity;
    if (!anterior || diferenca < 0 || diferenca > FOLGA_DE_COTA + 1e-9) {
      saida.push(p);
      continue;
    }
    const { contorno, como } = unirContornos(anterior.contorno, p.contorno);
    avisos.push(`Pavimentos "${anterior.nome}" e "${p.nome}" na mesma cota (${cotaBR(anterior.cota)} m): viraram um só, ${como}.`);
    saida[saida.length - 1] = { nome: `${anterior.nome} / ${p.nome}`, cota: anterior.cota, contorno };
  }
  return saida;
}

/**
 * Pavimentos do estudo: cota da estrutura (laje) e contorno da arquitetura do pavimento pareado (a fachada é dela).
 * Sem par, sem arquitetura ou com o pavimento da arquitetura vazio: contorno da estrutura e aviso, porque platibanda e
 * reservatório costumam estar só na arquitetura. Com origens diferentes a arquitetura é ignorada inteira (inclusive
 * no topo) e o motivo vai para os avisos. Topo = o maior `zMax` dos modelos usados. Pavimentos da mesma cota viram um
 * (`juntarMesmaCota`), então a lista pode ser menor que a do modelo estrutural.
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

  const lidos = est.pavimentos.map((lido, e): PavimentoGeo => {
    // Nível sem nome no IFC: a conta e a memória precisam de um.
    const pe = lido.nome.trim() === "" ? { ...lido, nome: `Nível ${cotaBR(lido.cota)}` } : lido;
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

  const pavimentos = juntarMesmaCota(lidos, avisos);
  for (const p of pavimentos) {
    if (p.contorno.length < 3) avisos.push(`${p.nome}: sem planta nos modelos; na proposta usa a largura da faixa vizinha.`);
  }

  const topo = arqUsada ? Math.max(est.topo, arqUsada.topo) : est.topo;
  return { pavimentos, topo, avisos };
}
