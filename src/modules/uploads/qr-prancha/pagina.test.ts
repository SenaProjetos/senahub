import { describe, expect, it } from "vitest";
import { estadoDaPaginaQr } from "./pagina";

const liberadaEm = new Date("2026-12-02T12:00:00Z");
const base = {
  ativo: true,
  achou: true,
  clienteAtivo: true,
  absorvido: false,
  numeroUrl: 4,
  liberada: { numero: 4, liberadaEm, uploadId: "up4" },
  bloqueada: false,
  projeto: { codigo: "260029", nome: "Residencial Aurora" },
  prancha: { codigo: "260029-EST-EX-4001-DE", titulo: "Forma do térreo" },
};

describe("estadoDaPaginaQr", () => {
  it("folha lida é a liberada = vigente", () => {
    const e = estadoDaPaginaQr(base);
    expect(e.tipo).toBe("vigente");
    if (e.tipo !== "vigente") return;
    expect(e.vigente).toEqual({ numero: 4, liberadaEm });
    expect(e.uploadId).toBe("up4");
    expect(e.bloqueada).toBe(false);
  });

  it("folha antiga = substituída, com a vigente", () => {
    const e = estadoDaPaginaQr({ ...base, numeroUrl: 2 });
    expect(e.tipo).toBe("substituida");
  });

  it("sem revisão liberada = não liberada, sem arquivo", () => {
    const e = estadoDaPaginaQr({ ...base, liberada: null });
    expect(e).toEqual({ tipo: "nao_liberada", projeto: base.projeto, prancha: base.prancha });
  });

  it("função desligada, código inexistente ou cliente inativo = indisponível", () => {
    expect(estadoDaPaginaQr({ ...base, ativo: false })).toEqual({ tipo: "indisponivel" });
    expect(estadoDaPaginaQr({ ...base, achou: false })).toEqual({ tipo: "indisponivel" });
    expect(estadoDaPaginaQr({ ...base, clienteAtivo: false })).toEqual({ tipo: "indisponivel" });
  });

  it("documento absorvido nunca diz vigente", () => {
    expect(estadoDaPaginaQr({ ...base, absorvido: true }).tipo).toBe("neutro");
    expect(estadoDaPaginaQr({ ...base, absorvido: true, numeroUrl: 1 }).tipo).toBe("neutro");
  });

  it("bloqueio de download mantém a situação e marca bloqueada", () => {
    const v = estadoDaPaginaQr({ ...base, bloqueada: true });
    const s = estadoDaPaginaQr({ ...base, bloqueada: true, numeroUrl: 1 });
    expect(v).toMatchObject({ tipo: "vigente", bloqueada: true });
    expect(s).toMatchObject({ tipo: "substituida", bloqueada: true });
  });
});
