import "server-only";
import { readdir, stat, unlink } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { resolverCaminho } from "@/lib/storage";
import { caminhoDeAnexoValido, PASTA_ANEXO_LANCAMENTO, PASTA_COMPROVANTE_PRODUCAO } from "./anexo-caminho";

/** Só apaga o que foi enviado há mais disso: o upload sobe ANTES de a action ligar o arquivo ao lançamento. */
const IDADE_MINIMA_MS = 24 * 60 * 60 * 1000;

/**
 * Diário: apaga os arquivos que a rota de anexo gravou e nenhum `LancamentoAnexo` usa — o upload deu certo, mas a
 * action de ligar falhou (ou a conexão caiu entre os dois). Só olha os nomes que a própria rota gera
 * (`caminhoDeAnexoValido`): arquivo antigo de outro formato nunca é tocado. Devolve quantos apagou.
 */
export async function limparAnexosOrfaos(agora = Date.now()): Promise<number> {
  let removidos = 0;
  for (const pasta of [PASTA_ANEXO_LANCAMENTO, PASTA_COMPROVANTE_PRODUCAO]) {
    let nomes: string[];
    try {
      nomes = (await readdir(resolverCaminho(pasta), { withFileTypes: true })).filter((e) => e.isFile()).map((e) => e.name);
    } catch {
      continue; // pasta ainda não existe
    }
    const candidatos = nomes.map((n) => `${pasta}/${n}`).filter((c) => caminhoDeAnexoValido(c, pasta));
    if (!candidatos.length) continue;
    const usados = new Set(
      (await prisma.lancamentoAnexo.findMany({ where: { caminho: { in: candidatos } }, select: { caminho: true } })).map((a) => a.caminho),
    );
    for (const c of candidatos) {
      if (usados.has(c)) continue;
      const abs = resolverCaminho(c);
      try {
        const info = await stat(abs);
        if (agora - info.mtimeMs < IDADE_MINIMA_MS) continue;
        // Confere de novo logo antes de apagar: uma ligação pode ter chegado durante a varredura.
        if (await prisma.lancamentoAnexo.findFirst({ where: { caminho: c }, select: { id: true } })) continue;
        await unlink(abs);
        removidos++;
      } catch {
        /* já removido ou inacessível */
      }
    }
  }
  return removidos;
}
