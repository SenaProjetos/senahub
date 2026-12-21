/**
 * Regras puras do pedido de ajuste do PRÓPRIO ponto (spec
 * `docs/superpowers/specs/2026-12-21-ponto-ajuste-validacao-rh-design.md`). Client-safe: sem Prisma,
 * server-only nem zod — a tela usa as mesmas frases que o servidor devolve.
 */
import { bloqueioDeDecisao } from "@/modules/rh/quem-decide";

/** Uma batida do dia como fica gravada na foto do pedido. */
export type FotoBatida = { tipo: string; horario: string; projetoId: string | null; tipoAlocacao: string | null };

export const PRAZO_APROVACAO_AUTOMATICA_DIAS = 7;
const DIA_MS = 24 * 60 * 60 * 1000;

export const MOTIVO_PEDIDO_JA_DECIDIDO = "Este pedido já foi decidido.";
export const MOTIVO_PEDIDO_PROPRIO = "Ninguém valida o próprio ajuste de ponto.";
export const MOTIVO_PEDIDO_DE_RH = "Ajuste de ponto de quem é do RH: só um administrador valida.";
export const MOTIVO_JORNADA_ABERTA = "Encerre a jornada de hoje antes de pedir o ajuste deste dia.";
export const MOTIVO_DIA_MUDOU = "O dia mudou depois do pedido; o colaborador precisa pedir de novo.";

/** Foto das batidas do dia, ordenada pelo horário (a ordem do banco não importa). */
export function fotoDasBatidas(
  batidas: { tipo: string; horario: Date; projetoId: string | null; tipoAlocacao: string | null }[],
): FotoBatida[] {
  return [...batidas]
    .sort((x, y) => x.horario.getTime() - y.horario.getTime())
    .map((b) => ({ tipo: b.tipo, horario: b.horario.toISOString(), projetoId: b.projetoId, tipoAlocacao: b.tipoAlocacao }));
}

function ehFoto(x: unknown): x is FotoBatida[] {
  return (
    Array.isArray(x) &&
    x.every((b) => !!b && typeof b === "object" && typeof b.tipo === "string" && typeof b.horario === "string")
  );
}

const chave = (b: FotoBatida) => `${b.tipo}|${b.horario}|${b.projetoId ?? ""}|${b.tipoAlocacao ?? ""}`;
const ordenadas = (l: FotoBatida[]) => [...l].sort((x, y) => x.horario.localeCompare(y.horario)).map(chave);

/**
 * O dia mudou desde a foto? Compara as batidas ordenadas (tipo, horário, projeto, alocação). Uma
 * foto ilegível conta como mudança: na dúvida o pedido não é aplicado, para nunca apagar uma
 * correção feita depois dele.
 */
export function diaMudou(foto: unknown, atuais: FotoBatida[]): boolean {
  if (!ehFoto(foto)) return true;
  const a = ordenadas(foto);
  const b = ordenadas(atuais);
  return a.length !== b.length || a.some((k, i) => k !== b[i]);
}

/** Pedido aguardando há MAIS de 7 dias corridos: o job aprova sozinho. */
export function pedidoVencido(criadoEm: Date, agora: Date): boolean {
  return agora.getTime() - criadoEm.getTime() > PRAZO_APROVACAO_AUTOMATICA_DIAS * DIA_MS;
}

/** Dias que faltam para a aprovação automática (arredonda para cima, nunca negativo). */
export function diasParaAprovarSozinho(criadoEm: Date, agora: Date): number {
  const restante = criadoEm.getTime() + PRAZO_APROVACAO_AUTOMATICA_DIAS * DIA_MS - agora.getTime();
  return Math.max(0, Math.ceil(restante / DIA_MS));
}

/**
 * Por que `quem` NÃO pode aprovar/recusar o pedido (`null` = pode). Mesma regra de ausência e
 * férias (`quem-decide.ts`): ninguém decide o próprio, o de quem é do RH só um administrador, e o
 * superusuário decide qualquer um.
 */
export function motivoParaNaoDecidirPedido(
  pedido: { status: string; userId: string; donoEhRh: boolean },
  quem: { id: string; superUsuario: boolean },
): string | null {
  if (pedido.status !== "aguardando") return MOTIVO_PEDIDO_JA_DECIDIDO;
  const bloqueio = bloqueioDeDecisao({ id: pedido.userId, ehRh: pedido.donoEhRh }, quem);
  if (bloqueio === "propria") return MOTIVO_PEDIDO_PROPRIO;
  if (bloqueio === "de_rh") return MOTIVO_PEDIDO_DE_RH;
  return null;
}

/**
 * A jornada do dia ainda está aberta (última batida não é a saída)? Pedido de ajuste para o dia em
 * curso só vale com a jornada encerrada: senão a próxima batida mudaria o dia e o pedido viraria
 * "desatualizado" sem que ninguém pudesse aprová-lo.
 */
export function jornadaAberta(tiposEmOrdem: string[]): boolean {
  return tiposEmOrdem.length > 0 && tiposEmOrdem[tiposEmOrdem.length - 1] !== "saida";
}
