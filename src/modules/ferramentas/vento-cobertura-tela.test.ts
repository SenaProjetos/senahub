import { describe, expect, it } from "vitest";
import { COBERTURA_DE_TESTE } from "./calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { entradaCoberturaSchema } from "./calc/vento/estruturas/cobertura-isolada/entrada-schema";
import { leiturasDaCobertura } from "./calc/vento/estruturas/cobertura-isolada/leituras";
import { assinaturaDasLeituras, PENDENCIA_LEITURAS } from "./calc/vento/estruturas/leituras";
import {
  aprovarLeiturasCobertura,
  calcularCoberturaDaTela,
  entradaCoberturaDaTela,
  entradasSalvasCobertura,
  estadoDeEntradasCobertura,
  estadoInicialCobertura,
  inclinacaoLigadaCobertura,
  tituloSugeridoCobertura,
  type EstadoCobertura,
} from "./vento-cobertura-tela";
import { ID_CARTAO_LEITURAS, MENSAGEM_SEM_CLASSE } from "./vento-galpao-tela";
import { idCampo } from "./vento-tela";

/** O memorial vento1 digitado na tela. */
function digitado(sobre: Partial<EstadoCobertura> = {}): EstadoCobertura {
  return {
    ...estadoInicialCobertura(),
    v0: "30",
    categoria: "II",
    classe: "B",
    a: "40",
    b: "30",
    h: "7,5",
    inclinacao: "8",
    espacamentoPorticos: "5",
    tercas: "2,5",
    ...sobre,
  };
}

describe("tela da cobertura isolada", () => {
  it("o estado inicial só tem pendências e não calcula", () => {
    const t = calcularCoberturaDaTela(estadoInicialCobertura());
    expect(t.entrada).toBeNull();
    expect(t.resultado).toBeNull();
    expect(t.pendencias.length).toBeGreaterThan(0);
    expect(t.pendencias.map((p) => p.texto)).toContain(MENSAGEM_SEM_CLASSE);
  });

  it("o memorial vento1 digitado dá a mesma entrada do teste e passa no esquema do servidor", () => {
    const e = entradaCoberturaDaTela(digitado());
    expect(e).toEqual(COBERTURA_DE_TESTE);
    expect(entradaCoberturaSchema.safeParse(e).success).toBe(true);
  });

  it("vento1 sai pelo método 2; h = 16 troca para o método 1", () => {
    expect(calcularCoberturaDaTela(digitado()).resultado?.metodo.tipo).toBe("galpao");
    const t = calcularCoberturaDaTela(digitado({ h: "16" }));
    expect(t.pendencias).toEqual([]);
    expect(t.resultado?.metodo.tipo).toBe("tabelas");
    expect(t.resultado?.tabelas?.casos.length).toBeGreaterThan(0);
  });

  it("as entradas salvas voltam ao mesmo estado (ida e volta)", () => {
    const st = digitado({ cobertura: "uma_agua", obstrucao: true, abaLongitudinal: "0,5", abaTransversal: "0,3" });
    const de = estadoDeEntradasCobertura(JSON.parse(JSON.stringify(entradaCoberturaDaTela(st))));
    expect(de).toEqual(st);
  });

  it("leitura tolerante: lixo vira o estado inicial", () => {
    expect(estadoDeEntradasCobertura({ cobertura: "calha_central", a: "x", abas: 3 })).toEqual(estadoInicialCobertura());
  });

  it("a pendência leva ao campo, também nas abas e nas terças", () => {
    const t = calcularCoberturaDaTela(digitado({ tercas: "", abaLongitudinal: "-1" }));
    expect(t.pendencias.find((p) => p.texto.includes("terças"))?.campo).toBe(idCampo.geral("tercas"));
    expect(t.pendencias.find((p) => p.texto.includes("aba longitudinal"))?.campo).toBe(idCampo.geral("abas-longitudinal"));
  });

  it("pendência do motor (método 2 com a < b) também sai, ligada ao campo a", () => {
    const t = calcularCoberturaDaTela(digitado({ a: "20" }));
    expect(t.resultado).not.toBeNull();
    expect(t.pendencias.some((p) => p.campo === idCampo.geral("a"))).toBe(true);
  });

  it("inclinação ligada e título sugerido", () => {
    const l = inclinacaoLigadaCobertura(digitado());
    expect(l.theta).toBeCloseTo(8, 6);
    expect(l.c).toBeCloseTo(15 * Math.tan((8 * Math.PI) / 180), 6);
    expect(tituloSugeridoCobertura(digitado())).toBe("Vento — cobertura isolada duas águas 40 × 30 m");
  });
});

describe("leituras de tabela na tela da cobertura isolada", () => {
  const EM = "2026-12-25T14:30:00.000Z";

  it("método 2: as leituras do motor viram uma pendência que leva ao cartão; aprovar tira", () => {
    const t = calcularCoberturaDaTela(digitado());
    expect(t.leituras).toEqual(leiturasDaCobertura(COBERTURA_DE_TESTE));
    expect(t.pendencias).toEqual([{ texto: PENDENCIA_LEITURAS, campo: ID_CARTAO_LEITURAS }]);
    const st = aprovarLeiturasCobertura(digitado(), "Fulano", EM, "");
    expect(st.aprovacaoLeituras?.assinatura).toBe(assinaturaDasLeituras(t.leituras));
    expect(calcularCoberturaDaTela(st).pendencias).toEqual([]);
  });

  it("método 1: sem leituras e sem pendência", () => {
    const t = calcularCoberturaDaTela(digitado({ h: "16" }));
    expect(t.leituras).toEqual([]);
    expect(t.pendencias).toEqual([]);
  });

  it("a aprovação entra no JSON salvo e volta à tela; o esquema do servidor a descarta da entrada", () => {
    const st = aprovarLeiturasCobertura(digitado(), "Fulano", EM, "");
    const salvo = JSON.parse(JSON.stringify(entradasSalvasCobertura(st))) as Record<string, unknown>;
    expect(estadoDeEntradasCobertura(salvo)).toEqual(st);
    expect(entradaCoberturaSchema.parse(salvo)).toEqual(COBERTURA_DE_TESTE);
    expect(entradasSalvasCobertura(digitado())).not.toHaveProperty("aprovacaoLeituras");
  });
});

describe("aprovação das leituras ao abrir ou importar a cobertura", () => {
  it("só fica para quem aprovou; de outra pessoa cai e volta a pendência", () => {
    const st = aprovarLeiturasCobertura(digitado(), "Fulano", "2026-12-25T14:30:00.000Z", "");
    const salvo = JSON.parse(JSON.stringify(entradasSalvasCobertura(st))) as Record<string, unknown>;
    expect(estadoDeEntradasCobertura(salvo, "Fulano").aprovacaoLeituras).toEqual(st.aprovacaoLeituras);
    const deOutro = estadoDeEntradasCobertura(salvo, "Beltrano");
    expect(deOutro.aprovacaoLeituras).toBeNull();
    expect(calcularCoberturaDaTela(deOutro).pendencias.map((p) => p.texto)).toContain(PENDENCIA_LEITURAS);
  });
});
