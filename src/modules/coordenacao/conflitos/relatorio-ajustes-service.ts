import "server-only";

import { prisma } from "@/lib/prisma";
import {
  CHAVE_AJUSTES_RELATORIO,
  type AjustesRelatorio,
} from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import {
  lerAjustes,
} from "@/modules/coordenacao/conflitos/relatorio/ajustes-schema";

/** Ajustes do relatório de conflitos (`ConfigSistema`); sem config ou ilegível = o padrão. */
export async function ajustesDoRelatorio(): Promise<AjustesRelatorio> {
  const c = await prisma.configSistema.findUnique({ where: { chave: CHAVE_AJUSTES_RELATORIO }, select: { valor: true } });
  return lerAjustes(c?.valor);
}

export async function gravarAjustesDoRelatorio(a: AjustesRelatorio): Promise<void> {
  const valor = { leveAteCm: a.leveAteCm, mediaAteCm: a.mediaAteCm, logo: a.logo };
  await prisma.configSistema.upsert({
    where: { chave: CHAVE_AJUSTES_RELATORIO },
    create: { chave: CHAVE_AJUSTES_RELATORIO, valor },
    update: { valor },
  });
}
