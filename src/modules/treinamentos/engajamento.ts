/**
 * Engajamento dos treinamentos (E2): quem pode ver o engajamento de quem e as contas do relatório. Puro.
 * O alcance é aplicado pelo servidor no `where` (queries.ts); aqui só a regra.
 */

/** Admin e RH veem todos; líder só os liderados ativos; o resto não vê (D4). */
export type Alcance = { tipo: "todos" } | { tipo: "equipe"; userIds: string[] };

export function alcanceDoEngajamento(i: { podeGerir: boolean; gereRh: boolean; lideradosAtivos: string[] }): Alcance | null {
  if (i.podeGerir || i.gereRh) return { tipo: "todos" };
  if (i.lideradosAtivos.length > 0) return { tipo: "equipe", userIds: i.lideradosAtivos };
  return null;
}

/** Período do relatório pela última vez assistida (D6). */
export type Periodo = "tudo" | "30" | "90";

export function periodoDe(texto: string | undefined): Periodo {
  return texto === "30" || texto === "90" ? texto : "tudo";
}

export function desdeDoPeriodo(p: Periodo, agora: Date): Date | null {
  if (p === "tudo") return null;
  return new Date(agora.getTime() - Number(p) * 24 * 60 * 60 * 1000);
}

export type Pessoa = { userId: string; nome: string };
export type LinhaVisualizacao = Pessoa & { percentual: number; concluido: boolean; ultimaVezEm: Date };
/** `percentual` nulo = nunca abriu. */
export type PessoaNoVideo = Pessoa & { percentual: number | null; concluido: boolean; ultimaVezEm: Date | null };
export type ResumoVideo = { abriram: number; concluiram: number; mediaVista: number | null; pessoas: PessoaNoVideo[]; naoAssistiram: number };

const porNome = (a: Pessoa, b: Pessoa) => a.nome.localeCompare(b.nome, "pt-BR");

/**
 * `linhas`: já filtradas pelo alcance e pelo período, só de quem abriu. `publico`: quem deveria ver (D5). Quem saiu da
 * empresa conta no vídeo, mas não entra em "não assistiram".
 */
export function resumoDoVideo(linhas: LinhaVisualizacao[], publico: Pessoa[], listarNuncaAbriu: boolean): ResumoVideo {
  const abriram = linhas.length;
  const viram = new Set(linhas.map((l) => l.userId));
  const nunca = publico.filter((p) => !viram.has(p.userId)).sort(porNome);
  const ordenadas = [...linhas].sort((a, b) => b.percentual - a.percentual || porNome(a, b));
  return {
    abriram,
    concluiram: linhas.filter((l) => l.concluido).length,
    mediaVista: abriram > 0 ? Math.round(linhas.reduce((s, l) => s + l.percentual, 0) / abriram) : null,
    naoAssistiram: nunca.length,
    pessoas: [
      ...ordenadas,
      ...(listarNuncaAbriu ? nunca.map((p) => ({ ...p, percentual: null, concluido: false, ultimaVezEm: null })) : []),
    ],
  };
}

export type LinhaPessoa = Pessoa & { abertos: number; concluidos: number; ultimaVezEm: Date | null };

/** Uma linha por pessoa do público, inclusive quem não abriu nada; por nome. */
export function resumoPorPessoa(linhas: { userId: string; concluido: boolean; ultimaVezEm: Date }[], publico: Pessoa[]): LinhaPessoa[] {
  return [...publico].sort(porNome).map((p) => {
    const dela = linhas.filter((l) => l.userId === p.userId);
    const ultima = dela.reduce<Date | null>((m, l) => (m && m > l.ultimaVezEm ? m : l.ultimaVezEm), null);
    return { ...p, abertos: dela.length, concluidos: dela.filter((l) => l.concluido).length, ultimaVezEm: ultima };
  });
}
