/**
 * Ligação seção × disciplina — regras puras. A seção guarda TERMOS (`SecaoBriefing.disciplinas`) e aparece quando o
 * nome de alguma disciplina do projeto contém um deles (`filtrarSecoes`). A tela escolhe pelo catálogo (o termo é o
 * nome da disciplina) e traduz os termos antigos ("eletric") para o que eles pegam no catálogo.
 */
import { filtrarSecoes, normalizarTermo, type SecaoBriefing } from "./briefing-schema";

/** Disciplinas do catálogo que o termo pega. Vazio = o termo não corresponde a nenhuma (erro de digitação). */
export function catalogoDoTermo(termo: string, catalogo: readonly string[]): string[] {
  const t = normalizarTermo(termo);
  return t ? catalogo.filter((nome) => normalizarTermo(nome).includes(t)) : [];
}

/** O que ainda dá para acrescentar à seção: o que nenhum termo dela já pega. */
export function catalogoSemSecao(termos: readonly string[] | undefined, catalogo: readonly string[]): string[] {
  const cobertas = new Set((termos ?? []).flatMap((t) => catalogoDoTermo(t, catalogo)));
  return catalogo.filter((nome) => !cobertas.has(nome));
}

/**
 * O que os termos pegam no catálogo (sem repetir) e os termos que não pegam nada — o formulário padrão traz
 * sinônimos ("hvac", "ar condicionado") que existem para nomes antigos de disciplina e não são erro.
 */
export function separarTermos(
  termos: readonly string[] | undefined,
  catalogo: readonly string[],
): { disciplinas: string[]; outros: string[] } {
  const disciplinas = new Set((termos ?? []).flatMap((t) => catalogoDoTermo(t, catalogo)));
  const outros = (termos ?? []).filter((t) => catalogoDoTermo(t, catalogo).length === 0);
  return { disciplinas: [...disciplinas], outros };
}

/** Nomes para mostrar: os do catálogo; só quando nenhum termo pega nada, os próprios termos. */
export function rotuloDasDisciplinas(termos: readonly string[] | undefined, catalogo: readonly string[]): string[] {
  const { disciplinas, outros } = separarTermos(termos, catalogo);
  return disciplinas.length > 0 ? disciplinas : outros;
}

/**
 * Desliga a seção de uma disciplina: saem os termos que a pegam; o que eles também pegavam volta pelo nome. Sem
 * disciplina nenhuma sobrando, os sinônimos saem junto (senão a seção ficaria presa a termos invisíveis).
 */
export function tirarDisciplina(termos: readonly string[], nome: string, catalogo: readonly string[]): string[] {
  const pega = (t: string) => catalogoDoTermo(t, catalogo).includes(nome);
  const ficam = termos.filter((t) => !pega(t));
  const repor = catalogoSemSecao([...ficam, nome], catalogo).filter((n) => termos.some((t) => pega(t) && catalogoDoTermo(t, catalogo).includes(n)));
  const resultado = [...ficam, ...repor];
  return separarTermos(resultado, catalogo).disciplinas.length > 0 ? resultado : [];
}

/** Seções que o projeto NÃO mostra por não ter a disciplina. */
export function secoesForaDoProjeto(disciplinasDoProjeto: string[], secoes: readonly SecaoBriefing[]): SecaoBriefing[] {
  const dentro = new Set(filtrarSecoes(disciplinasDoProjeto, secoes).map((s) => s.id));
  return secoes.filter((s) => !dentro.has(s.id));
}

/** "Incluir neste projeto": a seção deixa de depender de disciplina — só no formulário próprio do projeto. */
export function incluirNoProjeto(esquema: readonly SecaoBriefing[], secaoId: string): SecaoBriefing[] {
  return esquema.map((s) => {
    if (s.id !== secaoId) return s;
    const { disciplinas: _condicao, ...resto } = s;
    void _condicao;
    return resto;
  });
}
