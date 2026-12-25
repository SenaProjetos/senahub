import { describe, it, expect } from "vitest";
import { predioComEmbasamento } from "./calc/vento/predio-de-teste";
import { ARCO_ABERTO_DE_TESTE } from "./calc/vento/estruturas/arco/arco-de-teste";
import { COBERTURA_DE_TESTE } from "./calc/vento/estruturas/cobertura-isolada/cobertura-de-teste";
import { GALPAO_DE_TESTE } from "./calc/vento/estruturas/galpao/galpao-de-teste";
import { serializar, parse } from "./savefile";

const entradasValidas = { dimensao: "forca", valor: 1, de: "tf", para: "kN" };

describe("savefile — round-trip e validações", () => {
  it("serializa e devolve JSON válido com header correto", () => {
    const json = serializar({
      ferramenta: "conversor-unidades",
      versaoCalc: 1,
      titulo: "Teste TF→kN",
      entradas: entradasValidas,
    });
    const parsed = JSON.parse(json);
    expect(parsed.app).toBe("senahub");
    expect(parsed.kind).toBe("shcalc");
    expect(parsed.ferramenta).toBe("conversor-unidades");
    expect(parsed.titulo).toBe("Teste TF→kN");
    expect(parsed.entradas).toEqual(entradasValidas);
  });

  it("round-trip: serializar → parse retorna os mesmos dados", () => {
    const json = serializar({
      ferramenta: "conversor-unidades",
      versaoCalc: 1,
      titulo: "Meu cálculo",
      norma: undefined,
      entradas: entradasValidas,
    });
    const result = parse(json);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.ferramenta).toBe("conversor-unidades");
    expect(result.data.versaoCalc).toBe(1);
    expect(result.data.entradas).toEqual(entradasValidas);
  });

  it("round-trip com ferramenta esperada correta", () => {
    const json = serializar({ ferramenta: "conversor-unidades", versaoCalc: 1, titulo: "t", entradas: entradasValidas });
    const result = parse(json, "conversor-unidades");
    expect(result.ok).toBe(true);
  });

  it("rejeita arquivo de outra ferramenta quando ferramentaEsperada está definida", () => {
    const json = serializar({ ferramenta: "conversor-unidades", versaoCalc: 1, titulo: "t", entradas: entradasValidas });
    const result = parse(json, "viga-concreto");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.erro).toMatch(/viga-concreto/);
  });

  it("rejeita JSON inválido", () => {
    const result = parse("não é json {{{");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.erro).toMatch(/JSON/i);
  });

  it("rejeita objeto sem header shcalc", () => {
    const result = parse(JSON.stringify({ foo: "bar" }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.erro).toMatch(/shcalc/i);
  });

  it("rejeita entradas incompatíveis com o schema da ferramenta", () => {
    const json = serializar({
      ferramenta: "conversor-unidades",
      versaoCalc: 1,
      titulo: "inválido",
      entradas: { dimensao: "DIMENSAO_INEXISTENTE", valor: "nao_numero", de: "kN", para: "N" },
    });
    const result = parse(json);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.erro).toMatch(/incompatíveis/i);
  });

  it("inclui norma quando fornecida", () => {
    const json = serializar({
      ferramenta: "conversor-unidades",
      versaoCalc: 1,
      titulo: "t",
      norma: "NBR 6118:2023",
      entradas: entradasValidas,
    });
    const result = parse(json);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.norma).toBe("NBR 6118:2023");
  });
});

describe("savefile — vento-nbr6123-2023", () => {
  const edificio = { modo: "edificio", ...predioComEmbasamento({ caManual: { "0:0": { valor: 1.3, justificativa: "Fora do ábaco." } } }) };

  it("serializar + parse de uma entrada do modo edifício volta igual", () => {
    const json = serializar({ ferramenta: "vento-nbr6123-2023", versaoCalc: 1, titulo: "Vento", norma: "NBR 6123:2023", entradas: edificio });
    const r = parse(json, "vento-nbr6123-2023");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.entradas).toEqual(edificio);
  });

  it("entrada sem modo é recusada, com a mensagem do que falta", () => {
    const { modo: _modo, ...semModo } = edificio;
    const json = serializar({ ferramenta: "vento-nbr6123-2023", versaoCalc: 1, titulo: "Vento", entradas: semModo });
    const r = parse(json);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toMatch(/incompatíveis/i);
    expect(r.erro).toContain("Escolha o modo de cálculo");
  });
});

describe("savefile — vento-galpao-nbr6123-2023", () => {
  const galpao = JSON.parse(JSON.stringify(GALPAO_DE_TESTE)) as Record<string, unknown>;

  it("o galpão de teste vai e volta igual", () => {
    const json = serializar({ ferramenta: "vento-galpao-nbr6123-2023", versaoCalc: 1, titulo: "Galpão", entradas: galpao });
    const r = parse(json, "vento-galpao-nbr6123-2023");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.entradas).toEqual(galpao);
  });

  it("entrada que o motor recusa vem com a frase do esquema", () => {
    const json = serializar({ ferramenta: "vento-galpao-nbr6123-2023", versaoCalc: 1, titulo: "Galpão", entradas: { ...galpao, a: 20 } });
    const r = parse(json);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toContain("a é o comprimento (a ≥ b): troque os valores.");
  });
});

describe("savefile — vento-cobertura-isolada-nbr6123-2023", () => {
  const cobertura = JSON.parse(JSON.stringify(COBERTURA_DE_TESTE)) as Record<string, unknown>;

  it("a cobertura de teste vai e volta igual", () => {
    const json = serializar({ ferramenta: "vento-cobertura-isolada-nbr6123-2023", versaoCalc: 1, titulo: "Cobertura", entradas: cobertura });
    const r = parse(json, "vento-cobertura-isolada-nbr6123-2023");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.entradas).toEqual(cobertura);
  });

  it("entrada que o motor recusa vem com a frase do esquema", () => {
    const json = serializar({
      ferramenta: "vento-cobertura-isolada-nbr6123-2023",
      versaoCalc: 1,
      titulo: "Cobertura",
      entradas: { ...cobertura, tercas: 0 },
    });
    const r = parse(json);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toContain("O espaçamento das terças deve ser maior que zero.");
  });
});

describe("savefile — vento-arco-nbr6123-2023", () => {
  const arco = JSON.parse(
    JSON.stringify({ ...ARCO_ABERTO_DE_TESTE, casoParaBaixo: { tipo: "informado", partes1a3: 0.5, partes4a6: 0.2 } }),
  ) as Record<string, unknown>;

  it("o arco de teste vai e volta igual", () => {
    const json = serializar({ ferramenta: "vento-arco-nbr6123-2023", versaoCalc: 1, titulo: "Arco", entradas: arco });
    const r = parse(json, "vento-arco-nbr6123-2023");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.entradas).toEqual(arco);
  });

  it("entrada que o motor recusa vem com a frase do esquema", () => {
    const json = serializar({ ferramenta: "vento-arco-nbr6123-2023", versaoCalc: 1, titulo: "Arco", entradas: { ...arco, f: 20 } });
    const r = parse(json);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.erro).toContain("A flecha f não pode passar de b/2");
  });
});
