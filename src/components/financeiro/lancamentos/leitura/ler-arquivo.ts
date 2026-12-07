/**
 * Lê um arquivo no NAVEGADOR (o arquivo não sai da máquina para a leitura): XML da nota, texto do PDF e, quando o
 * PDF é escaneado ou o arquivo é foto, OCR com o tesseract.js servido de `public/tesseract` (sem CDN). As regras de
 * leitura são as puras de `modules/financeiro/leitura`.
 */
import { lerTextoPdf } from "@/lib/ler-texto-pdf";
import { lerTextoDeDocumento } from "@/modules/financeiro/leitura/texto";
import type { LeituraDocumento } from "@/modules/financeiro/leitura/tipos";

export type ArquivoLido = { ok: true; leitura: LeituraDocumento } | { ok: false; motivo: string };

export type Progresso = (etapa: string, fracao: number | null) => void;

const LIMITE_OCR = 15 * 1024 * 1024;
/** Teto do OCR: passou disso, a leitura desiste (e o worker é descartado) em vez de travar a fila. */
const TEMPO_OCR_MS = 90_000;
/** PDF com menos que isso de texto é tratado como escaneado. */
const TEXTO_MINIMO = 40;

export const ACEITA_ARQUIVO = ".pdf,.xml,.png,.jpg,.jpeg,.webp,application/pdf,text/xml,application/xml,image/png,image/jpeg,image/webp";

const ehXml = (f: File) => /\.xml$/i.test(f.name) || /xml/.test(f.type);
const ehPdf = (f: File) => /\.pdf$/i.test(f.name) || f.type === "application/pdf";
const ehImagem = (f: File) => /^image\/(png|jpe?g|webp)$/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name);

// ---------------------------------------------------------------- OCR (um worker para a sessão, fecha parado)

type WorkerOcr = { recognize: (img: HTMLCanvasElement | File) => Promise<{ data: { text: string } }>; terminate: () => Promise<unknown> };

let workerPromessa: Promise<WorkerOcr> | null = null;
let fechar: ReturnType<typeof setTimeout> | null = null;
let ouvinte: Progresso | null = null;

async function obterWorker(): Promise<WorkerOcr> {
  if (fechar) clearTimeout(fechar);
  if (!workerPromessa) {
    workerPromessa = (async () => {
      const { createWorker } = await import("tesseract.js");
      return (await createWorker("por", 1, {
        workerPath: "/tesseract/worker.min.js",
        corePath: "/tesseract/core",
        langPath: "/tesseract/lang",
        workerBlobURL: false,
        logger: (m: { status: string; progress: number }) => {
          if (m.status === "recognizing text") ouvinte?.("Lendo a imagem", m.progress);
          else ouvinte?.("Preparando a leitura de imagem", null);
        },
      })) as unknown as WorkerOcr;
    })();
    workerPromessa.catch(() => {
      workerPromessa = null;
    });
  }
  return workerPromessa;
}

function agendarFechamento() {
  if (fechar) clearTimeout(fechar);
  fechar = setTimeout(async () => {
    const w = workerPromessa;
    workerPromessa = null;
    if (w) (await w.catch(() => null))?.terminate();
  }, 60_000);
}

class OcrDemorou extends Error {}
class OcrIndisponivel extends Error {}

async function ocr(imagem: HTMLCanvasElement | File, progresso?: Progresso): Promise<string> {
  ouvinte = progresso ?? null;
  let relogio: ReturnType<typeof setTimeout> | null = null;
  try {
    const w = await obterWorker().catch(() => {
      throw new OcrIndisponivel();
    });
    const limite = new Promise<never>((_, falhar) => {
      relogio = setTimeout(() => falhar(new OcrDemorou()), TEMPO_OCR_MS);
    });
    const { data } = await Promise.race([w.recognize(imagem), limite]);
    return data.text ?? "";
  } catch (e) {
    if (e instanceof OcrDemorou) {
      // O worker pode estar preso: descarta para a próxima leitura começar de novo.
      const preso = workerPromessa;
      workerPromessa = null;
      void preso?.then((w) => w.terminate()).catch(() => {});
    }
    throw e;
  } finally {
    if (relogio) clearTimeout(relogio);
    ouvinte = null;
    agendarFechamento();
  }
}

/** Até quantas páginas de um PDF escaneado passam pelo OCR (boleto e nota costumam estar na 1ª). */
const PAGINAS_OCR = 3;

/**
 * Páginas do PDF como imagem, uma de cada vez, para o OCR (escala 2 ≈ 150 dpi numa folha A4). `pagina(n)` desenha a
 * n-ésima; `total` é quantas o PDF tem.
 */
async function abrirPdfParaOcr(file: File): Promise<{ total: number; pagina: (n: number) => Promise<HTMLCanvasElement>; fechar: () => Promise<void> }> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const tarefa = pdfjs.getDocument({ data: await file.arrayBuffer() });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- mesmo motivo de `lib/ler-texto-pdf.ts`.
  const doc: any = await tarefa.promise.catch(async (e: unknown) => {
    await tarefa.destroy();
    throw e;
  });
  return {
    total: doc.numPages as number,
    pagina: async (n) => {
      const pagina = await doc.getPage(n);
      const viewport = pagina.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await pagina.render({ canvasContext: canvas.getContext("2d")!, viewport, canvas }).promise;
      return canvas;
    },
    fechar: () => tarefa.destroy(),
  };
}

/** OCR do PDF escaneado: a 1ª página e, se ela não trouxer o valor, as seguintes até `PAGINAS_OCR`. */
async function ocrDoPdf(file: File, hoje: string, progresso?: Progresso): Promise<LeituraDocumento | null> {
  const pdf = await abrirPdfParaOcr(file);
  try {
    const textos: string[] = [];
    let leitura: LeituraDocumento | null = null;
    const ate = Math.min(pdf.total, PAGINAS_OCR);
    for (let n = 1; n <= ate; n++) {
      if (n > 1) progresso?.(`Lendo a página ${n} de ${ate}`, null);
      textos.push(await ocr(await pdf.pagina(n), progresso));
      leitura = lerTextoDeDocumento(textos.join("\n"), "ocr", hoje);
      if (leitura?.valor) break;
    }
    if (leitura && pdf.total > textos.length && !leitura.valor) {
      leitura.notas.push(`Li só as ${textos.length} primeiras páginas do PDF escaneado: confira o resto à mão.`);
    }
    return leitura;
  } finally {
    await pdf.fechar();
  }
}

const NADA = "Não achei nada para preencher neste arquivo. Preencha à mão — o arquivo fica anexado.";

/** Lê o arquivo; nunca lança (falha vira `motivo`). */
export async function lerArquivo(file: File, hoje: string, progresso?: Progresso): Promise<ArquivoLido> {
  try {
    if (ehXml(file)) {
      progresso?.("Lendo o XML", null);
      // Só quem lê XML carrega o parser.
      const { lerXmlNota } = await import("@/modules/financeiro/leitura/xml-nota");
      return { ok: true, leitura: lerXmlNota(await file.text()) };
    }
    if (ehPdf(file)) {
      progresso?.("Lendo o PDF", null);
      const { texto } = await lerTextoPdf(file);
      if (texto.replace(/\s/g, "").length >= TEXTO_MINIMO) {
        const leitura = lerTextoDeDocumento(texto, "texto", hoje);
        return leitura ? { ok: true, leitura } : { ok: false, motivo: NADA };
      }
      if (file.size > LIMITE_OCR) return { ok: false, motivo: "O PDF é escaneado e grande demais para ler a imagem (até 15 MB)." };
      progresso?.("O PDF é escaneado: lendo a imagem", null);
      const leitura = await ocrDoPdf(file, hoje, progresso);
      return leitura ? { ok: true, leitura } : { ok: false, motivo: NADA };
    }
    if (ehImagem(file)) {
      if (file.size > LIMITE_OCR) return { ok: false, motivo: "Imagem grande demais para ler (até 15 MB)." };
      const leitura = lerTextoDeDocumento(await ocr(file, progresso), "ocr", hoje);
      return leitura ? { ok: true, leitura } : { ok: false, motivo: NADA };
    }
    return { ok: false, motivo: "Formato não lido (aceita PDF, XML, PNG, JPG e WEBP). O arquivo pode ser anexado mesmo assim." };
  } catch (e) {
    if (e instanceof Error && e.name === "XmlNaoReconhecido") return { ok: false, motivo: e.message };
    if (e instanceof Error && e.name === "PasswordException") return { ok: false, motivo: "PDF protegido por senha: preencha à mão — ele fica anexado." };
    if (e instanceof OcrDemorou) return { ok: false, motivo: "A leitura da imagem demorou demais. Preencha à mão — o arquivo fica anexado." };
    if (e instanceof OcrIndisponivel) return { ok: false, motivo: "A leitura de imagem não carregou (recarregue a página). Preencha à mão — o arquivo fica anexado." };
    return { ok: false, motivo: "Não foi possível ler o arquivo. Preencha à mão — ele fica anexado." };
  }
}
