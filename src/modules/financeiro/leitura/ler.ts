/**
 * Porta de entrada da leitura: o campo "Colar código" e a junção de várias leituras (nota + boleto do mesmo
 * lançamento). Puro.
 */
import { barrasDaArrecadacao, barrasDaLinhaDigitavel, boletoBarrasConfere, arrecadacaoBarrasConfere, lerBarrasArrecadacao, lerBarrasBoleto } from "./boleto";
import { chaveValida, lerChave } from "./chave";
import { brCodeValido, lerPix } from "./pix";
import { lerTextoDeDocumento } from "./texto";
import { type Confianca, type LeituraDocumento, MOTIVO_NAO_RECONHECIDO, type ResultadoLeitura } from "./tipos";

export const MOTIVO_DV_LINHA = "Os dígitos verificadores da linha não conferem: confira a linha digitada.";
export const MOTIVO_DV_CHAVE = "O dígito verificador da chave não confere: confira a chave digitada.";
export const MOTIVO_PIX = "O PIX copia e cola está incompleto ou foi alterado (o código de conferência não fecha).";

/** O que a pessoa colou: linha digitável, código de barras, chave, PIX — ou um texto maior, lido por rótulos. */
export function lerTextoColado(entrada: string, hoje: string): ResultadoLeitura {
  const t = entrada.trim();
  if (!t) return { ok: false, motivo: MOTIVO_NAO_RECONHECIDO };
  if (/^000201/.test(t.replace(/\s/g, ""))) {
    const pix = brCodeValido(t);
    return pix ? { ok: true, leitura: lerPix(pix) } : { ok: false, motivo: MOTIVO_PIX };
  }
  // Só dígitos e máscara: é um código, e o tamanho diz qual.
  if (/^[\d\s.\-/]+$/.test(t)) {
    const d = t.replace(/\D/g, "");
    if (d.length === 47) {
      const barras = barrasDaLinhaDigitavel(d);
      return barras ? { ok: true, leitura: lerBarrasBoleto(barras, hoje, "linha") } : { ok: false, motivo: MOTIVO_DV_LINHA };
    }
    if (d.length === 48) {
      const barras = barrasDaArrecadacao(d);
      return barras ? { ok: true, leitura: lerBarrasArrecadacao(barras) } : { ok: false, motivo: MOTIVO_DV_LINHA };
    }
    if (d.length === 44) {
      const chave = chaveValida(d);
      if (chave) return { ok: true, leitura: lerChave(chave) };
      if (boletoBarrasConfere(d)) return { ok: true, leitura: lerBarrasBoleto(d, hoje, "barras") };
      if (arrecadacaoBarrasConfere(d)) return { ok: true, leitura: lerBarrasArrecadacao(d) };
      return { ok: false, motivo: "Os 44 dígitos não fecham como chave de NF-e nem como código de barras: confira." };
    }
    if (d.length === 50) {
      const chave = chaveValida(d);
      return chave ? { ok: true, leitura: lerChave(chave) } : { ok: false, motivo: MOTIVO_DV_CHAVE };
    }
    return { ok: false, motivo: MOTIVO_NAO_RECONHECIDO };
  }
  // Chave com CNPJ alfanumérico (letras no meio).
  const chave = /^[0-9A-Za-z\s.\-]+$/.test(t) ? chaveValida(t) : null;
  if (chave) return { ok: true, leitura: lerChave(chave) };
  // Texto maior (copiado de um e-mail ou PDF): mesma leitura do PDF.
  if (t.length >= 20) {
    const leitura = lerTextoDeDocumento(t, "texto", hoje);
    if (leitura) return { ok: true, leitura };
  }
  return { ok: false, motivo: MOTIVO_NAO_RECONHECIDO };
}

const PESO: Record<Confianca, number> = { exato: 3, texto: 2, ocr: 1 };

const CAMPOS = [
  "valor",
  "vencimento",
  "emissao",
  "pagamento",
  "competencia",
  "numeroDocumento",
  "chaveNfe",
  "descricao",
  "forma",
  "retencoes",
  "emitente",
  "destinatario",
] as const;

/**
 * Junta leituras do mesmo lançamento (ex.: XML da nota + PDF do boleto): campo a campo vence a confiança maior; no
 * empate, a leitura que veio antes. Notas de "não traz X" somem quando outra leitura trouxe X.
 */
export function mesclarLeituras(leituras: readonly LeituraDocumento[]): LeituraDocumento | null {
  if (!leituras.length) return null;
  if (leituras.length === 1) return leituras[0];
  const [primeira] = leituras;
  const r: LeituraDocumento = { origem: primeira.origem, rotulo: leituras.map((l) => l.rotulo).join(" + "), notas: [] };
  for (const campo of CAMPOS) {
    let melhor: { valor: unknown; confianca: Confianca } | undefined;
    for (const l of leituras) {
      const v = l[campo] as { valor: unknown; confianca: Confianca } | undefined;
      if (v && (!melhor || PESO[v.confianca] > PESO[melhor.confianca])) melhor = v;
    }
    if (melhor) (r as Record<string, unknown>)[campo] = melhor;
  }
  // Pessoa: o documento de uma leitura completa o nome da outra.
  if (r.emitente && (!r.emitente.valor.documento || !r.emitente.valor.nome)) {
    const doc = leituras.map((l) => l.emitente?.valor.documento).find(Boolean) ?? null;
    const nome = leituras.map((l) => l.emitente?.valor.nome).find(Boolean) ?? null;
    r.emitente = { valor: { documento: doc, nome }, confianca: r.emitente.confianca };
  }
  const parcelas = leituras.find((l) => l.parcelas?.length)?.parcelas;
  if (parcelas) r.parcelas = parcelas;
  const docs = [...new Set(leituras.flatMap((l) => l.documentosVistos ?? []))];
  if (docs.length) r.documentosVistos = docs;
  const falta: [RegExp, keyof LeituraDocumento][] = [
    [/não traz o? ?valor|não traz valor/i, "valor"],
    [/vencimento/i, "vencimento"],
    [/beneficiário/i, "emitente"],
  ];
  const notas = leituras.flatMap((l) => l.notas).filter((n) => !falta.some(([re, campo]) => re.test(n) && r[campo] && /não (traz|vem)/i.test(n)));
  // Valores diferentes entre os arquivos (nota cheia × boleto de uma parcela) não se escolhem em silêncio.
  const valores = [...new Set(leituras.map((l) => l.valor?.valor).filter((v): v is number => v != null).map((v) => Math.round(v * 100)))];
  if (valores.length > 1) {
    notas.push(`Os arquivos trazem valores diferentes (${valores.map((c) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })).join(", ")}): confira o valor.`);
  }
  r.notas = [...new Set(notas)];
  return r;
}
