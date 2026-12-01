import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import type { LinhaRegistro } from "./montar";
import { COLUNAS_REGISTRO, nomeArquivoRegistro, preencherPlanilhaRegistro } from "./planilha";

const LINHA: LinhaRegistro = {
  disciplina: "Estrutural",
  sub: "",
  pasta: "Pranchas",
  numero: 4001,
  documento: "260020-EST-EX-4001-PLA",
  titulo: "Forma",
  fase: "EX",
  tipo: "PLA",
  folha: "A1",
  revisao: "R01",
  versao: "v2",
  estado: "Publicado",
  descricaoRevisao: "",
  formatos: "PDF",
  enviadoAnalise: "2026-11-02",
  publicado: null,
  comCliente: "",
  enviadoCliente: null,
  liberadoObra: "",
  liberadoEm: null,
  pedidoRevisao: "",
  bloqueio: "",
  aprovacao: "",
  revisoes: 2,
  atualizado: "2026-11-20",
};

describe("preencherPlanilhaRegistro", () => {
  it("cabeçalho na linha 5, datas como data do Excel no dia certo, vazio sem data, autofiltro", async () => {
    const wb = new ExcelJS.Workbook();
    preencherPlanilhaRegistro(
      wb,
      { projetoCodigo: "260020", projetoNome: "Edifício", geradoEm: new Date("2026-12-01T15:00:00Z"), geradoPor: "Ana", foraDoTeto: 0 },
      [LINHA],
    );
    // Ida e volta pelo arquivo: é o que o Excel abre.
    const relido = new ExcelJS.Workbook();
    await relido.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = relido.getWorksheet("Registro de documentos")!;
    expect(ws.getCell("A3").value).toBe("1 documento(s). Gerado em 01/12/2026 por Ana.");
    expect(ws.getRow(5).getCell(1).value).toBe("Disciplina");
    const col = (chave: keyof LinhaRegistro) => COLUNAS_REGISTRO.findIndex((c) => c.chave === chave) + 1;
    const enviado = ws.getRow(6).getCell(col("enviadoAnalise")).value as Date;
    expect(enviado.toISOString()).toBe("2026-11-02T00:00:00.000Z");
    expect(ws.getRow(6).getCell(col("publicado")).value).toBeNull();
    expect(ws.getRow(6).getCell(col("numero")).value).toBe(4001);
    expect(ws.autoFilter).toBeTruthy();
  });

  it("avisa quando documentos ficaram além do teto", () => {
    const wb = new ExcelJS.Workbook();
    preencherPlanilhaRegistro(
      wb,
      { projetoCodigo: "1", projetoNome: "P", geradoEm: new Date("2026-12-01T15:00:00Z"), geradoPor: null, foraDoTeto: 3 },
      [],
    );
    expect(wb.getWorksheet("Registro de documentos")!.getCell("A3").value).toBe(
      "0 documento(s). Gerado em 01/12/2026. Atenção: 3 documento(s) além do limite ficaram fora.",
    );
  });

  it("nome do arquivo usa o dia de São Paulo", () => {
    expect(nomeArquivoRegistro("260020", new Date("2026-12-02T01:00:00Z"))).toBe("260020-registro-de-documentos-2026-12-01");
  });
});
