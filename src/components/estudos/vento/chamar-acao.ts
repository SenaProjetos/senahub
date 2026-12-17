import type { ActionResult } from "@/lib/with-action";

/**
 * Chama uma Server Action demorada sem deixar a falha de transporte (rede caiu, tempo esgotado no proxy, corpo grande
 * demais, servidor reiniciado) subir para a tela de erro: o documento ainda não salvo está só na memória da página e se
 * perderia. A falha vira `{ ok: false }` com a `frase` de quem chamou, que diz o que a pessoa faz agora.
 */
export async function chamarAcao<T>(acao: () => Promise<ActionResult<T>>, frase: string): Promise<ActionResult<T>> {
  try {
    const r = await acao();
    return r ?? { ok: false, error: frase };
  } catch {
    return { ok: false, error: frase };
  }
}
