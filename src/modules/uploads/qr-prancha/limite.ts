/**
 * Freios do carimbo do QR (rotas sem login): quantos carimbos ao mesmo tempo e quanto tempo cada um pode levar.
 * PURO. O `pdf-lib` e o pdfjs carregam o PDF inteiro na memória, no mesmo processo do Socket.io e do pg-boss.
 */

/** Fila simples: no máximo `n` tarefas rodando; as outras esperam a vez, na ordem em que chegaram. */
export function criarLimitador(n: number) {
  let ativos = 0;
  const fila: (() => void)[] = [];
  return async function limitar<T>(tarefa: () => Promise<T>): Promise<T> {
    if (ativos >= n) await new Promise<void>((r) => fila.push(r));
    ativos++;
    try {
      return await tarefa();
    } finally {
      ativos--;
      fila.shift()?.();
    }
  };
}

/** Rejeita com "tempo esgotado" se a promessa não terminar em `ms`. */
export function comPrazo<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prazo = new Promise<never>((_, rej) => {
    timer = setTimeout(() => rej(new Error("tempo esgotado")), ms);
  });
  return Promise.race([p, prazo]).finally(() => clearTimeout(timer));
}
