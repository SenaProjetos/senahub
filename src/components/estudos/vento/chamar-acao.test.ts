import { describe, expect, it } from "vitest";

import { chamarAcao } from "./chamar-acao";

describe("chamarAcao", () => {
  it("resposta do servidor passa como veio (certo e erro de negócio)", async () => {
    expect(await chamarAcao(async () => ({ ok: true as const, data: 3 }), "falhou")).toEqual({ ok: true, data: 3 });
    expect(await chamarAcao(async () => ({ ok: false as const, error: "Sem permissão." }), "falhou")).toEqual({ ok: false, error: "Sem permissão." });
  });

  it("queda de rede, tempo esgotado ou resposta ilegível viram a frase dada, sem lançar", async () => {
    const cair = async () => {
      throw new TypeError("Failed to fetch");
    };
    expect(await chamarAcao(cair, "O servidor não respondeu.")).toEqual({ ok: false, error: "O servidor não respondeu." });
    expect(await chamarAcao(async () => undefined as never, "O servidor não respondeu.")).toEqual({ ok: false, error: "O servidor não respondeu." });
  });
});
