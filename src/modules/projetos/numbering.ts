import type { Prisma } from "@/generated/prisma/client";

/** Primeiro ano com sequencial de 3 dígitos (27001). Até 2026 são 4 (260142), e código já dado não muda. */
const ANO_SEQUENCIAL_CURTO = 2027;

/**
 * Gera o próximo código sequencial do ano dentro de uma transação: ano com 2 dígitos + sequencial
 * com zeros à esquerda (AAXXX a partir de 2027, AAXXXX até 2026). Passou de 999, o número cresce
 * (271000) sem repetir código.
 * A tabela ProjetoSequencia garante atomicidade (sem corrida).
 */
export async function proximoCodigoProjeto(
  tx: Prisma.TransactionClient,
  ano = new Date().getFullYear(),
): Promise<{ ano: number; sequencial: number; codigo: string }> {
  const seq = await tx.projetoSequencia.upsert({
    where: { ano },
    create: { ano, ultimo: 1 },
    update: { ultimo: { increment: 1 } },
  });
  const sequencial = seq.ultimo;
  const largura = ano >= ANO_SEQUENCIAL_CURTO ? 3 : 4;
  const codigo = `${String(ano % 100).padStart(2, "0")}${String(sequencial).padStart(largura, "0")}`;
  return { ano, sequencial, codigo };
}

/** Item 25 (beta): exibe o código cru (260142), sem o hífen do formato antigo. */
export function formatarCodigo(codigo: string): string {
  return codigo;
}
