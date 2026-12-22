/**
 * Repete uma operação assíncrona que pode falhar por motivo passageiro (ex.: o PostgreSQL
 * lento para aceitar conexões logo depois do boot do Windows ou de um deploy). Puro: a espera
 * é injetável para o teste não dormir.
 */
export async function tentarDeNovo<T>(
  fn: (tentativa: number) => Promise<T>,
  opcoes: {
    tentativas: number;
    esperaMs: number;
    /** Chamado a cada falha que ainda terá nova tentativa (não na última). */
    aoFalhar?: (erro: unknown, tentativa: number) => void | Promise<void>;
    esperar?: (ms: number) => Promise<void>;
  },
): Promise<T> {
  const esperar = opcoes.esperar ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const total = Math.max(1, opcoes.tentativas);
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= total; tentativa++) {
    try {
      return await fn(tentativa);
    } catch (erro) {
      ultimoErro = erro;
      if (tentativa === total) break;
      await opcoes.aoFalhar?.(erro, tentativa);
      await esperar(opcoes.esperaMs);
    }
  }
  throw ultimoErro;
}
