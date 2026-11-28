import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma/client";
import { valorDaLinha } from "./valor-da-linha";

describe("valorDaLinha (campo da foto de volta para o Prisma)", () => {
  it("pausas: nulo vira DbNull, lista segue lista", () => {
    const lista = [{ aposDias: 2, retomaEm: "2026-10-20" }];
    expect(valorDaLinha("pausas", null)).toBe(Prisma.DbNull);
    expect(valorDaLinha("pausas", undefined)).toBe(Prisma.DbNull);
    expect(valorDaLinha("pausas", lista)).toBe(lista);
  });

  it("trechosPrevistos (linha recriada): nulo vira DbNull", () => {
    expect(valorDaLinha("trechosPrevistos", null)).toBe(Prisma.DbNull);
  });

  it("data em texto vira Date; nula fica nula", () => {
    expect(valorDaLinha("restricaoData", "2026-10-20T00:00:00.000Z")).toEqual(new Date("2026-10-20T00:00:00.000Z"));
    expect(valorDaLinha("restricaoData", null)).toBeNull();
  });

  it("os outros campos passam como vieram", () => {
    expect(valorDaLinha("nome", "Fundação")).toBe("Fundação");
    expect(valorDaLinha("disciplinaId", null)).toBeNull();
  });
});
