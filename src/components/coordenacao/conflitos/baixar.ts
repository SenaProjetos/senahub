/** Baixar o relatório de conflitos (um .html por arquivo) — só no navegador. */

export function blobParaDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Falha ao ler a imagem."));
    reader.readAsDataURL(blob);
  });
}

function limpar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w.-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

/** "conflitos-26.001-ELE_x_EST-eletrica-2026-12-05-1430.html" */
export function nomeDoRelatorio(projetoCodigo: string, teste?: string, responsavel?: string): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const carimbo = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
  const partes = ["conflitos", projetoCodigo, teste, responsavel, carimbo].filter((x): x is string => !!x).map(limpar);
  return `${partes.join("-")}.html`;
}

export function baixarHtml(html: string, nome: string): void {
  const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // O navegador já leu o blob quando o clique volta; um respiro antes de soltar.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
