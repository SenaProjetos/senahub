import { toast } from "sonner";

/**
 * Baixa um arquivo das rotas de exportação (memória, DXF) por `fetch`, não por link: quando a rota recusa (ex.: 422 da
 * memória bloqueada por pendência), a frase dela aparece num aviso na tela, em vez de um arquivo de erro baixado ou de
 * uma página em branco. As rotas respondem em texto pt-BR; sem texto legível, vale a frase genérica.
 */

export const MOTIVO_FALHA_DOWNLOAD = "Não foi possível baixar o arquivo. Tente de novo ou avise a equipe de TI.";

/** O nome do arquivo no `Content-Disposition` (`filename*=UTF-8''…` ou `filename="…"`); sem ele, `reserva`. */
export function nomeDoArquivo(contentDisposition: string | null, reserva: string): string {
  const cd = contentDisposition ?? "";
  const estendido = /filename\*=UTF-8''([^;]+)/i.exec(cd)?.[1];
  if (estendido) {
    try {
      return decodeURIComponent(estendido.trim());
    } catch {
      /* nome mal codificado: tenta o simples */
    }
  }
  return /filename="([^"]+)"/i.exec(cd)?.[1] ?? /filename=([^;]+)/i.exec(cd)?.[1]?.trim() ?? reserva;
}

/** A frase para a pessoa quando a rota recusa: o texto dela, se for texto curto (não uma página HTML); senão a genérica. */
export function mensagemDaRecusa(corpo: string, contentType: string | null): string {
  const texto = corpo.trim();
  if (!texto || texto.length > 2000 || /html/i.test(contentType ?? "") || texto.startsWith("<")) return MOTIVO_FALHA_DOWNLOAD;
  return texto;
}

export async function baixarArquivo(url: string, nomeReserva: string): Promise<void> {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      toast.error(mensagemDaRecusa(await res.text().catch(() => ""), res.headers.get("Content-Type")));
      return;
    }
    const nome = nomeDoArquivo(res.headers.get("Content-Disposition"), nomeReserva);
    const objeto = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = objeto;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objeto);
  } catch {
    toast.error("Não foi possível baixar o arquivo. Confira a conexão e tente de novo.");
  }
}
