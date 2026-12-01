import { z } from "zod";

import { MAX_BLOCOS_POR_ENVIO } from "./blocos";
import { setorValido } from "./setor";
import { ID_YOUTUBE, MOTIVO_LINK_INVALIDO } from "./youtube";

// Fora de `actions.ts` de propósito: `.refine`/`.transform` dentro da chamada `defineAction` num arquivo
// "use server" quebra só o `next build`.

const textoOpcional = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .nullish()
    .transform((v) => (v ? v : null));

const DURACAO_INVALIDA = "Duração inválida: o vídeo pode ter no máximo 24 horas.";

const camposDoVideo = {
  youtubeId: z.string().trim().regex(ID_YOUTUBE, MOTIVO_LINK_INVALIDO),
  titulo: z.string().trim().min(1, "Informe o título.").max(150, "O título tem no máximo 150 caracteres."),
  descricao: textoOpcional(2000, "A descrição tem no máximo 2000 caracteres."),
  setor: z.string().refine(setorValido, "Escolha o setor."),
  disciplinaCatalogoId: z.string().min(1, "Disciplina inválida.").nullable(),
  duracaoSeg: z.number().int().min(1, DURACAO_INVALIDA).max(86400, DURACAO_INVALIDA).nullable(),
  capitulosTexto: z.string().max(10000, "Os capítulos têm no máximo 10000 caracteres."),
};

export const novoVideoSchema = z.object({ ...camposDoVideo, publicar: z.boolean() });

export const edicaoVideoSchema = z.object({
  ...camposDoVideo,
  id: z.string().min(1, "Vídeo inválido."),
  versao: z.number().int().min(1, "Versão inválida. Recarregue a página."),
});

export const idVideoSchema = z.object({ id: z.string().min(1, "Vídeo inválido.") });

export const moverVideoSchema = z.object({
  id: z.string().min(1, "Vídeo inválido."),
  direcao: z.enum(["subir", "descer"], { message: "Direção inválida." }),
});

export const previaSchema = z.object({ link: z.string().trim().min(1, MOTIVO_LINK_INVALIDO).max(500, MOTIVO_LINK_INVALIDO) });

export const registroSchema = z.object({
  videoId: z.string().min(1, "Vídeo inválido."),
  blocos: z.array(z.number().int().min(0, "Trecho inválido.")).max(MAX_BLOCOS_POR_ENVIO, "Trechos demais num envio."),
  duracaoSeg: z.number().int().min(1, DURACAO_INVALIDA).max(86400, DURACAO_INVALIDA).nullable(),
});

export type NovoVideo = z.infer<typeof novoVideoSchema>;
export type EdicaoVideo = z.infer<typeof edicaoVideoSchema>;
