import { z } from "zod";

/**
 * Capítulos de um vídeo, colados no formato da descrição do YouTube (`0:00 Abertura`, uma linha por capítulo — D6 da
 * spec). Linhas sem tempo são ignoradas, para quem colar a descrição inteira. Puro.
 */
export type Capitulo = { inicioSeg: number; titulo: string };

export const MAX_CAPITULOS = 100;
export const MAX_TITULO_CAPITULO = 120;

// [h:]m:ss, separador opcional (- – — : |) e o título.
// Com horas, os minutos vão de 00 a 59 (`1:75:00` não é tempo).
const LINHA = /^\s*(?:(\d{1,2}):([0-5]\d)|(\d{1,2})):([0-5]\d)\s*(?:[-–—:|]\s*)?(.*)$/;

export function formatarTempo(seg: number): string {
  const total = Math.max(0, Math.floor(seg));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

export function lerCapitulos(
  texto: string,
  duracaoSeg?: number | null,
): { ok: true; capitulos: Capitulo[] } | { ok: false; erro: string } {
  const capitulos: Capitulo[] = [];
  const linhas = texto.split(/\r?\n/);
  for (let i = 0; i < linhas.length; i++) {
    const m = LINHA.exec(linhas[i]);
    if (!m) continue;
    const n = i + 1;
    const inicioSeg = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? m[3]) * 60 + Number(m[4]);
    const titulo = m[5].trim().slice(0, MAX_TITULO_CAPITULO);
    if (!titulo) return { ok: false, erro: `Linha ${n}: falta o título do capítulo.` };
    const anterior = capitulos.at(-1);
    if (anterior && inicioSeg <= anterior.inicioSeg) {
      return { ok: false, erro: `Linha ${n}: ${formatarTempo(inicioSeg)} vem antes do capítulo anterior (${formatarTempo(anterior.inicioSeg)}).` };
    }
    if (duracaoSeg && inicioSeg >= duracaoSeg) {
      return { ok: false, erro: `Linha ${n}: ${formatarTempo(inicioSeg)} passa do fim do vídeo (${formatarTempo(duracaoSeg)}).` };
    }
    capitulos.push({ inicioSeg, titulo });
    if (capitulos.length > MAX_CAPITULOS) return { ok: false, erro: `São no máximo ${MAX_CAPITULOS} capítulos.` };
  }
  return { ok: true, capitulos };
}

export function capitulosParaTexto(capitulos: Capitulo[]): string {
  return capitulos.map((c) => `${formatarTempo(c.inicioSeg)} ${c.titulo}`).join("\n");
}

const capitulosSchema = z.array(
  z.object({ inicioSeg: z.number().int().min(0), titulo: z.string().min(1).max(MAX_TITULO_CAPITULO) }),
);

/** O JSON gravado em `VideoTreinamento.capitulos`. Ilegível = sem capítulos (nunca derruba a tela). */
export function capitulosDoBanco(json: unknown): Capitulo[] {
  const r = capitulosSchema.safeParse(json);
  return r.success ? r.data : [];
}

/** Índice do capítulo em que o tempo está (o último já começado), ou -1. */
export function capituloAtual(capitulos: Capitulo[], seg: number): number {
  let atual = -1;
  for (let i = 0; i < capitulos.length; i++) {
    if (capitulos[i].inicioSeg <= seg) atual = i;
    else break;
  }
  return atual;
}
