import { describe, expect, it } from "vitest";
import { calcularGalpao } from "./calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./calc/vento/estruturas/galpao/galpao-de-teste";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { desenharDxf } from "./dxf";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, montarMemoria, snapshotParaSalvar } from "./service";

const KEY = "vento-galpao-nbr6123-2023";
/** O que o JSON guardado devolve: sem `undefined`, só dados. */
const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;

describe("vento em galpão na calculadora avulsa (service)", () => {
  it("calcular devolve o q do galpão de teste (0,51 kN/m²), o da vedação e o número de casos", () => {
    const r = calcular(KEY, salvo(GALPAO_DE_TESTE));
    expect(r.campos["q estrutura (kN/m²)"]).toBe("0,510");
    expect(r.campos["q vedação (kN/m²)"]).toBe("0,532");
    expect(r.campos["Casos de carga"]).toBe(8);
    expect(r.alertas).toEqual([]);
  });

  it("com pendência, calcular devolve as frases como alertas (o snapshot guarda o que faltou)", () => {
    const e = salvo(galpaoDeReferencia({ b: 3, h: 20 }));
    const pendencias = calcularGalpao(galpaoDeReferencia({ b: 3, h: 20 })).pendencias.map((p) => p.mensagem);
    const r = calcular(KEY, e);
    expect(pendencias.length).toBeGreaterThan(0);
    expect(r.alertas).toEqual(expect.arrayContaining(pendencias));
    const snap = snapshotParaSalvar(KEY, "Galpão", "NBR 6123:2023", 1, e, r);
    expect(snap.resultadoJson.alertas).toEqual(r.alertas);
  });

  it("entrada fora da forma é recusada pelo esquema (ZodError com a frase)", () => {
    expect(() => calcular(KEY, { ...salvo(GALPAO_DE_TESTE), a: "quarenta" })).toThrow("O comprimento a: informe um número.");
  });

  it("memória sem pendência: em validação, com as seções do galpão", () => {
    const doc = montarMemoria(KEY, salvo(GALPAO_DE_TESTE), { titulo: "Galpão" });
    expect(doc.subtitulo).toMatch(/^Vento em galpão — EM VALIDAÇÃO/);
    expect(doc.secoes.some((s) => s.titulo.includes("Coeficientes, pressões e esforços"))).toBe(true);
  });

  it("memória com pendência não sai, com a MESMA frase do DXF", () => {
    const e = salvo(galpaoDeReferencia({ b: 3, h: 20 }));
    let daMemoria = "";
    let doDxf = "";
    try {
      montarMemoria(KEY, e, { titulo: "Galpão" });
    } catch (err) {
      expect(err).toBeInstanceOf(MemoriaBloqueadaError);
      daMemoria = (err as Error).message;
    }
    try {
      desenharDxf(KEY, e);
    } catch (err) {
      doDxf = (err as Error).message;
    }
    expect(daMemoria.startsWith(MOTIVO_EXPORTAR_COM_PENDENCIAS)).toBe(true);
    expect(daMemoria).toBe(doDxf);
  });
});
