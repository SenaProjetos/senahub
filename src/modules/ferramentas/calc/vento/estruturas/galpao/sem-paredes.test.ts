import { describe, expect, it } from "vitest";
import { desenharGalpaoVento, nomeCamadaDoCaso } from "../../../../dxf/vento-galpao";
import type { BaseMemoriaVento, ContextoMemoriaVento } from "../../memoria";
import { calcularGalpao } from "./calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./galpao-de-teste";
import { memoriaGalpao } from "./memoria";
import { AVISO_TAB6_AB_ACIMA_DE_4 } from "./zonas";

const ehDeParede = (s: string) => s.startsWith("parede") || s.startsWith("empena");

describe("calcularGalpao — sem a opção semParedes, o resultado de sempre", () => {
  it("o galpão de teste dá o mesmo resultado gravado antes da opção existir", () => {
    const r = calcularGalpao(GALPAO_DE_TESTE);
    expect(r.semParedes).toBe(false);
    expect(r).toMatchSnapshot();
  });

  it("{ semParedes: false } é igual a não passar a opção", () => {
    expect(calcularGalpao(GALPAO_DE_TESTE, { semParedes: false })).toEqual(calcularGalpao(GALPAO_DE_TESTE));
  });
});

describe("calcularGalpao — semParedes", () => {
  const com = calcularGalpao(GALPAO_DE_TESTE);
  const sem = calcularGalpao(GALPAO_DE_TESTE, { semParedes: true });

  it("marca o resultado e mantém os mesmos casos", () => {
    expect(sem.semParedes).toBe(true);
    expect(sem.pendencias).toEqual([]);
    expect(sem.casos.map((c) => c.id)).toEqual(com.casos.map((c) => c.id));
  });

  it("nenhuma zona nem ação local de parede ou empena", () => {
    for (const c of sem.casos) {
      expect(c.zonas.length).toBeGreaterThan(0);
      for (const z of c.zonas) expect(ehDeParede(z.superficie)).toBe(false);
      for (const l of c.locais) expect(ehDeParede(l.superficie)).toBe(false);
    }
  });

  it("nenhuma barra de coluna nos pórticos, na envoltória e nos nós", () => {
    const barras = [
      ...sem.porticos.flatMap((p) => p.grupos.flatMap((g) => g.cargas.map((c) => c.barra))),
      ...sem.envoltoria.map((b) => b.barra),
      ...sem.nos.flatMap((n) => n.nos.map((no) => no.barra)),
    ];
    expect(barras.length).toBeGreaterThan(0);
    for (const b of barras) expect(b.startsWith("coluna")).toBe(false);
  });

  it("sem terças de fechamento e sem atrito; as terças da cobertura ficam", () => {
    expect(sem.tercasFechamento).toEqual([]);
    expect(sem.atrito).toEqual([]);
    expect(sem.tercasCobertura).toEqual(com.tercasCobertura);
  });

  it("as pressões das águas são as do cálculo sem a opção, caso a caso", () => {
    for (const c of sem.casos) {
      const original = com.casos.find((x) => x.id === c.id)!;
      expect(c.zonas).toEqual(original.zonas.filter((z) => z.superficie.startsWith("agua")));
      expect(c.locais).toEqual(original.locais.filter((l) => l.superficie.startsWith("agua")));
    }
    const envoltoriaDasAguas = com.envoltoria.filter((b) => b.barra.startsWith("agua"));
    expect(sem.envoltoria).toEqual(envoltoriaDasAguas);
  });

  it("uma água: também só a água e sem colunas", () => {
    const r = calcularGalpao(galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 10 } }), {
      semParedes: true,
    });
    expect(r.casos.length).toBeGreaterThan(0);
    for (const c of r.casos) for (const z of c.zonas) expect(z.superficie).toBe("agua_1");
    for (const b of r.envoltoria) expect(b.barra).toBe("agua_1");
  });
});

describe("calcularGalpao — semParedes não lê a Tabela 6", () => {
  it("a/b > 4: o aviso da Tabela 6 sai só no galpão com paredes", () => {
    const e = galpaoDeReferencia({ a: 130 });
    expect(calcularGalpao(e).avisos).toContain(AVISO_TAB6_AB_ACIMA_DE_4);
    const sem = calcularGalpao(e, { semParedes: true });
    expect(sem.avisos).not.toContain(AVISO_TAB6_AB_ACIMA_DE_4);
    expect(sem.avisos.some((a) => a.includes("Tabela 6"))).toBe(false);
    expect(sem.pendencias).toEqual([]);
  });

  it("h/b fora da Tabela 6: nenhuma pendência da Tabela 6 com semParedes (as da cobertura ficam)", () => {
    const e = galpaoDeReferencia({ b: 10, a: 40, h: 70 });
    expect(calcularGalpao(e).pendencias.some((p) => p.mensagem.startsWith("Tabela 6"))).toBe(true);
    const sem = calcularGalpao(e, { semParedes: true });
    expect(sem.pendencias.length).toBeGreaterThan(0);
    expect(sem.pendencias.some((p) => p.mensagem.startsWith("Tabela 6"))).toBe(false);
  });
});

describe("memória e DXF — semParedes", () => {
  const BASE: BaseMemoriaVento = {
    ferramenta: "vento-galpao-nbr6123-2023",
    titulo: "Vento — teste",
    geradoEm: "2026-12-23T12:00:00.000Z",
    autor: "Eng. Teste",
  };
  const CTX: ContextoMemoriaVento = { origem: {}, confirmacoes: [] };
  const sem = calcularGalpao(GALPAO_DE_TESTE, { semParedes: true });

  it("a memória não fala em Parede", () => {
    const doc = memoriaGalpao(GALPAO_DE_TESTE, sem, CTX, BASE);
    expect(JSON.stringify(doc)).not.toContain("Parede");
    // O galpão com paredes continua falando delas.
    const comParedes = memoriaGalpao(GALPAO_DE_TESTE, calcularGalpao(GALPAO_DE_TESTE), CTX, BASE);
    expect(JSON.stringify(comParedes)).toContain("Parede");
  });

  it("o DXF só desenha a cobertura: toda zona de cada caso cabe em a × b", () => {
    const doc = desenharGalpaoVento(GALPAO_DE_TESTE, sem);
    const cena = doc.cena();
    for (const caso of sem.casos) {
      const camada = nomeCamadaDoCaso(caso);
      const polis = cena.flatMap((p) => (p.tipo === "polilinha" && p.camada === camada ? [p] : []));
      expect(polis).toHaveLength(caso.zonas.length);
      const xs = polis.flatMap((p) => p.pontos.map((pt) => pt.x));
      const ys = polis.flatMap((p) => p.pontos.map((pt) => pt.y));
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(-1e-6);
      expect(Math.max(...xs)).toBeLessThanOrEqual(GALPAO_DE_TESTE.a * 1000 + 1e-6);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(GALPAO_DE_TESTE.b * 1000 + 1e-6);
    }
    const textos = cena.flatMap((p) => (p.tipo === "texto" ? [p.conteudo] : []));
    for (const t of textos) expect(t.toLowerCase()).not.toContain("parede");
  });
});
