import { NextResponse } from "next/server";
import { createRequire } from "node:module";
import type ExcelJSType from "exceljs";
import { getSession } from "@/lib/session";
import { can, podeVerFinanceiro } from "@/lib/permissions";
import { eapDoProjeto, projetoVisivel } from "@/modules/planejamento/queries";
import { podeVerDatasDoPlanejamento } from "@/modules/planejamento/acesso";
import { calcularCodigos } from "@/modules/planejamento/codigo-eap";
import { compararCodigos } from "@/modules/planejamento/gantt-linhas";
import { textoDaPausa } from "@/modules/planejamento/pausas";

const require = createRequire(import.meta.url);
const ExcelJS = require("exceljs") as typeof import("exceljs");

/**
 * Código da EAP (EDT: "1.2.3") de cada linha — o MESMO cálculo da tela (`calcularCodigos`), para a planilha e o
 * Gantt nunca discordarem. Tinha uma cópia própria, sem o desempate por id e sem tratar linha órfã.
 */
function codigosDaEap(tarefas: { id: string; parentId: string | null; ordem: number }[]): Map<string, string> {
  return new Map(calcularCodigos(tarefas).map((c) => [c.id, c.codigo]));
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ projetoId: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  if (!(await can(session.user, "planejamento", "ver"))) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  // A planilha é toda datas (previsto, linha de base, desvio): quem só vê a estrutura (decisão #3) não a exporta.
  if (!(await podeVerDatasDoPlanejamento(session.user))) {
    return NextResponse.json({ error: "Sem permissão para exportar as datas do cronograma." }, { status: 403 });
  }

  const { projetoId } = await params;
  const projeto = await projetoVisivel(session.user, projetoId);
  if (!projeto) return NextResponse.json({ error: "Projeto não encontrado." }, { status: 404 });

  // F7.1: custo por linha só sai para quem vê financeiro — mesma regra da tela.
  const verCusto = await podeVerFinanceiro(session.user);
  const { tarefas, temLinhaBase } = await eapDoProjeto(projetoId, { verCusto, verDatas: true });
  const wbs = codigosDaEap(tarefas);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SenaHub";
  wb.created = new Date();

  const ws = wb.addWorksheet("EAP");

  const COLUNAS: Partial<ExcelJSType.Column>[] = [
    { header: "EDT", key: "wbs", width: 10 },
    { header: "Tarefa", key: "nome", width: 42 },
    { header: "Disciplina", key: "disciplina", width: 28 },
    { header: "Início previsto", key: "inicio", width: 16 },
    { header: "Fim previsto", key: "fim", width: 16 },
    { header: "Progresso (%)", key: "progresso", width: 14 },
    { header: "Pausas", key: "pausas", width: 36 },
    { header: "Anotações", key: "anotacao", width: 50, style: { alignment: { wrapText: true, vertical: "top" } } },
    ...(verCusto ? [{ header: "Custo previsto (R$)", key: "custo", width: 18 }] : []),
    ...(temLinhaBase
      ? [
          { header: "Início baseline", key: "inicioBase", width: 16 },
          { header: "Fim baseline", key: "fimBase", width: 16 },
          { header: "Desvio (dias)", key: "desvio", width: 14 },
        ]
      : []),
  ];

  ws.columns = COLUNAS;

  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1C2D58" } };
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };

  const sorted = [...tarefas].sort((a, b) => compararCodigos(wbs.get(a.id) ?? "0", wbs.get(b.id) ?? "0"));

  for (const t of sorted) {
    const code = wbs.get(t.id) ?? "";
    const depth = code.split(".").length - 1;
    const desvio = temLinhaBase && t.fimBaseline
      ? Math.round((new Date(t.fimPrevisto + "T00:00:00").getTime() - new Date(t.fimBaseline + "T00:00:00").getTime()) / 86400000)
      : undefined;

    const row = ws.addRow({
      wbs: code,
      nome: "  ".repeat(depth) + t.nome,
      disciplina: t.disciplinaNome ?? "",
      inicio: t.inicioPrevisto,
      fim: t.fimPrevisto,
      progresso: t.progresso,
      pausas: t.pausas.map(textoDaPausa).join("; "),
      anotacao: t.anotacao ?? "",
      // Desconhecido fica em branco, nunca 0 — o total de uma coluna com zeros mentiria.
      ...(verCusto ? { custo: t.custo ?? "" } : {}),
      ...(temLinhaBase ? { inicioBase: t.inicioBaseline ?? "", fimBase: t.fimBaseline ?? "", desvio: desvio ?? "" } : {}),
    });

    if (depth === 0) row.font = { bold: true };
    if (desvio != null && desvio > 0) {
      const cell = row.getCell("desvio");
      cell.font = { color: { argb: "FFCC0000" } };
    }
  }

  ws.getColumn("progresso").numFmt = '0"%"';
  if (verCusto) ws.getColumn("custo").numFmt = "#,##0.00";

  const buffer = await wb.xlsx.writeBuffer();
  const slug = projeto.codigo.replace(/[^a-zA-Z0-9-]/g, "_");
  return new NextResponse(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="EAP_${slug}.xlsx"`,
    },
  });
}
