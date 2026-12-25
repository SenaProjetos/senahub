import { describe, expect, it } from "vitest";
import { ARCO_ABERTO_DE_TESTE, ARCO_DE_TESTE, arcoDeReferencia } from "../calc/vento/estruturas/arco/arco-de-teste";
import { calcularArco } from "../calc/vento/estruturas/arco/calcular";
import type { EntradaArco } from "../calc/vento/estruturas/arco/entrada";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "../calc/vento/estruturas/leituras";
import { MemoriaBloqueadaError } from "../export-util";
import { desenharDxf, documentoDxf } from "./index";
import { desenharArco, nomeCamadaDoCasoArco } from "./vento-arco";

const CHAVE = "vento-arco-nbr6123-2023";

const salvo = (e: object) => JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
/** As entradas salvas com a aprovação do RT para as leituras da própria entrada. */
const aprovado = (e: EntradaArco) =>
  salvo({
    ...e,
    aprovacaoLeituras: {
      assinatura: assinaturaDasLeituras(calcularArco(e).leituras),
      por: "Fulano",
      em: "2026-12-25T14:30:00.000Z",
      justificativa: "Leituras conferidas com o memorial vento2 e a Fig. 7.",
    },
  });

const gerar = (e: EntradaArco) => desenharArco(e, calcularArco(e));
const camadasDeCaso = (doc: ReturnType<typeof gerar>) => [...doc.getCamadas().keys()].filter((n) => n.startsWith("CASO_"));
const textos = (doc: ReturnType<typeof gerar>, camada?: string) =>
  doc.cena().flatMap((p) => (p.tipo === "texto" && (camada === undefined || p.camada === camada) ? [p.conteudo] : []));

describe("DXF do arco — camadas por caso", () => {
  it("aberto tab25: uma camada por direção × cpi e a do caso para baixo em 90° e 270°", () => {
    const camadas = camadasDeCaso(gerar(ARCO_ABERTO_DE_TESTE));
    expect(camadas).toEqual([
      "CASO_0_CPI0_8",
      "CASO_0_CPI-0_3",
      "CASO_90_CPI0_8",
      "CASO_90_CPI-0_3",
      "CASO_90_BAIXO",
      "CASO_180_CPI0_8",
      "CASO_180_CPI-0_3",
      "CASO_270_CPI0_8",
      "CASO_270_CPI-0_3",
      "CASO_270_BAIXO",
    ]);
    for (const n of camadas) expect(n).toMatch(/^[A-Za-z0-9_$.-]{1,31}$/);
  });

  it("o nome da camada vem do id do caso; o caso para baixo vira BAIXO", () => {
    expect(nomeCamadaDoCasoArco({ id: "90|baixo", tipo: "para_baixo" })).toBe("CASO_90_BAIXO");
    expect(nomeCamadaDoCasoArco({ id: "0|-0.3", tipo: "cpi" })).toBe("CASO_0_CPI-0_3");
  });

  it("aberto sem caso para baixo: nenhuma camada BAIXO", () => {
    const e = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "nenhum" } });
    expect(camadasDeCaso(gerar(e)).some((n) => n.endsWith("_BAIXO"))).toBe(false);
  });

  it("tem as camadas comuns CONTORNO, COTAS e TEXTO", () => {
    const camadas = [...gerar(ARCO_DE_TESTE).getCamadas().keys()];
    for (const n of ["CONTORNO", "COTAS", "TEXTO"]) expect(camadas).toContain(n);
  });
});

describe("DXF do arco — conteúdo", () => {
  it("90°: seis panos, cada um com a parte, c com o sentido em palavras e a pressão em kN/m2 e tf/m2", () => {
    const r = calcularArco(ARCO_DE_TESTE);
    const caso = r.casos.find((c) => c.direcao === 90)!;
    const camada = nomeCamadaDoCasoArco(caso);
    const doc = gerar(ARCO_DE_TESTE);
    const panos = doc.cena().filter((p) => p.tipo === "polilinha" && p.camada === camada);
    expect(panos).toHaveLength(6);
    const t = textos(doc, camada);
    expect(t.filter((x) => /^Parte [1-6]$/.test(x))).toHaveLength(6);
    expect(t.filter((x) => x.startsWith("c "))).toHaveLength(6);
    expect(t.some((x) => /^c -?\d+,\d{2} \((succao, puxa a cobertura|sobrepressao, empurra a cobertura)\)$/.test(x))).toBe(true);
    expect(t.some((x) => /^p = -?\d+,\d{2} kN\/m2 \(-?\d+,\d{3} tf\/m2\)$/.test(x))).toBe(true);
  });

  it("0°: as quatro faixas da Tabela 16 × seis partes (24 panos)", () => {
    const r = calcularArco(ARCO_DE_TESTE);
    const caso = r.casos.find((c) => c.direcao === 0)!;
    const panos = gerar(ARCO_DE_TESTE)
      .cena()
      .filter((p) => p.tipo === "polilinha" && p.camada === nomeCamadaDoCasoArco(caso));
    expect(panos).toHaveLength(24);
  });

  it("caso para baixo: o sentido diz comprime/levanta, e a convenção é a do caso para baixo", () => {
    const doc = gerar(ARCO_ABERTO_DE_TESTE);
    const t = textos(doc, "CASO_90_BAIXO");
    expect(t.some((x) => /\((para baixo, comprime a cobertura|para cima, levanta a cobertura)\)$/.test(x))).toBe(true);
    const titulo = textos(doc, "TEXTO").find((x) => x.includes("para baixo - Tab. 25 equivalente"));
    expect(titulo).toBeDefined();
    expect(textos(doc, "TEXTO").some((x) => x.includes("positivo = para baixo (comprime a cobertura)"))).toBe(true);
  });

  it("todo texto é ASCII (R12)", () => {
    for (const e of [ARCO_DE_TESTE, ARCO_ABERTO_DE_TESTE]) for (const t of textos(gerar(e))) expect(t).toMatch(/^[\x20-\x7e]*$/);
  });

  it("fechado: o desenho diz que as paredes não estão nele", () => {
    expect(textos(gerar(ARCO_DE_TESTE), "TEXTO").some((x) => x.includes("Paredes nao desenhadas"))).toBe(true);
    expect(textos(gerar(ARCO_ABERTO_DE_TESTE), "TEXTO").some((x) => x.includes("Paredes nao desenhadas"))).toBe(false);
  });
});

describe("DXF do arco pelo despachante", () => {
  it("com a aprovação das leituras gera o DXF", () => {
    expect(desenharDxf(CHAVE, aprovado(ARCO_ABERTO_DE_TESTE))).toContain("CASO_90_BAIXO");
    expect(desenharDxf(CHAVE, aprovado(ARCO_DE_TESTE))).toContain("CASO_90_CPI");
  });

  it("sem a aprovação das leituras bloqueia, com a pendência delas", () => {
    expect(() => documentoDxf(CHAVE, salvo(ARCO_ABERTO_DE_TESTE))).toThrow(MemoriaBloqueadaError);
    expect(() => documentoDxf(CHAVE, salvo(ARCO_ABERTO_DE_TESTE))).toThrow(PENDENCIA_LEITURAS);
  });

  it("aprovação de outra entrada (coeficiente informado mudou) não vale", () => {
    const antes = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } });
    const depois = arcoDeReferencia({ condicao: "aberto", casoParaBaixo: { tipo: "informado", partes1a3: 0.6, partes4a6: 0.2 } });
    const ap = aprovado(antes).aprovacaoLeituras;
    expect(() => documentoDxf(CHAVE, { ...salvo(depois), aprovacaoLeituras: ap })).toThrow(MemoriaBloqueadaError);
    expect(documentoDxf(CHAVE, aprovado(depois))).not.toBeNull();
  });

  it("com pendência do motor (Tab. 25 fora de tgθeq) bloqueia mesmo com a aprovação", () => {
    // f/b = 0,02: tgθeq = 0,04 < 0,07.
    const e = arcoDeReferencia({ condicao: "aberto", f: 0.6 });
    expect(calcularArco(e).pendencias.length).toBeGreaterThan(0);
    expect(() => documentoDxf(CHAVE, aprovado(e))).toThrow(MemoriaBloqueadaError);
  });
});
