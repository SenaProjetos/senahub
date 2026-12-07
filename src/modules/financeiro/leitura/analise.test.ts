import { describe, expect, it } from "vitest";
import { type Candidato, documentoDoContato, type Entrada, formaPeloNome, motivoDuplicidade, tipoPelaEmpresa, maisFortesPrimeiro } from "./analise";

const EMPRESA = "11.222.333/0001-81";
const FORN = "99888777000166";

describe("tipo pela empresa", () => {
  it("empresa emitiu = receita; empresa tomadora = despesa", () => {
    expect(tipoPelaEmpresa(EMPRESA, "11222333000181", FORN)).toBe("receita");
    expect(tipoPelaEmpresa(EMPRESA, FORN, "11222333000181")).toBe("despesa");
  });
  it("sem a empresa no documento ou sem CNPJ configurado não decide", () => {
    expect(tipoPelaEmpresa(EMPRESA, FORN, null)).toBeNull();
    expect(tipoPelaEmpresa(null, "11222333000181", FORN)).toBeNull();
  });
});

describe("documento do contato", () => {
  it("despesa = emitente; receita = tomador", () => {
    expect(documentoDoContato("despesa", EMPRESA, FORN, "11222333000181")).toBe(FORN);
    expect(documentoDoContato("receita", EMPRESA, "11222333000181", FORN)).toBe(FORN);
  });
  it("sem o direto, o primeiro visto que não é a empresa nem o nosso lado", () => {
    expect(documentoDoContato("despesa", EMPRESA, null, null, ["11222333000181", FORN])).toBe(FORN);
    expect(documentoDoContato("despesa", EMPRESA, "11222333000181", null, ["11222333000181"])).toBeNull();
  });
  it("sem o CNPJ da empresa, dois documentos no texto não decidem; um só decide", () => {
    expect(documentoDoContato("despesa", null, null, null, ["11222333000181", FORN])).toBeNull();
    expect(documentoDoContato("despesa", null, null, null, [FORN, FORN])).toBe(FORN);
    expect(documentoDoContato("despesa", null, FORN, null, ["11222333000181"])).toBe(FORN);
  });
});

const base: Candidato = { status: "previsto", valorCentavos: 10000, vencimento: "2026-12-10", chaveNfe: null, numeroDocumento: null, contatoId: "f1" };
const entrada: Entrada = { valorCentavos: 10000, vencimento: "2026-12-14", chaveNfe: null, numeroDocumento: null, contatoId: "f1" };

describe("duplicidade", () => {
  it("mesma chave vale sem contato", () => {
    expect(motivoDuplicidade({ ...base, chaveNfe: "ABC", contatoId: null }, { ...entrada, chaveNfe: "abc", contatoId: null })).toBe("chave");
  });
  it("mesmo número e contato, ignorando zeros à esquerda", () => {
    expect(motivoDuplicidade({ ...base, status: "confirmado", numeroDocumento: "000123" }, { ...entrada, numeroDocumento: "123", valorCentavos: 1 })).toBe("numero");
  });
  it("valor + contato + vencimento a até 5 dias, só em aberto", () => {
    expect(motivoDuplicidade(base, entrada)).toBe("valor");
    expect(motivoDuplicidade(base, { ...entrada, vencimento: "2026-12-16" })).toBeNull();
    expect(motivoDuplicidade({ ...base, status: "confirmado" }, entrada)).toBeNull();
    expect(motivoDuplicidade(base, { ...entrada, contatoId: "f2" })).toBeNull();
  });
  it("cancelado nunca conta", () => {
    expect(motivoDuplicidade({ ...base, status: "cancelado", chaveNfe: "X" }, { ...entrada, chaveNfe: "X" })).toBeNull();
  });
});

describe("forma pelo nome", () => {
  const formas = [
    { id: "1", nome: "Boleto bancário" },
    { id: "2", nome: "Pix" },
  ];
  it("igual sem caixa, depois contém", () => {
    expect(formaPeloNome(formas, "PIX")?.id).toBe("2");
    expect(formaPeloNome(formas, "Boleto")?.id).toBe("1");
    expect(formaPeloNome(formas, "TED")).toBeNull();
    expect(formaPeloNome(formas, null)).toBeNull();
  });
});

describe("ordem dos duplicados", () => {
  it("chave antes de número antes de valor, estável dentro do motivo", () => {
    const r = maisFortesPrimeiro([
      { id: "v1", motivo: "valor" as const },
      { id: "n1", motivo: "numero" as const },
      { id: "v2", motivo: "valor" as const },
      { id: "c1", motivo: "chave" as const },
    ]);
    expect(r.map((x) => x.id)).toEqual(["c1", "n1", "v1", "v2"]);
  });
});
