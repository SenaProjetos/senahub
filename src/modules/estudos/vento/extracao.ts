import "server-only";

import { spawn } from "node:child_process";
import path from "node:path";

import { ActionError } from "@/lib/action-error";
import { prisma } from "@/lib/prisma";

import { MOTIVO_LEITURA_IFC, type GeometriaIfc, type PredioIfc } from "./geometria-ifc";

/**
 * Orquestrador da leitura de pavimentos e contornos de um IFC para o estudo de vento. O web-ifc (WASM) é pesado e
 * CPU-bound: roda em child process (`scripts/extrair-geometria-vento.ts`), no mesmo padrão de spawn injetável de
 * `coordenacao/georreferenciamento.ts`. Só lê: nada é gravado.
 */
export type SaidaExtracao = { code: number | null; stdout: string; stderr: string };
/** Roda o script com `args`; quando `sinal` aborta (tempo esgotado), o processo deve ser encerrado. */
export type SpawnExtracao = (args: string[], sinal: AbortSignal) => Promise<SaidaExtracao>;

export const TEMPO_LIMITE_MS = 10 * 60 * 1000;
export { MOTIVO_LEITURA_IFC };

const spawnExtracaoReal: SpawnExtracao = (args, sinal) =>
  new Promise<SaidaExtracao>((resolve, reject) => {
    const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
    const proc = spawn(
      process.execPath,
      [tsxCli, "--tsconfig", "tsconfig.server.json", "scripts/extrair-geometria-vento.ts", ...args],
      { cwd: process.cwd(), windowsHide: true },
    );
    let stdout = "";
    let stderr = "";
    const encerrar = () => proc.kill();
    sinal.addEventListener("abort", encerrar, { once: true });
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", (err) => {
      sinal.removeEventListener("abort", encerrar);
      reject(err);
    });
    proc.on("close", (code) => {
      sinal.removeEventListener("abort", encerrar);
      resolve({ code, stdout, stderr });
    });
  });

/** Última linha JSON do stdout com o campo `ok` (mesmo parser tolerante de `georreferenciamento.ts`). */
function ultimaLinhaJson(stdout: string): Record<string, unknown> | null {
  const linhas = stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (let i = linhas.length - 1; i >= 0; i--) {
    try {
      const j = JSON.parse(linhas[i]) as Record<string, unknown>;
      if (typeof j.ok === "boolean") return j;
    } catch {
      /* não-JSON — pula */
    }
  }
  return null;
}

const ESGOTADO = Symbol("esgotado");

/** Lê prédios, pavimentos (cota, contorno, zMin/zMax) e topo do IFC de um upload. Erros saem como `ActionError`. */
export async function extrairGeometria(
  uploadId: string,
  spawnFn: SpawnExtracao = spawnExtracaoReal,
): Promise<GeometriaIfc> {
  const upload = await prisma.upload.findUnique({
    where: { id: uploadId },
    select: { caminho: true, nomeArquivo: true },
  });
  if (!upload) throw new ActionError("Arquivo não encontrado.");
  if (!/\.ifc$/i.test(upload.nomeArquivo)) throw new ActionError("O arquivo não é um modelo IFC.");

  const controle = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<typeof ESGOTADO>((resolve) => {
    timer = setTimeout(() => resolve(ESGOTADO), TEMPO_LIMITE_MS);
  });

  let saida: SaidaExtracao | typeof ESGOTADO;
  try {
    saida = await Promise.race([spawnFn([upload.caminho], controle.signal), limite]);
  } catch (err) {
    console.error(`[estudos/vento] leitura do IFC ${uploadId} não iniciou:`, err);
    throw new ActionError(MOTIVO_LEITURA_IFC);
  } finally {
    clearTimeout(timer);
  }
  if (saida === ESGOTADO) {
    controle.abort();
    console.error(`[estudos/vento] leitura do IFC ${uploadId} passou de ${TEMPO_LIMITE_MS / 60000} min e foi abortada.`);
    throw new ActionError(MOTIVO_LEITURA_IFC);
  }

  const j = ultimaLinhaJson(saida.stdout);
  const predios = (j?.geometria as { predios?: unknown } | undefined)?.predios;
  if (saida.code === 0 && j?.ok === true && Array.isArray(predios)) {
    return { uploadId, predios: predios as PredioIfc[] };
  }
  console.error(
    `[estudos/vento] leitura do IFC ${uploadId} falhou (código ${saida.code}):`,
    typeof j?.detalhe === "string" ? j.detalhe : "",
    saida.stderr.slice(0, 2000),
  );
  if (j?.ok === false && typeof j.erro === "string" && j.erro.trim()) throw new ActionError(j.erro);
  throw new ActionError(MOTIVO_LEITURA_IFC);
}
