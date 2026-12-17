import { describe, expect, it } from "vitest";

import {
  abrirModelos,
  FRASE_ARQUITETURA_NAO_ABRIU,
  FRASE_ARQUITETURA_NAO_CONVERTIDA,
  FRASE_CONVERTENDO,
  FRASE_MODELO_NAO_ABRIU,
  FRASE_NAO_CONVERTIDO,
  FRASE_SEM_ACESSO,
  modelosDaVista,
  urlDoFrag,
} from "./vista-3d";

const lidos = (est: string | null, arq: string | null = null) => ({ estruturalUploadId: est, arquiteturaUploadId: arq });

describe("modelosDaVista", () => {
  it("estrutura e arquitetura convertidas: abrem as duas, a estrutura primeiro, pela rota do .frag", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto", a1: "pronto" } }, true);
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
    expect(modelosDaVista(lidos("e1"), { acesso: true, situacao: {} }, true)).toEqual({ abrir: [], aviso: FRASE_NAO_CONVERTIDO });
    expect(FRASE_NAO_CONVERTIDO).toBe("O modelo ainda não foi convertido para o visualizador.");
  });

  it("estrutura na fila ou convertendo: a mesma frase, com o aviso de recarregar", () => {
    const r = modelosDaVista(lidos("e1"), { acesso: true, situacao: { e1: "convertendo" } }, true);
    expect(r.aviso).toBe(FRASE_CONVERTENDO);
    expect(r.aviso!.startsWith(FRASE_NAO_CONVERTIDO)).toBe(true);
  });

  it("só a arquitetura sem .frag: abre a estrutura e avisa", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto", a1: "nao_convertido" } }, true);
    expect(r.abrir.map((m) => m.modeloId)).toEqual(["e1"]);
    expect(r.aviso).toBe(FRASE_ARQUITETURA_NAO_CONVERTIDA);
  });

  it("sem acesso ao visualizador: nada abre, mesmo convertido, e a frase diz o motivo", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: false, situacao: { e1: "pronto", a1: "pronto" } }, true);
    expect(r).toEqual({ abrir: [], aviso: FRASE_SEM_ACESSO });
  });
  it("estrutura sem .frag e arquitetura convertida: nada abre (a arquitetura viraria a base da cena e levaria as setas para longe)", () => {
    for (const e1 of ["nao_convertido", "convertendo"] as const) {
      const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1, a1: "pronto" } }, true);
      expect(r.abrir).toEqual([]);
      expect(r.aviso).toBe(e1 === "convertendo" ? FRASE_CONVERTENDO : FRASE_NAO_CONVERTIDO);
    }
  });

  it("arquitetura que o estudo não usou (origens diferentes): abre só a estrutura, sem aviso da arquitetura", () => {
    const r = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto", a1: "pronto" } }, false);
    expect(r).toEqual({ abrir: [{ modeloId: "e1", url: "/api/coordenacao/frag/e1" }], aviso: null });
    const semFrag = modelosDaVista(lidos("e1", "a1"), { acesso: true, situacao: { e1: "pronto" } }, false);
    expect(semFrag.aviso).toBeNull();
  });
});

describe("abrirModelos", () => {
  const modelos = ["e1", "a1"].map((modeloId) => ({ modeloId, url: urlDoFrag(modeloId) }));
  const carregar = (falha: string | null, pedidos: string[]) => async (m: { modeloId: string }) => {
    pedidos.push(m.modeloId);
    if (m.modeloId === falha) throw new Error("não abriu");
  };

  it("abre na ordem, sem frase", async () => {
    const pedidos: string[] = [];
    expect(await abrirModelos(modelos, carregar(null, pedidos))).toBeNull();
    expect(pedidos).toEqual(["e1", "a1"]);
  });

  it("a estrutura falhou: a arquitetura nem é pedida, e a frase diz que só há caixas e setas", async () => {
    const pedidos: string[] = [];
    expect(await abrirModelos(modelos, carregar("e1", pedidos))).toBe(FRASE_MODELO_NAO_ABRIU);
    expect(pedidos).toEqual(["e1"]);
  });

  it("só a arquitetura falhou: a estrutura fica na vista, e a frase diz isso", async () => {
    expect(await abrirModelos(modelos, carregar("a1", []))).toBe(FRASE_ARQUITETURA_NAO_ABRIU);
  });
});
