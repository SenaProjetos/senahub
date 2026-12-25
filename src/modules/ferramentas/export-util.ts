import { ZodError } from "zod";
import { pendenciaDasLeituras, type Leitura } from "./calc/vento/estruturas/leituras";
import { aprovacaoDasEntradas } from "./calc/vento/estruturas/leituras-schema";
import type { AprovacaoNaMemoria } from "./calc/vento/estruturas/memoria-leituras";
import { MOTIVO_EXPORTAR_COM_PENDENCIAS, type Pendencia } from "./calc/vento/pendencias";

/** Utilidades compartilhadas pelas rotas de export. */

/** O cálculo salvo não pode virar memória ainda (ex.: vento com pendências); a mensagem é para a pessoa. */
export class MemoriaBloqueadaError extends Error {}

/**
 * Memória e DXF do galpão, da cobertura isolada e do arco na calculadora: as pendências do motor e, por último, a das
 * leituras de tabela sem a aprovação do RT para a lista atual (`entradas.aprovacaoLeituras`, lida à parte: o esquema da
 * entrada a descarta; forma errada conta como ausente; ao salvar, só fica a aprovação de quem salva —
 * `entradasComAprovacaoDoAutor`). Com alguma, recusa com a mesma frase nos dois. Devolve o que a seção da memória mostra.
 */
export function exigirLeiturasAprovadas(
  entradas: unknown,
  pendencias: Pendencia[],
  leituras: Leitura[],
): { lista: Leitura[]; aprovacao: AprovacaoNaMemoria | null } {
  const ap = aprovacaoDasEntradas(entradas);
  const dasLeituras = pendenciaDasLeituras(leituras, ap);
  const todas = dasLeituras ? [...pendencias, dasLeituras] : pendencias;
  if (todas.length > 0) {
    throw new MemoriaBloqueadaError(`${MOTIVO_EXPORTAR_COM_PENDENCIAS} ${todas.map((p) => p.mensagem).join(" ")}`);
  }
  return { lista: leituras, aprovacao: ap ? { por: ap.por, em: ap.em, justificativa: ap.justificativa } : null };
}

/**
 * Resposta para uma exceção numa rota de exportação: entrada gravada que o motor não aceita mais, ou memória
 * bloqueada, é 422 com a explicação; sessão/permissão (os `redirect`/`notFound` do Next) é 401; o resto é 500 com log.
 */
export function respostaDeErroDeExportacao(e: unknown): Response {
  if (e instanceof MemoriaBloqueadaError) return new Response(e.message, { status: 422 });
  if (e instanceof ZodError) {
    return new Response(`Os dados salvos deste cálculo não permitem gerar o arquivo: ${e.issues[0]?.message ?? "confira os campos."}`, { status: 422 });
  }
  const digest = typeof e === "object" && e !== null && "digest" in e ? String((e as { digest: unknown }).digest) : "";
  if (digest.startsWith("NEXT_")) return new Response("Não autorizado.", { status: 401 });
  console.error("[ferramentas/exportar] falha:", e);
  return new Response("Não foi possível gerar o arquivo. Tente de novo ou avise a equipe de TI.", { status: 500 });
}

/** Gera um nome de arquivo seguro a partir do título do cálculo. */
export function slugCalculo(titulo: string): string {
  const base = titulo
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "") // remove acentos
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
    .slice(0, 60);
  return base.length > 0 ? base : "calculo";
}
