/**
 * Situação de cada conflito de um teste salvo, no ciclo do Navisworks (Novo, Ativo, Revisado, Aprovado, Resolvido), e a
 * regra que junta uma execução nova com o que já estava gravado. Puro: roda no servidor (ao gravar) e na tela (contagens).
 * Spec: docs/superpowers/specs/2026-12-05-conflitos-estilo-navisworks-design.md §5.
 */

export const SITUACOES = ["novo", "ativo", "revisado", "aprovado", "resolvido"] as const;
export type Situacao = (typeof SITUACOES)[number];

/** O que a pessoa pode escolher à mão (Novo e Ativo só a execução dá). */
export const SITUACOES_MANUAIS: readonly Situacao[] = ["revisado", "aprovado", "resolvido"];

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  novo: "Novo",
  ativo: "Ativo",
  revisado: "Revisado",
  aprovado: "Aprovado",
  resolvido: "Resolvido",
};

export const ROTULO_SITUACAO_PLURAL: Record<Situacao, string> = {
  novo: "Novos",
  ativo: "Ativos",
  revisado: "Revisados",
  aprovado: "Aprovados",
  resolvido: "Resolvidos",
};

/** Ainda pede ação de alguém (entra no "em aberto"). */
export function emAberto(s: Situacao): boolean {
  return s === "novo" || s === "ativo" || s === "revisado";
}

export function ehSituacao(valor: unknown): valor is Situacao {
  return typeof valor === "string" && (SITUACOES as readonly string[]).includes(valor);
}

/**
 * Chave do par: os dois GUIDs em ordem, então o (x, y) e o (y, x) são o mesmo conflito em qualquer execução — mesmo
 * que a ordem dos modelos mude entre uma e outra (seleções com os dois arquivos dos dois lados). Os lados do conflito
 * (item 1 e item 2) ficam como vieram; só a chave é ordenada.
 */
export function chaveDoPar(guidA: string, guidB: string): string {
  return guidB < guidA ? `${guidB}|${guidA}` : `${guidA}|${guidB}`;
}

export type ConflitoGravado = { chave: string; situacao: Situacao };

export type Mudanca =
  | { tipo: "criar"; chave: string }
  | { tipo: "visto"; chave: string; de: Situacao; para: Situacao }
  | { tipo: "sumiu"; chave: string; de: Situacao; para: Situacao };

/** Situação de um par que já existia e foi achado de novo. */
export function situacaoAoReaparecer(s: Situacao): Situacao {
  if (s === "novo" || s === "resolvido") return "ativo";
  return s;
}

/** Situação de um par que existia e não apareceu nesta execução. */
export function situacaoAoSumir(s: Situacao): Situacao {
  return emAberto(s) ? "resolvido" : s;
}

/**
 * Junta a execução nova (chaves achadas) com o que estava gravado: o que criar, o que foi visto de novo e o que sumiu.
 * Cada chave aparece uma vez na saída; chaves repetidas na entrada contam uma vez.
 */
export function mesclarExecucao(gravados: readonly ConflitoGravado[], achadas: readonly string[]): Mudanca[] {
  const porChave = new Map(gravados.map((g) => [g.chave, g.situacao] as const));
  const achadasUnicas = new Set(achadas);
  const mudancas: Mudanca[] = [];
  for (const chave of achadasUnicas) {
    const de = porChave.get(chave);
    if (de === undefined) mudancas.push({ tipo: "criar", chave });
    else mudancas.push({ tipo: "visto", chave, de, para: situacaoAoReaparecer(de) });
  }
  for (const [chave, de] of porChave) {
    if (achadasUnicas.has(chave)) continue;
    mudancas.push({ tipo: "sumiu", chave, de, para: situacaoAoSumir(de) });
  }
  return mudancas;
}

export type Contagem = Record<Situacao, number> & { total: number };

export function contarSituacoes(itens: readonly { situacao: Situacao }[]): Contagem {
  const c: Contagem = { novo: 0, ativo: 0, revisado: 0, aprovado: 0, resolvido: 0, total: 0 };
  for (const i of itens) {
    c[i.situacao] += 1;
    c.total += 1;
  }
  return c;
}

/** Por que a pessoa não pode pôr o conflito nesta situação à mão (null = pode). Mesma frase na tela e no servidor. */
export function motivoParaNaoMudarSituacao(de: Situacao, para: Situacao): string | null {
  if (de === para) return null;
  if (para === "novo" || para === "ativo") return "Novo e Ativo vêm só da execução do teste.";
  return null;
}
