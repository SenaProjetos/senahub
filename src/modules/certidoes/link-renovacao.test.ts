import { describe, expect, it } from "vitest";
import { dominioDoLink, linkRenovacaoValido, normalizarLinkRenovacao } from "./link-renovacao";
import { certidaoSchema, editarCertidaoSchema } from "./schemas";

describe("normalizarLinkRenovacao", () => {
  it("vazio vira null", () => {
    expect(normalizarLinkRenovacao("")).toBeNull();
    expect(normalizarLinkRenovacao("   ")).toBeNull();
    expect(normalizarLinkRenovacao(undefined)).toBeNull();
  });

  it("sem protocolo ganha https://", () => {
    expect(normalizarLinkRenovacao(" www.gov.br/pgfn ")).toBe("https://www.gov.br/pgfn");
  });

  it("porta não é protocolo", () => {
    expect(normalizarLinkRenovacao("www.gov.br:8080/x")).toBe("https://www.gov.br:8080/x");
  });

  it("mantém o protocolo digitado", () => {
    expect(normalizarLinkRenovacao("http://consulta-crf.caixa.gov.br")).toBe("http://consulta-crf.caixa.gov.br");
    expect(normalizarLinkRenovacao("javascript:alert(1)")).toBe("javascript:alert(1)");
  });
});

describe("linkRenovacaoValido", () => {
  it("aceita http e https com domínio", () => {
    expect(linkRenovacaoValido("https://www.tst.jus.br/certidao1")).toBe(true);
    expect(linkRenovacaoValido("http://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf")).toBe(true);
  });

  it("recusa outros protocolos", () => {
    expect(linkRenovacaoValido("javascript:alert(1)")).toBe(false);
    expect(linkRenovacaoValido("data:text/html,oi")).toBe(false);
    expect(linkRenovacaoValido("ftp://arquivos.gov.br")).toBe(false);
  });

  it("recusa usuário e senha no endereço", () => {
    expect(linkRenovacaoValido("https://joao:senha@site.gov.br")).toBe(false);
  });

  it("recusa texto que não é endereço", () => {
    expect(linkRenovacaoValido("https://site do órgão")).toBe(false);
    expect(linkRenovacaoValido("https://receita")).toBe(false);
  });
});

describe("dominioDoLink", () => {
  it("tira o www", () => {
    expect(dominioDoLink("https://www.gov.br/pgfn/pt-br")).toBe("gov.br");
    expect(dominioDoLink("https://cndt-certidao.tst.jus.br/inicio.faces")).toBe("cndt-certidao.tst.jus.br");
  });
});

describe("schemas da certidão", () => {
  const base = { tipoId: "t", validade: "2026-12-31" };

  it("grava o link normalizado e vazio como null", () => {
    expect(certidaoSchema.parse({ ...base, linkRenovacao: "www.gov.br/x" }).linkRenovacao).toBe("https://www.gov.br/x");
    expect(certidaoSchema.parse({ ...base, linkRenovacao: "" }).linkRenovacao).toBeNull();
    expect(certidaoSchema.parse(base).linkRenovacao).toBeNull();
  });

  it("recusa link inválido no cadastro e na edição", () => {
    expect(certidaoSchema.safeParse({ ...base, linkRenovacao: "javascript:alert(1)" }).success).toBe(false);
    expect(editarCertidaoSchema.safeParse({ id: "c", linkRenovacao: "site do órgão" }).success).toBe(false);
  });

  it("endereço longo demais diz o motivo certo", () => {
    const r = certidaoSchema.safeParse({ ...base, linkRenovacao: `https://www.gov.br/${"a".repeat(500)}` });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/até 500 caracteres/);
  });
});
