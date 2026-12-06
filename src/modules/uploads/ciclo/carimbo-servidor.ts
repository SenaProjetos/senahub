import "server-only";
import { promises as fs } from "node:fs";
import type { ItemTextoPdf } from "@/lib/ler-texto-pdf";
import { resolverCaminho } from "@/lib/storage";
import { lerCarimbo, LEITURA_VAZIA, type LeituraCarimbo } from "./carimbo";

/**
 * Lê o carimbo de um PDF do storage, NO SERVIDOR (o envio para análise não pode confiar no navegador).
 * pdfjs no build `legacy`, que roda em Node sem worker do navegador; `pdfjs-dist` fica fora do bundle do
 * servidor (`serverExternalPackages` em next.config.ts). Só a 1ª página: é onde fica o carimbo.
 *
 * Nunca lança: PDF corrompido, arquivo sumido ou leitura lenta viram "sem texto", e a regra pede
 * confirmação em vez de bloquear (D9).
 */
const LIMITE_MS = 20_000;

function giroDe(transform: number[]): number {
  const graus = Math.round((Math.atan2(transform[1], transform[0]) * 180) / Math.PI);
  return ((graus % 360) + 360) % 360;
}

/**
 * Itens de texto do PDF (posição no espaço de usuário do PDF, sem `/Rotate`). Só a 1ª página, ou todas.
 * Recebe os bytes: quem chama lê o arquivo. pdfjs pode desanexar o buffer recebido — passe uma cópia se
 * for usar os mesmos bytes depois (o QR da prancha carimba com `pdf-lib` em seguida).
 */
export async function itensTextoDoPdf(dados: Uint8Array, opcoes: { todasAsPaginas: boolean }): Promise<ItemTextoPdf[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const tarefa = pdfjs.getDocument({ data: dados, useSystemFonts: false });
  try {
    const doc = await tarefa.promise;
    const total = opcoes.todasAsPaginas ? doc.numPages : Math.min(1, doc.numPages);
    const itens: ItemTextoPdf[] = [];
    for (let n = 1; n <= total; n++) {
      const pagina = await doc.getPage(n);
      const conteudo = await pagina.getTextContent();
      for (const it of conteudo.items) {
        if (!("str" in it)) continue;
        itens.push({
          str: it.str,
          x: it.transform[4],
          y: it.transform[5],
          w: it.width,
          h: it.height,
          pagina: n,
          giro: giroDe(it.transform),
        });
      }
    }
    return itens;
  } finally {
    await tarefa.destroy();
  }
}

async function itensDaPrimeiraPagina(caminho: string): Promise<ItemTextoPdf[]> {
  const data = new Uint8Array(await fs.readFile(resolverCaminho(caminho)));
  return itensTextoDoPdf(data, { todasAsPaginas: false });
}

export async function lerCarimboDoArquivo(caminho: string): Promise<LeituraCarimbo> {
  try {
    const itens = await Promise.race([
      itensDaPrimeiraPagina(caminho),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error("tempo esgotado")), LIMITE_MS)),
    ]);
    return lerCarimbo(itens);
  } catch (err) {
    console.error("[ciclo-documental] leitura do carimbo falhou:", err);
    return LEITURA_VAZIA;
  }
}
