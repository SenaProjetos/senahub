import { z } from "zod";
import { nomeDoItem, validarCodigo } from "./regras";

const nome = z.string().trim().min(3, "Nome com ao menos 3 letras.").max(150, "Nome com até 150 caracteres.").transform(nomeDoItem);
const id = z.string().min(1);

export const novoItemSchema = z.object({
  codigo: z
    .string()
    .trim()
    .refine((c) => validarCodigo(c) === null, { message: "Código fora do formato (ex.: EST·MOD·SUP)." }),
  nome,
  disciplinaCatalogoId: id.nullable(),
  tipoAtividadeId: id,
  sistemaId: id.nullable(),
  maeId: id.nullable(),
});

export const editarItemSchema = z.object({
  id,
  versao: z.number().int().min(1),
  nome,
  tipoAtividadeId: id,
  sistemaId: id.nullable(),
  maeId: id.nullable(),
});

export const ativoItemSchema = z.object({ id, versao: z.number().int().min(1), ativo: z.boolean() });

export const novoSistemaSchema = z.object({
  sigla: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9]{2,4}$/, "Sigla com 2 a 4 letras ou números.")),
  nome: z.string().trim().min(2, "Nome com ao menos 2 letras.").max(80),
});

export const editarSistemaSchema = z.object({ id, nome: z.string().trim().min(2).max(80), ativo: z.boolean() });

export type NovoItem = z.infer<typeof novoItemSchema>;
