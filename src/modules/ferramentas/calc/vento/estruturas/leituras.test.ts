import { describe, expect, it } from "vitest";
import { assinaturaDoItem, ITENS_CONFIRMAVEIS, ROTULO_ITEM_CONFIRMAVEL } from "../confirmacoes";
import {
  assinaturaDasLeituras,
  ehAprovacaoLeituras,
  exigeJustificativa,
  juntarLeituras,
  motivoParaAprovarLeituras,
  PENDENCIA_LEITURAS,
  pendenciaDasLeituras,
  situacaoDasLeituras,
  tipoMaisGrave,
  valorDasLeituras,
  type AprovacaoLeituras,
  type Leitura,
} from "./leituras";
import { aprovacaoDasEntradas, aprovacaoLeiturasSchema } from "./leituras-schema";

const leitura = (extra: Partial<Leitura> = {}): Leitura => ({
  chave: "tab15.p1",
  tabela: "Tab. 15",
  tipo: "interpolacao",
  grandeza: "cpe",
  entrada: "h/b = 0,200; f/b = 0,150",
  base: "f/b 1/10 e 1/5",
  resultado: "-0,90",
  ...extra,
});

const aprovar = (ls: Leitura[], justificativa?: string): AprovacaoLeituras => ({
  assinatura: assinaturaDasLeituras(ls),
  por: "Eng. Teste",
  em: "2026-12-25T10:00:00.000Z",
  justificativa,
});

const FRASE = "Escreva a justificativa (mínimo de 20 caracteres): há extrapolação ou extensão de norma.";

describe("juntarLeituras", () => {
  it("tira as repetidas pela chave e guarda a primeira, na ordem", () => {
    const a = leitura({ resultado: "-0,90" });
    const b = leitura({ chave: "tab15.p2" });
    const c = leitura({ resultado: "-1,20" });
    expect(juntarLeituras([a, b], [c])).toEqual([a, b]);
    expect(juntarLeituras()).toEqual([]);
  });
});

describe("tipoMaisGrave e exigeJustificativa", () => {
  it("extensao > extrapolacao > interpolacao > entre_linhas", () => {
    expect(tipoMaisGrave("interpolacao", "extrapolacao")).toBe("extrapolacao");
    expect(tipoMaisGrave("extensao", "extrapolacao")).toBe("extensao");
    expect(tipoMaisGrave("entre_linhas", "interpolacao")).toBe("interpolacao");
    expect(tipoMaisGrave("entre_linhas", "entre_linhas")).toBe("entre_linhas");
  });

  it("só extrapolação ou extensão exigem justificativa", () => {
    expect(exigeJustificativa([])).toBe(false);
    expect(exigeJustificativa([leitura(), leitura({ tipo: "entre_linhas" })])).toBe(false);
    expect(exigeJustificativa([leitura(), leitura({ tipo: "extrapolacao" })])).toBe(true);
    expect(exigeJustificativa([leitura({ tipo: "extensao" })])).toBe(true);
  });
});

describe("motivoParaAprovarLeituras", () => {
  const extensao = [leitura({ tipo: "extensao" })];

  it("com extensão, pede 20 caracteres sem contar os espaços das pontas", () => {
    expect(motivoParaAprovarLeituras(extensao, "  curta  ")).toBe(FRASE);
    expect(motivoParaAprovarLeituras(extensao, `   ${"a".repeat(19)}   `)).toBe(FRASE);
    expect(motivoParaAprovarLeituras(extensao, "a".repeat(20))).toBeNull();
  });

  it("só interpolação aprova sem justificativa", () => {
    expect(motivoParaAprovarLeituras([leitura()], "")).toBeNull();
  });
});

describe("assinatura", () => {
  it("cobre só chave, tipo, entrada e resultado", () => {
    const l = leitura({ texto: "frase" });
    const valor = [{ chave: l.chave, tipo: l.tipo, entrada: l.entrada, resultado: l.resultado }];
    expect(valorDasLeituras([l])).toEqual(valor);
    expect(assinaturaDasLeituras([l])).toBe(assinaturaDoItem("leituras_tabela", valor));
  });

  it("mudar só o texto ou a base não muda a assinatura; mudar o resultado muda", () => {
    const antes = assinaturaDasLeituras([leitura()]);
    expect(assinaturaDasLeituras([leitura({ texto: "outra frase" })])).toBe(antes);
    expect(assinaturaDasLeituras([leitura({ base: "outra base" })])).toBe(antes);
    expect(assinaturaDasLeituras([leitura({ resultado: "-1,00" })])).not.toBe(antes);
  });
});

describe("situacaoDasLeituras e pendência", () => {
  const extrapolada = [leitura({ tipo: "extrapolacao" })];

  it("sem leituras não há o que aprovar", () => {
    expect(situacaoDasLeituras([], undefined)).toBe("sem_leituras");
    expect(pendenciaDasLeituras([], undefined)).toBeNull();
  });

  it("sem aprovação fica pendente", () => {
    expect(situacaoDasLeituras(extrapolada, undefined)).toBe("pendente");
  });

  it("aprovação de outra lista é mudou", () => {
    expect(situacaoDasLeituras(extrapolada, aprovar([leitura()]))).toBe("mudou");
  });

  it("assinatura certa com extrapolação e sem justificativa não vale", () => {
    expect(situacaoDasLeituras(extrapolada, aprovar(extrapolada, ""))).toBe("sem_justificativa");
    expect(situacaoDasLeituras(extrapolada, aprovar(extrapolada))).toBe("sem_justificativa");
  });

  it("aprovação completa vale e tira a pendência", () => {
    const ap = aprovar(extrapolada, "Valor da linha extrema, a favor da segurança.");
    expect(situacaoDasLeituras(extrapolada, ap)).toBe("aprovado");
    expect(pendenciaDasLeituras(extrapolada, ap)).toBeNull();
  });

  it("qualquer outra situação é pendência nao_confirmado no item leituras_tabela", () => {
    const esperada = { codigo: "nao_confirmado", alvo: "leituras_tabela", mensagem: PENDENCIA_LEITURAS };
    expect(PENDENCIA_LEITURAS).toBe("Aprove as interpolações, extrapolações e extensões (responsável técnico).");
    expect(pendenciaDasLeituras(extrapolada, undefined)).toEqual(esperada);
    expect(pendenciaDasLeituras(extrapolada, aprovar([leitura()]))).toEqual(esperada);
    expect(pendenciaDasLeituras(extrapolada, aprovar(extrapolada))).toEqual(esperada);
  });
});

describe("item conferido leituras_tabela", () => {
  it("entra no fim, sem mudar a ordem dos antigos", () => {
    expect(ITENS_CONFIRMAVEIS.at(-1)).toBe("leituras_tabela");
    expect(ITENS_CONFIRMAVEIS.slice(0, -1)).toEqual([
      "v0",
      "s1_0",
      "s1_90",
      "s1_180",
      "s1_270",
      "pareamento",
      "faixas",
      "eixos",
      "cota_terreno",
      "escolhas",
      "cpi",
      "obstrucao",
    ]);
    expect(ROTULO_ITEM_CONFIRMAVEL.leituras_tabela).toBe(
      "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico",
    );
  });
});

describe("aprovacaoLeiturasSchema", () => {
  const base = { assinatura: "x", por: "Eng.", em: "2026-12-25" };

  it("aceita com ou sem justificativa e recusa acima de 2000 caracteres", () => {
    expect(aprovacaoLeiturasSchema.safeParse(base).success).toBe(true);
    expect(aprovacaoLeiturasSchema.safeParse({ ...base, justificativa: "a".repeat(2000) }).success).toBe(true);
    expect(aprovacaoLeiturasSchema.safeParse({ ...base, justificativa: "a".repeat(2001) }).success).toBe(false);
  });
});

describe("aprovação gravada nas entradas da calculadora", () => {
  const ap: AprovacaoLeituras = { assinatura: "abc", por: "Fulano", em: "2026-12-25T14:30:00.000Z" };

  it("o guarda do navegador aceita a forma certa (com e sem justificativa) e recusa o resto", () => {
    expect(ehAprovacaoLeituras(ap)).toBe(true);
    expect(ehAprovacaoLeituras({ ...ap, justificativa: "texto" })).toBe(true);
    expect(ehAprovacaoLeituras(null)).toBe(false);
    expect(ehAprovacaoLeituras("abc")).toBe(false);
    expect(ehAprovacaoLeituras({ ...ap, por: 3 })).toBe(false);
    expect(ehAprovacaoLeituras({ ...ap, justificativa: 3 })).toBe(false);
    expect(ehAprovacaoLeituras({ por: "Fulano", em: ap.em })).toBe(false);
  });

  it("no servidor, ausente ou de forma errada conta como sem aprovação (nunca um erro)", () => {
    expect(aprovacaoDasEntradas({ aprovacaoLeituras: ap })).toEqual(ap);
    expect(aprovacaoDasEntradas({})).toBeUndefined();
    expect(aprovacaoDasEntradas({ aprovacaoLeituras: { ...ap, por: 3 } })).toBeUndefined();
    expect(aprovacaoDasEntradas({ aprovacaoLeituras: "sim" })).toBeUndefined();
    expect(aprovacaoDasEntradas(null)).toBeUndefined();
  });
});
