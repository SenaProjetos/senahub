import { z } from "zod";
import { CONTRATACOES_COM_ESCALA, excessoJornadaEstagio } from "./regras";

const hhmm = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido (use HH:MM)");

const descansoSchema = z.object({
  inicio: hhmm,
  fim: hhmm,
});

export const diaGradeSchema = z.object({
  diaSemana: z.number().int().min(0).max(6),
  ativo: z.boolean(),
  entrada: hhmm.nullable(),
  saida: hhmm.nullable(),
  /// Múltiplos descansos permitidos (o motor soma todos).
  descansos: z.array(descansoSchema).max(6),
  horasDia: z.number().min(0).max(24),
  /// Tolerância de atraso em minutos (CLT art. 58 §1º) — informativo (S3).
  toleranciaMin: z.number().int().min(0).max(240),
});

const semanaCompleta = (dias: { diaSemana: number }[]) =>
  new Set(dias.map((d) => d.diaSemana)).size === 7 && dias.length === 7;

export const salvarEscalaContratacaoSchema = z
  .object({
    contratacao: z.enum(CONTRATACOES_COM_ESCALA, "Contratação sem jornada controlada."),
    dias: z.array(diaGradeSchema).refine(semanaCompleta, "Grade deve ter os 7 dias da semana."),
  })
  .superRefine((v, ctx) => {
    if (v.contratacao !== "estagio") return;
    const excesso = excessoJornadaEstagio(v.dias);
    if (excesso) ctx.addIssue({ code: "custom", path: ["dias"], message: excesso });
  });

export const salvarEscalaUsuarioSchema = z.object({
  userId: z.string().min(1),
  dias: z.array(diaGradeSchema).refine(semanaCompleta, "Grade deve ter os 7 dias da semana."),
});

export const removerEscalaUsuarioSchema = z.object({
  userId: z.string().min(1),
});
