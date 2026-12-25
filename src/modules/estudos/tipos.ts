import { conteudoSchema as conteudoCargasDemandaSchema, conteudoVazio as conteudoVazioCargasDemanda } from "./cargas-demanda/conteudo";
import { conteudoSchema as conteudoCargasSchema, conteudoVazio as conteudoVazioCargas } from "./conteudo";
import { conteudoSchema as conteudoVentoSchema, conteudoVazio as conteudoVazioVento } from "./vento/conteudo";
import { conteudoSchema as conteudoVentoGalpaoSchema, conteudoVazio as conteudoVazioVentoGalpao } from "./vento-galpao/conteudo";
import { conteudoSchema as conteudoVentoCoberturaSchema, conteudoVazio as conteudoVazioVentoCobertura } from "./vento-cobertura-isolada/conteudo";
import { conteudoSchema as conteudoVentoArcoSchema, conteudoVazio as conteudoVazioVentoArco } from "./vento-arco/conteudo";
import {
  TIPO_ESTUDO_CARGAS,
  TIPO_ESTUDO_CARGAS_DEMANDA,
  TIPO_ESTUDO_VENTO,
  TIPO_ESTUDO_VENTO_GALPAO,
  TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
  TIPO_ESTUDO_VENTO_ARCO,
  tipoDeEstudoValido,
  type TipoDeEstudo,
} from "./acesso";

/**
 * Despacho do Estudos por `EstudoProjeto.tipo` — PURO. Cada tipo tem o seu documento (esquema Zod) e o seu estado
 * inicial. Linha sem tipo reconhecível é tratada como o legado (cargas por ambiente), que é o `@default` da coluna.
 */

export const TIPO_ESTUDO_ROTULO: Record<TipoDeEstudo, string> = {
  [TIPO_ESTUDO_CARGAS]: "Cargas por ambiente",
  [TIPO_ESTUDO_CARGAS_DEMANDA]: "Cargas e demanda por concessionária",
  [TIPO_ESTUDO_VENTO]: "Vento (NBR 6123:2023)",
  [TIPO_ESTUDO_VENTO_GALPAO]: "Vento — galpão",
  [TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA]: "Vento — cobertura isolada",
  [TIPO_ESTUDO_VENTO_ARCO]: "Vento — cobertura em arco",
};

export const TIPO_ESTUDO_DESCRICAO: Record<TipoDeEstudo, string> = {
  [TIPO_ESTUDO_CARGAS]: "Lança os ambientes e as cargas e calcula a demanda total, como a calculadora Corrente e demanda.",
  [TIPO_ESTUDO_CARGAS_DEMANDA]:
    "Levantamento, demanda pelo método da concessionária e entrada por CMD e CPG, para edificações de múltiplas unidades.",
  [TIPO_ESTUDO_VENTO]: "Forças de vento por pavimento de torres, a partir dos IFCs, da localização e do terreno do projeto.",
  [TIPO_ESTUDO_VENTO_GALPAO]:
    "Pressões por zona, cargas nos pórticos, terças e atrito de um galpão (duas águas, uma água ou calha central), com a localização e o terreno do projeto.",
  [TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA]: 
    "Panos, cargas nos pórticos, terças, atrito, abas e vedações de uma cobertura isolada (uma ou duas águas), pelas Tabelas 24/25 ou como edificação fechada, com a localização e o terreno do projeto.",
  [TIPO_ESTUDO_VENTO_ARCO]:
    "Coeficientes por parte, cargas nos pórticos, terças, telhas e atrito de uma cobertura em arco (abóbada cilíndrica, 6.2.3), fechada ou aberta (7.2), com a localização e o terreno do projeto.",
};

/** Tipo gravado → tipo conhecido. Qualquer outra coisa (linha antiga, nula) cai no legado. */
export function tipoDaLinha(tipo: unknown): TipoDeEstudo {
  return tipoDeEstudoValido(tipo) ? tipo : TIPO_ESTUDO_CARGAS;
}

const ESQUEMA = {
  [TIPO_ESTUDO_CARGAS]: conteudoCargasSchema,
  [TIPO_ESTUDO_CARGAS_DEMANDA]: conteudoCargasDemandaSchema,
  [TIPO_ESTUDO_VENTO]: conteudoVentoSchema,
  [TIPO_ESTUDO_VENTO_GALPAO]: conteudoVentoGalpaoSchema,
  [TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA]: conteudoVentoCoberturaSchema,
  [TIPO_ESTUDO_VENTO_ARCO]: conteudoVentoArcoSchema,
} as const;

const VAZIO: Record<TipoDeEstudo, () => unknown> = {
  [TIPO_ESTUDO_CARGAS]: conteudoVazioCargas,
  [TIPO_ESTUDO_CARGAS_DEMANDA]: conteudoVazioCargasDemanda,
  [TIPO_ESTUDO_VENTO]: conteudoVazioVento,
  [TIPO_ESTUDO_VENTO_GALPAO]: conteudoVazioVentoGalpao,
  [TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA]: conteudoVazioVentoCobertura,
  [TIPO_ESTUDO_VENTO_ARCO]: conteudoVazioVentoArco,
};

/** Documento de um estudo recém-criado do tipo. */
export function conteudoVazioDoTipo(tipo: TipoDeEstudo): unknown {
  return VAZIO[tipo]();
}

export type ConteudoValidado = { ok: true; conteudo: unknown } | { ok: false; mensagem: string };

/**
 * Confere o documento que a tela mandou contra o esquema do tipo do estudo. A mensagem é a do primeiro problema
 * (a mesma que o esquema usa para a tela), pronta para virar `ActionError`.
 */
export const MOTIVO_CONTEUDO_DE_OUTRO_TIPO = "O conteúdo enviado não é deste tipo de estudo.";

export function validarConteudoDoTipo(tipo: TipoDeEstudo, json: unknown): ConteudoValidado {
  const esquema = ESQUEMA[tipo];
  // O esquema descarta chave desconhecida; sem esta trava, o documento do outro tipo ("ambientes") passaria como um estudo
  // VAZIO e apagaria o que estava gravado. Só o nível de cima é estrito: os documentos antigos seguem abrindo (`lerConteudo`).
  if (json && typeof json === "object" && !Array.isArray(json) && Object.keys(json).some((k) => !Object.hasOwn(esquema.shape, k))) {
    return { ok: false, mensagem: MOTIVO_CONTEUDO_DE_OUTRO_TIPO };
  }
  const r = esquema.safeParse(json);
  if (r.success) return { ok: true, conteudo: r.data };
  return { ok: false, mensagem: r.error.issues[0]?.message ?? "O conteúdo do estudo é inválido." };
}
