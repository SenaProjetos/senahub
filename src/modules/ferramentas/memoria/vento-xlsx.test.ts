import { createRequire } from "node:module";
import type ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { calcularEdificio } from "../calc/vento/edificio";
import { predioComEmbasamento, predioDeReferencia } from "../calc/vento/predio-de-teste";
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
