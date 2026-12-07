import { adicionarAnexoLancamento } from "@/modules/financeiro/lancamentos/actions";
import { MAX_ANEXO_BYTES } from "@/modules/financeiro/lancamentos/anexo-caminho";

export const MOTIVO_ANEXO_GRANDE = "Arquivo acima de 25 MB: não dá para anexar.";

/** O arquivo cabe como anexo? (o teto da rota de upload, checado antes de subir) */
export const cabeComoAnexo = (f: File) => f.size <= MAX_ANEXO_BYTES;

/**
 * Sobe o arquivo pela rota de anexo e liga ao lançamento. Devolve o motivo da falha (o da rota ou da action, em
 * pt-BR) ou `null` quando deu certo. Nunca lança.
 */
export async function anexarArquivo(lancamentoId: string, file: File): Promise<string | null> {
  if (!cabeComoAnexo(file)) return MOTIVO_ANEXO_GRANDE;
  try {
    const fd = new FormData();
    fd.append("file", file);
    const resp = await fetch("/api/financeiro/lancamentos/anexo", { method: "POST", body: fd });
    const corpo = (await resp.json().catch(() => null)) as { caminho?: string; nome?: string; mime?: string; tamanho?: number; error?: string } | null;
    if (!resp.ok || !corpo?.caminho) return corpo?.error ?? "Não foi possível enviar o arquivo.";
    const r = await adicionarAnexoLancamento({
      lancamentoId,
      meta: { caminho: corpo.caminho, nome: corpo.nome ?? file.name, mime: corpo.mime ?? "application/octet-stream", tamanho: corpo.tamanho ?? file.size },
    });
    return r.ok ? null : r.error;
  } catch {
    return "Não foi possível enviar o arquivo (conexão).";
  }
}
