import { createRequire } from "node:module";
import type ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { calcularEdificio } from "../calc/vento/edificio";
import { predioComEmbasamento, predioDeReferencia } from "../calc/vento/predio-de-teste";
import { NOTA_COT_INI_TQS } from "../calc/vento/tqs";
import { preencherAbaForcas } from "./vento-xlsx";

const require_ = createRequire(import.meta.url);
const Excel = require_("exceljs") as typeof ExcelJS;

const textoDaAba = (ws: ExcelJS.Worksheet) => {
  const linhas: string[] = [];
  ws.eachRow((row) => linhas.push((row.values as unknown[]).slice(1).map((v) => String(v ?? "")).join(" | ")));
  return linhas;
};

describe("preencherAbaForcas", () => {
  it("abas Forças, Resumo e TQS; uma linha por pavimento com força e momento ± de cada direção", () => {
    const e = predioDeReferencia();
    const r = calcularEdificio(e);
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, r);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Forças", "Resumo", "TQS"]);

    const forcas = wb.getWorksheet("Forças")!;
    const cab = textoDaAba(forcas).find((l) => l.startsWith("Pavimento"))!;
    for (const d of [0, 90, 180, 270]) {
      expect(cab).toContain(`F ${d}° (kN)`);
      expect(cab).toContain(`Mt+ ${d}° (kN·m)`);
      expect(cab).toContain(`Mt− ${d}° (kN·m)`);
    }
    // P10 (cota 27) no topo, com a força de 0° como número.
    const linhaP10 = forcas.getRows(1, forcas.rowCount)!.find((row) => row.getCell(1).value === "P10")!;
    expect(linhaP10.getCell(2).value).toBe(27);
    const f0 = r.porDirecao[0]!.find((l) => l.nome === "P10")!.forca;
    expect(linhaP10.getCell(4).value).toBeCloseTo(f0, 2);
    const nPavimentos = forcas.getRows(1, forcas.rowCount)!.filter((row) => /^P\d+$/.test(String(row.getCell(1).value)));
    expect(nPavimentos).toHaveLength(10);

    const resumo = textoDaAba(wb.getWorksheet("Resumo")!).join("\n");
    expect(resumo).toContain("V0");
    expect(resumo).toContain("S3");
    expect(resumo).toContain("Torre");
  });

  it("TQS com as duas faixas por ângulo", () => {
    const e = predioComEmbasamento();
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, calcularEdificio(e));
    const tqs = textoDaAba(wb.getWorksheet("TQS")!);
    const linhas = tqs.filter((l) => /^(90|270|0|180) \|/.test(l));
    expect(linhas.map((l) => l.split(" | ")[0])).toEqual(["90", "90", "270", "270", "0", "0", "180", "180"]);
    expect(linhas[1].split(" | ").slice(2)).toEqual(["Sim", "12"]);
  });
});

describe("preencherAbaForcas — arredondamento e nota do TQS", () => {
  const duasCasas = (v: unknown) => typeof v === "number" && Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;

  it("Ca do ábaco, Ca usado e o C.A. do TQS com 2 casas; a aba TQS traz a nota da Cot ini", () => {
    const e = predioComEmbasamento();
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, calcularEdificio(e));
    const resumo = wb.getWorksheet("Resumo")!;
    const linhasCa = resumo.getRows(1, resumo.rowCount)!.filter((row) => /° e \d+°$/.test(String(row.getCell(2).value)));
    expect(linhasCa).toHaveLength(4);
    for (const row of linhasCa) {
      expect(duasCasas(row.getCell(8).value), String(row.getCell(8).value)).toBe(true);
      expect(duasCasas(row.getCell(9).value), String(row.getCell(9).value)).toBe(true);
    }
    const tqs = wb.getWorksheet("TQS")!;
    const linhasTqs = tqs.getRows(1, tqs.rowCount)!.filter((row) => [90, 270, 0, 180].includes(row.getCell(1).value as number));
    expect(linhasTqs).toHaveLength(8);
    for (const row of linhasTqs) expect(duasCasas(row.getCell(2).value), String(row.getCell(2).value)).toBe(true);
    expect(textoDaAba(tqs)).toContain(NOTA_COT_INI_TQS);
  });
});

describe("preencherAbaForcas — atrito e avisos do cálculo", () => {
  it("Forças: linhas de F' fora das forças da tabela, só com atrito", () => {
    const e = predioDeReferencia({
      pavimentos: [0, 3, 6].map((cota, i) => ({ nome: `P${i + 1}`, cota })),
      topo: 9,
      faixas: [{ nome: "Base", primeiro: 0, ultimo: 2, larguraU: 60, larguraV: 20 }],
      caManual: { "0:0": { valor: 1.2, justificativa: "t" }, "0:90": { valor: 0.8, justificativa: "t" } },
    });
    const r = calcularEdificio(e);
    expect(r.atrito.length).toBeGreaterThan(0);
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, r);
    const forcas = wb.getWorksheet("Forças")!;
    const texto = textoDaAba(forcas);
    expect(texto).toContain("Atrito (6.1.5) — NÃO incluído nas forças acima nem na base | Vento | Cota (m) | F' (kN)");
    for (const a of r.atrito) {
      const linha = forcas.getRows(1, forcas.rowCount)!.find(
        (row) => row.getCell(1).value === "Base" && row.getCell(2).value === `${a.direcao}°`,
      )!;
      expect(linha.getCell(4).value).toBeCloseTo(a.forca, 2);
    }
    expect(texto.some((l) => l.startsWith("O atrito (6.1.5) NÃO está incluído"))).toBe(true);
  });

  it("sem atrito: nenhuma linha de atrito", () => {
    const e = predioDeReferencia();
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, calcularEdificio(e));
    expect(textoDaAba(wb.getWorksheet("Forças")!).some((l) => l.includes("Atrito"))).toBe(false);
  });

  it("Resumo: a classe de cada faixa na tabela do Ca", () => {
    const e = predioDeReferencia({
      pavimentos: Array.from({ length: 15 }, (_, i) => ({ nome: `P${i + 1}`, cota: i * 3 })),
      topo: 45,
      faixas: [
        { nome: "Base", primeiro: 0, ultimo: 3, larguraU: 60, larguraV: 60 },
        { nome: "Torre", primeiro: 4, ultimo: 14, larguraU: 20, larguraV: 20 },
      ],
      caManual: { "0:0": { valor: 1.1, justificativa: "t" }, "0:90": { valor: 1.1, justificativa: "t" } },
    });
    const r = calcularEdificio(e);
    const wb = new Excel.Workbook();
    preencherAbaForcas(wb, e, r);
    const resumo = textoDaAba(wb.getWorksheet("Resumo")!);
    expect(resumo.some((l) => l.startsWith("Base | 0° e 180° |") && l.includes("| C |"))).toBe(true);
    expect(resumo.some((l) => l.startsWith("Torre | 90° e 270° |") && l.includes("| B |"))).toBe(true);
    expect(resumo.some((l) => l.startsWith("Classe a "))).toBe(false);
  });
});
