/**
 * Botão de .zip de uma pasta da árvore de entregas do cliente (link público, portal, conta de obra).
 * Spec `docs/superpowers/specs/2026-12-17-botoes-baixar-pasta-design.md`: a disciplina é o botão azul cheio
 * com o nome ("Baixar Elétrico"); situação, fase e formato são contornados. No celular todo botão diz só
 * "Baixar" (o nome já está na linha); o nome acessível leva sempre o caminho inteiro e o ".zip".
 */
export type NivelPasta = "situacao" | "disciplina" | "fase" | "formato";

export function botaoDaPasta(
  nivel: NivelPasta,
  nome: string,
  caminho: string,
): { variante: "default" | "outline"; textoLargo: string; textoCurto: string; rotuloAcessivel: string } {
  const comNome = nivel === "disciplina" || nivel === "situacao";
  return {
    variante: nivel === "disciplina" ? "default" : "outline",
    textoLargo: comNome ? `Baixar ${nome}` : "Baixar",
    textoCurto: "Baixar",
    rotuloAcessivel: `Baixar ${caminho} (.zip)`,
  };
}
