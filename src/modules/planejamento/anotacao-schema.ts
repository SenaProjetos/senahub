/** Schema da anotação para as actions — fora de `anotacao.ts`, que a tela importa, para o Zod não ir ao navegador. */
import { z } from "zod";
import { ANOTACAO_MAX } from "./anotacao";

export const anotacaoSchema = z.string().max(ANOTACAO_MAX, "A anotação passa de 5.000 caracteres.");
