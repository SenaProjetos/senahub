import { describe, expect, it } from "vitest";
import { alcanceDoRelatorio } from "./alcance";

const base = { superUsuario: false, ehSocio: false, escopoGlobal: false, coordenador: false, podeVerCusto: false, podeVerDatas: true };

describe("alcanceDoRelatorio", () => {
  it("projetista: só os projetos dele e só as próprias horas", () => {
    expect(alcanceDoRelatorio(base)).toEqual({ projetos: "escopo", pessoas: "so_eu", custo: false, datas: true });
  });

  it("sócio vê a empresa toda e todas as pessoas", () => {
    expect(alcanceDoRelatorio({ ...base, ehSocio: true, podeVerCusto: true })).toEqual({
      projetos: "todos",
      pessoas: "todas",
      custo: true,
      datas: true,
    });
  });

  it("coordenador sem escopo global: projetos dele, mas vê as pessoas", () => {
    expect(alcanceDoRelatorio({ ...base, coordenador: true })).toMatchObject({ projetos: "escopo", pessoas: "todas" });
  });

  it("escopo global sem ser coordenador: empresa toda, só as próprias horas por pessoa", () => {
    expect(alcanceDoRelatorio({ ...base, escopoGlobal: true })).toMatchObject({ projetos: "todos", pessoas: "so_eu" });
  });

  it("superusuário vê tudo; datas seguem a permissão de datas", () => {
    expect(alcanceDoRelatorio({ ...base, superUsuario: true, podeVerCusto: true, podeVerDatas: false })).toEqual({
      projetos: "todos",
      pessoas: "todas",
      custo: true,
      datas: false,
    });
  });
});
