import { describe, expect, it } from "vitest";
import { Square } from "lucide-react";
import { agruparPorAssunto } from "./galeria";
import { FERRAMENTAS, type FerramentaMeta } from "./registry";

const meta = (key: string, assunto?: string): FerramentaMeta => ({
  key,
  nome: key,
  descricao: key,
  disciplina: "Estrutural",
  tipo: "completa",
  exportaveis: [],
  icon: Square,
  ...(assunto ? { assunto } : {}),
});

describe("agruparPorAssunto", () => {
  it("as do mesmo assunto ficam juntas sob o assunto; sem assunto fica na lista solta, primeiro", () => {
    const blocos = agruparPorAssunto([meta("viga"), meta("vento-edificio", "Vento"), meta("pilar"), meta("vento-galpao", "Vento")]);
    expect(blocos).toEqual([
      { assunto: null, ferramentas: [meta("viga"), meta("pilar")] },
      { assunto: "Vento", ferramentas: [meta("vento-edificio", "Vento"), meta("vento-galpao", "Vento")] },
    ]);
  });

  it("assuntos diferentes viram blocos diferentes, na ordem em que aparecem", () => {
    const blocos = agruparPorAssunto([meta("a", "Vento"), meta("b", "Concreto"), meta("c", "Vento")]);
    expect(blocos.map((b) => [b.assunto, b.ferramentas.map((f) => f.key)])).toEqual([
      ["Vento", ["a", "c"]],
      ["Concreto", ["b"]],
    ]);
  });

  it("sem nenhuma ferramenta, nenhum bloco; só soltas, um bloco solto", () => {
    expect(agruparPorAssunto([])).toEqual([]);
    expect(agruparPorAssunto([meta("x")])).toEqual([{ assunto: null, ferramentas: [meta("x")] }]);
  });

  it("no catálogo, o Estrutural tem o bloco Vento com as quatro calculadoras de vento, no mesmo grupo", () => {
    const vento = agruparPorAssunto(FERRAMENTAS.filter((f) => f.disciplina === "Estrutural")).find((b) => b.assunto === "Vento");
    expect(vento?.ferramentas.map((f) => f.key)).toEqual([
      "vento-nbr6123-2023",
      "vento-galpao-nbr6123-2023",
      "vento-cobertura-isolada-nbr6123-2023",
      "vento-arco-nbr6123-2023",
    ]);
  });
});
