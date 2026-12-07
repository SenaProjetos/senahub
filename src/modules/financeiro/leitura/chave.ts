/**
 * Chave de acesso da nota colada ou achada no PDF: NF-e (44, DV conferido) e NFS-e nacional (50). Validação em
 * `lib/campos/chave-nfe.ts`; aqui só o que a chave diz (emitente, número, mês). Puro.
 */
import { modeloDaChave } from "@/lib/campos/chave-nfe";
import type { LeituraDocumento } from "./tipos";

const essencia = (t: string) => t.toUpperCase().replace(/[^0-9A-Z]/g, "");

/** A chave corrida, se for válida; senão `null`. */
export function chaveValida(texto: string): string | null {
  const c = essencia(texto);
  return modeloDaChave(c) ? c : null;
}

/** CPF guardado nas 14 posições da inscrição: zeros à esquerda + 11 dígitos. */
function documentoDaInscricao(inscricao: string, ehCpf: boolean): string {
  return ehCpf ? inscricao.slice(3) : inscricao;
}

export function lerChave(chave: string): LeituraDocumento {
  const modelo = modeloDaChave(chave);
  if (modelo === "nfe") {
    const documento = chave.slice(6, 20);
    return {
      origem: "chave_nfe",
      rotulo: "Chave de acesso de NF-e",
      chaveNfe: { valor: chave, confianca: "exato" },
      numeroDocumento: { valor: String(Number(chave.slice(25, 34))), confianca: "exato" },
      competencia: { valor: `20${chave.slice(2, 4)}-${chave.slice(4, 6)}`, confianca: "exato" },
      emitente: { valor: { documento, nome: null }, confianca: "exato" },
      notas: ["A chave não traz o valor nem o vencimento: leia o XML ou o PDF da nota para completar."],
    };
  }
  const ehCpf = chave[8] === "1";
  const documento = documentoDaInscricao(chave.slice(9, 23), ehCpf);
  return {
    origem: "chave_nfse",
    rotulo: "Chave de acesso de NFS-e",
    chaveNfe: { valor: chave, confianca: "exato" },
    numeroDocumento: { valor: String(Number(chave.slice(23, 36))), confianca: "exato" },
    competencia: { valor: `20${chave.slice(36, 38)}-${chave.slice(38, 40)}`, confianca: "exato" },
    emitente: { valor: { documento, nome: null }, confianca: "exato" },
    notas: ["A chave não traz valor nem retenções: o XML da nota traz tudo."],
  };
}
