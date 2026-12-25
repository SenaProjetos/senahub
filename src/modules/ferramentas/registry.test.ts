import { describe, it, expect } from "vitest";
import { Square } from "lucide-react";
import {
  FERRAMENTAS,
  FERRAMENTAS_REMOVIDAS,
  ferramentaRemovida,
  ferramentaVisivel,
  getFerramenta,
  porDisciplina,
  rotuloCalculadoraRemovida,
  situacaoValidacao,
  type FerramentaMeta,
} from "./registry";

const base: FerramentaMeta = {
  key: "x",
  nome: "X",
  descricao: "x",
  disciplina: "Elétrico",
  tipo: "rapida",
  exportaveis: [],
  icon: Square,
};
const validacao = { por: "Eng. Fulano CREA 123", em: "2026-11-10", versaoCalc: 1, ficha: "docs/engenharia/validacao/x.md" };

describe("situacaoValidacao", () => {
  it("ferramenta que não exige validação não é afetada", () => {
    expect(situacaoValidacao(base)).toBe("nao_exige");
  });

  it("exige e não tem registro → em validação", () => {
    expect(situacaoValidacao({ ...base, exigeValidacao: true })).toBe("em_validacao");
  });

  it("exige e foi validada na versão atual → validada", () => {
    expect(situacaoValidacao({ ...base, exigeValidacao: true, validacao })).toBe("validada");
  });

  it("mudou a versão do motor depois da validação → volta a em validação", () => {
    expect(situacaoValidacao({ ...base, exigeValidacao: true, validacao, versaoCalc: 2 })).toBe("em_validacao");
  });
});

describe("ferramentaVisivel", () => {
  const emValidacao = { ...base, exigeValidacao: true };

  it("em validação só aparece para quem gere as ferramentas", () => {
    expect(ferramentaVisivel(emValidacao, false)).toBe(false);
    expect(ferramentaVisivel(emValidacao, true)).toBe(true);
  });

  it("ferramenta validada ou sem exigência aparece para todos", () => {
    expect(ferramentaVisivel(base, false)).toBe(true);
    expect(ferramentaVisivel({ ...emValidacao, validacao }, false)).toBe(true);
  });
});

describe("catálogo", () => {
  it("chaves são únicas", () => {
    const chaves = FERRAMENTAS.map((f) => f.key);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  it("o motor só-estudo exige validação, existe no registro e aparece na galeria (o card leva ao projeto)", () => {
    const f = FERRAMENTAS.find((x) => x.key === "cargas-demanda");
    expect(f?.exigeValidacao).toBe(true);
    expect(f?.soEstudo).toBe(true);
    expect(Object.values(porDisciplina()).flat().some((x) => x.key === "cargas-demanda")).toBe(true);
  });

  it("as calculadoras de instalações exigem validação do engenheiro", () => {
    for (const key of ["reservatorios", "corrente-demanda", "bomba-recalque", "bomba-piscina", "esgoto-infiltracao"]) {
      const f = FERRAMENTAS.find((x) => x.key === key);
      expect(f?.exigeValidacao, key).toBe(true);
    }
  });

  // Validação de uma versão ANTERIOR é o estado "em validação" de propósito (a fórmula mudou e ninguém conferiu a nova):
  // o teste aceita, para que o atalho de fazê-lo passar nunca seja copiar a versão nova para a validação.
  it("registro de validação, quando existe, não é de versão futura e tem ficha", () => {
    for (const f of FERRAMENTAS.filter((x) => x.validacao)) {
      expect(f.validacao!.versaoCalc, f.key).toBeLessThanOrEqual(f.versaoCalc ?? 1);
      expect(f.validacao?.ficha, f.key).toMatch(/^docs\/engenharia\/validacao\//);
      expect(f.validacao?.em, f.key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("validação de versão anterior deixa a calculadora em validação", () => {
    expect(situacaoValidacao({ exigeValidacao: true, versaoCalc: 2, validacao: { versaoCalc: 1, ficha: "docs/engenharia/validacao/x.md", em: "2026-11-10", por: "x" } })).toBe("em_validacao");
  });

  it("as duas bombas usam o mesmo calc/hidraulica.ts: mudou um, as duas sobem juntas de versão", () => {
    const versao = (key: string) => FERRAMENTAS.find((x) => x.key === key)?.versaoCalc ?? 1;
    expect(versao("bomba-recalque")).toBe(versao("bomba-piscina"));
  });
});

describe("calculadoras removidas", () => {
  it("a calculadora de vento de 1988 saiu do catálogo e fica como removida", () => {
    expect(getFerramenta("acao-vento")).toBeUndefined();
    expect(ferramentaRemovida("acao-vento")).toEqual({ key: "acao-vento", nome: "Ação do Vento", norma: "NBR 6123:1988" });
    expect(ferramentaRemovida("viga-concreto")).toBeUndefined();
    expect(rotuloCalculadoraRemovida(ferramentaRemovida("acao-vento")!)).toBe("Calculadora removida — NBR 6123:1988");
  });

  it("nenhuma chave do catálogo aparece entre as removidas (chave removida nunca é reaproveitada)", () => {
    const removidas = new Set(FERRAMENTAS_REMOVIDAS.map((f) => f.key));
    for (const f of FERRAMENTAS) expect(removidas.has(f.key), f.key).toBe(false);
  });
});

describe("vento-nbr6123-2023", () => {
  it("está no catálogo, em validação, exporta PDF, Word e Excel", () => {
    const f = getFerramenta("vento-nbr6123-2023");
    expect(f).toBeDefined();
    expect(f!.nome).toBe("Vento em edifício (torre) — NBR 6123:2023");
    expect(f!.assunto).toBe("Vento");
    expect(f!.disciplina).toBe("Estrutural");
    expect(f!.tipo).toBe("completa");
    expect(f!.norma).toBe("NBR 6123:2023");
    expect(f!.versaoCalc).toBe(1);
    expect(f!.soEstudo).toBeFalsy();
    expect(situacaoValidacao(f!)).toBe("em_validacao");
    expect(f!.exportaveis).toEqual(["pdf", "docx", "xlsx"]);
  });
});

describe("vento-galpao-nbr6123-2023", () => {
  it("está no catálogo, em validação, no assunto Vento, exporta memória e DXF", () => {
    const f = getFerramenta("vento-galpao-nbr6123-2023");
    expect(f).toBeDefined();
    expect(f!.nome).toBe("Vento em galpão — NBR 6123:2023");
    expect(f!.disciplina).toBe("Estrutural");
    expect(f!.tipo).toBe("completa");
    expect(f!.norma).toBe("NBR 6123:2023");
    expect(f!.versaoCalc).toBe(1);
    expect(f!.assunto).toBe("Vento");
    expect(f!.soEstudo).toBeFalsy();
    expect(situacaoValidacao(f!)).toBe("em_validacao");
    expect(f!.exportaveis).toEqual(["pdf", "docx", "xlsx", "dxf"]);
  });
});

describe("vento-cobertura-isolada-nbr6123-2023", () => {
  it("está no catálogo, em validação, no assunto Vento, exporta memória e DXF", () => {
    const f = getFerramenta("vento-cobertura-isolada-nbr6123-2023");
    expect(f).toBeDefined();
    expect(f!.nome).toBe("Vento em cobertura isolada — NBR 6123:2023");
    expect(f!.disciplina).toBe("Estrutural");
    expect(f!.tipo).toBe("completa");
    expect(f!.norma).toBe("NBR 6123:2023");
    expect(f!.versaoCalc).toBe(1);
    expect(f!.assunto).toBe("Vento");
    expect(f!.soEstudo).toBeFalsy();
    expect(situacaoValidacao(f!)).toBe("em_validacao");
    expect(f!.exportaveis).toEqual(["pdf", "docx", "xlsx", "dxf"]);
  });
});

describe("vento-arco-nbr6123-2023", () => {
  it("está no catálogo, em validação, no assunto Vento, exporta memória e DXF", () => {
    const f = getFerramenta("vento-arco-nbr6123-2023");
    expect(f).toBeDefined();
    expect(f!.nome).toBe("Vento em cobertura em arco — NBR 6123:2023");
    expect(f!.disciplina).toBe("Estrutural");
    expect(f!.tipo).toBe("completa");
    expect(f!.norma).toBe("NBR 6123:2023");
    expect(f!.versaoCalc).toBe(1);
    expect(f!.exigeValidacao).toBe(true);
    expect(f!.assunto).toBe("Vento");
    expect(f!.soEstudo).toBeFalsy();
    expect(situacaoValidacao(f!)).toBe("em_validacao");
    expect(f!.exportaveis).toEqual(["pdf", "docx", "xlsx", "dxf"]);
  });
});
