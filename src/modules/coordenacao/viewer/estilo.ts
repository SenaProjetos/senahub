/**
 * Estilo de apresentação do visualizador 3D: "Cores do projeto" (a cor do IFC, para ler disciplinas) ou "Apresentação"
 * (a cor do IFC com uma textura leve pela família do elemento — reboco, piso, concreto, madeira, metal, telhado,
 * terreno). Puro: as famílias, a classe IFC de cada uma e a escolha da família de cada cor. O desenho é do shader
 * (`textura-procedural.ts`).
 */

export type EstiloViewer = "projeto" | "apresentacao";

export const ESTILOS_VIEWER: readonly { id: EstiloViewer; rotulo: string; descricao: string }[] = [
  { id: "projeto", rotulo: "Cores do projeto", descricao: "A cor de cada elemento no IFC, para ler as disciplinas." },
  { id: "apresentacao", rotulo: "Apresentação", descricao: "Reboco, piso, concreto, madeira e metal com textura leve." },
];

export function ehEstiloViewer(valor: unknown): valor is EstiloViewer {
  return valor === "projeto" || valor === "apresentacao";
}

/** Onde o visualizador está: a Compatibilização abre nas cores do projeto, o portal do cliente na apresentação. */
export type ContextoViewer = "coordenacao" | "portal";

export function estiloInicial(salvo: unknown, contexto: ContextoViewer): EstiloViewer {
  if (ehEstiloViewer(salvo)) return salvo;
  return contexto === "portal" ? "apresentacao" : "projeto";
}

/** A escolha é por navegador E por tela: quem coordena e vê o portal tem uma em cada. */
export function chaveDoEstilo(contexto: ContextoViewer): string {
  return `senahub:viewer3d:estilo:${contexto}`;
}

/** Família de textura. O número é o que o shader recebe (0 = sem textura). */
export const FAMILIAS = {
  nenhuma: 0,
  reboco: 1,
  piso: 2,
  concreto: 3,
  madeira: 4,
  metal: 5,
  terreno: 6,
  telhado: 7,
} as const;

export type Familia = keyof typeof FAMILIAS;

/** Classes IFC de cada família (como o fragments as nomeia: caixa alta, sem espaço). A primeira que casa vence. */
export const CLASSES_POR_FAMILIA: readonly { familia: Exclude<Familia, "nenhuma">; classes: RegExp }[] = [
  { familia: "terreno", classes: /^IFC(SITE|GEOGRAPHICELEMENT)$/ },
  { familia: "telhado", classes: /^IFCROOF$/ },
  { familia: "reboco", classes: /^IFCWALL(STANDARDCASE|ELEMENTEDCASE)?$/ },
  { familia: "piso", classes: /^IFC(SLAB|COVERING)$/ },
  { familia: "concreto", classes: /^IFC(COLUMN|BEAM|FOOTING|PILE|STAIR|STAIRFLIGHT|RAMP|RAMPFLIGHT)$/ },
  { familia: "madeira", classes: /^IFCDOOR$/ },
  // Janela fica sem textura: o caixilho pode ser de madeira, alumínio ou PVC, e o vidro já tem regra própria.
  { familia: "metal", classes: /^IFC(RAILING|PLATE|MEMBER)$/ },
];

/** Largura do mapa de famílias (texels por linha); a altura cresce com a quantidade de itens do modelo. */
export const LARGURA_MAPA_FAMILIAS = 2048;

export type MapaDeFamilias = { dados: Uint8Array; largura: number; altura: number };

/** Família (número de `FAMILIAS`) de cada id local, pela classe IFC. Classe fora da lista não entra. */
export function familiasPorLocalId(porClasse: Readonly<Record<string, readonly number[]>>): Map<number, number> {
  const familias = new Map<number, number>();
  for (const [classe, ids] of Object.entries(porClasse)) {
    const familia = CLASSES_POR_FAMILIA.find((c) => c.classes.test(classe))?.familia;
    if (!familia) continue;
    for (const id of ids) familias.set(id, FAMILIAS[familia]);
  }
  return familias;
}

/**
 * O mapa que o shader lê: 1 byte por item, na posição do id INTERNO do item (o que o fragments grava em cada vértice).
 * `localIdDoItem[i]` = id local do item interno i (`getLocalIdsFromItemIds`). Null quando nenhum item tem família.
 */
export function mapaDeFamilias(
  localIdDoItem: readonly (number | null | undefined)[],
  familias: ReadonlyMap<number, number>,
): MapaDeFamilias | null {
  if (familias.size === 0 || localIdDoItem.length === 0) return null;
  const largura = LARGURA_MAPA_FAMILIAS;
  const altura = Math.ceil(localIdDoItem.length / largura);
  const dados = new Uint8Array(largura * altura);
  let algum = false;
  localIdDoItem.forEach((localId, item) => {
    const familia = localId == null ? undefined : familias.get(localId);
    if (familia) {
      dados[item] = familia;
      algum = true;
    }
  });
  return algum ? { dados, largura, altura } : null;
}
