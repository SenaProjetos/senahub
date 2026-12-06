import "server-only";
import { listarArquivos, removerArquivo } from "@/lib/storage";
import { caminhoDoCache } from "./servir-regras";

/**
 * Apaga as cópias do QR de um upload (todas, ou todas menos as de `chaveAtual`). Sem `chaveAtual`: a purga da
 * lixeira, que apaga o upload de vez — a cópia carimbada não pode ficar no disco nem no espelho do backup.
 * Melhor esforço: nunca lança.
 */
export async function apagarCopiasQr(upload: { id: string; caminho: string }, chaveAtual?: string): Promise<void> {
  try {
    const pasta = caminhoDoCache(upload.caminho, "x", false).replace(/\/?x\.pdf$/, "");
    for (const a of await listarArquivos(pasta || ".")) {
      const nome = a.caminho.slice(a.caminho.lastIndexOf("/") + 1);
      if (nome.startsWith(`${upload.id}-`) && !(chaveAtual && nome.startsWith(`${chaveAtual}.`))) await removerArquivo(a.caminho);
    }
  } catch {
    /* limpeza é melhor esforço */
  }
}
