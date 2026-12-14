import { describe, expect, it } from "vitest";
import { diferencaDeMembros, membrosDesejadosDoProjeto } from "./membros-canais";

const ordenar = (xs: { canalId: string; userId: string }[]) =>
  [...xs].sort((a, b) => (a.canalId + a.userId).localeCompare(b.canalId + b.userId));

describe("membrosDesejadosDoProjeto", () => {
  it("projeto junta equipe, responsáveis de todas as disciplinas e globais; disciplina só os seus e globais", () => {
    const r = membrosDesejadosDoProjeto(
      {
        membros: ["coord"],
        disciplinas: [
          { id: "d1", responsaveis: ["ana"] },
          { id: "d2", responsaveis: ["bruno", "ana"] },
          { id: "d3", responsaveis: [] },
        ],
      },
      ["socio"],
    );
    expect([...r.projeto].sort()).toEqual(["ana", "bruno", "coord", "socio"]);
    expect([...r.disciplinas.get("d1")!].sort()).toEqual(["ana", "socio"]);
    expect([...r.disciplinas.get("d2")!].sort()).toEqual(["ana", "bruno", "socio"]);
    expect([...r.disciplinas.get("d3")!]).toEqual(["socio"]);
  });

  it("sem disciplina, o projeto fica com a equipe e os globais", () => {
    const r = membrosDesejadosDoProjeto({ membros: ["a", "a"], disciplinas: [] }, []);
    expect([...r.projeto]).toEqual(["a"]);
    expect(r.disciplinas.size).toBe(0);
  });
});

describe("diferencaDeMembros", () => {
  it("adiciona quem falta e remove quem sobra, canal a canal", () => {
    const desejados = new Map([
      ["c1", new Set(["a", "b"])],
      ["c2", new Set(["a"])],
    ]);
    const r = diferencaDeMembros(desejados, [
      { canalId: "c1", userId: "a" },
      { canalId: "c1", userId: "x" },
      { canalId: "c2", userId: "a" },
    ]);
    expect(ordenar(r.adicionados)).toEqual([{ canalId: "c1", userId: "b" }]);
    expect(ordenar(r.removidos)).toEqual([{ canalId: "c1", userId: "x" }]);
  });

  it("canal desejado sem ninguém hoje recebe todos", () => {
    const r = diferencaDeMembros(new Map([["c1", new Set(["a", "b"])]]), []);
    expect(ordenar(r.adicionados)).toEqual([
      { canalId: "c1", userId: "a" },
      { canalId: "c1", userId: "b" },
    ]);
    expect(r.removidos).toEqual([]);
  });

  it("canal desejado vazio remove todos os atuais", () => {
    const r = diferencaDeMembros(new Map([["c1", new Set<string>()]]), [{ canalId: "c1", userId: "a" }]);
    expect(r.removidos).toEqual([{ canalId: "c1", userId: "a" }]);
  });

  it("membro de canal fora do desejado nunca é removido", () => {
    const r = diferencaDeMembros(new Map([["c1", new Set(["a"])]]), [
      { canalId: "c1", userId: "a" },
      { canalId: "outro", userId: "z" },
    ]);
    expect(r).toEqual({ adicionados: [], removidos: [] });
  });
});
