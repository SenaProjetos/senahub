import { describe, expect, it } from "vitest";
import { disciplinaPelaSigla } from "./carga";

const siglas = [
  { sigla: "SEG", categoria: "disciplina", oficial: true, versaoDesde: 1, versaoAte: 1, disciplinaCatalogoId: "cftv" },
  { sigla: "SEG", categoria: "disciplina", oficial: true, versaoDesde: 2, versaoAte: null, disciplinaCatalogoId: "seguranca" },
  { sigla: "SPD", categoria: "disciplina", oficial: true, versaoDesde: 1, versaoAte: 1, disciplinaCatalogoId: "spda" },
  { sigla: "PDA", categoria: "disciplina", oficial: true, versaoDesde: 2, versaoAte: null, disciplinaCatalogoId: "spda" },
  { sigla: "INC", categoria: "disciplina", oficial: false, versaoDesde: 1, versaoAte: null, disciplinaCatalogoId: "pci" },
  { sigla: "LOG", categoria: "disciplina", oficial: true, versaoDesde: 1, versaoAte: null, disciplinaCatalogoId: "cabeamento" },
  { sigla: "AGF", categoria: "subdisciplina", oficial: true, versaoDesde: 2, versaoAte: null, disciplinaCatalogoId: null },
];
const disciplinas = [
  { id: "cftv", versaoDesde: 1, versaoAte: 1 },
  { id: "seguranca", versaoDesde: 2, versaoAte: null },
  { id: "spda", versaoDesde: 1, versaoAte: null },
  { id: "pci", versaoDesde: 1, versaoAte: null },
  { id: "cabeamento", versaoDesde: 1, versaoAte: 1 },
];

describe("disciplina pela sigla oficial na versão", () => {
  it("na v2, SEG é Segurança e Alarme, não o CFTV antigo", () => {
    expect(disciplinaPelaSigla("SEG", 2, siglas, disciplinas)).toBe("seguranca");
    expect(disciplinaPelaSigla("SEG", 1, siglas, disciplinas)).toBe("cftv");
  });
  it("PDA resolve SPDA na v2", () => expect(disciplinaPelaSigla("PDA", 2, siglas, disciplinas)).toBe("spda"));
  it("sinônimo não resolve", () => expect(disciplinaPelaSigla("INC", 2, siglas, disciplinas)).toBeNull());
  it("disciplina encerrada na versão não resolve", () => expect(disciplinaPelaSigla("LOG", 2, siglas, disciplinas)).toBeNull());
  it("subdisciplina não resolve", () => expect(disciplinaPelaSigla("AGF", 2, siglas, disciplinas)).toBeNull());
});
