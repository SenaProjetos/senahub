/**
 * Árvore de seleção no jeito do Navisworks: todos os modelos carregados numa árvore só, Arquivo › Pavimento › Classe ›
 * Tipo. A marcação é guardada como CRITÉRIOS (série do arquivo + pavimento + classe + tipo), nunca como lista de elementos:
 * a regra de um teste continua valendo na revisão nova do mesmo arquivo. Puro — roda no navegador.
 * Spec: docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md §2–§3.
 */
import { rotuloConhecido } from "@/modules/coordenacao/conflitos-lista";
import { chavePavimento, SEM_PAVIMENTO } from "@/modules/coordenacao/filtros";

/** Um critério: a série é obrigatória; um campo ausente = qualquer valor naquele nível. */
export type CriterioSelecao = {
  serie: string;
  /** `chavePavimento` do nome (SEM_PAVIMENTO para "sem pavimento"). */
  pavimento?: string;
  /** Classe IFC normalizada (`classeNormalizada`). */
  classe?: string;
  /** Tipo (`tipoDoNome`). */
  tipo?: string;
};

export type ElementoDaArvore = {
  localId: number;
  /** Nome do pavimento como veio do IFC; null = sem pavimento. */
  pavimento: string | null;
  /** Classe IFC crua ("IFCWALLSTANDARDCASE"). */
  classe: string;
  /** Atributo Name do IFC (null = o modelo não informa). */
  nome: string | null;
};

export type ModeloDaArvore = {
  uploadId: string;
  serie: string;
  rotulo: string;
  elementos: readonly ElementoDaArvore[];
};

export type NivelNo = 0 | 1 | 2 | 3;

export type NoArvore = {
  id: string;
  nivel: NivelNo;
  rotulo: string;
  qtd: number;
  criterio: CriterioSelecao;
  filhos: NoArvore[];
};

const SEM_TIPO = "(sem nome)";
export const ROTULO_SEM_PAVIMENTO = "Sem pavimento";

/** IfcWall e IfcWallStandardCase são a mesma classe para quem escolhe (o Revit exporta as duas). */
export function classeNormalizada(classe: string | null | undefined): string {
  const c = (classe ?? "IFCPRODUCT").toUpperCase();
  return c.replace(/(STANDARDCASE|ELEMENTEDCASE)$/, "");
}

/** Nome das classes IFC mais comuns como o IFC as escreve (a classe vem do modelo em maiúsculas). */
const CLASSES_IFC = (
  "IfcWall IfcSlab IfcBeam IfcColumn IfcMember IfcPlate IfcRoof IfcFooting IfcPile IfcDoor IfcWindow IfcStair " +
  "IfcStairFlight IfcRamp IfcRampFlight IfcRailing IfcCovering IfcCurtainWall IfcFurnishingElement IfcFurniture " +
  "IfcBuildingElementProxy IfcBuildingElementPart IfcFlowSegment IfcPipeSegment IfcDuctSegment IfcCableSegment " +
  "IfcCableCarrierSegment IfcFlowFitting IfcPipeFitting IfcDuctFitting IfcCableFitting IfcCableCarrierFitting " +
  "IfcJunctionBox IfcFlowTerminal IfcSanitaryTerminal IfcLightFixture IfcLamp IfcOutlet IfcAirTerminal " +
  "IfcFireSuppressionTerminal IfcElectricAppliance IfcAlarm IfcSensor IfcFlowController IfcValve IfcSwitchingDevice " +
  "IfcProtectiveDevice IfcElectricDistributionBoard IfcFlowMovingDevice IfcPump IfcFan IfcFlowStorageDevice IfcTank " +
  "IfcFlowTreatmentDevice IfcEnergyConversionDevice IfcDistributionElement IfcDistributionControlElement " +
  "IfcDistributionFlowElement IfcDistributionChamberElement IfcReinforcingBar IfcReinforcingMesh IfcTendon " +
  "IfcOpeningElement IfcSpace IfcSite IfcBuilding IfcBuildingStorey IfcProduct IfcElementAssembly IfcDiscreteAccessory " +
  "IfcMechanicalFastener IfcFastener IfcTransportElement IfcChimney IfcShadingDevice IfcGeographicElement IfcVirtualElement"
).split(" ");
const CLASSE_POR_CAIXA = new Map(CLASSES_IFC.map((c) => [c.toUpperCase(), c]));

/** "IFCFLOWSEGMENT" → "IfcFlowSegment" (como o Navisworks e o Revit mostram); desconhecida → "Ifc" + o resto. */
function nomeIfc(classe: string): string {
  const conhecida = CLASSE_POR_CAIXA.get(classe.toUpperCase());
  if (conhecida) return conhecida;
  const resto = classe.replace(/^IFC/i, "").toLowerCase();
  return "Ifc" + resto.charAt(0).toUpperCase() + resto.slice(1);
}

/**
 * Rótulo da classe na árvore: o nome em português (o mesmo da tabela de conflitos) com a classe IFC ao lado, que é como
 * o pessoal do BIM procura — "Tubo/duto (IfcFlowSegment)". Classe sem nome em português fica só a do IFC.
 */
export function rotuloClasse(classe: string): string {
  const ifc = nomeIfc(classe);
  const pt = rotuloConhecido(classe);
  return pt ? `${pt} (${ifc})` : ifc;
}

/**
 * Tipo do elemento a partir do Name: o Revit grava "Família:Tipo:123456" — o id no fim muda por elemento e não é tipo.
 * Sem nome = "(sem nome)".
 */
export function tipoDoNome(nome: string | null | undefined): string {
  const limpo = (nome ?? "").trim().replace(/\s+/g, " ").replace(/:\s*\d+$/, "").trim();
  return limpo || SEM_TIPO;
}

export function idDoCriterio(c: CriterioSelecao): string {
  return [c.serie, c.pavimento ?? "*", c.classe ?? "*", c.tipo ?? "*"].join("\u0001");
}

/** O critério `pai` cobre o `filho` (mesmo ou mais geral). */
export function cobre(pai: CriterioSelecao, filho: CriterioSelecao): boolean {
  if (pai.serie !== filho.serie) return false;
  if (pai.pavimento !== undefined && pai.pavimento !== filho.pavimento) return false;
  if (pai.classe !== undefined && pai.classe !== filho.classe) return false;
  if (pai.tipo !== undefined && pai.tipo !== filho.tipo) return false;
  return true;
}

function mesmoCriterio(a: CriterioSelecao, b: CriterioSelecao): boolean {
  return idDoCriterio(a) === idDoCriterio(b);
}

function compararTexto(a: string, b: string): number {
  return a.localeCompare(b, "pt-BR", { numeric: true });
}

/** Monta a árvore: um nó por arquivo, pavimento, classe e tipo, com a contagem de elementos. */
export function montarArvore(modelos: readonly ModeloDaArvore[]): NoArvore[] {
  return modelos.map((m) => {
    const porPav = new Map<string, { nome: string; porClasse: Map<string, Map<string, number>> }>();
    for (const e of m.elementos) {
      const pav = chavePavimento(e.pavimento);
      const grupoPav = porPav.get(pav) ?? { nome: e.pavimento?.trim() || ROTULO_SEM_PAVIMENTO, porClasse: new Map() };
      porPav.set(pav, grupoPav);
      const classe = classeNormalizada(e.classe);
      const porTipo = grupoPav.porClasse.get(classe) ?? new Map<string, number>();
      grupoPav.porClasse.set(classe, porTipo);
      const tipo = tipoDoNome(e.nome);
      porTipo.set(tipo, (porTipo.get(tipo) ?? 0) + 1);
    }
    const raiz: CriterioSelecao = { serie: m.serie };
    const pavimentos = [...porPav.entries()]
      // "Sem pavimento" por último; os outros pelo nome.
      .sort(([a, x], [b, y]) => (a === SEM_PAVIMENTO ? 1 : b === SEM_PAVIMENTO ? -1 : compararTexto(x.nome, y.nome)))
      .map(([pavimento, g]): NoArvore => {
        const cPav: CriterioSelecao = { ...raiz, pavimento };
        const classes = [...g.porClasse.entries()]
          .sort(([a], [b]) => compararTexto(a, b))
          .map(([classe, porTipo]): NoArvore => {
            const cClasse: CriterioSelecao = { ...cPav, classe };
            const tipos = [...porTipo.entries()]
              .sort(([a], [b]) => compararTexto(a, b))
              .map(([tipo, qtd]): NoArvore => {
                const cTipo: CriterioSelecao = { ...cClasse, tipo };
                return { id: idDoCriterio(cTipo), nivel: 3, rotulo: tipo, qtd, criterio: cTipo, filhos: [] };
              });
            return {
              id: idDoCriterio(cClasse),
              nivel: 2,
              rotulo: rotuloClasse(classe),
              qtd: tipos.reduce((s, t) => s + t.qtd, 0),
              criterio: cClasse,
              filhos: tipos,
            };
          });
        return {
          id: idDoCriterio(cPav),
          nivel: 1,
          rotulo: g.nome,
          qtd: classes.reduce((s, c) => s + c.qtd, 0),
          criterio: cPav,
          filhos: classes,
        };
      });
    return {
      id: idDoCriterio(raiz),
      nivel: 0,
      rotulo: m.rotulo,
      qtd: pavimentos.reduce((s, p) => s + p.qtd, 0),
      criterio: raiz,
      filhos: pavimentos,
    };
  });
}

export type EstadoNo = "marcado" | "parcial" | "vazio";

/** Marcado = algum critério cobre o nó; parcial = algum critério está abaixo dele. */
export function estadoDoNo(no: NoArvore, criterios: readonly CriterioSelecao[]): EstadoNo {
  if (criterios.some((c) => cobre(c, no.criterio))) return "marcado";
  if (criterios.some((c) => cobre(no.criterio, c))) return "parcial";
  return "vazio";
}

/** Caminho da raiz até o nó (inclusive); null se o nó não está na árvore. */
function caminhoAte(arvore: readonly NoArvore[], id: string): NoArvore[] | null {
  for (const no of arvore) {
    if (no.id === id) return [no];
    const abaixo = caminhoAte(no.filhos, id);
    if (abaixo) return [no, ...abaixo];
  }
  return null;
}

/**
 * Marca ou desmarca um nó. Marcar põe o critério dele e tira os que ficam abaixo (ele já cobre). Desmarcar um nó coberto
 * por um critério mais geral troca esse critério pelos irmãos do caminho até o nó — o resto continua marcado.
 */
export function alternarNo(
  criterios: readonly CriterioSelecao[],
  arvore: readonly NoArvore[],
  id: string,
): CriterioSelecao[] {
  const caminho = caminhoAte(arvore, id);
  if (!caminho) return [...criterios];
  const no = caminho[caminho.length - 1];
  if (estadoDoNo(no, criterios) !== "marcado") {
    return [...criterios.filter((c) => !cobre(no.criterio, c)), no.criterio];
  }
  // Desmarcar: tira o que cobre o nó e o que está abaixo dele; o critério geral vira os irmãos do caminho.
  const cobridores = criterios.filter((c) => cobre(c, no.criterio));
  let resto = criterios.filter((c) => !cobre(c, no.criterio) && !cobre(no.criterio, c));
  for (const geral of cobridores) {
    const inicio = caminho.findIndex((n) => mesmoCriterio(n.criterio, geral));
    // Critério geral que não é um nó desta árvore (ex.: de pavimento que só existe noutra revisão): sai inteiro.
    if (inicio < 0) continue;
    for (let i = inicio; i < caminho.length - 1; i++) {
      const proximo = caminho[i + 1];
      for (const irmao of caminho[i].filhos) if (irmao.id !== proximo.id) resto = [...resto, irmao.criterio];
    }
  }
  return resto;
}

/** Elementos de cada modelo que entram na seleção (localIds por uploadId). */
export function resolverSelecao(
  criterios: readonly CriterioSelecao[],
  modelos: readonly ModeloDaArvore[],
): Map<string, number[]> {
  const saida = new Map<string, number[]>();
  for (const m of modelos) {
    const meus = criterios.filter((c) => c.serie === m.serie);
    if (meus.length === 0) continue;
    const ids: number[] = [];
    for (const e of m.elementos) {
      const ponto: CriterioSelecao = {
        serie: m.serie,
        pavimento: chavePavimento(e.pavimento),
        classe: classeNormalizada(e.classe),
        tipo: tipoDoNome(e.nome),
      };
      if (meus.some((c) => cobre(c, ponto))) ids.push(e.localId);
    }
    if (ids.length > 0) saida.set(m.uploadId, ids);
  }
  return saida;
}

/** Séries citadas — todas precisam estar carregadas para o teste rodar. */
export function seriesDaSelecao(...selecoes: readonly (readonly CriterioSelecao[])[]): string[] {
  return [...new Set(selecoes.flat().map((c) => c.serie))];
}

/** A chave do pavimento é em maiúsculas (junta os modelos): "TÉRREO" → "Térreo". */
export function rotuloDoPavimento(chave: string): string {
  if (chave === SEM_PAVIMENTO) return ROTULO_SEM_PAVIMENTO;
  const minusculo = chave.toLocaleLowerCase("pt-BR");
  return minusculo.charAt(0).toLocaleUpperCase("pt-BR") + minusculo.slice(1);
}

/** "ELE › Térreo › IfcFlowSegment › Eletroduto" — um critério legível. */
export function rotuloDoCriterio(c: CriterioSelecao, rotuloDaSerie: (serie: string) => string): string {
  const partes = [rotuloDaSerie(c.serie)];
  if (c.pavimento !== undefined) partes.push(rotuloDoPavimento(c.pavimento));
  if (c.classe !== undefined) partes.push(rotuloClasse(c.classe));
  if (c.tipo !== undefined) partes.push(c.tipo);
  return partes.join(" › ");
}

/** Resumo curto da seleção inteira (até dois critérios por extenso). */
export function resumoDaSelecao(criterios: readonly CriterioSelecao[], rotuloDaSerie: (serie: string) => string): string {
  if (criterios.length === 0) return "Nada escolhido";
  const rotulos = criterios.map((c) => rotuloDoCriterio(c, rotuloDaSerie));
  if (rotulos.length <= 2) return rotulos.join(" + ");
  return `${rotulos[0]} + mais ${rotulos.length - 1}`;
}

/** Ids dos nós abertos por padrão: arquivos e pavimentos com algo marcado ou parcial. */
export function abertosPelaSelecao(arvore: readonly NoArvore[], criterios: readonly CriterioSelecao[]): Set<string> {
  const abertos = new Set<string>();
  const visitar = (nos: readonly NoArvore[]) => {
    for (const no of nos) {
      if (no.filhos.length > 0 && estadoDoNo(no, criterios) === "parcial") {
        abertos.add(no.id);
        visitar(no.filhos);
      }
    }
  };
  visitar(arvore);
  return abertos;
}

/** Filtra a árvore pela busca (sem acento e sem caixa): fica o nó que casa e o caminho até ele. */
export function filtrarArvore(arvore: readonly NoArvore[], busca: string): NoArvore[] {
  const alvo = normalizar(busca);
  if (!alvo) return [...arvore];
  const filtrar = (nos: readonly NoArvore[]): NoArvore[] =>
    nos.flatMap((no) => {
      if (normalizar(no.rotulo).includes(alvo)) return [no];
      const filhos = filtrar(no.filhos);
      return filhos.length > 0 ? [{ ...no, filhos }] : [];
    });
  return filtrar(arvore);
}

function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
