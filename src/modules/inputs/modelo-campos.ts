/**
 * Tipos de pergunta do modelo de briefing, seus rótulos e grupos, e as chaves novas — sem Zod de propósito: o editor
 * (componente de cliente) importa daqui, e a validação do esquema (Zod) fica em `modelo-schema.ts` (plano
 * docs/superpowers/plans/2026-12-09-zod-fora-do-bundle-cliente.md).
 */
import type { CampoTipo } from "./briefing-schema";

export const TIPOS_DE_CAMPO = ["text", "textarea", "sim-nao", "radio", "select", "checkbox", "checkbox-single"] as const;

export const ROTULO_TIPO: Record<CampoTipo, string> = {
  text: "Texto curto",
  textarea: "Parágrafo",
  "sim-nao": "Sim ou não",
  radio: "Escolha única",
  select: "Lista suspensa",
  checkbox: "Caixas de marcação",
  "checkbox-single": "Caixa de ciência",
};

/** Formatos do catálogo `lib/campos/` que o texto curto aceita (máscara na tela, validação ao gravar). */
export const FORMATOS_PERMITIDOS = ["email", "telefone", "cpf", "cnpj", "cpfCnpj", "cep"] as const;

export const ROTULO_FORMATO: Record<(typeof FORMATOS_PERMITIDOS)[number], string> = {
  email: "E-mail",
  telefone: "Telefone",
  cpf: "CPF",
  cnpj: "CNPJ",
  cpfCnpj: "CPF ou CNPJ",
  cep: "CEP",
};

/** O tipo guarda uma lista de opções escolhidas pelo editor? (sim/não tem as suas fixas.) */
export function tipoUsaOpcoes(tipo: CampoTipo): boolean {
  return tipo === "radio" || tipo === "select" || tipo === "checkbox" || tipo === "checkbox-single";
}

/**
 * Grupo de formato da resposta gravada. Trocar de tipo DENTRO do grupo mantém a resposta válida;
 * fora dele a resposta mudaria de forma (texto ↔ lista), então o servidor recusa.
 */
export type GrupoDeTipo = "texto" | "unica" | "multipla" | "ciencia";

export function grupoDoTipo(tipo: CampoTipo): GrupoDeTipo {
  if (tipo === "text" || tipo === "textarea") return "texto";
  if (tipo === "radio" || tipo === "select" || tipo === "sim-nao") return "unica";
  if (tipo === "checkbox") return "multipla";
  return "ciencia";
}

const ALFABETO = "abcdefghijklmnopqrstuvwxyz0123456789";

function sufixo(sorteio: () => number): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALFABETO[Math.floor(sorteio() * ALFABETO.length)];
  return s;
}

/** Chave nova de pergunta — nunca muda depois (a resposta é gravada por ela). */
export function novaChave(sorteio: () => number = Math.random): string {
  return `c${sufixo(sorteio)}`;
}

/** Identificador novo de seção. */
export function novoIdSecao(sorteio: () => number = Math.random): string {
  return `s${sufixo(sorteio)}`;
}
