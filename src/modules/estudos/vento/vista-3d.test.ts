import { describe, expect, it } from "vitest";

import {
  FRASE_ARQUITETURA_NAO_CONVERTIDA,
  FRASE_CONVERTENDO,
  FRASE_NAO_CONVERTIDO,
  FRASE_SEM_ACESSO,
  modelosDaVista,
  urlDoFrag,
} from "./vista-3d";

const lidos = (est: string | null, arq: string | null = null) => ({ estruturalUploadId: est, arquiteturaUploadId: arq });

describe("modelosDaVista", () => {
  it("estrutura e arquitetura convertidas: abrem as duas, a estrutura primeiro, pela rota do .frag", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto", a1: "pronto" } });
    expect(r).toEqual({
      abrir: [
        { modeloId: "e1", url: "/api/coordenacao/frag/e1" },
        { modeloId: "a1", url: "/api/coordenacao/frag/a1" },
      ],
      aviso: null,
    });
    expect(urlDoFrag("e1")).toBe("/api/coordenacao/frag/e1");
  });

  it("estrutura sem .frag: a frase do modelo não convertido, só as caixas e as setas", () => {
    expect(modelosDaVista(lidos("e1"), { acesso: true, situacao: {} })).toEqual({ abrir: [], aviso: FRASE_NAO_CONVERTIDO });
    expect(FRASE_NAO_CONVERTIDO).toBe("O modelo ainda não foi convertido para o visualizador.");
  });

  it("estrutura na fila ou convertendo: a mesma frase, com o aviso de recarregar", () => {
    const r = modelosDaVista(lidos("e1"), { acesso: true, situacao: { e1: "convertendo" } });
    expect(r.aviso).toBe(FRASE_CONVERTENDO);
    expect(r.aviso!.startsWith(FRASE_NAO_CONVERTIDO)).toBe(true);
  });

  it("só a arquitetura sem .frag: abre a estrutura e avisa", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto", a1: "nao_convertido" } });
    expect(r.abrir.map((m) => m.modeloId)).toEqual(["e1"]);
    expect(r.aviso).toBe(FRASE_ARQUITETURA_NAO_CONVERTIDA);
  });

  it("sem acesso ao visualizador: nada abre, mesmo convertido, e a frase diz o motivo", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: false, situacao: { e1: "pronto", a1: "pronto" } });
    expect(r).toEqual({ abrir: [], aviso: FRASE_SEM_ACESSO });
  });
});
