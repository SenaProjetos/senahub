import { describe, expect, it } from "vitest";
import { MOTIVO_RETENCAO_JA_REALIZADO } from "@/modules/financeiro/lancamentos/retencoes";
import { type EstadoForm, MOTIVO_PAGAMENTO_FUTURO, preencherComLeitura } from "./preencher";
import type { LeituraDocumento } from "./tipos";

const vazio: EstadoForm = {
  tipo: "despesa",
  descricao: "",
  valor: null,
  data: "2026-12-07",
  dataTocada: false,
  vencimento: "",
  dataCompetencia: "",
  numeroDocumento: "",
  chaveNfe: "",
  contatoId: "",
  formaId: "",
  categoriaId: "",
  confirmado: false,
  retencoes: { iss: null, irrf: null, inss: null, pis: null, cofins: null, csll: null },
};

const nota: LeituraDocumento = {
  origem: "nfse_xml",
  rotulo: "NFS-e nacional (XML)",
  valor: { valor: 1000, confianca: "exato" },
  competencia: { valor: "2026-11", confianca: "exato" },
  numeroDocumento: { valor: "123", confianca: "exato" },
  descricao: { valor: "NFS-e 123 — Projeto", confianca: "exato" },
  retencoes: { valor: { iss: 50 }, confianca: "exato" },
  notas: [],
};

describe("preencher com a leitura", () => {
  it("preenche só o vazio e marca a confiança", () => {
    const r = preencherComLeitura({ ...vazio, valor: 999, descricao: "Minha descrição" }, nota, null);
    expect(r.patch.valor).toBeUndefined();
    expect(r.patch.descricao).toBeUndefined();
    expect(r.patch.numeroDocumento).toBe("123");
    expect(r.patch.dataCompetencia).toBe("2026-11-01");
    expect(r.patch.retencoes?.iss).toBe(50);
    expect(r.preenchidos).toMatchObject({ numeroDocumento: "exato", retencoes: "exato" });
  });

  it("tipo pela empresa só sem categoria escolhida", () => {
    const a = { tipo: "receita" as const, contato: { tipo: "cliente" as const, id: "c1" }, formaId: null };
    const livre = preencherComLeitura(vazio, nota, a);
    expect(livre.patch.tipo).toBe("receita");
    expect(livre.patch.contatoId).toBe("c1");
    const comCategoria = preencherComLeitura({ ...vazio, categoriaId: "cat" }, nota, a);
    expect(comCategoria.patch.tipo).toBeUndefined();
    // Contato do outro lado não entra (cliente numa despesa).
    expect(comCategoria.patch.contatoId).toBeUndefined();
    expect(comCategoria.avisos[0]).toMatch(/confira o tipo/);
  });

  it("chave de NF-e não entra numa receita", () => {
    const l: LeituraDocumento = { ...nota, chaveNfe: { valor: "35241211222333000181550010000012341000012345", confianca: "exato" } };
    const r = preencherComLeitura({ ...vazio, tipo: "receita" }, l, null);
    expect(r.patch.chaveNfe).toBeUndefined();
  });

  it("comprovante marca já pago na data, menos com retenção ou data mexida", () => {
    const comp: LeituraDocumento = { origem: "texto", rotulo: "Comprovante", valor: { valor: 10, confianca: "ocr" }, pagamento: { valor: "2026-12-03", confianca: "ocr" }, notas: [] };
    const r = preencherComLeitura(vazio, comp, null);
    expect(r.patch).toMatchObject({ confirmado: true, data: "2026-12-03" });
    expect(r.preenchidos.data).toBe("ocr");
    expect(preencherComLeitura({ ...vazio, dataTocada: true }, comp, null).patch.confirmado).toBeUndefined();
    const comRet = preencherComLeitura(vazio, { ...comp, retencoes: { valor: { irrf: 1 }, confianca: "ocr" } }, null);
    expect(comRet.patch.confirmado).toBeUndefined();
    expect(comRet.avisos).toContain(MOTIVO_RETENCAO_JA_REALIZADO);
  });

  it("pagamento lido no futuro não marca já pago", () => {
    const comp: LeituraDocumento = { origem: "texto", rotulo: "Comprovante", pagamento: { valor: "2027-01-10", confianca: "ocr" }, notas: [] };
    const r = preencherComLeitura(vazio, comp, null, "2026-12-07");
    expect(r.patch.confirmado).toBeUndefined();
    expect(r.avisos).toContain(MOTIVO_PAGAMENTO_FUTURO);
    expect(preencherComLeitura(vazio, { ...comp, pagamento: { valor: "2026-12-07", confianca: "ocr" } }, null, "2026-12-07").patch.confirmado).toBe(true);
  });

  it("retenção já digitada não é trocada", () => {
    const r = preencherComLeitura({ ...vazio, retencoes: { ...vazio.retencoes, irrf: 5 } }, nota, null);
    expect(r.patch.retencoes).toBeUndefined();
  });
});
