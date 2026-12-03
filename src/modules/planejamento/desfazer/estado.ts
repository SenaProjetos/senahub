/**
 * Estado do PLANO da EAP de um projeto e o que é preciso para restaurá-lo — PURO, sem I/O.
 *
 * O desfazer guarda uma FOTO do plano inteiro (linhas, vínculos, pessoas e os ganchos que um `delete` em cascade
 * solta) antes de cada mudança, e uma IMPRESSÃO DIGITAL do plano depois dela. Desfazer só vale se o plano de hoje
 * ainda tem aquela impressão (senão outra pessoa mexeu depois); o diff entre hoje e a foto diz o que recriar, apagar
 * e atualizar. Foto do plano inteiro, e não só das linhas tocadas: cascade, reordenação e herança de responsável
 * tornam o conjunto "afetado" difícil de prever, e ler errado esse conjunto desfaria pela metade.
 *
 * Só os campos do PLANO entram na impressão e na atualização. % concluído, status, datas reais, bloqueio, datas
 * previstas e código da EAP são acompanhamento ou derivados do motor: mexer neles não invalida o desfazer, e
 * desfazer não os reverte (a linha RECRIADA leva a foto inteira).
 */

/**
 * Os campos do PLANO de uma linha. `pausas` TEM de ser o ÚLTIMO: `impressaoDoPlano` corta o último valor quando é nulo,
 * para a impressão das linhas sem pausa (e dos passos gravados antes do campo) não mudar. Campo novo entra ANTES dele
 * (e muda a impressão de todos os passos guardados — trate como migração). Teste em `estado.test.ts`.
 */
export const CAMPOS_DO_PLANO = [
  "parentId",
  "ordem",
  "nome",
  "disciplinaId",
  "etapaId",
  "tipoEap",
  "duracaoDias",
  "tipoAtividadeId",
  "sistemaId",
  "localizacaoId",
  "origemId",
  "prioridade",
  "restricaoTipo",
  "restricaoData",
  "pausas",
] as const;

/**
 * Campos do plano que são JSON: comparados pelo conteúdo (a foto e o banco trazem objetos diferentes para a mesma lista)
 * e gravados de volta como JSON (o `null` precisa de `Prisma.DbNull` na restauração). `trechosPrevistos` NÃO está em
 * `CAMPOS_DO_PLANO`: é saída do motor, como as datas previstas.
 */
export const CAMPOS_JSON_DO_PLANO: readonly string[] = ["pausas"];

/** Linha inteira, já em formato JSON (datas ISO, decimais em texto). */
export type LinhaFoto = { id: string } & Record<string, unknown>;
export type DependenciaFoto = { id: string; tarefaId: string; predecessoraId: string; tipo: string; lagDias: string };
export type AtribuicaoFoto = {
  id: string;
  tarefaId: string;
  userId: string | null;
  papel: string;
  horasPrevistas: string;
  principal: boolean;
  /** Pool de recursos (26/11/2026). Ausente nas fotos de antes: a restauração não mexe na marca. */
  horasAutomaticas?: boolean;
  /** Pool de recursos, parte 6: o parceiro da etapa de terceiro. Ausente nas fotos de antes = sem parceiro. */
  parceiroId?: string | null;
};

/** `EapProgressoRegistro`: o histórico de % que o Valor Agregado de uma Data de Status passada lê (cascade com a linha). */
export type ProgressoFoto = {
  id: string;
  tarefaId: string;
  progresso: number;
  anterior: number;
  em: string;
  dataStatusVigente: string | null;
  origem: string;
  autorId: string | null;
};

export type EstadoPlano = {
  /** `YYYY-MM-DD`. */
  inicioProjeto: string | null;
  linhas: LinhaFoto[];
  dependencias: DependenciaFoto[];
  atribuicoes: AtribuicaoFoto[];
  /** `ContratoParcelaEntrega` cujo marco é uma das linhas: apagar a linha solta o `marcoId` (SetNull). */
  parcelas: { id: string; marcoId: string | null }[];
  /** `EapBaselineLinha` que aponta para uma das linhas: apagar a linha solta o `tarefaId` (SetNull). */
  baselineLinhas: { id: string; tarefaId: string | null }[];
  /**
   * `DiarioEntrada` registrada da anotação de uma das linhas ("Registrar no diário"): apagar a linha solta o `eapTarefaId`
   * (SetNull). Ausente nas fotos gravadas antes da anotação.
   */
  diarioEntradas?: { id: string; eapTarefaId: string | null }[];
  /** Ausente nas fotos gravadas antes de o histórico entrar na foto. */
  progressos?: ProgressoFoto[];
};

const CAMPOS_NUMERICOS = new Set<string>(["duracaoDias"]);

/** Valor comparável: decimal em texto ("2" × "2.00") vira número; ausente vira `null`. */
function norm(campo: string, v: unknown): unknown {
  if (v === undefined) return null;
  if (CAMPOS_NUMERICOS.has(campo) && v !== null) return Number(v);
  // Lista vazia = sem pausa: a mesma coisa que `null` para o plano.
  if (CAMPOS_JSON_DO_PLANO.includes(campo)) return Array.isArray(v) && v.length === 0 ? null : v === null ? null : JSON.stringify(v);
  return v;
}
const num = (v: string) => Number(v);

const porId = <T extends { id: string }>(xs: readonly T[]) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export function impressaoDoPlano(e: EstadoPlano): string {
  return JSON.stringify({
    inicio: e.inicioProjeto,
    // `pausas` só entra quando há uma (por último): a impressão das linhas sem pausa — e dos passos de antes do campo — não muda.
    linhas: porId(e.linhas).map((l) => {
      const valores = CAMPOS_DO_PLANO.map((c) => norm(c, l[c]));
      return [l.id, ...(valores[valores.length - 1] === null ? valores.slice(0, -1) : valores)];
    }),
    deps: porId(e.dependencias).map((d) => [d.id, d.tarefaId, d.predecessoraId, d.tipo, num(d.lagDias)]),
    // A marca de horas automáticas só entra quando ligada: a impressão das fotos de antes dela (todas desligadas) não muda.
    // O parceiro idem: só entra quando há um, e as fotos de antes dele seguem com a mesma impressão.
    atribs: porId(e.atribuicoes).map((a) => [
      a.id,
      a.tarefaId,
      a.userId,
      a.papel,
      num(a.horasPrevistas),
      a.principal,
      ...(a.horasAutomaticas ? [true] : []),
      ...(a.parceiroId ? [`parceiro:${a.parceiroId}`] : []),
    ]),
  });
}

export type PlanoRestauracao = {
  inicioProjeto: { de: string | null; para: string | null } | null;
  apagarLinhas: string[];
  /** Pais antes dos filhos. */
  criarLinhas: LinhaFoto[];
  atualizarLinhas: { id: string; campos: Record<string, unknown> }[];
  apagarDependencias: string[];
  criarDependencias: DependenciaFoto[];
  atualizarDependencias: { id: string; tipo: string; lagDias: string }[];
  apagarAtribuicoes: string[];
  criarAtribuicoes: AtribuicaoFoto[];
  atualizarAtribuicoes: { id: string; campos: Partial<AtribuicaoFoto> }[];
  religarParcelas: { id: string; marcoId: string }[];
  religarBaselineLinhas: { id: string; tarefaId: string }[];
  religarDiario: { id: string; eapTarefaId: string }[];
  /** Histórico de % das linhas que serão RECRIADAS (o das que continuam não se mexe). */
  criarProgressos: ProgressoFoto[];
};

export function semMudanca(p: PlanoRestauracao): boolean {
  return (
    p.inicioProjeto === null &&
    [
      p.apagarLinhas,
      p.criarLinhas,
      p.atualizarLinhas,
      p.apagarDependencias,
      p.criarDependencias,
      p.atualizarDependencias,
      p.apagarAtribuicoes,
      p.criarAtribuicoes,
      p.atualizarAtribuicoes,
      p.religarParcelas,
      p.religarBaselineLinhas,
      p.religarDiario,
      p.criarProgressos,
    ].every((l) => l.length === 0)
  );
}

/** Profundidade de uma linha na árvore da foto (raiz = 0); ciclo ou pai ausente para de subir. */
function profundidade(id: string, mapa: ReadonlyMap<string, LinhaFoto>): number {
  let n = 0;
  const vistos = new Set<string>([id]);
  for (let pai = mapa.get(id)?.parentId as string | null | undefined; pai && mapa.has(pai) && !vistos.has(pai); pai = mapa.get(pai)!.parentId as string | null) {
    vistos.add(pai);
    n++;
  }
  return n;
}

/** O que fazer para o plano de HOJE (`atual`) voltar a ser o da foto (`antes`). */
export function planoDeRestauracao(atual: EstadoPlano, antes: EstadoPlano): PlanoRestauracao {
  const atualLinhas = new Map(atual.linhas.map((l) => [l.id, l]));
  const antesLinhas = new Map(antes.linhas.map((l) => [l.id, l]));

  // Linhas: só no atual → apagar (a filha de uma linha apagada cai por cascade); só na foto → criar, pais antes.
  const sobrando = new Set(atual.linhas.filter((l) => !antesLinhas.has(l.id)).map((l) => l.id));
  // A árvore DEPOIS das atualizações: quem continua volta ao pai da foto (as atualizações rodam antes do delete), então
  // só cai por cascade o que ainda estiver sob uma linha que sai.
  const paiDepois = (id: string): string | null => {
    const naFoto = antesLinhas.get(id);
    return ((naFoto ? naFoto.parentId : atualLinhas.get(id)?.parentId) as string | null | undefined) ?? null;
  };
  const cascade = (id: string): boolean => {
    const vistos = new Set<string>([id]);
    for (let pai = paiDepois(id); pai && !vistos.has(pai); pai = paiDepois(pai)) {
      if (sobrando.has(pai)) return true;
      vistos.add(pai);
    }
    return false;
  };
  const apagarLinhas = [...sobrando].filter((id) => !cascade(id));
  const apagadas = sobrando; // toda linha que some, direta ou por cascade
  const criarLinhas = antes.linhas
    .filter((l) => !atualLinhas.has(l.id))
    .map((l) => ({ l, d: profundidade(l.id, antesLinhas) }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.l);

  const atualizarLinhas: PlanoRestauracao["atualizarLinhas"] = [];
  for (const l of antes.linhas) {
    const hoje = atualLinhas.get(l.id);
    if (!hoje) continue;
    const campos: Record<string, unknown> = {};
    for (const c of CAMPOS_DO_PLANO) if (norm(c, hoje[c]) !== norm(c, l[c])) campos[c] = l[c] ?? null;
    if (Object.keys(campos).length > 0) atualizarLinhas.push({ id: l.id, campos });
  }

  // Vínculos.
  const atualDeps = new Map(atual.dependencias.map((d) => [d.id, d]));
  const antesDeps = new Map(antes.dependencias.map((d) => [d.id, d]));
  const apagarDependencias = atual.dependencias
    .filter((d) => !antesDeps.has(d.id) && !apagadas.has(d.tarefaId) && !apagadas.has(d.predecessoraId))
    .map((d) => d.id);
  const criarDependencias = antes.dependencias.filter((d) => !atualDeps.has(d.id));
  const atualizarDependencias = antes.dependencias
    .filter((d) => {
      const h = atualDeps.get(d.id);
      return !!h && (h.tipo !== d.tipo || num(h.lagDias) !== num(d.lagDias));
    })
    .map((d) => ({ id: d.id, tipo: d.tipo, lagDias: d.lagDias }));

  // Pessoas.
  const atualAtrs = new Map(atual.atribuicoes.map((a) => [a.id, a]));
  const antesAtrs = new Map(antes.atribuicoes.map((a) => [a.id, a]));
  const apagarAtribuicoes = atual.atribuicoes.filter((a) => !antesAtrs.has(a.id) && !apagadas.has(a.tarefaId)).map((a) => a.id);
  const criarAtribuicoes = antes.atribuicoes.filter((a) => !atualAtrs.has(a.id));
  const atualizarAtribuicoes: PlanoRestauracao["atualizarAtribuicoes"] = [];
  for (const a of antes.atribuicoes) {
    const h = atualAtrs.get(a.id);
    if (!h) continue;
    const campos: Partial<AtribuicaoFoto> = {};
    if (h.tarefaId !== a.tarefaId) campos.tarefaId = a.tarefaId;
    if (h.userId !== a.userId) campos.userId = a.userId;
    if (h.papel !== a.papel) campos.papel = a.papel;
    if (num(h.horasPrevistas) !== num(a.horasPrevistas)) campos.horasPrevistas = a.horasPrevistas;
    if (h.principal !== a.principal) campos.principal = a.principal;
    // Foto de antes do campo (26/11/2026): naquela época nenhuma atribuição era automática.
    if ((h.horasAutomaticas ?? false) !== (a.horasAutomaticas ?? false)) campos.horasAutomaticas = a.horasAutomaticas ?? false;
    if ((h.parceiroId ?? null) !== (a.parceiroId ?? null)) campos.parceiroId = a.parceiroId ?? null;
    if (Object.keys(campos).length > 0) atualizarAtribuicoes.push({ id: a.id, campos });
  }

  // Ganchos soltos pelo SetNull. A foto de HOJE só lista o que aponta para uma linha que existe, então o gancho solto
  // nem aparece nela (ausente = solto). O que hoje aponta para outra linha existente é de quem mexeu: fica.
  const ligadasHoje = new Set(atual.parcelas.filter((p) => p.marcoId !== null).map((p) => p.id));
  const religarParcelas = antes.parcelas.flatMap((p) => (p.marcoId && !ligadasHoje.has(p.id) ? [{ id: p.id, marcoId: p.marcoId }] : []));
  const baseLigadasHoje = new Set(atual.baselineLinhas.filter((b) => b.tarefaId !== null).map((b) => b.id));
  const religarBaselineLinhas = antes.baselineLinhas.flatMap((b) => (b.tarefaId && !baseLigadasHoje.has(b.id) ? [{ id: b.id, tarefaId: b.tarefaId }] : []));
  const diarioLigadoHoje = new Set((atual.diarioEntradas ?? []).filter((d) => d.eapTarefaId !== null).map((d) => d.id));
  const religarDiario = (antes.diarioEntradas ?? []).flatMap((d) => (d.eapTarefaId && !diarioLigadoHoje.has(d.id) ? [{ id: d.id, eapTarefaId: d.eapTarefaId }] : []));

  const recriadas = new Set(criarLinhas.map((l) => l.id));
  const jaExistem = new Set((atual.progressos ?? []).map((r) => r.id));
  const criarProgressos = (antes.progressos ?? []).filter((r) => recriadas.has(r.tarefaId) && !jaExistem.has(r.id));

  return {
    inicioProjeto: atual.inicioProjeto !== antes.inicioProjeto ? { de: atual.inicioProjeto, para: antes.inicioProjeto } : null,
    apagarLinhas,
    criarLinhas,
    atualizarLinhas,
    apagarDependencias,
    criarDependencias,
    atualizarDependencias,
    apagarAtribuicoes,
    criarAtribuicoes,
    atualizarAtribuicoes,
    religarParcelas,
    religarBaselineLinhas,
    religarDiario,
    criarProgressos,
  };
}
