import { describe, expect, it } from "vitest";

import { TIPOS_DE_ESTUDO } from "./acesso";
import { ABA_DO_TIPO, ASSUNTO_VENTO, CODIGOS_DA_ABA, abasDoNovoEstudo } from "./abas-novo-estudo";

describe("abas do Novo estudo", () => {
  it("todo tipo de estudo está numa aba, e a aba existe nos códigos", () => {
    for (const t of TIPOS_DE_ESTUDO) {
      expect(Object.keys(CODIGOS_DA_ABA)).toContain(ABA_DO_TIPO[t].aba);
    }
  });

  it("responsável de Estrutural abre em Estrutural", () => {
    const r = abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["EST"]);
    expect(r.abaInicial).toBe("Estrutural");
    expect(r.abas.map((a) => a.nome)).toEqual(["Elétrica", "Estrutural"]);
  });

  it("responsável de Fundações também abre em Estrutural", () => {
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["FUN"]).abaInicial).toBe("Estrutural");
  });

  it("sem disciplina de nenhuma aba, abre na primeira", () => {
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], []).abaInicial).toBe("Elétrica");
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["ARQ"]).abaInicial).toBe("Elétrica");
  });

  it("responsável por Elétrica e Estrutural abre na primeira das duas", () => {
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["EST", "SPD"]).abaInicial).toBe("Elétrica");
  });

  it("só tipos de cargas: uma aba só, sem assunto", () => {
    const r = abasDoNovoEstudo(["cargas_eletricas", "cargas_demanda"], ["EST"]);
    expect(r.abas).toEqual([{ nome: "Elétrica", grupos: [{ assunto: null, tipos: ["cargas_eletricas", "cargas_demanda"] }] }]);
    // a disciplina da pessoa cai numa aba que não aparece: abre na primeira que existe
    expect(r.abaInicial).toBe("Elétrica");
  });

  it("edifício e galpão ficam no mesmo grupo de vento", () => {
    const r = abasDoNovoEstudo(["vento", "vento_galpao"], []);
    expect(r.abas).toEqual([{ nome: "Estrutural", grupos: [{ assunto: "Vento — NBR 6123:2023", tipos: ["vento", "vento_galpao"] }] }]);
    expect(ASSUNTO_VENTO).toBe("Vento — NBR 6123:2023");
  });

  it("só galpão (edifício ainda em validação): o grupo existe com um tipo", () => {
    const r = abasDoNovoEstudo(["vento_galpao"], ["EST"]);
    expect(r.abas[0]?.grupos).toEqual([{ assunto: ASSUNTO_VENTO, tipos: ["vento_galpao"] }]);
    expect(r.abaInicial).toBe("Estrutural");
  });

  it("sem nenhum tipo liberado, não há abas", () => {
    expect(abasDoNovoEstudo([], ["EST"])).toEqual({ abas: [], abaInicial: "" });
  });

  it("o tipo pedido na URL manda na aba inicial", () => {
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["ELE"], "vento_galpao").abaInicial).toBe("Estrutural");
    expect(abasDoNovoEstudo([...TIPOS_DE_ESTUDO], ["EST"], "cargas_demanda").abaInicial).toBe("Elétrica");
  });

  it("tipo pedido que não está liberado é ignorado", () => {
    expect(abasDoNovoEstudo(["cargas_eletricas"], [], "vento").abaInicial).toBe("Elétrica");
  });

  it("não depende da ordem em que os tipos chegam, e não repete tipo", () => {
    const r = abasDoNovoEstudo(["vento_galpao", "cargas_demanda", "vento_galpao", "vento"], []);
    expect(r.abas.map((a) => a.nome)).toEqual(["Elétrica", "Estrutural"]);
    expect(r.abas[1]?.grupos[0]?.tipos).toEqual(["vento", "vento_galpao"]);
  });
});
