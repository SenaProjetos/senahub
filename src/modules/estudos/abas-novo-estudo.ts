import {
  TIPO_ESTUDO_CARGAS,
  TIPO_ESTUDO_CARGAS_DEMANDA,
  TIPO_ESTUDO_VENTO,
  TIPO_ESTUDO_VENTO_GALPAO,
  TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA,
  TIPO_ESTUDO_VENTO_ARCO,
  TIPOS_DE_ESTUDO,
  type TipoDeEstudo,
} from "./acesso";

/**
 * Abas por disciplina do "Novo estudo" — PURO (sem I/O, sem Zod). Cada tipo de estudo mora numa aba e, dentro dela,
 * pode ter um assunto que agrupa tipos parecidos (os de vento ficam sob um título só). Só aparecem as abas que têm
 * algum tipo liberado para quem abriu o diálogo.
 */

export const ASSUNTO_VENTO = "Vento — NBR 6123:2023";

export type NomeDaAba = "Elétrica" | "Estrutural";

/**
 * `Record` sobre a união inteira: um tipo novo não compila até ganhar a sua aba. `rotuloNoGrupo` é o nome curto da opção
 * quando o título do assunto já diz o resto ("Galpão" sob "Vento — NBR 6123:2023").
 */
export const ABA_DO_TIPO: Record<TipoDeEstudo, { aba: NomeDaAba; assunto?: string; rotuloNoGrupo?: string }> = {
  [TIPO_ESTUDO_CARGAS]: { aba: "Elétrica" },
  [TIPO_ESTUDO_CARGAS_DEMANDA]: { aba: "Elétrica" },
  [TIPO_ESTUDO_VENTO]: { aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Edifício (torre)" },
  [TIPO_ESTUDO_VENTO_GALPAO]: { aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Galpão" },
  [TIPO_ESTUDO_VENTO_COBERTURA_ISOLADA]: { aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Cobertura isolada" },
  [TIPO_ESTUDO_VENTO_ARCO]: { aba: "Estrutural", assunto: ASSUNTO_VENTO, rotuloNoGrupo: "Cobertura em arco" },
};

/** Siglas do catálogo de disciplinas (`DisciplinaCatalogo.codigo`) que pertencem a cada aba; a ordem é a das abas. */
export const CODIGOS_DA_ABA: Record<NomeDaAba, readonly string[]> = {
  "Elétrica": ["ELE", "LOG", "SEG", "SPD", "SUB"],
  "Estrutural": ["EST", "FUN"],
};

export type GrupoDoNovoEstudo = { assunto: string | null; tipos: TipoDeEstudo[] };
export type AbaDoNovoEstudo = { nome: NomeDaAba; grupos: GrupoDoNovoEstudo[] };

/**
 * Abas com os tipos liberados, agrupados por assunto. A aba inicial é a do `tipoInicial` (veio da galeria de
 * Ferramentas), senão a primeira que tem uma disciplina de que a pessoa é responsável no projeto, senão a primeira.
 * Sem nenhum tipo liberado não há abas (`abaInicial` vazia).
 */
export function abasDoNovoEstudo(
  tipos: readonly TipoDeEstudo[],
  codigosDaPessoa: readonly string[],
  tipoInicial?: TipoDeEstudo | null,
): { abas: AbaDoNovoEstudo[]; abaInicial: string } {
  const liberados = new Set(tipos);
  const abas: AbaDoNovoEstudo[] = [];
  for (const nome of Object.keys(CODIGOS_DA_ABA) as NomeDaAba[]) {
    const grupos: GrupoDoNovoEstudo[] = [];
    // A ordem é a do catálogo de tipos, nunca a de chegada.
    for (const t of TIPOS_DE_ESTUDO) {
      const destino = ABA_DO_TIPO[t];
      if (destino.aba !== nome || !liberados.has(t)) continue;
      const assunto = destino.assunto ?? null;
      const grupo = grupos.find((g) => g.assunto === assunto);
      if (grupo) grupo.tipos.push(t);
      else grupos.push({ assunto, tipos: [t] });
    }
    if (grupos.length > 0) abas.push({ nome, grupos });
  }
  if (abas.length === 0) return { abas, abaInicial: "" };

  const doTipo = tipoInicial && liberados.has(tipoInicial) ? ABA_DO_TIPO[tipoInicial].aba : null;
  const daPessoa = abas.find((a) => CODIGOS_DA_ABA[a.nome].some((c) => codigosDaPessoa.includes(c)))?.nome;
  return { abas, abaInicial: doTipo ?? daPessoa ?? abas[0]!.nome };
}
