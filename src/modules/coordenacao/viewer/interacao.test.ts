import { describe, expect, it } from "vitest";
import {
  atalhoDoViewer,
  dentroDaArea,
  ehArrasteDeArea,
  ehDuploClique,
  empilharVisibilidade,
  itensDoMenuDoViewer,
  retanguloDe,
} from "@/modules/coordenacao/viewer/interacao";

describe("empilharVisibilidade", () => {
  it("empilha e descarta a mais velha passando do limite", () => {
    let pilha = empilharVisibilidade([], new Map([["a", [1]]]), 2);
    pilha = empilharVisibilidade(pilha, new Map([["a", [2]]]), 2);
    pilha = empilharVisibilidade(pilha, new Map([["a", [3]]]), 2);
    expect(pilha.map((f) => f.get("a"))).toEqual([[2], [3]]);
  });
});

describe("seleção por área", () => {
  it("retângulo normalizado e arraste mínimo", () => {
    expect(retanguloDe({ x: 10, y: 50 }, { x: 0, y: 5 })).toEqual({ x0: 0, y0: 5, x1: 10, y1: 50 });
    expect(ehArrasteDeArea(retanguloDe({ x: 0, y: 0 }, { x: 3, y: 30 }))).toBe(false);
    expect(ehArrasteDeArea(retanguloDe({ x: 0, y: 0 }, { x: 30, y: 30 }))).toBe(true);
  });
  it("centro dentro do retângulo entra; atrás da câmera não", () => {
    const r = { x0: 0, y0: 0, x1: 100, y1: 100 };
    expect(dentroDaArea([{ x: 50, y: 50 }, { x: 150, y: 50 }, null, { x: 0, y: 100 }], r)).toEqual([0, 3]);
  });
});

describe("ehDuploClique", () => {
  it("rápido e perto é duplo; longe ou devagar não", () => {
    expect(ehDuploClique({ t: 0, x: 0, y: 0 }, { t: 300, x: 3, y: 3 })).toBe(true);
    expect(ehDuploClique({ t: 0, x: 0, y: 0 }, { t: 400, x: 0, y: 0 })).toBe(false);
    expect(ehDuploClique({ t: 0, x: 0, y: 0 }, { t: 100, x: 20, y: 0 })).toBe(false);
    expect(ehDuploClique(null, { t: 0, x: 0, y: 0 })).toBe(false);
  });
});

describe("atalhoDoViewer", () => {
  const tecla = (key: string, extra: Partial<Parameters<typeof atalhoDoViewer>[0]> = {}) =>
    atalhoDoViewer({ key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, alvoEditavel: false, andando: false, ...extra });
  it("mapa das teclas", () => {
    expect(tecla("i")).toBe("isolar");
    expect(tecla("H")).toBe("ocultar");
    expect(tecla("H", { shiftKey: true })).toBe("mostrar-tudo");
    expect(tecla("f")).toBe("enquadrar-selecao");
    expect(tecla("z", { ctrlKey: true })).toBe("desfazer-visibilidade");
    expect(tecla("Escape")).toBe("limpar-selecao");
    expect(tecla("?", { shiftKey: true })).toBe("atalhos");
  });
  it("nada em campo de texto, andando, com Alt ou Ctrl em outra tecla", () => {
    expect(tecla("i", { alvoEditavel: true })).toBeNull();
    expect(tecla("i", { andando: true })).toBeNull();
    expect(tecla("i", { altKey: true })).toBeNull();
    expect(tecla("c", { ctrlKey: true })).toBeNull();
    expect(tecla("z", { ctrlKey: true, shiftKey: true })).toBeNull();
    expect(tecla("x")).toBeNull();
  });
  it("atalhos de uma tecla desligados: só o Ctrl+Z continua", () => {
    expect(tecla("i", { umaTeclaDesligada: true })).toBeNull();
    expect(tecla("?", { umaTeclaDesligada: true })).toBeNull();
    expect(tecla("z", { ctrlKey: true, umaTeclaDesligada: true })).toBe("desfazer-visibilidade");
  });
});

describe("itensDoMenuDoViewer", () => {
  it("sem seleção, sem menu", () => {
    expect(itensDoMenuDoViewer({ temSelecao: false, podeApontar: true, podeDesfazerVisibilidade: true })).toEqual([]);
  });
  it("apontamento só com permissão; desfazer desabilitado com o motivo", () => {
    const ids = (itens: ReturnType<typeof itensDoMenuDoViewer>) => itens.map((i) => i.id);
    const sem = itensDoMenuDoViewer({ temSelecao: true, podeApontar: false, podeDesfazerVisibilidade: false });
    expect(ids(sem)).not.toContain("novo-apontamento");
    const desfazer = sem.find((i) => i.id === "desfazer-visibilidade");
    expect(desfazer && desfazer.tipo === "acao" && desfazer.desabilitado).toBeTruthy();
    const com = itensDoMenuDoViewer({ temSelecao: true, podeApontar: true, podeDesfazerVisibilidade: true });
    expect(ids(com)).toContain("novo-apontamento");
    expect(ids(com)).toEqual(expect.arrayContaining(["isolar", "ocultar", "enquadrar-selecao", "propriedades", "mostrar-tudo", "limpar-selecao"]));
  });
});
