import { describe, expect, it } from "vitest";

import { entradasComAprovacaoDoAutor, FERRAMENTAS_COM_APROVACAO_DE_LEITURAS } from "./leituras-schema";

const ap = (por: string) => ({ assinatura: "L", por, em: "2026-12-25T10:00:00.000Z" });

describe("entradasComAprovacaoDoAutor", () => {
  it.each(FERRAMENTAS_COM_APROVACAO_DE_LEITURAS)("%s: a aprovação de quem salva fica", (key) => {
    const e = { v0: 30, aprovacaoLeituras: ap("Ana") };
    expect(entradasComAprovacaoDoAutor(key, e, "Ana")).toEqual(e);
  });

  it.each(FERRAMENTAS_COM_APROVACAO_DE_LEITURAS)("%s: a aprovação com outro nome sai; o resto das entradas fica", (key) => {
    expect(entradasComAprovacaoDoAutor(key, { v0: 30, aprovacaoLeituras: ap("Bruno") }, "Ana")).toEqual({ v0: 30 });
  });

  it("aprovação sem forma sai também", () => {
    expect(entradasComAprovacaoDoAutor("vento-arco-nbr6123-2023", { v0: 30, aprovacaoLeituras: "Ana" }, "Ana")).toEqual({ v0: 30 });
  });

  it("outras ferramentas e entradas sem aprovação: intactas", () => {
    const e = { v0: 30, aprovacaoLeituras: ap("Bruno") };
    expect(entradasComAprovacaoDoAutor("vento-nbr6123-2023", e, "Ana")).toBe(e);
    const sem = { v0: 30 };
    expect(entradasComAprovacaoDoAutor("vento-galpao-nbr6123-2023", sem, "Ana")).toBe(sem);
  });
});
