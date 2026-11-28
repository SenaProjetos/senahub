import { Prisma } from "@/generated/prisma/client";
import { CAMPOS_JSON_DO_PLANO } from "./estado";

/**
 * O valor de um campo da foto (JSON) de volta para o Prisma, na restauração de uma linha: datas em texto viram `Date` e as
 * colunas JSON nulas viram `Prisma.DbNull` (o `null` puro numa coluna JSON quebra a escrita). `trechosPrevistos` (saída
 * do motor) vem na foto das linhas recriadas.
 */
export const DATAS_DA_LINHA = ["inicioPrevisto", "fimPrevisto", "inicioReal", "fimReal", "inicioBaseline", "fimBaseline", "restricaoData", "previsaoDesbloqueio", "createdAt", "updatedAt"];
const CAMPOS_JSON_DA_LINHA = [...CAMPOS_JSON_DO_PLANO, "trechosPrevistos"];

const dataDoBanco = (v: unknown): unknown => (typeof v === "string" ? new Date(v) : v);

export function valorDaLinha(k: string, v: unknown): unknown {
  if (DATAS_DA_LINHA.includes(k)) return dataDoBanco(v);
  if (CAMPOS_JSON_DA_LINHA.includes(k)) return v ?? Prisma.DbNull;
  return v;
}
