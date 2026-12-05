import "server-only";

import { createRequire } from "node:module";
import type { RelatorioDaTela } from "./dto";
import type { ParametrosRelatorio } from "./parametros";
import { planilhaDosDados } from "./planilha";

// ExcelJS só no servidor e só por esta porta (a rota de download); nunca entra no pacote da tela.
const require = createRequire(import.meta.url);
const ExcelJS = require("exceljs") as typeof import("exceljs");

/** O .xlsx dos relatórios: linha 1 com os filtros, linha 2 o cabeçalho, depois os mesmos números da tela. */
export async function planilhaDoRelatorio(r: RelatorioDaTela, p: ParametrosRelatorio): Promise<Buffer> {
  const { titulo, cabecalho, linhas } = planilhaDosDados(r, p);
  const wb = new ExcelJS.Workbook();
  wb.creator = "SenaHub";
  wb.created = new Date();
  const ws = wb.addWorksheet("Relatório");

  ws.addRow([titulo]);
  ws.mergeCells(1, 1, 1, Math.max(1, cabecalho.length));
  ws.getRow(1).font = { italic: true };
  ws.getRow(1).alignment = { wrapText: true, vertical: "top" };
  ws.getRow(1).height = 32;

  const cab = ws.addRow(cabecalho);
  cab.font = { bold: true };
  for (const l of linhas) ws.addRow(l);

  ws.getColumn(1).width = 48;
  for (let c = 2; c <= cabecalho.length; c++) {
    ws.getColumn(c).width = Math.max(12, Math.min(28, cabecalho[c - 1].length + 2));
    ws.getColumn(c).numFmt = "#,##0.00";
  }
  ws.views = [{ state: "frozen", ySplit: 2, xSplit: 1 }];

  return Buffer.from(await wb.xlsx.writeBuffer());
}
