import { describe, expect, it } from "vitest";
import { AVISO_TAB6_AB_ACIMA_DE_4 } from "./galpao/zonas";
import { galpaoDeReferencia } from "./galpao/galpao-de-teste";
import { leiturasDoGalpao } from "./galpao/leituras";
import type { Leitura } from "./leituras";
import { secaoLeituras, TITULO_SECAO_LEITURAS } from "./memoria-leituras";

const APROVACAO = { por: "Fulano", em: "2026-12-25T14:30:00.000Z", justificativa: "Galpão longo: a linha de 2 a 4 vale." };

const INTERPOLACAO: Leitura = {
  chave: "tab7.ce",
  tabela: "Tab. 7",
  tipo: "interpolacao",
  grandeza: "Ce em θ",
  entrada: "θ = 8,0°",
  base: "θ 5° e 10°",
  resultado: "EFI −1,08; FH −0,52",
};

describe("secaoLeituras", () => {
  it("título, a tabela com tabela, tipo, grandeza, entrada, base e resultado", () => {
    const s = secaoLeituras([INTERPOLACAO], APROVACAO);
    expect(s.titulo).toBe(TITULO_SECAO_LEITURAS);
    expect(TITULO_SECAO_LEITURAS).toBe("Interpolações, extrapolações e extensões");
    expect(s.tabelas).toEqual([
      {
        colunas: ["Tabela", "Tipo", "Grandeza", "Entrada", "Base", "Resultado"],
        linhas: [["Tab. 7", "Interpolação", "Ce em θ", "θ = 8,0°", "θ 5° e 10°", "EFI −1,08; FH −0,52"]],
      },
    ]);
  });

  it("a linha da aprovação (data de São Paulo) e a justificativa", () => {
    const p = secaoLeituras([INTERPOLACAO], APROVACAO).paragrafos!.join("\n");
    expect(p).toContain("Ciente e aprovado pelo responsável técnico: Fulano, em 25/12/2026, 11:30");
    expect(p).toContain(`Justificativa: ${APROVACAO.justificativa}`);
  });

  it("sem justificativa, a linha dela não sai", () => {
    const p = secaoLeituras([INTERPOLACAO], { por: "Fulano", em: APROVACAO.em }).paragrafos!.join("\n");
    expect(p).not.toContain("Justificativa");
  });

  it("o texto das extensões e extrapolações sai por extenso", () => {
    const ls = leiturasDoGalpao(galpaoDeReferencia({ a: 150, b: 30 }));
    const s = secaoLeituras(ls, APROVACAO);
    expect(s.paragrafos!.join("\n")).toContain(AVISO_TAB6_AB_ACIMA_DE_4);
    expect(s.tabelas![0]!.linhas.some((l) => l[1] === "Extrapolação")).toBe(true);
  });

  it("sem aprovação registrada, diz que falta e não diz que foi conferido", () => {
    const p = secaoLeituras([INTERPOLACAO], null).paragrafos!.join("\n");
    expect(p).toContain("Aprovação do responsável técnico: pendente.");
    expect(p).not.toContain("conferido pelo responsável técnico");
  });

  it("com aprovação, diz que cada leitura foi conferida pelo responsável técnico", () => {
    expect(secaoLeituras([INTERPOLACAO], APROVACAO).paragrafos!.join("\n")).toContain(
      "Cada um foi conferido pelo responsável técnico.",
    );
  });
});
