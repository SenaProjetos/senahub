/**
 * Abas do vento no Excel (NBR 6123:2023): "Forças" (uma linha por pavimento, força e momento torsor ± de cada
 * direção, prontas para digitar no TQS/CYPE, e o atrito à parte), "Resumo" (parâmetros, Ca por faixa e avisos) e "TQS" (o bloco "Lançar no
 * TQS"). Recebe o Workbook já criado (a rota usa createRequire, como `render-xlsx.ts`); só `import type` do exceljs.
 */

import type ExcelJS from "exceljs";
import { classeDaFaixa, type EntradaEdificio, type ResultadoEdificio } from "../calc/vento/edificio";
import { esforcosAcumulados } from "../calc/vento/esforcos";
import { ROTULO_CATEGORIA, ROTULO_SISTEMA } from "../calc/vento/tabelas";
import { avisoDoAtrito, blocoTqs, NOTA_COT_INI_TQS } from "../calc/vento/tqs";
import { DIRECOES } from "../calc/vento/tipos";

const NEGRITO = { bold: true } as const;
const TITULO = { bold: true, size: 12 } as const;

/** Arredonda para a planilha (número, não texto). */
const r2 = (n: number) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
const r3 = (n: number) => (Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null);

/** Primeira coluna larga, as outras estreitas. */
function larguras(ws: ExcelJS.Worksheet, primeira: number, outras: number) {
  for (let i = 1; i <= ws.columnCount; i++) ws.getColumn(i).width = i === 1 ? primeira : outras;
}

const TURBULENCIA = { baixa: "Baixa", alta: "Alta" } as const;

export function preencherAbaForcas(
  wb: ExcelJS.Workbook,
  e: EntradaEdificio,
  r: ResultadoEdificio,
  anguloEixoUGraus = 0,
): void {
  // ---- Forças
  const ws = wb.addWorksheet("Forças");
  ws.addRow(["Forças do vento por pavimento (NBR 6123:2023)"]).font = TITULO;
  ws.addRow(["0° = vento no sentido +U, 90° = +V, 180° = −U, 270° = −V. Mt = ±F·e (torsor)."]);
  ws.addRow([]);
  const cabecalho = [
    "Pavimento",
    "Cota (m)",
    "z (m)",
    ...DIRECOES.flatMap((d) => [`F ${d}° (kN)`, `Mt+ ${d}° (kN·m)`, `Mt− ${d}° (kN·m)`]),
    "Faixa",
    ...DIRECOES.map((d) => `Classe ${d}°`),
  ];
  ws.addRow(cabecalho).font = NEGRITO;
  const pavimentos = [
    ...new Map(
      DIRECOES.flatMap((d) => r.porDirecao[d] ?? []).map((l) => [l.pavimento, { pavimento: l.pavimento, nome: l.nome, cota: l.cota, z: l.z }]),
    ).values(),
  ].sort((a, b) => b.cota - a.cota);
  for (const p of pavimentos) {
    const celulas: (string | number | null)[] = [p.nome, r2(p.cota), r2(p.z)];
    for (const d of DIRECOES) {
      const l = r.porDirecao[d]?.find((x) => x.pavimento === p.pavimento);
      celulas.push(l ? r2(l.forca) : null, l ? r2(l.momento) : null, l ? r2(-l.momento) : null);
    }
    celulas.push(e.faixas.find((f) => p.pavimento >= f.primeiro && p.pavimento <= f.ultimo)?.nome ?? "");
    for (const d of DIRECOES) celulas.push(r.porDirecao[d]?.find((x) => x.pavimento === p.pavimento)?.classe ?? null);
    ws.addRow(celulas);
  }
  const semTabela = DIRECOES.filter((d) => r.porDirecao[d] === null);
  if (semTabela.length > 0) {
    ws.addRow([]);
    ws.addRow([`Sem forças a ${semTabela.map((d) => `${d}°`).join(", ")}: falta o Ca de alguma faixa (informe o Ca manual).`]);
  }
  ws.addRow([]);
  ws.addRow(["Na base (só o arrasto)", "Cortante (kN)", "Momento (kN·m)"]).font = NEGRITO;
  for (const d of DIRECOES) {
    const linhas = r.porDirecao[d];
    if (!linhas) continue;
    const esforcos = esforcosAcumulados(linhas);
    const base = esforcos[esforcos.length - 1];
    ws.addRow([`Vento a ${d}°`, r2(base.cortante), r2(base.momento)]);
  }
  const atrito = r.atrito.filter((a) => a.forca > 0);
  if (atrito.length > 0) {
    ws.addRow([]);
    ws.addRow(["Atrito (6.1.5) — NÃO incluído nas forças acima nem na base", "Vento", "Cota (m)", "F' (kN)"]).font = NEGRITO;
    for (const a of atrito) {
      ws.addRow([e.faixas[a.faixa]?.nome || `Faixa ${a.faixa + 1}`, `${a.direcao}°`, r2(a.cota), r2(a.forca)]);
    }
    ws.addRow([avisoDoAtrito(e, r)]);
  }
  larguras(ws, 22, 14);

  // ---- Resumo
  const rs = wb.addWorksheet("Resumo");
  rs.addRow(["Parâmetros do vento"]).font = TITULO;
  rs.addRow(["V0 (m/s)", e.v0]);
  rs.addRow(["Categoria", e.categoria, ROTULO_CATEGORIA[e.categoria]]);
  rs.addRow(["Grupo do S3", e.grupoS3]);
  rs.addRow(["S3", r.s3]);
  rs.addRow(["FV", e.fv]);
  rs.addRow(["Turbulência", TURBULENCIA[e.turbulencia]]);
  rs.addRow(["Vizinhança (excentricidade 0,15)", e.vizinhanca ? "Sim" : "Não"]);
  rs.addRow(["Sistema estrutural", ROTULO_SISTEMA[e.sistema]]);
  rs.addRow(["Altura h (m)", r2(r.h)]);
  rs.addRow(["T1 (s)", r3(r.t1)]);
  rs.addRow([]);
  rs.addRow(["Faixa", "Vento", "ℓ1 (m)", "ℓ2 (m)", "h (m)", "h/ℓ1", "ℓ1/ℓ2", "Ca do ábaco", "Ca usado", "Classe", "Justificativa"]).font = NEGRITO;
  for (const c of r.ca) {
    rs.addRow([
      e.faixas[c.faixa]?.nome ?? `Faixa ${c.faixa + 1}`,
      `${c.direcao}° e ${c.direcao + 180}°`,
      r2(c.l1),
      r2(c.l2),
      r2(c.h),
      r2(c.hSobreL1),
      r2(c.l1SobreL2),
      c.abaco === null ? null : r2(c.abaco),
      c.ca === null ? null : r2(c.ca),
      classeDaFaixa(r, c.faixa, c.direcao) ?? "",
      c.manual?.justificativa ?? "",
    ]);
  }
  rs.addRow(["Classe por faixa (5.3.2): a maior entre a largura frontal e a altura da faixa; no pavimento de transição, a menor das duas."]);
  if (r.avisos.length > 0) {
    rs.addRow([]);
    rs.addRow(["Avisos do cálculo"]).font = NEGRITO;
    for (const aviso of r.avisos) rs.addRow([`Aviso: ${aviso}`]);
  }
  larguras(rs, 30, 14);

  // ---- TQS
  const b = blocoTqs(e, r, anguloEixoUGraus);
  const tq = wb.addWorksheet("TQS");
  tq.addRow(["Lançar no TQS — Dados do edifício › Cargas › Vento"]).font = TITULO;
  tq.addRow(["V0 (m/s)", b.v0]);
  tq.addRow(["S1", r3(b.s1)]);
  tq.addRow(["Categoria", b.categoria]);
  tq.addRow(["Classe", b.classe]);
  tq.addRow(["S3", b.s3]);
  tq.addRow(["FV", b.fv]);
  tq.addRow(["Excentricidade (%)", b.excentricidadePercent]);
  tq.addRow(["Turbulência", TURBULENCIA[b.turbulencia]]);
  tq.addRow(["Cálculo automático de CA", "Desmarcado"]);
  tq.addRow([]);
  tq.addRow(["Ângulo", "C.A.", "Def Cot", "Cot ini"]).font = NEGRITO;
  for (const l of b.linhas) tq.addRow([l.angulo, l.ca === null ? null : r2(l.ca), l.defCot ? "Sim" : "Não", r2(l.cotIni)]);
  tq.addRow([NOTA_COT_INI_TQS]);
  if (b.avisos.length > 0) {
    tq.addRow([]);
    for (const aviso of b.avisos) tq.addRow([`Aviso: ${aviso}`]);
  }
  larguras(tq, 28, 12);
}
