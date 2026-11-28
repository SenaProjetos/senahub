/**
 * Pausa numa atividade da EAP (a "divisão de tarefa" do MS Project) — PURO, sem I/O, roda no servidor e no navegador.
 *
 * Uma pausa diz: "depois de N dias de trabalho a atividade para e só continua em `retomaEm`". O trabalho (duração, horas,
 * custo) não muda; só o calendário da barra ganha um buraco. É acompanhamento — não é plano.
 */
import { z } from "zod";
import { diaUtilApos, diasOcupados, diasUteisEntre, type Calendario, type Dia } from "@/lib/calendario-trabalho";
import { duracaoPeloTermino, lerDataDigitada } from "./datas-linha";
// Só valor do motor aqui; o motor importa daqui apenas tipos (sem ciclo em tempo de execução).
import { trechosDaLinha } from "./motor";

export type Pausa = { aposDias: number; retomaEm: Dia };
export type Trecho = { inicio: Dia; fim: Dia };

export const MAX_PAUSAS = 10;

export const MOTIVO_PAUSA_AGRUPAMENTO = "Agrupamento não tem pausa: pause as atividades dentro dele.";
export const MOTIVO_PAUSA_MARCO = "Marco não tem pausa.";
export const MOTIVO_PAUSA_CONCLUIDA = "A atividade já foi concluída.";
export const MOTIVO_PAUSA_FORA = "A pausa precisa cair entre o 1º e o último dia de trabalho da atividade.";
export const MOTIVO_PAUSA_ORDEM = "Cada pausa vem depois da anterior, com retomada mais tarde.";
export const MOTIVO_PAUSA_FEITO = "A pausa cairia em trabalho já feito.";
export const MOTIVO_PAUSA_MAX = `No máximo ${MAX_PAUSAS} pausas por atividade.`;
export const MOTIVO_TERMINO_NA_PAUSA = "O término cai dentro de uma pausa: escolha um dia de trabalho ou mude a pausa.";

const diaIso = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && lerDataDigitada(s, "2000-01-01").ok, "Data inválida.");

export const pausasSchema: z.ZodType<Pausa[]> = z
  .array(z.object({ aposDias: z.number().int().min(1), retomaEm: diaIso }))
  .max(MAX_PAUSAS);

/** Lê o JSON gravado: qualquer coisa fora do formato (ou `null`) vira "sem pausa". Devolve ordenado por `aposDias`. */
export function lerPausas(json: unknown): Pausa[] {
  const r = pausasSchema.safeParse(json);
  if (!r.success) return [];
  return [...r.data].sort((a, b) => a.aposDias - b.aposDias);
}

const trechosSchema = z.array(z.object({ inicio: diaIso, fim: diaIso }).refine((t) => t.inicio <= t.fim)).min(1);

/** Lê `EapTarefa.trechosPrevistos`: nulo ou fora do formato = `undefined` (a linha é um pedaço só). Devolve ordenado. */
export function lerTrechos(json: unknown): Trecho[] | undefined {
  const r = trechosSchema.safeParse(json);
  if (!r.success) return undefined;
  return [...r.data].sort((a, b) => a.inicio.localeCompare(b.inicio));
}

const mesma = (a: Pausa, b: Pausa) => a.aposDias === b.aposDias && a.retomaEm === b.retomaEm;

/**
 * A trava da pausa: a lista gravada é a que a tela leu? Pelo CONTEÚDO (ordenado), não pelo `updatedAt` — o reagendamento
 * regrava a linha a cada mudança de data e recusaria sem motivo.
 */
export function mesmasPausas(a: readonly Pausa[], b: readonly Pausa[]): boolean {
  if (a.length !== b.length) return false;
  const ord = (l: readonly Pausa[]) => [...l].sort((x, y) => x.aposDias - y.aposDias);
  const [x, y] = [ord(a), ord(b)];
  return x.every((p, i) => mesma(p, y[i]));
}

/**
 * Por que a lista de pausas não vale (ou `null`). Ordem: máximo, fora da atividade, ordem, trabalho já feito.
 * Pausa passada (`aposDias < feitos`) só é recusada se for NOVA ou alterada: a que já estava gravada pode ficar.
 */
export function motivoPausasInvalidas(
  pausas: readonly Pausa[],
  linha: { duracaoDias: number; feitos: number; antes: readonly Pausa[] },
): string | null {
  if (pausas.length > MAX_PAUSAS) return MOTIVO_PAUSA_MAX;
  const ocupados = diasOcupados(linha.duracaoDias);
  if (pausas.some((p) => !Number.isInteger(p.aposDias) || p.aposDias < 1 || p.aposDias >= ocupados)) return MOTIVO_PAUSA_FORA;
  for (let i = 1; i < pausas.length; i++) {
    if (pausas[i].aposDias <= pausas[i - 1].aposDias || pausas[i].retomaEm <= pausas[i - 1].retomaEm) return MOTIVO_PAUSA_ORDEM;
  }
  if (pausas.some((p) => p.aposDias < linha.feitos && !linha.antes.some((a) => mesma(a, p)))) return MOTIVO_PAUSA_FEITO;
  return null;
}

/** Linha que não aceita pausa: agrupamento, marco ou atividade já concluída. */
export function motivoParaNaoPausarLinha(l: { ehResumo: boolean; tipoEap: string; status: string; fimReal: Dia | null }): string | null {
  if (l.ehResumo) return MOTIVO_PAUSA_AGRUPAMENTO;
  if (l.tipoEap === "mrc") return MOTIVO_PAUSA_MARCO;
  if (l.status === "con" || l.fimReal) return MOTIVO_PAUSA_CONCLUIDA;
  return null;
}

/** O dia cai dentro de algum trecho (inclusive nas pontas)? */
export function diaNosTrechos(trechos: readonly Trecho[], dia: Dia): boolean {
  return trechos.some((t) => dia >= t.inicio && dia <= t.fim);
}

export function textoDaPausa(p: Pausa): string {
  const dias = p.aposDias === 1 ? "1 dia" : `${p.aposDias} dias`;
  return `Depois de ${dias} · continua em ${p.retomaEm.slice(8, 10)}/${p.retomaEm.slice(5, 7)}`;
}

/** A pausa que não abriu buraco e a que ficou no trabalho já feito: a mesma frase no Gantt e no painel da linha. */
export const AVISO_PAUSA_ABSORVIDA = "Pausa absorvida: o trabalho antes dela já passa da retomada.";
export const AVISO_PAUSA_PASSADA = "Pausa já passou.";

/** As frases de aviso das pausas de uma linha, pelas contagens do motor (vazio = nenhuma). */
export function avisosDasPausas(l: { pausasAbsorvidas: number; pausasPassadas: number }): string[] {
  const avisos: string[] = [];
  if (l.pausasAbsorvidas > 0) avisos.push(AVISO_PAUSA_ABSORVIDA);
  if (l.pausasPassadas > 0) avisos.push(AVISO_PAUSA_PASSADA);
  return avisos;
}

/**
 * O término digitado → a duração, numa linha com pausa: os dias úteis do início ao término (`duracaoPeloTermino`, a regra
 * de sempre) MENOS os dias úteis dos vãos entre pedaços seguidos que ficam antes dele — senão a pausa viraria trabalho e o
 * motor ainda abriria o vão de novo. Término dentro de um vão (do 1º dia útil depois de um pedaço até a véspera do
 * seguinte) é recusado. Sem `trechos` (ou um pedaço só) = exatamente a regra de sempre.
 */
export function duracaoPeloTerminoComPausas(p: {
  inicio: Dia;
  fim: Dia;
  cal: Calendario;
  trechos?: readonly Trecho[];
}): { ok: true; dias: number } | { ok: false; motivo: string } {
  const r = duracaoPeloTermino(p);
  if (!r.ok || !p.trechos) return r;
  let dias = r.dias;
  for (let k = 1; k < p.trechos.length; k++) {
    const de = diaUtilApos(p.trechos[k - 1].fim, p.cal);
    const proximo = p.trechos[k].inicio;
    if (de >= proximo) continue; // pedaços colados (fim de semana ou feriado no meio): não há vão
    if (p.fim < de) break;
    if (p.fim < proximo) return { ok: false, motivo: MOTIVO_TERMINO_NA_PAUSA };
    dias -= diasUteisEntre(de, proximo, p.cal) - 1; // do 1º dia útil do vão até a véspera da retomada
  }
  return { ok: true, dias };
}

/**
 * O término digitado → a duração, com a lista de pausas que VAI valer (o "Salvar" do painel grava término e pausas juntos;
 * a célula usa as gravadas). Os pedaços dependem da duração — uma pausa nova além do término gravado só abre vão com a
 * duração nova —, então a conta é um ponto fixo: parte da duração sem pausa, refaz os pedaços com a candidata e tira os
 * vãos de novo, até parar (no máximo 3 passes; sem parar, vale a última). Servidor e painel chamam esta mesma função.
 */
export function duracaoPeloTerminoDaLinha(p: {
  inicio: Dia;
  fim: Dia;
  progresso: number;
  pausas: readonly Pausa[];
  cal: Calendario;
  dataStatus: Dia | null;
}): { ok: true; dias: number } | { ok: false; motivo: string } {
  const simples = duracaoPeloTermino(p);
  if (!simples.ok || p.pausas.length === 0) return simples;
  let r: { ok: true; dias: number } = simples;
  for (let passe = 0; passe < 3; passe++) {
    const trechos = trechosDaLinha({ inicio: p.inicio, duracaoDias: r.dias, progresso: p.progresso, pausas: p.pausas }, p.cal, p.dataStatus);
    const prox = duracaoPeloTerminoComPausas({ inicio: p.inicio, fim: p.fim, cal: p.cal, trechos });
    if (!prox.ok) return prox;
    if (prox.dias === r.dias) return prox;
    r = prox;
  }
  return r;
}

/** As restrições que PRENDEM o início (o motor não as empurra pelo vínculo): só nelas a seguinte fica na data fixada. */
const INICIO_PRESO = new Set(["iniciar_em", "iniciar_nao_depois_de"]);

/**
 * As seguintes que ficam MESMO na data fixada quando a pausa empurra o término de `de` para `para` (plano aprovado, sem
 * mover as datas): só as de início preso com a data depois do término antigo e até o novo — uma seguinte não começa no dia
 * em que a anterior termina, então ela fica antes do término e em conflito. "Não iniciar antes de" é um piso: o motor a
 * empurra pelo vínculo, não "fica". Data já antes do término antigo era conflito antes da pausa.
 */
export function seguintesPresasPelaPausa<T extends { restricaoTipo: string | null; restricaoData: Dia | null }>(
  linhas: readonly T[],
  de: Dia,
  para: Dia,
): T[] {
  if (para <= de) return [];
  return linhas.filter((l) => l.restricaoTipo != null && INICIO_PRESO.has(l.restricaoTipo) && l.restricaoData != null && l.restricaoData > de && l.restricaoData <= para);
}
