/**
 * Leitura de documentos para o lançamento (boleto, nota, comprovante) — tipos do resultado.
 *
 * Tudo nesta pasta, menos `actions.ts`/`service.ts`, é PURO: roda no navegador (o arquivo nunca sai da
 * empresa) e é testado. Spec: `docs/superpowers/specs/2026-12-07-lancamentos-tela-e-leitura-documentos-design.md`.
 *
 * Regra de ouro: a leitura só SUGERE. Quem preenche o formulário só usa um valor lido em campo vazio, e a
 * pessoa confere tudo antes de salvar.
 */
import type { ImpostoRetido } from "@/modules/financeiro/lancamentos/retencoes";

/**
 * - `exato`: veio de código conferido (XML, linha digitável com DV, PIX com CRC, chave de acesso com DV).
 * - `texto`: achado no texto do PDF por rótulo ("Vencimento", "Valor total"…) — confira.
 * - `ocr`: lido de imagem — confira.
 */
export type Confianca = "exato" | "texto" | "ocr";

export type Lido<T> = { valor: T; confianca: Confianca };

/** De onde a leitura saiu; decide o rótulo do painel. */
export type OrigemLeitura =
  | "boleto"
  | "arrecadacao"
  | "pix"
  | "chave_nfe"
  | "chave_nfse"
  | "nfe_xml"
  | "nfse_xml"
  | "texto";

/** Quem aparece no documento: o documento (CNPJ/CPF, só letras e dígitos) e o nome, quando há. */
export type Pessoa = { documento: string | null; nome: string | null };

export type ParcelaLida = { numero: string; vencimento: string; valor: number };

export type LeituraDocumento = {
  origem: OrigemLeitura;
  /** Rótulo curto para o painel ("Boleto (linha digitável)", "NFS-e nacional (XML)"…). */
  rotulo: string;
  /** Em reais. */
  valor?: Lido<number>;
  /** `YYYY-MM-DD`. */
  vencimento?: Lido<string>;
  /** `YYYY-MM-DD`: emissão da nota / data do documento. */
  emissao?: Lido<string>;
  /** `YYYY-MM-DD`: pagamento (comprovante). Presente = o documento diz que JÁ foi pago. */
  pagamento?: Lido<string>;
  /** `YYYY-MM` — mês de competência da nota. */
  competencia?: Lido<string>;
  numeroDocumento?: Lido<string>;
  /** Chave de acesso (44 NF-e ou 50 NFS-e), corrida, em maiúsculas. */
  chaveNfe?: Lido<string>;
  descricao?: Lido<string>;
  /** Nome da forma de pagamento que o documento indica ("PIX", "Boleto"). */
  forma?: Lido<string>;
  /** Retenções na nota, em reais. */
  retencoes?: Lido<Partial<Record<ImpostoRetido, number>>>;
  /** Quem emitiu / cobra / recebe (prestador, emitente, beneficiário, recebedor). */
  emitente?: Lido<Pessoa>;
  /** Para quem (tomador, destinatário, pagador). */
  destinatario?: Lido<Pessoa>;
  /** Duplicatas da NF-e (vencimentos e valores). */
  parcelas?: ParcelaLida[];
  /** CNPJs/CPFs vistos no documento (só para casar com o cadastro quando emitente não foi identificado). */
  documentosVistos?: string[];
  /** Frases para a pessoa (o que o documento não traz, o que conferir). */
  notas: string[];
};

/** Resposta do leitor de texto colado/PDF: a leitura, ou o porquê de não ter lido. */
export type ResultadoLeitura = { ok: true; leitura: LeituraDocumento } | { ok: false; motivo: string };

export const MOTIVO_NAO_RECONHECIDO =
  "Não reconheci. Cole a linha digitável do boleto (47 ou 48 dígitos), a chave da nota (44 ou 50) ou o PIX copia e cola.";
