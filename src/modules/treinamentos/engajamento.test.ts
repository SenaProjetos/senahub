import { describe, expect, it } from "vitest";

import { alcanceDoEngajamento, desdeDoPeriodo, periodoDe, resumoDoVideo, resumoPorPessoa } from "./engajamento";

const d = (s: string) => new Date(s);

describe("alcanceDoEngajamento", () => {
  it("admin e RH veem todos; líder só a equipe; resto nada", () => {
    expect(alcanceDoEngajamento({ podeGerir: true, gereRh: false, lideradosAtivos: [] })).toEqual({ tipo: "todos" });
    expect(alcanceDoEngajamento({ podeGerir: false, gereRh: true, lideradosAtivos: ["a"] })).toEqual({ tipo: "todos" });
    expect(alcanceDoEngajamento({ podeGerir: false, gereRh: false, lideradosAtivos: ["a", "b"] })).toEqual({ tipo: "equipe", userIds: ["a", "b"] });
    expect(alcanceDoEngajamento({ podeGerir: false, gereRh: false, lideradosAtivos: [] })).toBeNull();
  });
});

describe("período", () => {
  it("só 30 e 90 valem; o resto é tudo", () => {
    expect(periodoDe("30")).toBe("30");
    expect(periodoDe("90")).toBe("90");
    expect(periodoDe("7")).toBe("tudo");
    expect(periodoDe(undefined)).toBe("tudo");
  });

  it("desde", () => {
    expect(desdeDoPeriodo("30", d("2026-11-30T12:00:00Z"))).toEqual(d("2026-10-31T12:00:00Z"));
    expect(desdeDoPeriodo("tudo", d("2026-11-30T12:00:00Z"))).toBeNull();
  });
});

describe("resumoDoVideo", () => {
  const publico = [
    { userId: "a", nome: "Ana" },
    { userId: "b", nome: "Beto" },
    { userId: "c", nome: "Caio" },
  ];
  const linhas = [
    { userId: "b", nome: "Beto", percentual: 40, concluido: false, ultimaVezEm: d("2026-11-29") },
    { userId: "a", nome: "Ana", percentual: 100, concluido: true, ultimaVezEm: d("2026-11-28") },
  ];

  it("conta, faz a média de quem abriu e põe quem nunca abriu no fim", () => {
    const r = resumoDoVideo(linhas, publico, true);
    expect(r).toMatchObject({ abriram: 2, concluiram: 1, mediaVista: 70, naoAssistiram: 1 });
    expect(r.pessoas.map((p) => p.nome)).toEqual(["Ana", "Beto", "Caio"]);
    expect(r.pessoas[2]).toMatchObject({ percentual: null, concluido: false, ultimaVezEm: null });
  });

  it("sem a lista de nunca abriu, a contagem continua", () => {
    const r = resumoDoVideo(linhas, publico, false);
    expect(r.pessoas.map((p) => p.nome)).toEqual(["Ana", "Beto"]);
    expect(r.naoAssistiram).toBe(1);
  });

  it("ninguém abriu: média nula", () => {
    expect(resumoDoVideo([], publico, true)).toMatchObject({ abriram: 0, concluiram: 0, mediaVista: null, naoAssistiram: 3 });
  });

  it("quem saiu (fora do público) conta no vídeo, mas não em 'não assistiram'", () => {
    const r = resumoDoVideo([...linhas, { userId: "x", nome: "Xavier", percentual: 10, concluido: false, ultimaVezEm: d("2026-11-01") }], publico, true);
    expect(r.abriram).toBe(3);
    expect(r.naoAssistiram).toBe(1);
  });
});

describe("resumoPorPessoa", () => {
  it("uma linha por pessoa do público, inclusive com zero", () => {
    const r = resumoPorPessoa(
      [
        { userId: "a", concluido: true, ultimaVezEm: d("2026-11-20") },
        { userId: "a", concluido: false, ultimaVezEm: d("2026-11-25") },
      ],
      [
        { userId: "b", nome: "Beto" },
        { userId: "a", nome: "Ana" },
      ],
    );
    expect(r).toEqual([
      { userId: "a", nome: "Ana", abertos: 2, concluidos: 1, ultimaVezEm: d("2026-11-25") },
      { userId: "b", nome: "Beto", abertos: 0, concluidos: 0, ultimaVezEm: null },
    ]);
  });
});
