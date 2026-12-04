/**
 * Resolução da carga inicial — PURO. A disciplina de cada item vem pela sigla OFICIAL na versão vigente da nomenclatura,
 * não por `DisciplinaCatalogo.codigo`: a sigla muda de versão para versão (SPD → PDA) e duas disciplinas podem ter usado a
 * mesma sigla em versões diferentes (o CFTV antigo e Segurança e Alarme, ambos `SEG`).
 */
type Faixa = { versaoDesde: number; versaoAte: number | null };
const vale = (f: Faixa, v: number) => f.versaoDesde <= v && (f.versaoAte === null || f.versaoAte >= v);

export function disciplinaPelaSigla(
  sigla: string,
  versao: number,
  siglas: readonly (Faixa & { sigla: string; categoria: string; oficial: boolean; disciplinaCatalogoId: string | null })[],
  disciplinas: readonly (Faixa & { id: string })[],
): string | null {
  const porId = new Map(disciplinas.map((d) => [d.id, d]));
  for (const s of siglas) {
    if (s.categoria !== "disciplina" || !s.oficial || s.sigla !== sigla || !s.disciplinaCatalogoId || !vale(s, versao)) continue;
    const d = porId.get(s.disciplinaCatalogoId);
    if (d && vale(d, versao)) return d.id;
  }
  return null;
}
