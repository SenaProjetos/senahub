import "server-only";

import { prisma } from "@/lib/prisma";
import { CHAVE_FAIXAS_AREA, FAIXAS_AREA_PADRAO, validarLimites } from "./faixas-area";

/** Limites das faixas de área (`ConfigSistema`); sem config ou config ilegível = o padrão. */
export async function lerFaixasArea(): Promise<number[]> {
  const c = await prisma.configSistema.findUnique({ where: { chave: CHAVE_FAIXAS_AREA }, select: { valor: true } });
  const v = c?.valor;
  if (Array.isArray(v) && v.every((n) => typeof n === "number") && validarLimites(v as number[]) === null) return v as number[];
  return [...FAIXAS_AREA_PADRAO];
}

export async function gravarFaixasArea(limites: number[]): Promise<void> {
  await prisma.configSistema.upsert({
    where: { chave: CHAVE_FAIXAS_AREA },
    create: { chave: CHAVE_FAIXAS_AREA, valor: limites },
    update: { valor: limites },
  });
}
