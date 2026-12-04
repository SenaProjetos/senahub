import { describe, expect, it } from "vitest";
import { ehContaPrincipal } from "./conta-principal";

describe("conta principal (R17 do dicionário de tarefas)", () => {
  it("superusuário é conta principal", () => {
    expect(ehContaPrincipal({ superUsuario: true, ehSocio: false })).toBe(true);
  });
  it("sócio ativo é conta principal", () => {
    expect(ehContaPrincipal({ superUsuario: false, ehSocio: true })).toBe(true);
  });
  it("os demais não são, qualquer que seja o perfil", () => {
    expect(ehContaPrincipal({ superUsuario: false, ehSocio: false })).toBe(false);
  });
});
