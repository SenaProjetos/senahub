import { describe, expect, it } from "vitest";
import { GALPAO_DE_TESTE } from "./calc/vento/estruturas/galpao/galpao-de-teste";
import { entradaGalpaoSchema } from "./calc/vento/estruturas/galpao/entrada-schema";
import { idCampo } from "./vento-tela";
import {
  calcularGalpaoDaTela,
  entradaGalpaoDaTela,
  estadoDeEntradasGalpao,
  estadoInicialGalpao,
  inclinacaoLigada,
  qEstruturaDoCaso,
  rotuloDoCaso,
  tituloSugeridoGalpao,
  type EstadoGalpao,
} from "./vento-galpao-tela";

/** O galpão do memorial, digitado na tela. */
function digitado(): EstadoGalpao {
  return {
    ...estadoInicialGalpao(),
    v0: "30",
    categoria: "II",
    classe: "B",
    a: "40",
    b: "30",
    h: "6",
    inclinacao: "8",
    espacamentoPorticos: "5",
    tercasCobertura: "2,5",
    tercasFechamento: "2,5",
    ct: "0.02",
  };
}

describe("estado da tela do galpão", () => {
  it("começa sem V0, categoria, classe nem medidas: cada falta é uma pendência com o campo", () => {
    const { resultado, pendencias } = calcularGalpaoDaTela(estadoInicialGalpao());
    expect(resultado).toBeNull();
    const textos = pendencias.map((p) => p.texto);
    expect(textos).toContain("A velocidade básica V0 deve ser maior que zero.");
    expect(textos).toContain("Escolha a categoria de rugosidade.");
    expect(textos).toContain("Escolha a classe da edificação.");
    expect(textos).toContain("O comprimento a deve ser maior que zero.");
    expect(pendencias.find((p) => p.texto.startsWith("A velocidade"))?.campo).toBe(idCampo.geral("v0"));
    expect(pendencias.find((p) => p.texto.startsWith("Escolha a classe"))?.campo).toBe(idCampo.geral("classe"));
  });

  it("o galpão do memorial digitado dá q 0,51 kN/m² e os pórticos do memorial", () => {
    const { entrada, resultado, pendencias } = calcularGalpaoDaTela(digitado());
    expect(pendencias).toEqual([]);
    expect(entrada).toEqual(GALPAO_DE_TESTE);
    const caso = resultado!.casos.find((c) => c.id === "0|-0.3")!;
    expect(caso.zonas[0]!.q / 1000).toBeCloseTo(0.51, 2);
    const grupos = resultado!.porticos.find((p) => p.caso === "0|-0.3")!.grupos;
    expect(grupos[1]!.cargas[0]!.trechos[0]!.kNm).toBeCloseTo(-1.276, 3);
  });

  it("a entrada salva passa no esquema do servidor e volta à tela igual", () => {
    const st = digitado();
    const salvo = JSON.parse(JSON.stringify(entradaGalpaoDaTela(st))) as Record<string, unknown>;
    expect(entradaGalpaoSchema.parse(salvo)).toEqual(GALPAO_DE_TESTE);
    expect(estadoDeEntradasGalpao(salvo)).toEqual(st);
  });

  it("cpi informado: valores separados por ponto e vírgula, com sinal − ou -", () => {
    const st: EstadoGalpao = {
      ...digitado(),
      cpi: { ...digitado().cpi, tipo: "informado", valores: "−0,5; +0,2", justificativa: "Portão grande a sotavento." },
    };
    expect(entradaGalpaoDaTela(st).cpi).toEqual({ tipo: "informado", valores: [-0.5, 0.2], justificativa: "Portão grande a sotavento." });
    const { resultado } = calcularGalpaoDaTela(st);
    expect(resultado!.casos.map((c) => c.id)).toContain("0|-0.5");
  });

  it("cpi informado sem justificativa leva ao campo dela", () => {
    const st: EstadoGalpao = { ...digitado(), cpi: { ...digitado().cpi, tipo: "informado", valores: "-0,5" } };
    const p = calcularGalpaoDaTela(st).pendencias.find((x) => x.texto.startsWith("Justifique"));
    expect(p?.campo).toBe(idCampo.geral("cpi-justificativa"));
  });

  it("faixas de altura: só entram no modo por faixas", () => {
    const st: EstadoGalpao = { ...digitado(), cortes: "3; x" };
    expect(entradaGalpaoDaTela(st).cortes).toEqual([]);
    const faixas = calcularGalpaoDaTela({ ...st, modoQ: "faixas" });
    expect(faixas.pendencias.map((p) => p.campo)).toContain(idCampo.geral("cortes"));
  });

  it("a < b é pendência do motor e leva ao campo a", () => {
    const { pendencias } = calcularGalpaoDaTela({ ...digitado(), a: "20" });
    expect(pendencias).toContainEqual({ texto: "a é o comprimento (a ≥ b): troque os valores.", campo: idCampo.geral("a") });
  });

  it("θ, i e c ligados: digitado em graus, os outros dois derivados", () => {
    const l = inclinacaoLigada(digitado());
    expect(l.theta).toBeCloseTo(8, 6);
    expect(l.i).toBeCloseTo(14.054, 3);
    expect(l.c).toBeCloseTo(2.108, 3);
    expect(Number.isNaN(inclinacaoLigada({ ...digitado(), b: "", modoInclinacao: "altura" }).theta)).toBe(true);
  });

  it("leitura tolerante: lixo vira o estado inicial", () => {
    expect(estadoDeEntradasGalpao({ cobertura: "torre", a: "x", cpi: 3 })).toEqual(estadoInicialGalpao());
  });

  it("rótulo do caso e título sugerido", () => {
    const { resultado } = calcularGalpaoDaTela(digitado());
    expect(rotuloDoCaso(resultado!.casos[0]!)).toBe("0° · cpi −0,30 (quatro faces permeáveis)");
    expect(tituloSugeridoGalpao(digitado())).toBe("Vento — galpão duas águas 40 × 30 m");
  });
  it("q da estrutura do caso = q da zona da cobertura (água); sem água, nulo", () => {
    const { resultado } = calcularGalpaoDaTela(digitado());
    const caso = resultado!.casos[0]!;
    const agua = caso.zonas.find((z) => z.superficie.startsWith("agua"))!;
    expect(qEstruturaDoCaso(caso)).toBe(agua.q);
    expect(qEstruturaDoCaso({ ...caso, zonas: caso.zonas.filter((z) => !z.superficie.startsWith("agua")) })).toBeNull();
  });
});
