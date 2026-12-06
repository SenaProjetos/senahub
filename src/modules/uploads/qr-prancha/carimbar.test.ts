import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts, degrees } from "pdf-lib";
import { itensTextoDoPdf } from "@/modules/uploads/ciclo/carimbo-servidor";
import { carimbarPdf } from "./carimbar";

const OPCOES = { url: "https://exemplo.com/q/7KX2M9PQRT/3", marcador: "QR-SENAHUB", tamanhoMm: 25 };

async function pdfDeTeste(paginas: { marcador: boolean; giro?: number }[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonte = await doc.embedFont(StandardFonts.Helvetica);
  for (const p of paginas) {
    const pagina = doc.addPage([1190.55, 841.89]); // A3 paisagem
    if (p.giro) pagina.setRotation(degrees(p.giro));
    pagina.drawText(p.marcador ? "QR-SENAHUB" : "CARIMBO SEM MARCADOR", { x: 800, y: 100, size: 8, font: fonte });
  }
  return doc.save();
}

describe("carimbarPdf", () => {
  it("carimba só as páginas com o marcador, inclusive a girada", async () => {
    const original = await pdfDeTeste([{ marcador: true }, { marcador: true, giro: 90 }, { marcador: false }]);
    const r = await carimbarPdf(original, OPCOES);
    expect(r.paginas).toEqual([1, 2]);
    expect(r.bytes).not.toBeNull();
    const doc = await PDFDocument.load(r.bytes!);
    expect(doc.getPageCount()).toBe(3);
    // O retângulo só cobre o marcador na tela; o texto continua no conteúdo.
    const itens = await itensTextoDoPdf(new Uint8Array(r.bytes!), { todasAsPaginas: true });
    expect(itens.filter((i) => i.str === "QR-SENAHUB").map((i) => i.pagina)).toEqual([1, 2]);
  });

  it("sem marcador, nada a carimbar", async () => {
    const original = await pdfDeTeste([{ marcador: false }]);
    expect(await carimbarPdf(original, OPCOES)).toEqual({ bytes: null, paginas: [] });
  });

  it("os bytes recebidos continuam utilizáveis depois", async () => {
    const original = await pdfDeTeste([{ marcador: true }]);
    await carimbarPdf(original, OPCOES);
    expect((await PDFDocument.load(original)).getPageCount()).toBe(1);
  });
});
