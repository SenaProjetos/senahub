import { describe, expect, it } from "vitest";
import { podeAbrirRelatorios } from "./acesso";

const interno = { ativo: true, tipo: "interno" as const, mustChangePassword: false };

describe("podeAbrirRelatorios — o mesmo portão da página para a rota do Excel e o atalho", () => {
  it("interno com a permissão abre", () => {
    expect(podeAbrirRelatorios(interno, true)).toBe(true);
  });

  it("sem a permissão não abre, nem sócio (o piso de sócio não cobre planejamento:relatorios)", () => {
    expect(podeAbrirRelatorios(interno, false)).toBe(false);
  });

  it("senha a trocar, conta inativa ou externa não abrem", () => {
    expect(podeAbrirRelatorios({ ...interno, mustChangePassword: true }, true)).toBe(false);
    expect(podeAbrirRelatorios({ ...interno, ativo: false }, true)).toBe(false);
    expect(podeAbrirRelatorios({ ...interno, tipo: "externo" }, true)).toBe(false);
  });
});
