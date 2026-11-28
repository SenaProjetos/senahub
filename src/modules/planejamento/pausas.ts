/**
 * Pausa numa atividade da EAP (a "divisão de tarefa" do MS Project) — PURO, sem I/O, roda no servidor e no navegador.
 *
 * Uma pausa diz: "depois de N dias de trabalho a atividade para e só continua em `retomaEm`". O trabalho (duração, horas,
 * custo) não muda; só o calendário da barra ganha um buraco. É acompanhamento — não é plano.
 */
import { z } from "zod";
import { diaUtilApos, diasOcupados, diasUteisEntre, type Calendario, type Dia } from "@/lib/calendario-trabalho";
import { duracaoPeloTermino, lerDataDigitada, moverRestricoes } from "./datas-linha";
// Só valor do motor aqui; o motor importa daqui apenas tipos (sem ciclo em tempo de execução).
import { diasFeitos, trechosDaLinha } from "./motor";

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
/** Só na tela: a data da retomada apagada no campo (o servidor recusaria o texto vazio como "Data inválida."). */
export const MOTIVO_PAUSA_SEM_DATA = "Informe o dia em que a pausa continua.";
/** A lista gravada não é a que a tela leu (trava pelo conteúdo): a tela recarrega para mostrar a atual. */
export const MOTIVO_PAUSA_MUDOU = "A tarefa mudou enquanto você editava. Recarregue e tente de novo.";
export const MOTIVO_TERMINO_NA_PAUSA = "O término cai dentro de uma pausa: escolha um dia de trabalho ou mude a pausa.";

const diaIso = z.string({ error: "Data inválida." }).refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && lerDataDigitada(s, "2000-01-01").ok, "Data inválida.");

// Mensagens em pt-BR (a padrão do Zod chegaria em inglês à tela): as mesmas frases da regra da pausa.
export const pausasSchema: z.ZodType<Pausa[]> = z
  .array(
    z.object({
      aposDias: z.number({ error: MOTIVO_PAUSA_FORA }).int(MOTIVO_PAUSA_FORA).min(1, MOTIVO_PAUSA_FORA),
      retomaEm: diaIso,
    }),
    { error: "Lista de pausas inválida." },
  )
  .max(MAX_PAUSAS, MOTIVO_PAUSA_MAX);

/**
 * Toda escrita de pausas vinda da tela manda a lista que leu (`pausasLidas`): sem ela a trava pelo conteúdo não confere
 * nada e uma tela velha sobrescreveria a lista de outra pessoa. Refine dos schemas das actions (definidos FORA do
 * `defineAction`: `.refine` inline num arquivo "use server" quebra o `next build`).
 */
export const pausasComLidas = (v: { pausas?: unknown; pausasLidas?: unknown }) => v.pausas === undefined || v.pausasLidas !== undefined;
export const REFINE_PAUSAS_LIDAS = { message: "Recarregue a tela e tente de novo.", path: ["pausasLidas"] };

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

/**
 * A regra INTEIRA de gravar uma lista de pausas numa linha (o escritor `definirPausasDaLinha` e a conferência antecipada do
 * "Salvar" do painel usam esta mesma): linha que não aceita pausa (100% sem término real também é concluída, como no motor)
 * e depois a lista contra a duração e os dias feitos pelo %.
 */
export function motivoParaGravarPausas(
  pausas: readonly Pausa[],
  l: { ehResumo: boolean; tipoEap: string; status: string; progresso: number; fimReal: Dia | null; duracaoDias: number; antes: readonly Pausa[] },
): string | null {
  const motivoLinha = motivoParaNaoPausarLinha({ ehResumo: l.ehResumo, tipoEap: l.tipoEap, status: l.progresso >= 100 ? "con" : l.status, fimReal: l.fimReal });
  if (motivoLinha) return motivoLinha;
  return motivoPausasInvalidas(pausas, { duracaoDias: l.duracaoDias, feitos: diasFeitos(diasOcupados(l.duracaoDias), l.progresso), antes: l.antes });
}

/**
 * A duração nova de uma linha (editar, sem lista de pausas nova) deixa uma pausa GRAVADA fora da atividade? Mesma frase de
 * pausar. Marco ignora pausa (a duração dele é zero e a pausa não vale nele); duração igual (ou ausente) não confere nada.
 */
export function motivoPausasNaDuracaoNova(l: {
  tipoEap: string;
  duracaoNova: number | undefined;
  duracaoAntes: number;
  progresso: number;
  gravadas: readonly Pausa[];
}): string | null {
  if (l.duracaoNova === undefined || l.tipoEap === "mrc" || l.duracaoNova === l.duracaoAntes || l.gravadas.length === 0) return null;
  return motivoPausasInvalidas(l.gravadas, { duracaoDias: l.duracaoNova, feitos: diasFeitos(diasOcupados(l.duracaoNova), l.progresso), antes: l.gravadas });
}

/** Forma comparável dos pedaços gravados ou calculados: só vale com mais de um; qualquer outra coisa é "um pedaço só". */
function chaveDosTrechos(v: unknown): string {
  if (!Array.isArray(v) || v.length < 2) return "null";
  return JSON.stringify(v.map((t: { inicio?: unknown; fim?: unknown }) => [t?.inicio, t?.fim]));
}

/**
 * O que o reagendamento grava em `EapTarefa.trechosPrevistos`: os pedaços do motor só quando há mais de um (sem pausa, ou
 * com a pausa absorvida, a coluna fica nula e a linha não ganha escrita por isso). `mudou` compara com o gravado pelo
 * conteúdo — tirar a pausa (gravado com pedaços → um só) é mudança e grava nulo.
 */
export function trechosParaGravar(calculados: readonly Trecho[], gravados: unknown): { mudou: boolean; valor: Trecho[] | null } {
  const valor = calculados.length > 1 ? [...calculados] : null;
  return { mudou: chaveDosTrechos(valor) !== chaveDosTrechos(gravados), valor };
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
 * duração nova —, então a conta é um ponto fixo: parte dos pedaços da duração GRAVADA (`duracaoGravada`), refaz os pedaços
 * com a candidata e tira os vãos de novo, até parar (no máximo 4 passes; sem parar, vale a última). Partir da duração sem
 * pausa estaria errado numa linha começada: a duração inflada pelos vãos aumenta os dias feitos pelo %, a pausa vira
 * "passada" e a conta converge para a duração com o vão dentro. Servidor e painel chamam esta mesma função.
 */
export function duracaoPeloTerminoDaLinha(p: {
  inicio: Dia;
  fim: Dia;
  /** A duração gravada da linha (dias úteis): a semente do ponto fixo. */
  duracaoGravada: number;
  progresso: number;
  pausas: readonly Pausa[];
  cal: Calendario;
  dataStatus: Dia | null;
}): { ok: true; dias: number } | { ok: false; motivo: string } {
  const simples = duracaoPeloTermino(p);
  if (!simples.ok || p.pausas.length === 0) return simples;
  let atual = p.duracaoGravada;
  let r: { ok: true; dias: number } = simples;
  for (let passe = 0; passe < 4; passe++) {
    const trechos = trechosDaLinha({ inicio: p.inicio, duracaoDias: atual, progresso: p.progresso, pausas: p.pausas }, p.cal, p.dataStatus);
    const prox = duracaoPeloTerminoComPausas({ inicio: p.inicio, fim: p.fim, cal: p.cal, trechos });
    if (!prox.ok) return prox;
    r = prox;
    if (prox.dias === atual) return prox;
    atual = prox.dias;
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

/**
 * O que a pausa da tela por pessoa faz com as seguintes de data fixada (alfinete), dado o término que anda de `de` para
 * `para` (pelo motor, com as pausas novas). Plano editável (rascunho ou revisão aberta) + `moverSeguintes`: cada data
 * fixada anda exatamente os dias úteis que o término andou (`novas`, com a data lida para a escrita condicionada). Plano
 * travado (aprovado sem revisão): nenhuma data muda, e `fixadasQueFicaram` lista as de início preso que ficam antes do novo
 * término (`seguintesPresasPelaPausa`). Editável sem `moverSeguintes`: nada.
 */
export function seguintesNaPausa<T extends { id: string; nome: string; restricaoTipo: string | null; restricaoData: Dia | null }>(p: {
  fixadas: readonly T[];
  de: Dia;
  para: Dia;
  travado: boolean;
  moverSeguintes: boolean;
  cal: Calendario;
}): { novas: { id: string; restricaoData: Dia; lida: Dia | null }[]; fixadasQueFicaram: { id: string; nome: string }[] } {
  if (p.travado) {
    return { novas: [], fixadasQueFicaram: seguintesPresasPelaPausa(p.fixadas, p.de, p.para).map((l) => ({ id: l.id, nome: l.nome })) };
  }
  if (!p.moverSeguintes) return { novas: [], fixadasQueFicaram: [] };
  const lida = new Map(p.fixadas.map((l) => [l.id, l.restricaoData]));
  const novas = moverRestricoes(p.fixadas, p.de, p.para, p.cal).map((n) => ({ ...n, lida: lida.get(n.id) ?? null }));
  return { novas, fixadasQueFicaram: [] };
}
