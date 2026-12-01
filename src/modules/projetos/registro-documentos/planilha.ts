/**
 * Planilha do Registro de documentos. Pura: as linhas chegam prontas de `montar.ts`; o exceljs entra só
 * como tipo (quem cria o workbook é a rota, como na Lista Mestre).
 */
import type ExcelJSType from "exceljs";
import { diaDeSaoPaulo } from "@/lib/data";
import type { LinhaRegistro } from "./montar";

export type CabecalhoRegistro = {
  projetoCodigo: string;
  projetoNome: string;
  geradoEm: Date;
  geradoPor: string | null;
  /** Documentos que a listagem tinha além do teto (0 = registro completo). */
  foraDoTeto: number;
};

type Coluna = { chave: keyof LinhaRegistro; titulo: string; largura: number; data?: true };

export const COLUNAS_REGISTRO: readonly Coluna[] = [
  { chave: "disciplina", titulo: "Disciplina", largura: 20 },
  { chave: "sub", titulo: "Subdisciplina", largura: 14 },
  { chave: "pasta", titulo: "Pasta", largura: 12 },
  { chave: "numero", titulo: "Nº", largura: 7 },
  { chave: "documento", titulo: "Documento", largura: 34 },
  { chave: "titulo", titulo: "Título", largura: 40 },
  { chave: "fase", titulo: "Fase", largura: 7 },
  { chave: "tipo", titulo: "Tipo", largura: 7 },
  { chave: "folha", titulo: "Folha", largura: 7 },
  { chave: "revisao", titulo: "Revisão", largura: 9 },
  { chave: "versao", titulo: "Versão", largura: 8 },
  { chave: "estado", titulo: "Estado", largura: 16 },
  { chave: "descricaoRevisao", titulo: "Descrição da revisão", largura: 34 },
  { chave: "formatos", titulo: "Formatos", largura: 14 },
  { chave: "enviadoAnalise", titulo: "Enviado para análise", largura: 13, data: true },
  { chave: "publicado", titulo: "Publicado", largura: 12, data: true },
  { chave: "comCliente", titulo: "Revisão com o cliente", largura: 12 },
  { chave: "enviadoCliente", titulo: "Enviado ao cliente", largura: 13, data: true },
  { chave: "liberadoObra", titulo: "Revisão liberada para obra", largura: 12 },
  { chave: "liberadoEm", titulo: "Liberado em", largura: 12, data: true },
  { chave: "pedidoRevisao", titulo: "Pedido de revisão do cliente", largura: 26 },
  { chave: "bloqueio", titulo: "Bloqueio / restrição", largura: 30 },
  { chave: "aprovacao", titulo: "Aprovação do cliente", largura: 36 },
  { chave: "revisoes", titulo: "Revisões", largura: 9 },
  { chave: "atualizado", titulo: "Atualizado", largura: 12, data: true },
];

/** `AAAA-MM-DD` → meia-noite UTC do dia: o Excel mostra o dia certo, sem deslocamento de fuso. */
function dataDoExcel(dia: string | null): Date | null {
  return dia ? new Date(`${dia}T00:00:00.000Z`) : null;
}

export function nomeArquivoRegistro(projetoCodigo: string, geradoEm: Date): string {
  return `${projetoCodigo}-registro-de-documentos-${diaDeSaoPaulo(geradoEm)}`;
}

export function preencherPlanilhaRegistro(
  workbook: ExcelJSType.Workbook,
  cab: CabecalhoRegistro,
  linhas: readonly LinhaRegistro[],
): void {
  const ws = workbook.addWorksheet("Registro de documentos");
  ws.addRow(["Registro de documentos"]).font = { bold: true, size: 13 };
  ws.addRow([`${cab.projetoCodigo} · ${cab.projetoNome}`]);
  const [a, m, d] = diaDeSaoPaulo(cab.geradoEm).split("-");
  ws.addRow([
    `${linhas.length} documento(s). Gerado em ${d}/${m}/${a}${cab.geradoPor ? ` por ${cab.geradoPor}` : ""}.` +
      (cab.foraDoTeto > 0 ? ` Atenção: ${cab.foraDoTeto} documento(s) além do limite ficaram fora.` : ""),
  ]);
  ws.addRow([]);
  const linhaCabecalho = ws.addRow(COLUNAS_REGISTRO.map((c) => c.titulo));
  linhaCabecalho.font = { bold: true };
  COLUNAS_REGISTRO.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.largura;
    if (c.data) col.numFmt = "dd/mm/yyyy";
  });
  for (const l of linhas) {
    ws.addRow(COLUNAS_REGISTRO.map((c) => (c.data ? dataDoExcel(l[c.chave] as string | null) : l[c.chave])));
  }
  const primeira = linhaCabecalho.number;
  ws.autoFilter = { from: { row: primeira, column: 1 }, to: { row: primeira, column: COLUNAS_REGISTRO.length } };
  ws.views = [{ state: "frozen", ySplit: primeira }];
}
