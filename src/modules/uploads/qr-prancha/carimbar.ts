import "server-only";
import { PDFDocument, rgb } from "pdf-lib";
import { itensTextoDoPdf } from "@/modules/uploads/ciclo/carimbo-servidor";
import { marcadoresNoPdf } from "./localizar";
import { caminhoDoQr, modulosDoQr, quadradoDoQr } from "./desenho";

/**
 * Desenha o QR sobre cada marcador do PDF (spec §6.4): um quadrado branco que cobre o texto do marcador e os
 * módulos do QR por cima. Devolve `bytes: null` quando não há marcador — quem chama serve o original. Lança em
 * PDF ilegível; quem chama trata.
 */
export async function carimbarPdf(
  bytes: Uint8Array,
  opcoes: { url: string; marcador: string; tamanhoMm: number },
): Promise<{ bytes: Uint8Array | null; paginas: number[] }> {
  // Cópia: o pdfjs pode desanexar o buffer recebido, e o pdf-lib lê os mesmos bytes em seguida.
  const itens = await itensTextoDoPdf(new Uint8Array(bytes), { todasAsPaginas: true });
  const marcadores = marcadoresNoPdf(itens, opcoes.marcador);
  if (marcadores.length === 0) return { bytes: null, paginas: [] };

  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const modulos = modulosDoQr(opcoes.url);
  const paginas = doc.getPages();
  for (const m of marcadores) {
    const pagina = paginas[m.pagina - 1];
    if (!pagina) continue;
    const quadrado = quadradoDoQr(m.centro, opcoes.tamanhoMm);
    pagina.drawRectangle({ x: quadrado.x, y: quadrado.y, width: quadrado.lado, height: quadrado.lado, color: rgb(1, 1, 1) });
    // Caminho SVG: origem no canto SUPERIOR esquerdo do quadrado, y para baixo (o pdf-lib inverte).
    pagina.drawSvgPath(caminhoDoQr(modulos, quadrado.lado), { x: quadrado.x, y: quadrado.y + quadrado.lado, color: rgb(0, 0, 0), borderWidth: 0 });
  }
  return { bytes: await doc.save(), paginas: [...new Set(marcadores.map((m) => m.pagina))] };
}
