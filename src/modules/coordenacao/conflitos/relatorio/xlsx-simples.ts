/**
 * Planilha .xlsx mínima, gerada no navegador sem o exceljs (pesado demais para o bundle da tela do 3D): abas com texto,
 * número, data e link, cabeçalho congelado com filtro e largura de coluna. Devolve as partes do pacote OOXML; o zip é do
 * chamador (`fflate`). PURO.
 */
import { strToU8 } from "fflate";

export type Celula =
  | null
  | string
  | number
  | { tipo: "data"; iso: string }
  | { tipo: "link"; url: string; texto: string }
  | { tipo: "negrito"; texto: string }
  | { tipo: "decimal"; valor: number };

export type Aba = {
  nome: string;
  linhas: Celula[][];
  /** A 1ª linha é cabeçalho: estilo próprio, congelada e com filtro. */
  cabecalho?: boolean;
  /** Largura de cada coluna (em caracteres). */
  larguras?: number[];
};

/** Estilos (índices de `cellXfs`). */
const ESTILO = { normal: 0, cabecalho: 1, data: 2, link: 3, negrito: 4, decimal: 5 } as const;

const NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

function xml(s: string): string {
  return (
    s
      // Caracteres de controle não existem em XML 1.0 (tab e quebra de linha ficam).
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
  );
}

/** 0 → "A", 25 → "Z", 26 → "AA". */
export function letraDaColuna(i: number): string {
  let n = i + 1;
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Dias desde 30/12/1899 (o número de data do Excel) do dia de um ISO; inválido = null. */
export function serialDoExcel(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  return Math.round((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(1899, 11, 30)) / 86_400_000);
}

/** Nome de aba válido: até 31 caracteres, sem []:*?/\ . */
export function nomeDeAba(nome: string): string {
  return nome.replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Planilha";
}

function celulaXml(c: Celula, ref: string, cabecalho: boolean): string {
  if (c === null || c === "") return "";
  if (typeof c === "string") {
    const s = cabecalho ? ` s="${ESTILO.cabecalho}"` : "";
    return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xml(c)}</t></is></c>`;
  }
  if (typeof c === "number") return Number.isFinite(c) ? `<c r="${ref}"><v>${c}</v></c>` : "";
  if (c.tipo === "decimal") return Number.isFinite(c.valor) ? `<c r="${ref}" s="${ESTILO.decimal}"><v>${c.valor}</v></c>` : "";
  if (c.tipo === "negrito") return `<c r="${ref}" t="inlineStr" s="${ESTILO.negrito}"><is><t xml:space="preserve">${xml(c.texto)}</t></is></c>`;
  if (c.tipo === "data") {
    const v = serialDoExcel(c.iso);
    return v === null ? "" : `<c r="${ref}" s="${ESTILO.data}"><v>${v}</v></c>`;
  }
  const aspas = (s: string) => s.replace(/"/g, '""');
  return `<c r="${ref}" t="str" s="${ESTILO.link}"><f>${xml(`HYPERLINK("${aspas(c.url)}","${aspas(c.texto)}")`)}</f><v>${xml(c.texto)}</v></c>`;
}

function abaXml(a: Aba): string {
  const colunas = Math.max(1, ...a.linhas.map((l) => l.length));
  const linhas = a.linhas
    .map((l, i) => `<row r="${i + 1}">${l.map((c, j) => celulaXml(c, `${letraDaColuna(j)}${i + 1}`, !!a.cabecalho && i === 0)).join("")}</row>`)
    .join("");
  const vista = a.cabecalho
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
    : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;
  const cols = a.larguras?.length
    ? `<cols>${a.larguras.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>`
    : "";
  const filtro = a.cabecalho && a.linhas.length > 0 ? `<autoFilter ref="A1:${letraDaColuna(colunas - 1)}${a.linhas.length}"/>` : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="${NS}" xmlns:r="${NS_R}">${vista}<sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${linhas}</sheetData>${filtro}</worksheet>`;
}

const ESTILOS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="${NS}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="0.0"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><u/><sz val="11"/><color rgb="FF0563C1"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F4E79"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

/** As partes do pacote .xlsx (caminho → bytes). */
export function arquivosXlsx(abas: readonly Aba[]): Record<string, Uint8Array> {
  const nomes = abas.map((a) => nomeDeAba(a.nome));
  const tiposAbas = abas
    .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    .join("");
  const filtros = abas
    .map((a, i) => {
      if (!a.cabecalho || a.linhas.length === 0) return "";
      const colunas = Math.max(1, ...a.linhas.map((l) => l.length));
      const nome = nomes[i].replace(/'/g, "''");
      return `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(nome)}'!$A$1:$${letraDaColuna(colunas - 1)}$${a.linhas.length}</definedName>`;
    })
    .join("");
  const partes: Record<string, string> = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tiposAbas}</Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="${NS}" xmlns:r="${NS_R}"><sheets>${nomes
      .map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
      .join("")}</sheets>${filtros ? `<definedNames>${filtros}</definedNames>` : ""}</workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${abas
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS_R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join("")}<Relationship Id="rId${abas.length + 1}" Type="${NS_R}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": ESTILOS,
  };
  abas.forEach((a, i) => (partes[`xl/worksheets/sheet${i + 1}.xml`] = abaXml(a)));
  return Object.fromEntries(Object.entries(partes).map(([k, v]) => [k, strToU8(v)]));
}
