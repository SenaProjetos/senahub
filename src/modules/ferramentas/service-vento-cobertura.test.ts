import { describe, expect, it } from "vitest";
import { calcularCoberturaIsolada, PENDENCIA_A_MENOR_QUE_B } from "./calc/vento/estruturas/cobertura-isolada/calcular";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { desenharDxf } from "./dxf";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, montarMemoria, snapshotParaSalvar } from "./service";

const KEY = "vento-cobertura-isolada-nbr6123-2023";
/** O que o JSON guardado devolve: sem `undefined`, só dados. */
const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
/** h = 16 ≥ 0,5·b = 15: dentro do campo da Tabela 25 (método 1). */
const NO_CAMPO = coberturaDeReferencia({ h: 16 });

describe("vento em cobertura isolada na calculadora avulsa (service)", () => {
  it("calcular no memorial vento1: método 2, q de 0,526 kN/m² e os 8 casos do galpão sem paredes", () => {
    const r = calcular(KEY, salvo(COBERTURA_DE_TESTE));
    expect(r.campos["Método"]).toBe("Edificação fechada com cpi de obstrução");
    expect(r.campos["q estrutura (kN/m²)"]).toBe("0,526");
    expect(r.campos["Casos de carga"]).toBe(calcularCoberturaIsolada(COBERTURA_DE_TESTE).galpao!.casos.length);
    expect(r.alertas).toEqual(calcularCoberturaIsolada(COBERTURA_DE_TESTE).avisos);
  });

  it("calcular dentro do campo: método 1 (Tabela 25) com os casos das tabelas", () => {
    const r = calcular(KEY, salvo(NO_CAMPO));
    expect(r.campos["Método"]).toBe("Tabela 25 (cobertura isolada)");
    expect(r.campos["Casos de carga"]).toBe(calcularCoberturaIsolada(NO_CAMPO).tabelas!.casos.length);
  });

  it("com pendência (método 2 com a < b), calcular devolve as frases como alertas (o snapshot guarda o que faltou)", () => {
    const e = salvo(coberturaDeReferencia({ a: 20 }));
    const r = calcular(KEY, e);
    expect(r.alertas).toContain(PENDENCIA_A_MENOR_QUE_B);
    const snap = snapshotParaSalvar(KEY, "Cobertura", "NBR 6123:2023", 1, e, r);
    expect(snap.resultadoJson.alertas).toEqual(r.alertas);
  });

  it("entrada fora da forma é recusada pelo esquema (ZodError com a frase)", () => {
    expect(() => calcular(KEY, { ...salvo(COBERTURA_DE_TESTE), a: "quarenta" })).toThrow("O comprimento a: informe um número.");
  });

  it("memória sem pendência: em validação, com o método na seção de esforços", () => {
    const doc = montarMemoria(KEY, salvo(COBERTURA_DE_TESTE), { titulo: "Cobertura" });
    expect(doc.subtitulo).toMatch(/^Vento em cobertura isolada — EM VALIDAÇÃO/);
    expect(doc.secoes.some((s) => (s.paragrafos ?? []).some((p) => p.startsWith("Método: edificação fechada")))).toBe(true);
  });

  it("memória com pendência não sai, com a MESMA frase do DXF", () => {
    const e = salvo(coberturaDeReferencia({ a: 20 }));
    let daMemoria = "";
    let doDxf = "";
    try {
      montarMemoria(KEY, e, { titulo: "Cobertura" });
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
