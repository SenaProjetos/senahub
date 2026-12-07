"use server";

import { z } from "zod";
import { defineAction } from "@/lib/with-action";
import { analisarLeitura } from "./service";

const pessoaSchema = z
  .object({
    // campo-ok: documento LIDO do arquivo (CNPJ/CPF corrido), só para procurar no cadastro — nunca é gravado.
    documento: z.string().max(20).nullable(),
    nome: z.string().max(200).nullable(),
  })
  .nullable();

const analisarLeituraSchema = z.object({
  tipo: z.enum(["receita", "despesa"]),
  valor: z.number().nonnegative().nullable(),
  vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  numeroDocumento: z.string().max(60).nullable(),
  // campo-ok: chave LIDA do arquivo (já conferida no navegador), só para procurar o mesmo título — nunca é gravada aqui.
  chaveNfe: z.string().max(60).nullable(),
  emitente: pessoaSchema,
  destinatario: pessoaSchema,
  documentosVistos: z.array(z.string().max(20)).max(20),
  forma: z.string().max(60).nullable(),
});

/**
 * Casa a leitura de um documento com o cadastro (tipo pela empresa, fornecedor/cliente, forma) e procura
 * lançamento parecido. Só lê: sem auditoria, como a sugestão das regras.
 */
export const analisarLeituraDocumento = defineAction(
  { modulo: "financeiro", recurso: "financeiro", permissao: "gerir", interno: true, acao: "analisar-leitura", schema: analisarLeituraSchema, audit: false },
  async (i) => analisarLeitura(i),
);
