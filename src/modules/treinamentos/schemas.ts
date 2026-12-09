import { z } from "zod";

import { MAX_BLOCOS_POR_ENVIO } from "./blocos";
import { MAX_PERMISSOES, MOTIVO_MAX_PERMISSOES, normalizarPermissoes } from "./restricao";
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
// Mensagem também no erro de TIPO: a action mostra a primeira mensagem, e a padrão do Zod é em inglês.
const texto = (msg: string) => z.string({ message: msg });
const inteiro = (msg: string) => z.number({ message: msg }).int(msg);

const camposDoVideo = {
  youtubeId: texto(MOTIVO_LINK_INVALIDO).trim().regex(ID_YOUTUBE, MOTIVO_LINK_INVALIDO),
  titulo: texto("Informe o título.").trim().min(1, "Informe o título.").max(150, "O título tem no máximo 150 caracteres."),
  descricao: textoOpcional(2000, "A descrição tem no máximo 2000 caracteres."),
  setor: texto("Escolha o setor.").refine(setorValido, "Escolha o setor."),
  disciplinaCatalogoId: texto("Disciplina inválida.").min(1, "Disciplina inválida.").nullable(),
  duracaoSeg: inteiro(DURACAO_INVALIDA).min(1, DURACAO_INVALIDA).max(86400, DURACAO_INVALIDA).nullable(),
  capitulosTexto: texto("Capítulos inválidos.").max(10000, "Os capítulos têm no máximo 10000 caracteres."),
  /** Chaves `recurso:acao`; a validação contra o catálogo fica no serviço (a mensagem cita a chave). */
  permissoes: z
    .array(texto("Permissão inválida.").max(80, "Permissão inválida."), { message: "Permissões inválidas." })
    .max(MAX_PERMISSOES, MOTIVO_MAX_PERMISSOES)
    // Normaliza já na entrada: o registro de auditoria guarda a lista como ela vale.
    .transform(normalizarPermissoes),
};

export const novoVideoSchema = z.object({ ...camposDoVideo, publicar: z.boolean({ message: "Escolha se publica agora." }) });

export const edicaoVideoSchema = z.object({
  ...camposDoVideo,
  id: texto("Vídeo inválido.").min(1, "Vídeo inválido."),
  versao: inteiro("Versão inválida. Recarregue a página.").min(1, "Versão inválida. Recarregue a página."),
});

export const idVideoSchema = z.object({ id: texto("Vídeo inválido.").min(1, "Vídeo inválido.") });

export const moverVideoSchema = z.object({
  id: texto("Vídeo inválido.").min(1, "Vídeo inválido."),
  direcao: z.enum(["subir", "descer"], { message: "Direção inválida." }),
});

export const previaSchema = z.object({ link: texto(MOTIVO_LINK_INVALIDO).trim().min(1, MOTIVO_LINK_INVALIDO).max(500, MOTIVO_LINK_INVALIDO) });

export const registroSchema = z.object({
  videoId: texto("Vídeo inválido.").min(1, "Vídeo inválido."),
  blocos: z.array(inteiro("Trecho inválido.").min(0, "Trecho inválido."), { message: "Trechos inválidos." }).max(MAX_BLOCOS_POR_ENVIO, "Trechos demais num envio."),
  duracaoSeg: inteiro(DURACAO_INVALIDA).min(1, DURACAO_INVALIDA).max(86400, DURACAO_INVALIDA).nullable(),
});

export type NovoVideo = z.infer<typeof novoVideoSchema>;
export type EdicaoVideo = z.infer<typeof edicaoVideoSchema>;
