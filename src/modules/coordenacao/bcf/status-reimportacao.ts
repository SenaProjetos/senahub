/**
 * Reimportação BCF de um tópico que já virou apontamento: o status do arquivo só entra se a alteração do tópico no
 * outro software é MAIS RECENTE que a última mudança de status aqui (decisão do dono, 2026-12-15). PURO.
 *
 * O BCF não diz quando o STATUS mudou, só quando o tópico foi alterado (`ModifiedDate`, ou `CreationDate` sem ela).
 * Por isso uma edição de outro campo no outro software, depois de uma mudança de status aqui, também conta como mais
 * recente. Tópico sem data legível nunca muda o status (não dá para saber qual é mais recente).
 *
 * De propósito, o arquivo pode reabrir um apontamento fechado ou descartado aqui (a tela não deixa): reimportar exige
 * `coordenacao:gerir`, o mesmo de fechar e descartar, e a regra do dono é "vale a mudança mais recente".
 */
import { statusDeBcf, type StatusImportado } from "@/modules/coordenacao/bcf/reader";
import { statusParaBcf } from "@/modules/coordenacao/bcf/writer";

export function statusNaReimportacao(p: {
  local: string;
  localEm: Date;
  bcf: StatusImportado;
  bcfEm: string | null;
}): StatusImportado | null {
  // "Descartada" sai do SenaHub como Closed: um Closed que volta não é mudança.
  if (statusDeBcf(statusParaBcf(p.local)) === p.bcf) return null;
  if (!p.bcfEm) return null;
  const bcfEm = new Date(p.bcfEm);
  if (Number.isNaN(bcfEm.getTime())) return null;
  return bcfEm.getTime() > p.localEm.getTime() ? p.bcf : null;
}
