/**
 * Boleto bancário (linha digitável de 47 dígitos ou código de barras de 44) e código de arrecadação (contas de
 * consumo e guias, 48 dígitos começando com 8). Regras FEBRABAN; puro.
 */
import type { LeituraDocumento } from "./tipos";

const BANCOS: Readonly<Record<string, string>> = {
  "001": "Banco do Brasil",
  "033": "Santander",
  "041": "Banrisul",
  "070": "BRB",
  "077": "Inter",
  "104": "Caixa",
  "208": "BTG Pactual",
  "212": "Banco Original",
  "237": "Bradesco",
  "260": "Nubank",
  "336": "C6 Bank",
  "341": "Itaú",
  "422": "Safra",
  "748": "Sicredi",
  "756": "Sicoob",
};

const so = (t: string) => t.replace(/\D/g, "");

/** Módulo 10 FEBRABAN: pesos 2,1 da direita; produto ≥ 10 soma os dígitos. */
export function mod10(num: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = num.length - 1; i >= 0; i--) {
    let p = Number(num[i]) * peso;
    if (p > 9) p = Math.floor(p / 10) + (p % 10);
    soma += p;
    peso = peso === 2 ? 1 : 2;
  }
  return (10 - (soma % 10)) % 10;
}

function soma11(num: string): number {
  let soma = 0;
  let peso = 2;
  for (let i = num.length - 1; i >= 0; i--) {
    soma += Number(num[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  return soma % 11;
}

/** DV geral do código de barras do boleto bancário: 11 − resto; 0, 10 e 11 viram 1. */
export function mod11Boleto(num: string): number {
  const dv = 11 - soma11(num);
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

/** DV do código de arrecadação em módulo 11: 11 − resto; resto 0 ou 1 → 0. */
export function mod11Arrecadacao(num: string): number {
  const resto = soma11(num);
  return resto === 0 || resto === 1 ? 0 : 11 - resto;
}

const DIA = 86_400_000;

/**
 * Data do fator de vencimento. A contagem recomeçou em 22/02/2025 (fator 1000), depois de chegar a 9999 em
 * 21/02/2025: o mesmo fator vale duas datas, e fica a mais perto de `hoje` (`YYYY-MM-DD`). Fator 0 = sem vencimento.
 */
export function vencimentoDoFator(fator: number, hoje: string): string | null {
  if (!Number.isInteger(fator) || fator <= 0) return null;
  const antigo = Date.UTC(1997, 9, 7) + fator * DIA;
  const ref = Date.parse(`${hoje}T00:00:00Z`);
  const candidatos = [antigo];
  if (fator >= 1000) candidatos.push(Date.UTC(2025, 1, 22) + (fator - 1000) * DIA);
  const melhor = candidatos.reduce((a, b) => (Math.abs(b - ref) < Math.abs(a - ref) ? b : a));
  return new Date(melhor).toISOString().slice(0, 10);
}

/** Linha digitável (47) → código de barras (44); `null` se algum DV não confere. */
export function barrasDaLinhaDigitavel(linha: string): string | null {
  const d = so(linha);
  if (d.length !== 47) return null;
  const campos: [string, string][] = [
    [d.slice(0, 9), d[9]],
    [d.slice(10, 20), d[20]],
    [d.slice(21, 31), d[31]],
  ];
  if (campos.some(([c, dv]) => mod10(c) !== Number(dv))) return null;
  const barras = d.slice(0, 4) + d[32] + d.slice(33, 47) + d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
  return boletoBarrasConfere(barras) ? barras : null;
}

/** Código de barras do boleto bancário (44, não começa com 8) com o DV geral conferido. */
export function boletoBarrasConfere(barras: string): boolean {
  if (!/^\d{44}$/.test(barras) || barras[0] === "8") return false;
  return mod11Boleto(barras.slice(0, 4) + barras.slice(5)) === Number(barras[4]);
}

/** Leitura de um boleto bancário a partir do código de barras já conferido. */
export function lerBarrasBoleto(barras: string, hoje: string, origem: "linha" | "barras"): LeituraDocumento {
  const banco = barras.slice(0, 3);
  const fator = Number(barras.slice(5, 9));
  const centavos = Number(barras.slice(9, 19));
  const venc = vencimentoDoFator(fator, hoje);
  const leitura: LeituraDocumento = {
    origem: "boleto",
    rotulo: origem === "linha" ? "Boleto (linha digitável)" : "Boleto (código de barras)",
    forma: { valor: "Boleto", confianca: "exato" },
    notas: [
      `Banco emissor: ${BANCOS[banco] ?? banco}.`,
      "A linha digitável não traz o beneficiário: escolha o fornecedor, ou leia o PDF do boleto para ele vir do texto.",
    ],
  };
  if (centavos > 0) leitura.valor = { valor: centavos / 100, confianca: "exato" };
  else leitura.notas.push("O boleto não traz valor no código: preencha o valor.");
  if (venc) leitura.vencimento = { valor: venc, confianca: "exato" };
  else leitura.notas.push("O boleto não traz vencimento no código.");
  return leitura;
}

/** Código de arrecadação digitado (48) → código de barras (44); `null` se algum DV não confere. */
export function barrasDaArrecadacao(linha: string): string | null {
  const d = so(linha);
  if (d.length !== 48 || d[0] !== "8") return null;
  const id = d[2];
  const dvDe = id === "6" || id === "7" ? mod10 : id === "8" || id === "9" ? mod11Arrecadacao : null;
  if (!dvDe) return null;
  let barras = "";
  for (let b = 0; b < 4; b++) {
    const bloco = d.slice(b * 12, b * 12 + 11);
    if (dvDe(bloco) !== Number(d[b * 12 + 11])) return null;
    barras += bloco;
  }
  return arrecadacaoBarrasConfere(barras) ? barras : null;
}

/** Código de barras de arrecadação (44, começa com 8) com o DV geral (posição 4) conferido. */
export function arrecadacaoBarrasConfere(barras: string): boolean {
  if (!/^8\d{43}$/.test(barras)) return false;
  const id = barras[2];
  const semDv = barras.slice(0, 3) + barras.slice(4);
  const dv = id === "6" || id === "7" ? mod10(semDv) : id === "8" || id === "9" ? mod11Arrecadacao(semDv) : -1;
  return dv === Number(barras[3]);
}

const SEGMENTOS: Readonly<Record<string, string>> = {
  "1": "Prefeitura",
  "2": "Saneamento",
  "3": "Energia elétrica e gás",
  "4": "Telecomunicações",
  "5": "Órgão governamental",
  "6": "Carnê / convênio",
  "7": "Multa de trânsito",
  "9": "Uso exclusivo do banco",
};

export function lerBarrasArrecadacao(barras: string): LeituraDocumento {
  const id = barras[2];
  // Identificador 6 ou 8 = valor efetivo em reais; 7 ou 9 = valor de referência (quantidade de moeda/índice).
  const valorEmReais = id === "6" || id === "8";
  const centavos = Number(barras.slice(4, 15));
  const leitura: LeituraDocumento = {
    origem: "arrecadacao",
    rotulo: "Conta ou guia (código de arrecadação)",
    forma: { valor: "Boleto", confianca: "exato" },
    notas: [
      `Segmento: ${SEGMENTOS[barras[1]] ?? "outro"}.`,
      "O código de arrecadação não traz o vencimento: preencha pela conta.",
    ],
  };
  if (valorEmReais && centavos > 0) leitura.valor = { valor: centavos / 100, confianca: "exato" };
  else leitura.notas.push("O código não traz o valor em reais: preencha o valor.");
  return leitura;
}
