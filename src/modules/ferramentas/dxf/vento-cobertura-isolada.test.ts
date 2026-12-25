import { describe, expect, it } from "vitest";
import { calcularCoberturaIsolada } from "../calc/vento/estruturas/cobertura-isolada/calcular";
import { COBERTURA_DE_TESTE, coberturaDeReferencia } from "../calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { leiturasDaCobertura } from "../calc/vento/estruturas/cobertura-isolada/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "../calc/vento/estruturas/leituras";
import { MemoriaBloqueadaError } from "../export-util";
import { desenharDxf } from "./index";
import { desenharCoberturaIsolada } from "./vento-cobertura-isolada";

const CHAVE = "vento-cobertura-isolada-nbr6123-2023";
// h >= 0,5·b: método 1 (Tabelas 24 e 25).
const METODO_1 = coberturaDeReferencia({ h: 15 });

const gerar = (e = METODO_1) => desenharCoberturaIsolada(e, calcularCoberturaIsolada(e));
const camadasDeCaso = (doc: ReturnType<typeof gerar>) => [...doc.getCamadas().keys()].filter((n) => n.startsWith("CASO_"));

describe("DXF da cobertura isolada", () => {
  it("método 1: uma camada por caso, 90 e 270 × carregamentos 1 e 2", () => {
    expect(calcularCoberturaIsolada(METODO_1).metodo.tipo).toBe("tabelas");
    expect(camadasDeCaso(gerar())).toEqual(["CASO_90_C1", "CASO_90_C2", "CASO_270_C1", "CASO_270_C2"]);
  });

  it("método 1: cada pano é um retângulo com cp, sentido em palavras e pressão", () => {
    const r = calcularCoberturaIsolada(METODO_1);
    const cena = gerar().cena();
    const caso = r.tabelas!.casos[0]!;
    const textos = cena.flatMap((p) => (p.tipo === "texto" && p.camada === "CASO_90_C1" ? [p.conteudo] : []));
    expect(textos.filter((t) => t.startsWith("cp ")).length).toBe(caso.panos.length);
    expect(textos.some((t) => /\((para baixo|para cima)\)/.test(t))).toBe(true);
    expect(textos.some((t) => /^p = -?\d+,\d{2} kN\/m2$/.test(t))).toBe(true);
    // Texto ASCII (R12).
    for (const t of textos) expect(t).toMatch(/^[\x20-\x7e]*$/);
  });

  it("método 1 uma água: a convenção diz onde fica o beiral alto", () => {
    const convencoes = (e: typeof METODO_1) =>
      gerar(e)
        .cena()
        .flatMap((p) => (p.tipo === "texto" && p.conteudo.startsWith("Convencao") ? [p.conteudo] : []));
    const uma = coberturaDeReferencia({ cobertura: "uma_agua", h: 15, inclinacao: { modo: "graus", valor: 10 } });
    expect(calcularCoberturaIsolada(uma).metodo.tipo).toBe("tabelas");
    expect(convencoes(uma).length).toBeGreaterThan(0);
    for (const t of convencoes(uma)) expect(t.endsWith(" Uma agua: beiral alto em y = 0.")).toBe(true);
    for (const t of convencoes(METODO_1)) expect(t).not.toContain("beiral alto");
  });

  it("método 2: as camadas do galpão sem parede", () => {
    expect(calcularCoberturaIsolada(COBERTURA_DE_TESTE).metodo.tipo).toBe("galpao");
    const camadas = camadasDeCaso(gerar(COBERTURA_DE_TESTE));
    expect(camadas).toContain("CASO_0_CPI-0_3");
    expect(camadas).toContain("CASO_270_CPI0_8");
    expect(camadas.every((n) => n.includes("CPI"))).toBe(true);
  });

  it("o despachante gera o DXF dos dois métodos", () => {
    expect(desenharDxf(CHAVE, METODO_1)).toContain("CASO_90_C1");
    const aprovacaoLeituras = { assinatura: assinaturaDasLeituras(leiturasDaCobertura(COBERTURA_DE_TESTE)), por: "Fulano", em: "2026-12-25T14:30:00.000Z" };
    expect(desenharDxf(CHAVE, { ...COBERTURA_DE_TESTE, aprovacaoLeituras })).toContain("CASO_0_CPI");
  });

  it("método 2 sem a aprovação das leituras o despachante bloqueia, com a pendência delas", () => {
    expect(() => desenharDxf(CHAVE, COBERTURA_DE_TESTE)).toThrow(MemoriaBloqueadaError);
    expect(() => desenharDxf(CHAVE, COBERTURA_DE_TESTE)).toThrow(PENDENCIA_LEITURAS);
  });

  it("com pendência o despachante bloqueia", () => {
    const e = coberturaDeReferencia({ a: 20, b: 30 });
    const r = calcularCoberturaIsolada(e);
    expect(r.pendencias.length).toBeGreaterThan(0);
    expect(() => desenharDxf(CHAVE, e)).toThrow(MemoriaBloqueadaError);
  });
});
