import { describe, expect, it } from "vitest";
import type { SecaoBriefing } from "./briefing-schema";
import {
  catalogoDoTermo,
  catalogoSemSecao,
  incluirNoProjeto,
  rotuloDasDisciplinas,
  secoesForaDoProjeto,
  separarTermos,
  tirarDisciplina,
} from "./secao-disciplina";

const catalogo = ["Arquitetura", "Elétrico", "Hidrossanitário", "Climatização"];

const secoes: SecaoBriefing[] = [
  { id: "geral", titulo: "Dados Gerais", campos: [] },
  { id: "ele", titulo: "Projeto Elétrico", disciplinas: ["eletric"], campos: [] },
  { id: "cli", titulo: "Climatização", disciplinas: ["Climatização"], campos: [] },
];

describe("disciplinas da seção", () => {
  it("o termo antigo mostra a que disciplina do catálogo corresponde, sem acento nem caixa", () => {
    expect(catalogoDoTermo("eletric", catalogo)).toEqual(["Elétrico"]);
    expect(catalogoDoTermo("elétirco", catalogo)).toEqual([]);
  });

  it("o seletor oferece só o que nenhum termo já cobre", () => {
    expect(catalogoSemSecao(["eletric", "Climatização"], catalogo)).toEqual(["Arquitetura", "Hidrossanitário"]);
  });

  it("separa o que está no catálogo dos sinônimos que não pegam nada", () => {
    expect(separarTermos(["hidro", "sanit", "esgoto"], catalogo)).toEqual({ disciplinas: ["Hidrossanitário"], outros: ["esgoto"] });
    expect(separarTermos(undefined, catalogo)).toEqual({ disciplinas: [], outros: [] });
  });

  it("rótulo usa o nome do catálogo; sem nenhum, mostra os termos", () => {
    expect(rotuloDasDisciplinas(["eletric", "ppci"], catalogo)).toEqual(["Elétrico"]);
    expect(rotuloDasDisciplinas(["ppci"], catalogo)).toEqual(["ppci"]);
    expect(rotuloDasDisciplinas(undefined, catalogo)).toEqual([]);
  });

  it("tirar a última disciplina leva junto os sinônimos", () => {
    expect(tirarDisciplina(["climati", "hvac"], "Climatização", catalogo)).toEqual([]);
  });

  it("tirar uma disciplina mantém as outras, inclusive a que vinha do mesmo termo", () => {
    expect(tirarDisciplina(["eletric", "Climatização", "hvac"], "Climatização", catalogo)).toEqual(["eletric", "hvac"]);
    // "a" pega várias: tirar uma troca o termo pelos nomes das demais.
    expect(tirarDisciplina(["ico"], "Elétrico", ["Elétrico", "Acústico"])).toEqual(["Acústico"]);
  });
});

describe("seções fora do projeto", () => {
  it("são as de disciplina que o projeto não tem", () => {
    expect(secoesForaDoProjeto(["Elétrico"], secoes).map((s) => s.id)).toEqual(["cli"]);
    expect(secoesForaDoProjeto([], secoes)).toEqual([]);
  });

  it("incluir tira a condição só daquela seção, sem mexer na ordem", () => {
    const depois = incluirNoProjeto(secoes, "cli");
    expect(depois.map((s) => s.id)).toEqual(["geral", "ele", "cli"]);
    expect(depois[2].disciplinas).toBeUndefined();
    expect(depois[1].disciplinas).toEqual(["eletric"]);
    expect(secoesForaDoProjeto(["Elétrico"], depois)).toEqual([]);
  });
});
