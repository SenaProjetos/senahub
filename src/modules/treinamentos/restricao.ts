import { PERMISSOES_CATALOGO } from "@/lib/permissions-catalog";

/**
 * Vídeo restrito por permissão (spec 2026-12-01-treinamentos-restricao-design.md). Regra pura: roda no servidor e na
 * tela de gestão. `VideoTreinamento.permissoes` vazia = todo interno vê; com itens = basta ter UMA delas.
 *
 * O leitor é `"tudo"` para quem gere os treinamentos (vê todo vídeo, com selo) ou o conjunto das chaves `recurso:acao`
 * efetivas da pessoa, calculado uma vez por requisição (`leitor.ts`).
 */
export type Leitor = "tudo" | ReadonlySet<string>;

export const MAX_PERMISSOES = 10;
export const MOTIVO_MAX_PERMISSOES = "No máximo 10 permissões por vídeo.";
export const AVISO_LINK_DO_YOUTUBE =
  "Restringir esconde o vídeo no SenaHub. Quem tiver o link do YouTube ainda consegue assistir.";

export function motivoPermissaoInexistente(chave: string): string {
  return `A permissão ${chave} não existe mais. Tire-a da lista.`;
}

export function avisoPermissaoInexistente(chave: string): string {
  return `Permissão que não existe mais: ${chave}`;
}

export function podeVerVideo(permissoes: readonly string[], leitor: Leitor): boolean {
  if (leitor === "tudo" || permissoes.length === 0) return true;
  return permissoes.some((p) => leitor.has(p));
}

type FiltroLeitor =
  | Record<string, never>
  | { OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: string[] } }] };

/** Pedaço do `where` do Prisma: quem gere não filtra; os demais veem o vídeo aberto ou com alguma das suas chaves. */
export function ondeLeitorVe(leitor: Leitor): FiltroLeitor {
  if (leitor === "tudo") return {};
  return { OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: [...leitor].sort() } }] };
}

/** Sem espaço, sem repetição, em ordem alfabética (a auditoria compara listas iguais como iguais). */
export function normalizarPermissoes(lista: readonly string[]): string[] {
  return [...new Set(lista.map((c) => c.trim()).filter((c) => c.length > 0))].sort();
}

const CHAVES_DO_CATALOGO = new Set(PERMISSOES_CATALOGO.flatMap((r) => r.acoes.map((a) => `${r.recurso}:${a.acao}`)));

export function chavesForaDoCatalogo(lista: readonly string[]): string[] {
  return lista.filter((c) => !CHAVES_DO_CATALOGO.has(c));
}

/**
 * Chaves com que se calcula o público de um vídeo no relatório: `"todos"` sem restrição; senão só as do catálogo (D9: a
 * chave que saiu não libera ninguém, mesmo que uma linha antiga dela ainda exista no banco). Lista vazia = ninguém.
 */
export function chavesDoPublico(permissoes: readonly string[]): "todos" | string[] {
  if (permissoes.length === 0) return "todos";
  return permissoes.filter((c) => CHAVES_DO_CATALOGO.has(c));
}

export function rotuloDaPermissao(chave: string): string {
  const [recurso, acao] = chave.split(":");
  const r = PERMISSOES_CATALOGO.find((x) => x.recurso === recurso);
  const a = r?.acoes.find((x) => x.acao === acao);
  return r && a ? `${r.label} · ${a.label}` : chave;
}

export function opcoesDePermissao(): { id: string; rotulo: string; detalhe: string }[] {
  return PERMISSOES_CATALOGO.flatMap((r) =>
    r.acoes.map((a) => {
      const chave = `${r.recurso}:${a.acao}`;
      return { id: chave, rotulo: `${r.label} · ${a.label}`, detalhe: chave };
    }),
  );
}

/** Só quem gere vê o selo e a lista; para os demais, se o vídeo apareceu, ele pode ver. */
export function restritoParaTela(permissoes: readonly string[], leitor: Leitor): string[] {
  return leitor === "tudo" ? [...permissoes] : [];
}
