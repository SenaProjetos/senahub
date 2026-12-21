/**
 * Cabeçalho `Range` de um pedido (RFC 9110 §14), só a forma de UMA faixa em bytes —
 * a que o `<video>`/`<audio>` do navegador manda para buscar e avançar.
 *
 * - `null`: sem faixa (ou várias faixas, que não atendemos): responda o arquivo inteiro (200).
 * - `"fora"`: faixa que não cabe no arquivo: responda 416 com `Content-Range: bytes *\/tamanho`.
 * - `{ inicio, fim }`: bytes inclusivos, já limitados ao tamanho: responda 206.
 */
export type FaixaHttp = { inicio: number; fim: number };

export function lerFaixaHttp(cabecalho: string | null, tamanho: number): FaixaHttp | "fora" | null {
  if (!cabecalho) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(cabecalho.trim());
  if (!m) return null;
  const [, a, b] = m;
  if (a === "" && b === "") return null;
  if (tamanho <= 0) return "fora";
  if (a === "") {
    // Sufixo: os últimos N bytes.
    const n = Number(b);
    if (n === 0) return "fora";
    return { inicio: Math.max(0, tamanho - n), fim: tamanho - 1 };
  }
  const inicio = Number(a);
  if (inicio >= tamanho) return "fora";
  const fim = b === "" ? tamanho - 1 : Math.min(Number(b), tamanho - 1);
  if (fim < inicio) return "fora";
  return { inicio, fim };
}
