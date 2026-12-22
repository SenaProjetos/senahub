import { describe, expect, it } from "vitest";
import {
  assinaturaDoItem,
  pendentesDeConfirmacao,
  ROTULO_ITEM_CONFIRMAVEL,
  ROTULO_ITEM_CONFIRMAVEL_GALPAO,
  type Confirmacao,
} from "./confirmacoes";

const confirmar = (item: Parameters<typeof assinaturaDoItem>[0], valor: unknown): Confirmacao => ({
  assinatura: assinaturaDoItem(item, valor),
  por: "Eng. Teste",
  em: "2026-12-16T10:00:00.000Z",
});

describe("assinaturaDoItem", () => {
  it("reordenar as chaves de um objeto não muda a assinatura (também aninhado)", () => {
    const a = { tipo: "talude", dt: 12, thetaGraus: 15, extra: { b: 1, a: [2, { y: 1, x: 2 }] } };
    const b = { extra: { a: [2, { x: 2, y: 1 }], b: 1 }, thetaGraus: 15, dt: 12, tipo: "talude" };
    expect(assinaturaDoItem("s1_0", a)).toBe(assinaturaDoItem("s1_0", b));
  });

  it("valor diferente ou item diferente muda a assinatura; a ordem de um array conta", () => {
    expect(assinaturaDoItem("v0", 30)).not.toBe(assinaturaDoItem("v0", 35));
    expect(assinaturaDoItem("s1_0", { tipo: "plano" })).not.toBe(assinaturaDoItem("s1_90", { tipo: "plano" }));
    expect(assinaturaDoItem("faixas", [1, 2])).not.toBe(assinaturaDoItem("faixas", [2, 1]));
  });
});

describe("pendentesDeConfirmacao", () => {
  it("confirmar V0 30 e depois mudar para 35: v0 volta a pendente", () => {
    const confirmados = { v0: confirmar("v0", 30) };
    expect(pendentesDeConfirmacao({ v0: 30 }, confirmados)).toEqual([]);
    expect(pendentesDeConfirmacao({ v0: 35 }, confirmados)).toEqual(["v0"]);
  });

  it("item sem confirmação é pendente; item ausente dos atuais não entra; ordem fixa", () => {
    const atuais = { eixos: { angulo: 0 }, v0: 30, s1_90: { tipo: "plano" }, cota_terreno: 0 };
    const confirmados = { s1_90: confirmar("s1_90", { tipo: "plano" }) };
    expect(pendentesDeConfirmacao(atuais, confirmados)).toEqual(["v0", "eixos", "cota_terreno"]);
  });

  it("confirmação de outro item com o mesmo valor não vale", () => {
    const confirmados = { s1_0: confirmar("s1_90", { tipo: "plano" }) };
    expect(pendentesDeConfirmacao({ s1_0: { tipo: "plano" } }, confirmados)).toEqual(["s1_0"]);
  });
});

describe("rótulos dos itens", () => {
  it("o edifício mantém o rótulo detalhado das escolhas; o galpão tem o próprio", () => {
    expect(ROTULO_ITEM_CONFIRMAVEL.escolhas).toBe("Escolhas (categoria, S3, turbulência, vizinhança, fv, Ct e sistema estrutural)");
    expect(ROTULO_ITEM_CONFIRMAVEL_GALPAO.escolhas).toBe("Escolhas (categoria, classe, S3 e demais parâmetros do cálculo)");
    expect(ROTULO_ITEM_CONFIRMAVEL_GALPAO.cpi).toBe("Pressão interna (cpi)");
    expect(ROTULO_ITEM_CONFIRMAVEL_GALPAO.v0).toBe(ROTULO_ITEM_CONFIRMAVEL.v0);
  });
});

describe("escolhas e cpi do galpão", () => {
  it("mudar uma escolha ou o cpi depois de confirmar: a confirmação caduca", () => {
    const escolhas = { categoria: "II", classe: "B", grupoS3: "3", ct: 0.02 };
    const cpi = { tipo: "quatro_faces" };
    const confirmados = { escolhas: confirmar("escolhas", escolhas), cpi: confirmar("cpi", cpi) };
    expect(pendentesDeConfirmacao({ escolhas, cpi }, confirmados)).toEqual([]);
    expect(pendentesDeConfirmacao({ escolhas: { ...escolhas, classe: "C" }, cpi }, confirmados)).toEqual(["escolhas"]);
    expect(pendentesDeConfirmacao({ escolhas, cpi: { tipo: "estanque" } }, confirmados)).toEqual(["cpi"]);
  });
});
