import { describe, expect, it } from "vitest";
import { DIRECOES } from "../../tipos";
import { casosDeCarga } from "./casos";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./galpao-de-teste";
import { geometriaGalpao } from "./geometria";
import { acoesLocais } from "./locais";
import { textoForaTab7, zonasDaDirecao } from "./zonas";

const ehDeParede = (s: string) => s.startsWith("parede") || s.startsWith("empena");

// O resultado completo do galpão segue preso ao snapshot de `sem-paredes.test.ts` (sem regenerar).
describe("casosDeCarga — soParedes", () => {
  const g = geometriaGalpao(GALPAO_DE_TESTE);
  const com = casosDeCarga(GALPAO_DE_TESTE, g);
  const so = casosDeCarga(GALPAO_DE_TESTE, g, false, true);

  it("soParedes = false é igual a não passar a opção", () => {
    expect(casosDeCarga(GALPAO_DE_TESTE, g, false, false)).toEqual(com);
  });

  it("mantém os mesmos casos, sem pendência", () => {
    expect(so.casos.map((c) => c.id)).toEqual(com.casos.map((c) => c.id));
    expect(so.pendencias).toEqual([]);
  });

  it("só zonas e ações locais de parede e empena", () => {
    for (const c of so.casos) {
      expect(c.zonas.length).toBeGreaterThan(0);
      expect(c.locais.length).toBeGreaterThan(0);
      for (const z of c.zonas) expect(ehDeParede(z.superficie)).toBe(true);
      for (const l of c.locais) expect(ehDeParede(l.superficie)).toBe(true);
    }
  });

  it("as pressões são as das mesmas zonas sem a opção, caso a caso", () => {
    for (const c of so.casos) {
      const original = com.casos.find((x) => x.id === c.id)!;
      expect(c.zonas).toEqual(original.zonas.filter((z) => ehDeParede(z.superficie)));
      expect(c.locais).toEqual(original.locais.filter((l) => ehDeParede(l.superficie)));
      expect(c.qVedacao).toBe(original.qVedacao);
    }
  });
});

describe("soParedes não lê as Tabelas 7, 8 e 9", () => {
  it("θ fora da Tabela 7: a pendência some com soParedes", () => {
    const e = galpaoDeReferencia({ inclinacao: { modo: "graus", valor: 70 } });
    const g = geometriaGalpao(e);
    expect(casosDeCarga(e, g).pendencias.map((p) => p.mensagem)).toContain(textoForaTab7(g));
    const so = casosDeCarga(e, g, false, true);
    expect(so.pendencias).toEqual([]);
    expect(so.casos.every((c) => c.zonas.every((z) => ehDeParede(z.superficie)))).toBe(true);
  });

  it("calha central fora da Tabela 9 e uma água fora da Tabela 8: nada da cobertura", () => {
    for (const e of [
      galpaoDeReferencia({ cobertura: "calha_central", inclinacao: { modo: "graus", valor: 12 } }),
      galpaoDeReferencia({ cobertura: "uma_agua", inclinacao: { modo: "graus", valor: 45 } }),
    ]) {
      const g = geometriaGalpao(e);
      for (const d of DIRECOES) {
        const z = zonasDaDirecao(g, e.cobertura, d, false, false, true);
        const l = acoesLocais(g, e.cobertura, d, false, true);
        expect(z.pendencias).toEqual([]);
        expect(l.pendencias).toEqual([]);
        expect(z.avisos).toEqual([]);
        expect(z.zonas.every((x) => ehDeParede(x.superficie))).toBe(true);
        expect(l.acoes.every((x) => ehDeParede(x.superficie))).toBe(true);
      }
    }
  });
});
