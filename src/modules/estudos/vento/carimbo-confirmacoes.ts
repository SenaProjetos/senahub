/**
 * Quem confirmou e quando, pelo SERVIDOR (regra pura, sem I/O). A tela manda `por`/`em` em cada confirmação do estudo de
 * vento, mas a memória imprime esse nome como a aprovação do RT: ao gravar, toda confirmação nova ou com outro conteúdo
 * (assinatura, justificativa — tudo menos `por`/`em`) leva o nome de quem grava e a hora do servidor; a que não mudou fica
 * EXATAMENTE como estava gravada (inclusive a de outra pessoa). Item que saiu do documento sai também.
 */

type Confirmacao = { assinatura: string; por: string; em: string; justificativa?: string };
type Confirmacoes = Partial<Record<string, Confirmacao>>;

/** Lê as confirmações de um documento gravado (JSON do banco, sem garantia de forma): o que não tem forma vira nada. */
export function confirmacoesGravadas(conteudo: unknown): Confirmacoes {
  if (typeof conteudo !== "object" || conteudo === null) return {};
  const c = (conteudo as Record<string, unknown>).confirmacoes;
  if (typeof c !== "object" || c === null || Array.isArray(c)) return {};
  const saida: Confirmacoes = {};
  for (const [item, v] of Object.entries(c as Record<string, unknown>)) {
    if (typeof v !== "object" || v === null) continue;
    const o = v as Record<string, unknown>;
    if (typeof o.assinatura !== "string" || typeof o.por !== "string" || typeof o.em !== "string") continue;
    saida[item] = {
      assinatura: o.assinatura,
      por: o.por,
      em: o.em,
      ...(typeof o.justificativa === "string" ? { justificativa: o.justificativa } : {}),
    };
  }
  return saida;
}

const mesmoConteudo = (a: Confirmacao, b: Confirmacao) => a.assinatura === b.assinatura && (a.justificativa ?? "") === (b.justificativa ?? "");

/** As confirmações a gravar: as que não mudaram como estavam; as novas ou mudadas com `por` e `em` do servidor. */
export function carimbarConfirmacoes<C extends Confirmacoes>(gravadas: Confirmacoes, novas: C, por: string, em: string): C {
  const saida: Confirmacoes = {};
  for (const [item, nova] of Object.entries(novas)) {
    if (!nova) continue;
    const antes = gravadas[item];
    saida[item] = antes && mesmoConteudo(antes, nova) ? antes : { ...nova, por: por.slice(0, 200), em };
  }
  return saida as C;
}
