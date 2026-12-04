import { describe, expect, it } from "vitest";
import { chaveDaMemoria, sugerirItem, type ItemSugestao } from "./sugestao";

const it_ = (codigo: string, nome: string, disciplinaCatalogoId: string | null, ativo = true): ItemSugestao => ({ codigo, nome, disciplinaCatalogoId, ativo });
const itens = [
  it_("GEN", "Fora do dicionário", null),
  it_("EST·MOD·SUP", "Modelagem superestrutura", "est"),
  it_("EST·MOD·FUN", "Modelagem de fundação", "est"),
  it_("EST·DOC·SUP", "Elaboração de pranchas da superestrutura", "est"),
  it_("ELE·DOC·GER", "Elaboração de pranchas", "ele"),
  it_("HID·DOC·GER", "Elaboração de pranchas", "hid"),
  it_("HID·VEL·GER", "Tarefa antiga", "hid", false),
  it_("GER·RCL·GER", "Reunião com o cliente", null),
];
const sem = {};

describe("sugestão de tarefa do dicionário pelo nome", () => {
  it("usa a disciplina da linha para desempatar nomes iguais", () => {
    expect(sugerirItem({ nome: "Elaboração de pranchas", disciplinaCatalogoId: "hid", tipoEap: "atv" }, itens, sem)).toEqual({ codigo: "HID·DOC·GER", como: "exato" });
  });
  it("sem disciplina, nome ambíguo não sugere", () => {
    expect(sugerirItem({ nome: "Elaboração de pranchas", disciplinaCatalogoId: null, tipoEap: "atv" }, itens, sem)).toEqual({ codigo: "GEN", como: "nenhum" });
  });
  it("sem disciplina, nome exato e único sugere", () => {
    expect(sugerirItem({ nome: "modelagem superestrutura", disciplinaCatalogoId: null, tipoEap: "atv" }, itens, sem)).toEqual({ codigo: "EST·MOD·SUP", como: "exato" });
  });
  it("nome parecido dentro da disciplina", () => {
    expect(sugerirItem({ nome: "Modelagem da superestrutura", disciplinaCatalogoId: "est", tipoEap: "atv" }, itens, sem)).toEqual({ codigo: "EST·MOD·SUP", como: "parecido" });
  });
  it("itens sem disciplina valem em qualquer disciplina", () => {
    expect(sugerirItem({ nome: "Reunião com o cliente", disciplinaCatalogoId: "est", tipoEap: "atv" }, itens, sem).codigo).toBe("GER·RCL·GER");
  });
  it("a memória vence o reconhecimento", () => {
    const memoria = { [chaveDaMemoria("Modelagem da superestrutura", "est")]: "EST·MOD·FUN" };
    expect(sugerirItem({ nome: "Modelagem da superestrutura", disciplinaCatalogoId: "est", tipoEap: "atv" }, itens, memoria)).toEqual({ codigo: "EST·MOD·FUN", como: "lembrado" });
  });
  it("marco sugere GEN", () => {
    expect(sugerirItem({ nome: "Modelagem superestrutura", disciplinaCatalogoId: "est", tipoEap: "mrc" }, itens, sem)).toEqual({ codigo: "GEN", como: "marco" });
  });
  it("item inativo nunca é sugerido", () => {
    expect(sugerirItem({ nome: "Tarefa antiga", disciplinaCatalogoId: "hid", tipoEap: "atv" }, itens, sem)).toEqual({ codigo: "GEN", como: "nenhum" });
  });
});

describe("sugestão: memória e parecido ambíguo", () => {
  it("memória apontando para GEN não vale: o reconhecimento decide (o item criado depois aparece)", () => {
    const memoria = { [chaveDaMemoria("Modelagem superestrutura", "est")]: "GEN" };
    expect(sugerirItem({ nome: "Modelagem superestrutura", disciplinaCatalogoId: "est", tipoEap: "atv" }, itens, memoria)).toEqual({ codigo: "EST·MOD·SUP", como: "exato" });
  });
  it("parecido com mais de um candidato não chuta", () => {
    const varios = [...itens, it_("EST·MOD·INF", "Modelagem infraestrutura", "est")];
    expect(sugerirItem({ nome: "Modelagem", disciplinaCatalogoId: "est", tipoEap: "atv" }, varios, sem)).toEqual({ codigo: "GEN", como: "nenhum" });
  });
});
