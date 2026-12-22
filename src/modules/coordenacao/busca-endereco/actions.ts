"use server";

import { z } from "zod";

import { ActionError, defineAction } from "@/lib/with-action";

import { buscarEndereco } from "./service";

const buscaSchema = z.object({ texto: z.string().max(500) });

/** Busca um endereço no OpenStreetMap (leitura de dado público: só interno, sem auditoria). */
export const buscarEnderecoAction = defineAction(
  { modulo: "coordenacao", acao: "buscar-endereco", interno: true, schema: buscaSchema, audit: false },
  async ({ texto }) => {
    const r = await buscarEndereco(texto);
    if (!r.ok) throw new ActionError(r.motivo);
    return r.resultados;
  },
);
