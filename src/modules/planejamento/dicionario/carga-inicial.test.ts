import { describe, expect, it } from "vitest";
import { EAP_CATALOGO } from "../../../../prisma/seed-catalogos";
import { ITENS_INICIAIS, SISTEMAS_NOVOS } from "./carga-inicial";
import { ABREVIACAO_TIPO, CODIGO_GEN, SEP, nomeDoItem, validarCodigo } from "./regras";

const porCodigo = new Map(ITENS_INICIAIS.map((i) => [i.codigo, i]));

describe("lista inicial do dicionário (fonte §4 + ajustes do spec §3)", () => {
  it("tem 99 itens, códigos únicos e sem GEN (que nasce na migração)", () => {
    expect(ITENS_INICIAIS).toHaveLength(99);
    expect(porCodigo.size).toBe(99);
    expect(porCodigo.has(CODIGO_GEN)).toBe(false);
  });

  it("todo nome já está em maiúsculas (como a tela grava)", () => {
    for (const i of ITENS_INICIAIS) expect(i.nome, i.codigo).toBe(nomeDoItem(i.nome));
  });

  it("contagem por disciplina", () => {
    const conta: Record<string, number> = {};
    for (const i of ITENS_INICIAIS) conta[i.codigo.split(SEP)[0]] = (conta[i.codigo.split(SEP)[0]] ?? 0) + 1;
    expect(conta).toEqual({ EST: 12, FUN: 8, ELE: 18, HID: 15, PCI: 12, CLI: 10, GAS: 8, TEL: 7, SEG: 1, PDA: 5, GER: 3 });
  });

  it("todo código no formato, prefixo = disciplina e meio = abreviação do tipo", () => {
    for (const i of ITENS_INICIAIS) {
      expect(validarCodigo(i.codigo), i.codigo).toBeNull();
      const [dis, tip] = i.codigo.split(SEP);
      expect(dis, i.codigo).toBe(i.siglaDisciplina ?? "GER");
      expect(tip, i.codigo).toBe(ABREVIACAO_TIPO[i.siglaTipo]);
    }
  });

  it("mães existem, não têm mãe e são da mesma disciplina", () => {
    for (const i of ITENS_INICIAIS.filter((x) => x.maeCodigo)) {
      const mae = porCodigo.get(i.maeCodigo!);
      expect(mae, i.codigo).toBeDefined();
      expect(mae!.maeCodigo, i.codigo).toBeUndefined();
      expect(mae!.siglaDisciplina, i.codigo).toBe(i.siglaDisciplina);
    }
  });

  it("todo sistema existe no catálogo ou é sistema novo", () => {
    const existentes = new Set(EAP_CATALOGO.filter((c) => c.categoria === "sistema").map((c) => c.sigla));
    const novos = new Set(SISTEMAS_NOVOS.map((s) => s.sigla));
    expect(SISTEMAS_NOVOS).toHaveLength(11);
    for (const s of novos) expect(existentes.has(s), s).toBe(false);
    for (const i of ITENS_INICIAIS) if (i.siglaSistema) expect(existentes.has(i.siglaSistema) || novos.has(i.siglaSistema), i.codigo).toBe(true);
  });

  it("aplica as trocas de sigla da v2", () => {
    for (const c of ["CLI·DIM·ARC", "TEL·LAN·DAD", "SEG·LAN·CAM", "ELE·DIM·PDA", "PDA·DIM·PDA", "HID·DIM·AGF", "HID·DIM·AGQ", "PCI·LAN·DTE"]) {
      expect(porCodigo.has(c), c).toBe(true);
    }
    expect(ITENS_INICIAIS.some((i) => i.codigo.startsWith("INC") || i.codigo.startsWith("CAB"))).toBe(false);
    expect(porCodigo.get("HID·DIM·AGF")!.siglaSistema).toBe("AF");
    expect(porCodigo.get("ELE·DIM·PDA")!.siglaSistema).toBe("SPDA");
  });
});
