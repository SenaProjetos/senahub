import { describe, expect, it } from "vitest";
import { calcularCoberturaIsolada, PENDENCIA_A_MENOR_QUE_B } from "./calc/vento/estruturas/cobertura-isolada/calcular";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "./calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import type { EntradaCobertura } from "./calc/vento/estruturas/cobertura-isolada/entrada";
import { leiturasDaCobertura } from "./calc/vento/estruturas/cobertura-isolada/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "./calc/vento/estruturas/leituras";
import { TITULO_SECAO_LEITURAS } from "./calc/vento/estruturas/memoria-leituras";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { desenharDxf, documentoDxf } from "./dxf";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, montarMemoria, snapshotParaSalvar } from "./service";

const KEY = "vento-cobertura-isolada-nbr6123-2023";
/** O que o JSON guardado devolve: sem `undefined`, só dados. */
const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
/** As entradas salvas com a aprovação do RT para as leituras da geometria `de` (padrão: a própria entrada). */
const aprovado = (e: EntradaCobertura, de: EntradaCobertura = e) =>
  salvo({
    ...e,
    aprovacaoLeituras: {
      assinatura: assinaturaDasLeituras(leiturasDaCobertura(de)),
      por: "Fulano de Tal",
      em: "2026-12-25T14:30:00.000Z",
    },
  });
const erroDe = (f: () => unknown): Error => {
  try {
    f();
  } catch (err) {
    return err as Error;
  }
  throw new Error("não recusou");
};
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
    const doc = montarMemoria(KEY, aprovado(COBERTURA_DE_TESTE), { titulo: "Cobertura" });
    expect(doc.subtitulo).toMatch(/^Vento em cobertura isolada — EM VALIDAÇÃO/);
    expect(doc.secoes.some((s) => (s.paragrafos ?? []).some((p) => p.startsWith("Método: edificação fechada")))).toBe(true);
  });

  describe("leituras de tabela (aprovação do RT)", () => {
    it("método 2 sem aprovação: memória e DXF recusam com a pendência das leituras", () => {
      expect(leiturasDaCobertura(COBERTURA_DE_TESTE).length).toBeGreaterThan(0);
      const daMemoria = erroDe(() => montarMemoria(KEY, salvo(COBERTURA_DE_TESTE), { titulo: "Cobertura" }));
      expect(daMemoria).toBeInstanceOf(MemoriaBloqueadaError);
      expect(daMemoria.message).toBe(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${PENDENCIA_LEITURAS}`);
      const doDxf = erroDe(() => documentoDxf(KEY, salvo(COBERTURA_DE_TESTE)));
      expect(doDxf).toBeInstanceOf(MemoriaBloqueadaError);
      expect(doDxf.message).toBe(daMemoria.message);
    });

    it("com a aprovação da lista atual: a memória traz a seção e o DXF sai", () => {
      const doc = montarMemoria(KEY, aprovado(COBERTURA_DE_TESTE), { titulo: "Cobertura" });
      const secao = doc.secoes.find((s) => s.titulo.includes(TITULO_SECAO_LEITURAS));
      expect(secao!.paragrafos!.join("\n")).toContain("Ciente e aprovado pelo responsável técnico: Fulano de Tal");
      expect(documentoDxf(KEY, aprovado(COBERTURA_DE_TESTE))).not.toBeNull();
    });

    it("a aprovação de outra geometria não vale", () => {
      const e = aprovado(COBERTURA_DE_TESTE, coberturaDeReferencia({ inclinacao: { modo: "graus", valor: 7 } }));
      expect(erroDe(() => montarMemoria(KEY, e, { titulo: "Cobertura" })).message).toContain(PENDENCIA_LEITURAS);
      expect(erroDe(() => documentoDxf(KEY, e)).message).toContain(PENDENCIA_LEITURAS);
    });

    it("método 1 não tem leituras: sai sem aprovação e sem a seção", () => {
      expect(leiturasDaCobertura(NO_CAMPO)).toEqual([]);
      const doc = montarMemoria(KEY, salvo(NO_CAMPO), { titulo: "Cobertura" });
      expect(doc.secoes.some((s) => s.titulo.includes(TITULO_SECAO_LEITURAS))).toBe(false);
      expect(documentoDxf(KEY, salvo(NO_CAMPO))).not.toBeNull();
    });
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
