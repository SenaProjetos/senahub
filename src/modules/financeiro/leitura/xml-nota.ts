/**
 * XML de nota fiscal: NF-e (`nfeProc`/`NFe`), NFS-e do padrão nacional (`NFSe`/`DPS`) e NFS-e municipal no padrão
 * ABRASF (`CompNfse`/`Nfse`). Busca as tags pelo nome local, sem depender do caminho exato (cada prefeitura e cada
 * versão embrulham diferente). Puro — `fast-xml-parser` roda no navegador.
 *
 * Os códigos de retenção da NFS-e nacional (`tpRetISSQN` 2 = retido pelo tomador; `tpRetPisCofins` 1 = retido)
 * seguem o leiaute publicado; o valor vem marcado como lido do XML e a pessoa confere na tela — trocar aqui se uma
 * nota real mostrar outro código.
 */
import { XMLParser } from "fast-xml-parser";
import type { ImpostoRetido } from "@/modules/financeiro/lancamentos/retencoes";
import type { LeituraDocumento, ParcelaLida, Pessoa } from "./tipos";

type No = Record<string, unknown>;

/** Número da nota sem zeros à esquerda, como texto — `Number()` perde dígitos acima de 2^53 (ABRASF tem 15+). */
const semZerosAEsquerda = (numero: string) => numero.trim().replace(/^0+(?=\d)/, "");

export class XmlNaoReconhecido extends Error {
  override name = "XmlNaoReconhecido";
}

const ehNo = (v: unknown): v is No => typeof v === "object" && v !== null && !Array.isArray(v);

/** Primeiro nó com a tag `nome` (busca em largura), ou `undefined`. */
export function achar(raiz: unknown, nome: string): unknown {
  const fila: unknown[] = [raiz];
  while (fila.length) {
    const atual = fila.shift();
    if (Array.isArray(atual)) {
      fila.push(...atual);
      continue;
    }
    if (!ehNo(atual)) continue;
    if (nome in atual) return atual[nome];
    for (const [k, v] of Object.entries(atual)) if (!k.startsWith("@_")) fila.push(v);
  }
  return undefined;
}

/** Texto de uma tag (primeira ocorrência), aparado; `""` se ausente. */
function txt(raiz: unknown, nome: string): string {
  const v = achar(raiz, nome);
  if (v == null) return "";
  if (ehNo(v)) return typeof v["#text"] === "string" ? (v["#text"] as string).trim() : "";
  if (Array.isArray(v)) return txt({ x: v[0] }, "x");
  return String(v).trim();
}

const reais = (s: string): number | null => {
  if (!s) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};
const dia = (s: string): string | null => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

function pessoa(no: unknown): Pessoa | null {
  if (!no) return null;
  const documento = (txt(no, "CNPJ") || txt(no, "Cnpj") || txt(no, "CPF") || txt(no, "Cpf")).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
  const nome = txt(no, "xNome") || txt(no, "RazaoSocial") || txt(no, "NomeFantasia");
  return documento || nome ? { documento: documento || null, nome: nome || null } : null;
}

function retencoesNaoZeradas(r: Partial<Record<ImpostoRetido, number | null>>): Partial<Record<ImpostoRetido, number>> | undefined {
  const fora: Partial<Record<ImpostoRetido, number>> = {};
  for (const [k, v] of Object.entries(r)) if (v != null && v > 0) fora[k as ImpostoRetido] = v;
  return Object.keys(fora).length ? fora : undefined;
}

function parse(xml: string): No {
  if (!xml || !xml.trim()) throw new XmlNaoReconhecido("O arquivo está vazio.");
  // Expansão de entidade: um XML pequeno que estoura a memória (mesma guarda de `lerMspdi`).
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new XmlNaoReconhecido("Este XML tem uma declaração que não aceitamos por segurança. Use o XML original da nota, sem edição.");
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", removeNSPrefix: true, parseTagValue: false, trimValues: true });
  try {
    return parser.parse(xml) as No;
  } catch {
    throw new XmlNaoReconhecido("Não foi possível ler o arquivo: ele não parece ser um XML válido.");
  }
}

function lerNfe(inf: No): LeituraDocumento {
  const chave = String(inf["@_Id"] ?? "").replace(/^NFe/i, "");
  const emit = pessoa(achar(inf, "emit"));
  const dest = pessoa(achar(inf, "dest"));
  const valor = reais(txt(achar(inf, "ICMSTot"), "vNF"));
  const numero = txt(achar(inf, "ide"), "nNF");
  const emissao = dia(txt(achar(inf, "ide"), "dhEmi") || txt(achar(inf, "ide"), "dEmi"));
  const dupNo = achar(achar(inf, "cobr"), "dup");
  const dups = (Array.isArray(dupNo) ? dupNo : dupNo ? [dupNo] : []) as unknown[];
  const parcelas: ParcelaLida[] = dups
    .map((d) => ({ numero: txt(d, "nDup"), vencimento: dia(txt(d, "dVenc")) ?? "", valor: reais(txt(d, "vDup")) ?? 0 }))
    .filter((p) => p.vencimento && p.valor > 0);
  const ret = achar(inf, "retTrib");
  const retencoes = retencoesNaoZeradas({
    pis: reais(txt(ret, "vRetPIS")),
    cofins: reais(txt(ret, "vRetCOFINS")),
    csll: reais(txt(ret, "vRetCSLL")),
    irrf: reais(txt(ret, "vIRRF")),
    inss: reais(txt(ret, "vRetPrev")),
    iss: reais(txt(achar(inf, "ISSQNtot"), "vISSRet")),
  });
  const l: LeituraDocumento = {
    origem: "nfe_xml",
    rotulo: "NF-e (XML)",
    notas: [],
  };
  if (/^\d{44}$/.test(chave)) l.chaveNfe = { valor: chave, confianca: "exato" };
  if (valor) l.valor = { valor, confianca: "exato" };
  if (numero) l.numeroDocumento = { valor: semZerosAEsquerda(numero), confianca: "exato" };
  if (emissao) {
    l.emissao = { valor: emissao, confianca: "exato" };
    l.competencia = { valor: emissao.slice(0, 7), confianca: "exato" };
  }
  if (emit) l.emitente = { valor: emit, confianca: "exato" };
  if (dest) l.destinatario = { valor: dest, confianca: "exato" };
  if (retencoes) l.retencoes = { valor: retencoes, confianca: "exato" };
  if (numero && emit?.nome) l.descricao = { valor: `NF-e ${semZerosAEsquerda(numero)} — ${emit.nome}`, confianca: "exato" };
  if (parcelas.length) {
    l.parcelas = parcelas;
    l.vencimento = { valor: parcelas[0].vencimento, confianca: "exato" };
    if (parcelas.length > 1) l.notas.push(`A nota tem ${parcelas.length} duplicatas: o vencimento é o da primeira.`);
  } else l.notas.push("A nota não traz duplicata: o vencimento vem do boleto ou do combinado.");
  return l;
}

function lerNfseNacional(inf: No): LeituraDocumento {
  const chave = String(inf["@_Id"] ?? "").replace(/^NFS/i, "");
  const dps = achar(inf, "infDPS") ?? inf;
  const emit = pessoa(achar(inf, "emit")) ?? pessoa(achar(dps, "prest"));
  const toma = pessoa(achar(dps, "toma"));
  const valor = reais(txt(achar(dps, "vServPrest"), "vServ"));
  const numero = txt(inf, "nNFSe");
  const emissao = dia(txt(dps, "dhEmi"));
  const comp = dia(txt(dps, "dCompet"));
  const tribMun = achar(dps, "tribMun");
  const tribFed = achar(dps, "tribFed");
  const pisCofins = achar(tribFed, "piscofins");
  const issRetido = txt(tribMun, "tpRetISSQN") === "2";
  const pcRetido = txt(pisCofins, "tpRetPisCofins") === "1";
  const retencoes = retencoesNaoZeradas({
    iss: issRetido ? reais(txt(achar(inf, "valores"), "vISSQN")) : null,
    irrf: reais(txt(tribFed, "vRetIRRF")),
    inss: reais(txt(tribFed, "vRetCP")),
    csll: reais(txt(tribFed, "vRetCSLL")),
    pis: pcRetido ? reais(txt(pisCofins, "vPis")) : null,
    cofins: pcRetido ? reais(txt(pisCofins, "vCofins")) : null,
  });
  const l: LeituraDocumento = { origem: "nfse_xml", rotulo: "NFS-e nacional (XML)", notas: ["O vencimento não vem na nota: leia o boleto também ou preencha pelo combinado."] };
  if (/^[0-9A-Z]{50}$/.test(chave)) l.chaveNfe = { valor: chave, confianca: "exato" };
  if (valor) l.valor = { valor, confianca: "exato" };
  if (numero) l.numeroDocumento = { valor: semZerosAEsquerda(numero), confianca: "exato" };
  if (emissao) l.emissao = { valor: emissao, confianca: "exato" };
  if (comp ?? emissao) l.competencia = { valor: (comp ?? emissao)!.slice(0, 7), confianca: "exato" };
  if (emit) l.emitente = { valor: emit, confianca: "exato" };
  if (toma) l.destinatario = { valor: toma, confianca: "exato" };
  if (retencoes) l.retencoes = { valor: retencoes, confianca: "exato" };
  const servico = txt(dps, "xDescServ");
  if (numero) l.descricao = { valor: `NFS-e ${semZerosAEsquerda(numero)}${servico ? ` — ${servico.slice(0, 80)}` : emit?.nome ? ` — ${emit.nome}` : ""}`, confianca: "exato" };
  return l;
}

function lerNfseAbrasf(nfse: No): LeituraDocumento {
  const inf = (achar(nfse, "InfNfse") as No | undefined) ?? nfse;
  const prest = pessoa(achar(inf, "PrestadorServico")) ?? pessoa(achar(inf, "Prestador"));
  const toma = pessoa(achar(inf, "TomadorServico")) ?? pessoa(achar(inf, "Tomador"));
  const valores = achar(inf, "Valores") ?? achar(inf, "ValoresNfse") ?? inf;
  const valor = reais(txt(valores, "ValorServicos"));
  const numero = txt(inf, "Numero");
  const emissao = dia(txt(inf, "DataEmissao"));
  const comp = dia(txt(inf, "Competencia"));
  const issRetido = txt(inf, "IssRetido") === "1";
  const retencoes = retencoesNaoZeradas({
    iss: issRetido ? (reais(txt(valores, "ValorIssRetido")) ?? reais(txt(valores, "ValorIss"))) : null,
    irrf: reais(txt(valores, "ValorIr")),
    inss: reais(txt(valores, "ValorInss")),
    pis: reais(txt(valores, "ValorPis")),
    cofins: reais(txt(valores, "ValorCofins")),
    csll: reais(txt(valores, "ValorCsll")),
  });
  const l: LeituraDocumento = { origem: "nfse_xml", rotulo: "NFS-e municipal (XML)", notas: ["O vencimento não vem na nota: leia o boleto também ou preencha pelo combinado."] };
  if (valor) l.valor = { valor, confianca: "exato" };
  if (numero) l.numeroDocumento = { valor: semZerosAEsquerda(numero), confianca: "exato" };
  if (emissao) l.emissao = { valor: emissao, confianca: "exato" };
  if (comp ?? emissao) l.competencia = { valor: (comp ?? emissao)!.slice(0, 7), confianca: "exato" };
  if (prest) l.emitente = { valor: prest, confianca: "exato" };
  if (toma) l.destinatario = { valor: toma, confianca: "exato" };
  if (retencoes) l.retencoes = { valor: retencoes, confianca: "exato" };
  const servico = txt(inf, "Discriminacao");
  if (numero) l.descricao = { valor: `NFS-e ${semZerosAEsquerda(numero)}${servico ? ` — ${servico.slice(0, 80)}` : prest?.nome ? ` — ${prest.nome}` : ""}`, confianca: "exato" };
  return l;
}

/** Lê o XML de uma nota. Lança `XmlNaoReconhecido` com a frase para a tela. */
export function lerXmlNota(xml: string): LeituraDocumento {
  const raiz = parse(xml);
  const infNFe = achar(raiz, "infNFe");
  if (ehNo(infNFe)) return lerNfe(infNFe);
  const infNFSe = achar(raiz, "infNFSe");
  if (ehNo(infNFSe)) return lerNfseNacional(infNFSe);
  const infDps = achar(raiz, "infDPS");
  if (ehNo(infDps)) return lerNfseNacional(infDps);
  const abrasf = achar(raiz, "InfNfse") ?? achar(raiz, "Nfse");
  if (ehNo(abrasf)) return lerNfseAbrasf(abrasf);
  throw new XmlNaoReconhecido("Este XML não é de NF-e nem de NFS-e.");
}
