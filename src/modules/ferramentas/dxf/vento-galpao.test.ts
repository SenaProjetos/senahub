import { describe, expect, it } from "vitest";
import { calcularGalpao } from "../calc/vento/estruturas/galpao/calcular";
import { entradaGalpaoSchema } from "../calc/vento/estruturas/galpao/entrada-schema";
import { GALPAO_DE_TESTE, galpaoDeReferencia } from "../calc/vento/estruturas/galpao/galpao-de-teste";
import type { CasoCarga } from "../calc/vento/estruturas/galpao/casos";
import type { EntradaGalpao } from "../calc/vento/estruturas/galpao/entrada";
import { leiturasDoGalpao } from "../calc/vento/estruturas/galpao/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "../calc/vento/estruturas/leituras";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS } from "../calc/vento/pendencias";
import { MemoriaBloqueadaError } from "../export-util";
import { desenharDxf, documentoDxf } from "./index";
import { desenharGalpaoVento, nomeCamadaDoCaso } from "./vento-galpao";

const CHAVE = "vento-galpao-nbr6123-2023";
const NOMES_DO_MEMORIAL = [
  "CASO_0_CPI-0_3",
  "CASO_0_CPI0",
  "CASO_90_CPI-0_3",
  "CASO_90_CPI0",
  "CASO_180_CPI-0_3",
  "CASO_180_CPI0",
  "CASO_270_CPI-0_3",
  "CASO_270_CPI0",
];

/** A aprovação do RT para as leituras da geometria `e`. */
const aprovacaoDe = (e: EntradaGalpao) => ({
  assinatura: assinaturaDasLeituras(leiturasDoGalpao(e)),
  por: "Fulano",
  em: "2026-12-25T14:30:00.000Z",
});

const gerar = (e = GALPAO_DE_TESTE) => desenharGalpaoVento(e, calcularGalpao(e));
const camadasDeCaso = (doc: ReturnType<typeof gerar>) => [...doc.getCamadas().keys()].filter((n) => n.startsWith("CASO_"));

describe("DXF do galpão — camadas por caso", () => {
  it("o galpão de teste tem 8 camadas CASO_ com os nomes exatos, únicos e que a sanitização do DXF não muda", () => {
    const r = calcularGalpao(GALPAO_DE_TESTE);
    const esperados = r.casos.map(nomeCamadaDoCaso);
    expect(esperados).toEqual(NOMES_DO_MEMORIAL);
    expect(new Set(esperados).size).toBe(8);
    for (const n of esperados) expect(n).toMatch(/^[A-Za-z0-9_$.-]{1,31}$/);
    expect(camadasDeCaso(gerar())).toEqual(NOMES_DO_MEMORIAL);
  });

  it("cpi interpolado (abertura a barlavento, proporção 4): CASO_0_CPI0_667 — o ponto vira sublinhado", () => {
    const e = galpaoDeReferencia({ cpi: { tipo: "barlavento", proporcao: 4 } });
    const r = calcularGalpao(e);
    expect(r.casos.map(nomeCamadaDoCaso)).toEqual(["CASO_0_CPI0_667", "CASO_90_CPI0_667", "CASO_180_CPI0_667", "CASO_270_CPI0_667"]);
    expect(camadasDeCaso(desenharGalpaoVento(e, r))).toContain("CASO_0_CPI0_667");
  });

  it("o nome vem do cpi arredondado em 3 casas, sem ponto, vírgula nem sinal de zero negativo", () => {
    const caso = (id: string) => ({ id }) as CasoCarga;
    expect(nomeCamadaDoCaso(caso("0|-0.3"))).toBe("CASO_0_CPI-0_3");
    expect(nomeCamadaDoCaso(caso("90|0"))).toBe("CASO_90_CPI0");
    expect(nomeCamadaDoCaso(caso("270|0.667"))).toBe("CASO_270_CPI0_667");
  });

  it("tem as camadas comuns CONTORNO, COTAS e TEXTO", () => {
    const camadas = [...gerar().getCamadas().keys()];
    for (const n of ["CONTORNO", "COTAS", "TEXTO"]) expect(camadas).toContain(n);
  });
});

describe("DXF do galpão — conteúdo", () => {
  const doc = gerar();
  const cena = doc.cena();
  const textos = (camada: string) =>
    cena.flatMap((p) => (p.tipo === "texto" && p.camada === camada ? [p.conteudo] : []));

  it("o nome da zona A1 aparece no caso 0, na camada do caso", () => {
    expect(textos("CASO_0_CPI-0_3")).toContain("A1");
  });

  it("cada zona tem retângulo fechado na camada do caso, com Ce, cpi e pressão em kN/m2 (vírgula decimal, ASCII)", () => {
    const r = calcularGalpao(GALPAO_DE_TESTE);
    const caso = r.casos[0]!;
    const retangulos = cena.filter((p) => p.tipo === "polilinha" && p.camada === "CASO_0_CPI-0_3");
    expect(retangulos).toHaveLength(caso.zonas.length);
    const a1 = caso.zonas.find((z) => z.nome === "A1" && z.superficie === "parede_y0")!;
    // (−0,8 − (−0,3)) · 510,3 N/m² = −0,255 kN/m²
    expect(a1.pressao / 1000).toBeCloseTo(-0.255, 3);
    const t = textos("CASO_0_CPI-0_3");
    expect(t).toContain("Ce -0,80  cpi -0,30");
    expect(t).toContain("p = -0,26 kN/m2");
    for (const s of cena.flatMap((p) => (p.tipo === "texto" ? [p.conteudo] : []))) expect(s).toMatch(/^[\x20-\x7E]*$/);
  });

  it("título de cada caso e convenção de sinais ficam na camada TEXTO", () => {
    const t = textos("TEXTO");
    expect(t.some((s) => s.includes("vento a 0 graus") && s.includes("cpi = -0,3"))).toBe(true);
    expect(t.some((s) => s.includes("vento a 270 graus") && s.includes("cpi = 0"))).toBe(true);
    expect(t.filter((s) => s.includes("sobrepressao")).length).toBe(8);
  });

  it("plantas empilhadas em Y com 20 m de folga (mm): a base de cada planta fica 20 000 mm acima do topo da anterior", () => {
    const r = calcularGalpao(GALPAO_DE_TESTE);
    const caixa = (camada: string) => {
      const ys = cena.flatMap((p) => (p.tipo === "polilinha" && p.camada === camada ? p.pontos.map((q) => q.y) : []));
      return { min: Math.min(...ys), max: Math.max(...ys) };
    };
    const camadas = r.casos.map(nomeCamadaDoCaso);
    for (let i = 1; i < camadas.length; i++) {
      const anterior = caixa(camadas[i - 1]!);
      const atual = caixa(camadas[i]!);
      // os retângulos das zonas não preenchem a caixa toda (o contorno da cobertura fica em CONTORNO), mas a folga
      // nunca é menor que 20 m entre o topo do desenho de um caso e a base do seguinte
      expect(atual.min - anterior.max).toBeGreaterThanOrEqual(20000 - 1e-6);
    }
  });

  it("unidades em mm: o contorno da cobertura tem 40 000 × 30 000", () => {
    const contorno = cena.filter((p) => p.tipo === "polilinha" && p.camada === "CONTORNO");
    expect(contorno).toHaveLength(8);
    const xs = contorno[0]!.tipo === "polilinha" ? contorno[0]!.pontos.map((p) => p.x) : [];
    const ys = contorno[0]!.tipo === "polilinha" ? contorno[0]!.pontos.map((p) => p.y) : [];
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(40000, 6);
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(30000, 6);
  });

  it("a string do DXF começa com 0\\nSECTION", () => {
    expect(doc.toString().startsWith("0\nSECTION")).toBe(true);
  });
});

describe("DXF do galpão — despachante", () => {
  it("a chave nova gera o DXF a partir das entradas validadas (com as leituras aprovadas)", () => {
    const entradas = { ...entradaGalpaoSchema.parse(GALPAO_DE_TESTE), aprovacaoLeituras: aprovacaoDe(GALPAO_DE_TESTE) };
    const dxf = desenharDxf(CHAVE, entradas);
    expect(dxf).not.toBeNull();
    expect(dxf!.startsWith("0\nSECTION")).toBe(true);
    expect(dxf).toContain("CASO_0_CPI-0_3");
    expect(documentoDxf(CHAVE, entradas)!.getCamadas().has("CASO_270_CPI0")).toBe(true);
  });

  it("com pendência não sai: MemoriaBloqueadaError com a mesma frase da memória", () => {
    const entradas = entradaGalpaoSchema.parse(galpaoDeReferencia({ b: 3, h: 20 }));
    const pendencias = calcularGalpao(entradas).pendencias;
    expect(pendencias.length).toBeGreaterThan(0);
    expect(() => desenharDxf(CHAVE, entradas)).toThrow(MemoriaBloqueadaError);
    expect(() => desenharDxf(CHAVE, entradas)).toThrow(
      `${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${pendencias.map((p) => p.mensagem).join(" ")}`,
    );
  });

  it("leituras sem aprovação (ou aprovadas para outra geometria) não saem: a pendência das leituras", () => {
    const longo = galpaoDeReferencia({ a: 54, b: 30 });
    expect(leiturasDoGalpao(longo).length).toBeGreaterThan(0);
    const frase = `${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${PENDENCIA_LEITURAS}`;
    expect(() => documentoDxf(CHAVE, longo)).toThrow(MemoriaBloqueadaError);
    expect(() => documentoDxf(CHAVE, longo)).toThrow(frase);
    const deOutra = { ...longo, aprovacaoLeituras: aprovacaoDe(galpaoDeReferencia({ a: 51, b: 30 })) };
    expect(() => documentoDxf(CHAVE, deOutra)).toThrow(frase);
    expect(documentoDxf(CHAVE, { ...longo, aprovacaoLeituras: aprovacaoDe(longo) })).not.toBeNull();
  });
});
