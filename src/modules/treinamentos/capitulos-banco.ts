/** Leitura dos capítulos gravados (Zod) — fora de `capitulos.ts`, que a tela importa, para o Zod não ir ao navegador. */
import { z } from "zod";
import { MAX_TITULO_CAPITULO, type Capitulo } from "./capitulos";

const capitulosSchema = z.array(
  z.object({ inicioSeg: z.number().int().min(0), titulo: z.string().min(1).max(MAX_TITULO_CAPITULO) }),
);

/** O JSON gravado em `VideoTreinamento.capitulos`. Ilegível = sem capítulos (nunca derruba a tela). */
export function capitulosDoBanco(json: unknown): Capitulo[] {
  const r = capitulosSchema.safeParse(json);
  return r.success ? r.data : [];
}

