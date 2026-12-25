import { describe, expect, it } from "vitest";
import { calcularGalpao } from "./calc/vento/estruturas/galpao/calcular";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "./calc/vento/estruturas/galpao/galpao-de-teste";
import type { EntradaGalpao } from "./calc/vento/estruturas/galpao/entrada";
import { leiturasDoGalpao } from "./calc/vento/estruturas/galpao/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS, type AprovacaoLeituras } from "./calc/vento/estruturas/leituras";
import { TITULO_SECAO_LEITURAS } from "./calc/vento/estruturas/memoria-leituras";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "./calc/vento/pendencias";
import { desenharDxf } from "./dxf";
import { MemoriaBloqueadaError } from "./export-util";
import { calcular, montarMemoria, snapshotParaSalvar } from "./service";

const KEY = "vento-galpao-nbr6123-2023";
/** O que o JSON guardado devolve: sem `undefined`, só dados. */
const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
/** As entradas salvas com a aprovação do RT para as leituras da geometria `de` (padrão: a própria entrada). */
const aprovado = (e: EntradaGalpao, extra: Partial<AprovacaoLeituras> = {}, de: EntradaGalpao = e) =>
  salvo({
    ...e,
    aprovacaoLeituras: {
      assinatura: assinaturaDasLeituras(leiturasDoGalpao(de)),
      por: "Fulano de Tal",
      em: "2026-12-25T14:30:00.000Z",
      ...extra,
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
    const doc = montarMemoria(KEY, aprovado(GALPAO_DE_TESTE), { titulo: "Galpão" });
    expect(doc.subtitulo).toMatch(/^Vento em galpão — EM VALIDAÇÃO/);
    expect(doc.secoes.some((s) => s.titulo.includes("Coeficientes, pressões e esforços"))).toBe(true);
  });

  describe("leituras de tabela (aprovação do RT)", () => {
    // a/b = 1,8: Tabela 6 interpolada entre 3/2 e 2.
    const LONGO = galpaoDeReferencia({ a: 54, b: 30 });
    // a/b = 5: extrapolação da Tabela 6, que exige justificativa.
    const MUITO_LONGO = galpaoDeReferencia({ a: 150, b: 30 });

    it("com leituras e sem aprovação, memória e DXF recusam com a pendência das leituras", () => {
      expect(leiturasDoGalpao(LONGO).length).toBeGreaterThan(0);
      const daMemoria = erroDe(() => montarMemoria(KEY, salvo(LONGO), { titulo: "Galpão" }));
      expect(daMemoria).toBeInstanceOf(MemoriaBloqueadaError);
      expect(daMemoria.message).toBe(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${PENDENCIA_LEITURAS}`);
      expect(erroDe(() => desenharDxf(KEY, salvo(LONGO))).message).toBe(daMemoria.message);
    });

    it("com a aprovação da lista atual, a memória sai com a seção e o nome de quem aprovou", () => {
      const doc = montarMemoria(KEY, aprovado(LONGO), { titulo: "Galpão" });
      const secao = doc.secoes.find((s) => s.titulo.includes(TITULO_SECAO_LEITURAS));
      expect(secao).toBeDefined();
      expect(secao!.paragrafos!.join("\n")).toContain("Ciente e aprovado pelo responsável técnico: Fulano de Tal");
      expect(desenharDxf(KEY, aprovado(LONGO))).not.toBeNull();
    });

    it("a aprovação de outra geometria não vale", () => {
      const e = aprovado(LONGO, {}, galpaoDeReferencia({ a: 51, b: 30 }));
      expect(erroDe(() => montarMemoria(KEY, e, { titulo: "Galpão" })).message).toContain(PENDENCIA_LEITURAS);
      expect(erroDe(() => desenharDxf(KEY, e)).message).toContain(PENDENCIA_LEITURAS);
    });

    it("extrapolação sem a justificativa recusa; com ela, sai com a justificativa", () => {
      expect(erroDe(() => montarMemoria(KEY, aprovado(MUITO_LONGO), { titulo: "Galpão" })).message).toContain(PENDENCIA_LEITURAS);
      const justificativa = "Galpão muito longo: a linha 2 ≤ a/b ≤ 4 vale para o trecho.";
      const doc = montarMemoria(KEY, aprovado(MUITO_LONGO, { justificativa }), { titulo: "Galpão" });
      const secao = doc.secoes.find((s) => s.titulo.includes(TITULO_SECAO_LEITURAS))!;
      expect(secao.paragrafos!.join("\n")).toContain(`Justificativa: ${justificativa}`);
    });

    it("aprovação de forma errada conta como ausente: pendência, não erro do servidor", () => {
      const e = { ...salvo(LONGO), aprovacaoLeituras: { assinatura: 3, por: null } };
      const err = erroDe(() => montarMemoria(KEY, e, { titulo: "Galpão" }));
      expect(err).toBeInstanceOf(MemoriaBloqueadaError);
      expect(err.message).toContain(PENDENCIA_LEITURAS);
    });

    it("sem leituras e sem aprovação, sai como antes (sem a seção)", () => {
      // a/b = 1 e θ na linha de 10°: nenhuma leitura de tabela.
      const semLeituras = galpaoDeReferencia({ a: 30, b: 30, inclinacao: { modo: "graus", valor: 10 } });
      expect(leiturasDoGalpao(semLeituras)).toEqual([]);
      const doc = montarMemoria(KEY, salvo(semLeituras), { titulo: "Galpão" });
      expect(doc.secoes.some((s) => s.titulo.includes(TITULO_SECAO_LEITURAS))).toBe(false);
      expect(desenharDxf(KEY, salvo(semLeituras))).not.toBeNull();
    });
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
