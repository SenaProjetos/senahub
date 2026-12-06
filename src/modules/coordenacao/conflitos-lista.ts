/**
 * Coordenação BIM — organização PURA da lista de conflitos para a tela: rótulo da
 * categoria IFC em português, agrupamento por elemento e combinações de categorias
 * que o usuário pode ignorar. Sem three/fragments — recebe o resultado do clash já
 * com categoria e nome de cada lado.
 *
 * Motivo: no IFC real ARQ × EST a detecção devolve milhares de pares e a lista antiga
 * ("Conflito #N, penetração X") não dizia o que bate em quê. Agrupar por elemento e
 * deixar ignorar uma combinação inteira (ex.: laje do ARQ × laje do EST) é o que torna
 * o resultado revisável.
 */

/** Um lado do conflito: o item de um modelo. */
export type LadoConflito = {
  modeloId: string;
  localId: number;
  categoria: string | null;
  nome: string | null;
};

export type ConflitoListavel = {
  a: LadoConflito;
  b: LadoConflito;
  /** Menor penetração entre os 3 eixos (metros). */
  profundidade: number;
};

const ROTULOS: Record<string, string> = {
  IFCWALL: "Parede",
  IFCWALLSTANDARDCASE: "Parede",
  IFCCURTAINWALL: "Pele de vidro",
  IFCSLAB: "Laje",
  IFCROOF: "Cobertura",
  IFCBEAM: "Viga",
  IFCCOLUMN: "Pilar",
  IFCMEMBER: "Perfil",
  IFCPLATE: "Placa",
  IFCFOOTING: "Fundação",
  IFCPILE: "Estaca",
  IFCDOOR: "Porta",
  IFCWINDOW: "Janela",
  IFCSTAIR: "Escada",
  IFCSTAIRFLIGHT: "Lance de escada",
  IFCRAMP: "Rampa",
  IFCRAMPFLIGHT: "Lance de rampa",
  IFCRAILING: "Guarda-corpo",
  IFCCOVERING: "Revestimento",
  IFCFURNISHINGELEMENT: "Mobiliário",
  IFCBUILDINGELEMENTPROXY: "Elemento genérico",
  IFCFLOWSEGMENT: "Tubo/duto",
  IFCPIPESEGMENT: "Tubo",
  IFCDUCTSEGMENT: "Duto",
  IFCCABLECARRIERSEGMENT: "Eletrocalha",
  IFCFLOWFITTING: "Conexão",
  IFCPIPEFITTING: "Conexão de tubo",
  IFCDUCTFITTING: "Conexão de duto",
  IFCFLOWTERMINAL: "Terminal",
  IFCFLOWCONTROLLER: "Registro/válvula",
  IFCFLOWMOVINGDEVICE: "Bomba/ventilador",
  IFCFLOWSTORAGEDEVICE: "Reservatório",
  IFCENERGYCONVERSIONDEVICE: "Equipamento",
  IFCDISTRIBUTIONELEMENT: "Instalação",
  IFCREINFORCINGBAR: "Armadura",
  IFCSPACE: "Ambiente",
};

/** O nome em português de uma classe IFC conhecida ("IFCBEAM" → "Viga"); desconhecida → null. */
export function rotuloConhecido(categoria: string): string | null {
  return ROTULOS[categoria.toUpperCase()] ?? null;
}

/** "IFCBEAM" → "Viga"; desconhecida → a própria classe sem o prefixo "IFC". */
export function rotuloCategoria(categoria: string | null | undefined): string {
  if (!categoria) return "Elemento";
  const chave = categoria.toUpperCase();
  return ROTULOS[chave] ?? chave.replace(/^IFC/, "");
}

/**
 * Chave estável da combinação (A do modelo A, B do modelo B) pelo NOME do tipo, não pela classe: IfcWall e
 * IfcWallStandardCase são as duas "Parede" — com a classe crua a lista mostrava "Laje × Parede" duas vezes.
 */
export function chaveParCategorias(c: ConflitoListavel): string {
  return `${rotuloCategoria(c.a.categoria)}|${rotuloCategoria(c.b.categoria)}`;
}

/**
 * Combinações ignoradas guardadas antes (chave pela classe crua, "IFCSLAB|IFCWALL") viram a chave de agora
 * ("Laje|Parede"); as de agora passam como estão.
 */
export function chaveIgnoradaAtual(chave: string): string {
  const partes = chave.split("|");
  if (partes.length !== 2) return chave;
  const converter = (p: string) => (p === "?" ? rotuloCategoria(null) : /^IFC/i.test(p) ? rotuloCategoria(p) : p);
  return `${converter(partes[0])}|${converter(partes[1])}`;
}

/** O tipo de elemento ("Janela", "Porta"…) de cada lado — o que o filtro por tipo compara. */
export function tiposDoConflito(c: ConflitoListavel): [string, string] {
  return [rotuloCategoria(c.a.categoria), rotuloCategoria(c.b.categoria)];
}

export type TipoNosConflitos = { tipo: string; total: number };

/** Os tipos de elemento presentes e em quantos conflitos cada um aparece (de qualquer lado), do mais frequente. */
export function tiposNosConflitos(conflitos: readonly ConflitoListavel[]): TipoNosConflitos[] {
  const totais = new Map<string, number>();
  for (const c of conflitos) {
    for (const tipo of new Set(tiposDoConflito(c))) totais.set(tipo, (totais.get(tipo) ?? 0) + 1);
  }
  return [...totais]
    .map(([tipo, total]) => ({ tipo, total }))
    .sort((x, y) => y.total - x.total || x.tipo.localeCompare(y.tipo, "pt-BR"));
}

/** Só os conflitos que envolvem algum dos tipos escolhidos (de qualquer lado); nenhum escolhido = todos. */
export function filtrarPorTipo<T extends ConflitoListavel>(conflitos: readonly T[], tipos: ReadonlySet<string>): T[] {
  if (tipos.size === 0) return [...conflitos];
  return conflitos.filter((c) => tiposDoConflito(c).some((t) => tipos.has(t)));
}

export type ParCategorias = {
  chave: string;
  /** Uma classe de cada lado (a primeira vista) — para o rótulo; a chave junta as classes do mesmo tipo. */
  categoriaA: string | null;
  categoriaB: string | null;
  total: number;
};

/** Combinações de categorias presentes, da mais frequente para a menos. */
export function paresDeCategorias(conflitos: readonly ConflitoListavel[]): ParCategorias[] {
  const pares = new Map<string, ParCategorias>();
  for (const c of conflitos) {
    const chave = chaveParCategorias(c);
    const par = pares.get(chave);
    if (par) par.total += 1;
    else pares.set(chave, { chave, categoriaA: c.a.categoria, categoriaB: c.b.categoria, total: 1 });
  }
  return [...pares.values()].sort(
    (x, y) => y.total - x.total || x.chave.localeCompare(y.chave),
  );
}

export type GrupoConflitos<T extends ConflitoListavel> = {
  /** Elemento do modelo A que concentra os conflitos do grupo. */
  elemento: LadoConflito;
  /** Conflitos do elemento, da maior penetração para a menor. */
  conflitos: T[];
  /** Maior penetração do grupo (metros) — ordena grupos empatados. */
  maiorProfundidade: number;
};

/**
 * Tira as combinações ignoradas e agrupa por elemento do modelo A. Grupos com mais
 * conflitos primeiro (uma laje que bate em 40 vigas é UM problema de modelagem, não
 * 40); empate pela maior penetração.
 */
export function agruparConflitos<T extends ConflitoListavel>(
  conflitos: readonly T[],
  ignorados: ReadonlySet<string> = new Set(),
): GrupoConflitos<T>[] {
  const grupos = new Map<string, GrupoConflitos<T>>();
  for (const c of conflitos) {
    if (ignorados.has(chaveParCategorias(c))) continue;
    const chave = `${c.a.modeloId}:${c.a.localId}`;
    const grupo = grupos.get(chave);
    if (grupo) {
      grupo.conflitos.push(c);
      grupo.maiorProfundidade = Math.max(grupo.maiorProfundidade, c.profundidade);
    } else {
      grupos.set(chave, { elemento: c.a, conflitos: [c], maiorProfundidade: c.profundidade });
    }
  }
  const lista = [...grupos.values()];
  for (const g of lista) g.conflitos.sort((x, y) => y.profundidade - x.profundidade);
  return lista.sort(
    (x, y) => y.conflitos.length - x.conflitos.length || y.maiorProfundidade - x.maiorProfundidade,
  );
}

/** Nome para a tela: o Name do IFC quando existe, senão o rótulo da categoria + id. */
export function nomeDoLado(lado: LadoConflito): string {
  const nome = lado.nome?.trim();
  return nome ? nome : `${rotuloCategoria(lado.categoria)} #${lado.localId}`;
}

/** O que entra no relatório: os marcados na lista, o maior de cada elemento ou todos os visíveis. */
export type EscopoRelatorio = "marcados" | "um_por_elemento" | "todos";

/**
 * Os conflitos do relatório, na ordem da lista. "Um por elemento" fica com o de maior penetração de cada grupo — a
 * laje que bate em 40 vigas vira uma foto, não 40.
 */
export function conflitosDoRelatorio<T extends ConflitoListavel>(
  grupos: readonly GrupoConflitos<T>[],
  escopo: EscopoRelatorio,
  marcado: (c: T) => boolean,
): T[] {
  if (escopo === "um_por_elemento") return grupos.map((g) => g.conflitos[0]).filter((c): c is T => c !== undefined);
  const todos = grupos.flatMap((g) => g.conflitos);
  return escopo === "marcados" ? todos.filter(marcado) : todos;
}

/** A escolha que já vem marcada: os marcados, se houver; senão, um por elemento. */
export function escopoInicialDoRelatorio(qtdMarcados: number): EscopoRelatorio {
  return qtdMarcados > 0 ? "marcados" : "um_por_elemento";
}
