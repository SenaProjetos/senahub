/**
 * Leitura do TEXTO de um documento (camada de texto do PDF ou resultado do OCR). Primeiro procura os códigos que
 * se conferem sozinhos (linha digitável, código de arrecadação, PIX, chave de acesso) — esses saem `exato`. Depois
 * completa pelos rótulos impressos ("Vencimento", "Valor do documento", "Beneficiário"…), que saem com a confiança
 * do texto (`texto` ou `ocr`): a pessoa confere na tela. Puro.
 *
 * O texto do PDF chega como trechos separados por espaço (sem quebra de linha) e o do OCR com quebras: as regras
 * abaixo não dependem de linha.
 */
import { validarCNPJ, validarCPF } from "@/lib/documento";
import {
  arrecadacaoBarrasConfere,
  barrasDaArrecadacao,
  barrasDaLinhaDigitavel,
  boletoBarrasConfere,
  lerBarrasArrecadacao,
  lerBarrasBoleto,
} from "./boleto";
import { lerChave } from "./chave";
import { modeloDaChave } from "@/lib/campos/chave-nfe";
import { brCodeValido, lerPix } from "./pix";
import type { Confianca, LeituraDocumento, Lido } from "./tipos";

type ConfiancaTexto = Exclude<Confianca, "exato">;

/** Minúsculas sem acento, com o MESMO comprimento do original (o índice achado vale nos dois). */
export function dobrar(texto: string): string {
  let s = "";
  for (const ch of texto) {
    const base = (ch.normalize("NFD")[0] ?? ch).toLowerCase();
    s += base.length === ch.length ? base : ch;
  }
  return s;
}

// ---------------------------------------------------------------- datas e valores

const DATA = /(\d{2})[/.-](\d{2})[/.-](\d{4}|\d{2})(?!\d)/;

/** `dd/mm/aaaa` (ou `dd/mm/aa`, `dd.mm.aaaa`) → `YYYY-MM-DD`; `null` se não for data de calendário. */
export function dataDoTexto(s: string): string | null {
  const m = DATA.exec(s);
  if (!m) return null;
  const dia = Number(m[1]);
  const mes = Number(m[2]);
  const ano = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  if (mes < 1 || mes > 12 || dia < 1 || ano < 2000 || ano > 2100) return null;
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  if (d.getUTCDate() !== dia) return null;
  return d.toISOString().slice(0, 10);
}

const DINHEIRO = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?!\d)/;

/** `1.234,56` → 1234.56; `null` se não houver valor em reais no começo do trecho. */
export function dinheiroDoTexto(s: string): number | null {
  const m = DINHEIRO.exec(s);
  if (!m) return null;
  const n = Number(m[1].replace(/\./g, "")) + Number(m[2]) / 100;
  return n > 0 ? Math.round(n * 100) / 100 : null;
}

/**
 * Primeiro rótulo (em ordem de preferência) seguido, a até `alcance` caracteres, de algo que `extrair` reconhece.
 * Os rótulos são expressões sobre o texto dobrado (minúsculas, sem acento).
 */
function aposRotulo<T>(
  original: string,
  dobrado: string,
  rotulos: readonly RegExp[],
  extrair: (trecho: string) => T | null,
  alcance = 60,
): T | null {
  for (const r of rotulos) {
    const re = new RegExp(r.source, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(dobrado))) {
      const inicio = m.index + m[0].length;
      const trecho = original.slice(inicio, inicio + alcance);
      const achado = extrair(trecho.replace(/^[\s:.\-–]*/, ""));
      if (achado != null) return achado;
    }
  }
  return null;
}

const ROTULOS_VALOR = [
  /valor\s+(?:do\s+)?documento/,
  /valor\s+cobrado/,
  /valor\s+total\s+(?:da\s+nota|do\s+servico|dos\s+servicos|da\s+nfs-?e)/,
  /valor\s+(?:do\s+servico|dos\s+servicos)/,
  /valor\s+total/,
  /total\s+a\s+pagar/,
  /valor\s+a\s+pagar/,
  /valor\s+(?:pago|da\s+transferencia|do\s+pagamento|da\s+transacao)/,
  /\bvalor\b/,
];
const ROTULOS_VENCIMENTO = [/data\s+de\s+vencimento/, /\bvencimento\b/, /\bvence\s+em\b/, /\bvenc\.?/];
const ROTULOS_EMISSAO = [/data\s+(?:e\s+hora\s+)?(?:de|da)\s+emissao/, /\bemitid[ao]\s+em\b/, /\bemissao\b/];
const ROTULOS_PAGAMENTO = [
  /data\s+(?:do|de)\s+pagamento/,
  /\bpago\s+em\b/,
  /data\s+da\s+(?:transacao|transferencia|operacao)/,
  /\b(?:realizad[ao]|efetuad[ao]|efetivad[ao])\s+em\b/,
  /data\s+(?:e\s+hora|\/\s*hora)/,
];
const ROTULOS_NUMERO = [
  /numero\s+(?:da\s+)?(?:nota|nfs-?e|nf-?e)(?:\s+fiscal)?/,
  /\bnfs-?e\s+n[o°º.]*/,
  /\bnf-?e?\s+n[o°º]\.?/,
  /numero\s+do\s+documento/,
  /n[o°º]\.?\s+do\s+documento/,
];
const ROTULOS_NOME = [
  /\bbeneficiario(?:\s+final)?/,
  /\bcedente\b/,
  /prestador\s+(?:de\s+)?servicos?/,
  /\bemitente\b/,
  /\brecebedor\b/,
  /\bfavorecido\b/,
  /nome\s*\/\s*razao\s+social/,
  /razao\s+social/,
];

/** Só em comprovante: "Para", "Destino" e "Destinatário" são quem recebeu. */
const ROTULOS_NOME_COMPROVANTE = [/dados\s+do\s+recebedor/, /\bpara\b/, /\bdestinatario\b/, /\bdestino\b/];

/** Onde o nome depois do rótulo acaba: outro rótulo, documento, data, número longo. */
const FIM_DO_NOME =
  /\s{2,}|[\n\r|]|\b(?:cnpj|cpf|ag[eê]ncia|endere[cç]o|data|nosso|vencimento|valor|inscri[cç][aã]o|munic[ií]pio|chave|institui[cç][aã]o|banco|conta|e-?mail|telefone|tomador|pagador|sacado)\b|\d{2}[/.-]\d{2}[/.-]\d{2}|\d{5,}|\d{2}\.\d{3}\.\d{3}/i;

function nomeDoTrecho(trecho: string): string | null {
  const t = trecho.replace(/^(?:\s*\/?\s*(?:razao social|raz[aã]o social|nome))?[\s:.\-–]*/i, "");
  const fim = FIM_DO_NOME.exec(t);
  const nome = (fim ? t.slice(0, fim.index) : t).replace(/[\s:,.\-–]+$/, "").trim();
  if ((nome.match(/\p{L}/gu) ?? []).length < 3) return null;
  return nome.length > 80 ? nome.slice(0, 80).trim() : nome;
}

function numeroDoTrecho(trecho: string): string | null {
  const m = /^[:\s]*(\d[\d.]*\d|\d)/.exec(trecho);
  if (!m) return null;
  const n = m[1].replace(/\./g, "");
  if (n.length > 15) return null;
  return String(Number(n) || n);
}

/** CNPJs e CPFs válidos no texto (CPF só com máscara: 11 dígitos soltos são muita coisa), sem repetir. */
export function documentosNoTexto(texto: string): string[] {
  const vistos = new Set<string>();
  for (const m of texto.matchAll(/(?<!\d)\d{2}\.?\d{3}\.?\d{3}\s?\/?\s?\d{4}\s?-?\s?\d{2}(?!\d)/g)) {
    const d = m[0].replace(/\D/g, "");
    if (d.length === 14 && validarCNPJ(d)) vistos.add(d);
  }
  for (const m of texto.matchAll(/(?<!\d)\d{3}\.\d{3}\.\d{3}-\d{2}(?!\d)/g)) {
    const d = m[0].replace(/\D/g, "");
    if (validarCPF(d)) vistos.add(d);
  }
  return [...vistos];
}

// ---------------------------------------------------------------- códigos que se conferem

type Codigo =
  | { tipo: "pix"; brCode: string }
  | { tipo: "linha"; barras: string }
  | { tipo: "barras"; barras: string }
  | { tipo: "arrecadacao"; barras: string }
  | { tipo: "chave"; chave: string };

/** Sequências de dígitos com separadores de máscara (ponto, espaço, hífen) — onde os códigos moram. */
function corridasDeDigitos(texto: string): string[] {
  return [...texto.matchAll(/\d(?:[\d.\-]|\s(?=[\d]))+\d/g)].map((m) => m[0].replace(/\D/g, "")).filter((d) => d.length >= 44);
}

/** Acha o primeiro código conferido no texto, na ordem: PIX, linha digitável, arrecadação, chave, barras. */
export function acharCodigo(texto: string): Codigo | null {
  for (const m of texto.matchAll(/000201[\s\S]{20,600}?6304[0-9A-Fa-f]{4}/g)) {
    const pix = brCodeValido(m[0]);
    if (pix) return { tipo: "pix", brCode: pix };
  }
  const corridas = corridasDeDigitos(texto);
  for (const d of corridas) {
    for (let i = 0; i + 47 <= d.length; i++) {
      const barras = barrasDaLinhaDigitavel(d.slice(i, i + 47));
      if (barras) return { tipo: "linha", barras };
    }
  }
  for (const d of corridas) {
    for (let i = 0; i + 48 <= d.length; i++) {
      const barras = barrasDaArrecadacao(d.slice(i, i + 48));
      if (barras) return { tipo: "arrecadacao", barras };
    }
  }
  for (const d of corridas) {
    // NF-e: o DV fecha a chave; exigimos também o modelo 55/65 nas posições 21–22.
    for (let i = 0; i + 44 <= d.length; i++) {
      const c = d.slice(i, i + 44);
      if (/^(55|65)$/.test(c.slice(20, 22)) && modeloDaChave(c) === "nfe") return { tipo: "chave", chave: c };
    }
    // NFS-e nacional não tem DV conferido: só a corrida inteira de 50 dígitos.
    if (d.length === 50 && modeloDaChave(d) === "nfse") return { tipo: "chave", chave: d };
  }
  for (const d of corridas) {
    for (let i = 0; i + 44 <= d.length; i++) {
      const c = d.slice(i, i + 44);
      if (c[3] === "9" && boletoBarrasConfere(c)) return { tipo: "barras", barras: c };
      if (arrecadacaoBarrasConfere(c)) return { tipo: "arrecadacao", barras: c };
    }
  }
  return null;
}

export function leituraDoCodigo(codigo: Codigo, hoje: string): LeituraDocumento {
  switch (codigo.tipo) {
    case "pix":
      return lerPix(codigo.brCode);
    case "linha":
      return lerBarrasBoleto(codigo.barras, hoje, "linha");
    case "barras":
      return lerBarrasBoleto(codigo.barras, hoje, "barras");
    case "arrecadacao":
      return lerBarrasArrecadacao(codigo.barras);
    case "chave":
      return lerChave(codigo.chave);
  }
}

// ---------------------------------------------------------------- texto inteiro

// Agendamento NÃO é comprovante: o dinheiro ainda não saiu.
const RE_COMPROVANTE = /comprovante\s+(?:de\s+)?(?:pagamento|transferencia|pix|ted|doc)|\bpix\s+(?:enviado|realizado|efetuado)|transferencia\s+(?:realizada|efetuada|enviada)|pagamento\s+(?:realizado|efetuado|confirmado)/;
const RE_NOTA_SERVICO = /nota\s+fiscal\s+(?:eletronica\s+)?de\s+servicos?|\bnfs-?e\b/;

/**
 * Lê o texto de um documento. `null` = nada reconhecível (nem código, nem valor, nem data, nem nome).
 */
export function lerTextoDeDocumento(texto: string, confianca: ConfiancaTexto, hoje: string): LeituraDocumento | null {
  const original = texto.replace(/ /g, " ");
  if (!original.trim()) return null;
  const dobrado = dobrar(original);
  const codigo = acharCodigo(original);
  const base = codigo ? leituraDoCodigo(codigo, hoje) : null;
  const lido = <T>(valor: T | null): Lido<T> | undefined => (valor == null ? undefined : { valor, confianca });

  const ehComprovante = RE_COMPROVANTE.test(dobrado);
  // Zero depois do rótulo é outra linha ("Valor total das deduções R$ 0,00"): segue procurando.
  const valor = aposRotulo(original, dobrado, ROTULOS_VALOR, (t) => dinheiroDoTexto(t) || null, 40);
  const vencimento = aposRotulo(original, dobrado, ROTULOS_VENCIMENTO, dataDoTexto, 30);
  const emissao = aposRotulo(original, dobrado, ROTULOS_EMISSAO, dataDoTexto, 30);
  // Só a data com rótulo de pagamento: a primeira data do texto pode ser vencimento ou emissão.
  const pagamento = ehComprovante ? aposRotulo(original, dobrado, ROTULOS_PAGAMENTO, dataDoTexto, 30) : null;
  const numero = aposRotulo(original, dobrado, ROTULOS_NUMERO, numeroDoTrecho, 25);
  const rotulosNome = ehComprovante ? [...ROTULOS_NOME_COMPROVANTE, ...ROTULOS_NOME] : ROTULOS_NOME;
  const nome = aposRotulo(original, dobrado, rotulosNome, nomeDoTrecho, 120);
  const documentos = documentosNoTexto(original);
  const pixNoTexto = /\bpix\b/.test(dobrado);

  const achouAlgo = base || valor != null || vencimento || emissao || pagamento || nome;
  if (!achouAlgo) return null;

  const rotuloPeloTexto = ehComprovante
    ? "Comprovante de pagamento"
    : RE_NOTA_SERVICO.test(dobrado)
      ? "Nota de serviço"
      : /\bboleto\b|linha\s+digitavel|nosso\s+numero/.test(dobrado)
        ? "Boleto"
        : "Documento";
  const sufixo = confianca === "ocr" ? " (imagem)" : " (PDF)";

  const l: LeituraDocumento = base
    ? { ...base, rotulo: base.rotulo.replace(/\s*\(.*\)$/, "") + sufixo, notas: [...base.notas] }
    : { origem: "texto", rotulo: rotuloPeloTexto + sufixo, notas: [] };

  // O código conferido vence; o texto só completa o que ele não traz.
  l.valor ??= lido(valor);
  l.vencimento ??= lido(vencimento);
  l.emissao ??= lido(emissao);
  l.pagamento ??= lido(pagamento);
  l.numeroDocumento ??= lido(numero);
  if (!l.competencia && emissao) l.competencia = { valor: emissao.slice(0, 7), confianca };
  if (nome && !l.emitente?.valor.nome) {
    l.emitente = { valor: { documento: l.emitente?.valor.documento ?? null, nome }, confianca };
    l.notas = l.notas.filter((n) => !n.includes("não traz o beneficiário"));
  }
  if (!l.forma) {
    if (ehComprovante && pixNoTexto) l.forma = { valor: "PIX", confianca };
    else if (rotuloPeloTexto === "Boleto") l.forma = { valor: "Boleto", confianca };
  }
  if (!l.descricao) {
    const quem = l.emitente?.valor.nome;
    if (rotuloPeloTexto === "Nota de serviço" && numero) l.descricao = { valor: `NFS-e ${numero}${quem ? ` — ${quem}` : ""}`, confianca };
    else if (quem) l.descricao = { valor: quem, confianca };
  }
  if (documentos.length) l.documentosVistos = documentos;
  if (pagamento) l.notas.push("O documento parece um comprovante: o lançamento entra como já pago, na data lida.");
  if (confianca === "ocr") l.notas.push("Lido de imagem: confira cada campo marcado.");
  return l;
}
