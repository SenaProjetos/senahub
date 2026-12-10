import { describe, expect, it } from "vitest";
import { z } from "zod";
import { email, FORMATO_EMAIL } from "./email";

describe("email", () => {
  it("tira espaço e passa para minúscula enquanto digita", () => {
    expect(email.mascarar(" Ana @Empresa.com ")).toBe("ana@empresa.com");
  });
  it("valida o formato; vazio é válido", () => {
    expect(email.validar("ana@empresa.com.br")).toBe(true);
    expect(email.validar("ana@empresa")).toBe(false);
    expect(email.validar("ana empresa.com")).toBe(false);
    expect(email.validar("")).toBe(true);
  });
  it("normaliza para minúscula aparada", () => {
    expect(email.normalizar("  Ana@Empresa.COM ")).toBe("ana@empresa.com");
  });
  it("aceita e recusa exatamente o que o z.string().email() do Zod aceita e recusa", () => {
    const zod = z.string().email();
    const casos = [
      "ana@empresa.com.br", "a@b.co", "ana.maria@empresa.com", "ana+tag@empresa.com", "o'neil@empresa.com",
      "ana_m-1@sub.empresa.com.br", "ana-@empresa.com", "ana@empresa-x.com", "1@2.br", "ANA@EMPRESA.COM",
      "ana@empresa", "ana empresa.com", "@empresa.com", "ana@", "ana@@empresa.com", ".ana@empresa.com",
      "ana.@empresa.com", "ana..maria@empresa.com", "ana@.empresa.com", "ana@empresa..com", "ana@-empresa.com",
      "ana@empresa.c", "ana@empresa.c0m", "ana@empresa.com.", "ana'@empresa.com", "ana@empresa_x.com",
      "ana@[127.0.0.1]", "\"ana\"@empresa.com", "joão@empresa.com", "ana@empresá.com", "ana@empresa.com ",
      "ana#x@empresa.com", "a@b.c.d.ee", "ana@123.com", "", " ",
    ];
    for (const c of casos) expect([c, FORMATO_EMAIL.test(c)]).toEqual([c, zod.safeParse(c).success]);
  });
});
