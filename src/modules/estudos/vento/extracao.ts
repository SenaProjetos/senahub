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
 *
 * Tempo esgotado mata a ÁRVORE do processo: o processo aberto é o CLI do tsx, que abre outro `node` (o leitor, com
 * o web-ifc) com `stdio: inherit`. No Windows o `kill()` é um TerminateProcess só do tsx e o leitor ficaria órfão,
 * segurando CPU e memória; por isso `taskkill /T /F` (ver `comandoParaEncerrarArvore`).
 */
export type SaidaExtracao = { code: number | null; stdout: string; stderr: string };
/** Processo aberto: o pid (para matar a árvore no tempo esgotado) e a saída quando ele terminar. */
export type ProcessoExtracao = { pid: number | undefined; saida: Promise<SaidaExtracao> };
export type SpawnExtracao = (args: string[]) => ProcessoExtracao;
/** Mata o processo `pid` e os filhos dele. Não lança. */
export type EncerrarProcesso = (pid: number) => void;
export type OpcoesExtracao = { encerrar?: EncerrarProcesso; tempoLimiteMs?: number };

export const TEMPO_LIMITE_MS = 10 * 60 * 1000;
export { MOTIVO_LEITURA_IFC };

/**
 * Comando que mata a árvore de `pid` na `plataforma`, ou null quando basta o sinal ao próprio processo (fora do
 * Windows o CLI do tsx repassa o SIGTERM ao filho).
 */
export function comandoParaEncerrarArvore(
  pid: number,
  plataforma: NodeJS.Platform,
): { comando: string; args: string[] } | null {
  if (plataforma === "win32") return { comando: "taskkill", args: ["/PID", String(pid), "/T", "/F"] };
  return null;
}

export const encerrarArvore: EncerrarProcesso = (pid) => {
  const cmd = comandoParaEncerrarArvore(pid, process.platform);
  if (cmd) {
    // Sem shell; processo já encerrado faz o taskkill sair com erro, que não interessa.
    const p = spawn(cmd.comando, cmd.args, { windowsHide: true, stdio: "ignore" });
    p.on("error", () => {});
    return;
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    /* já encerrado */
  }
};

const spawnExtracaoReal: SpawnExtracao = (args) => {
  const tsxCli = path.resolve("node_modules/tsx/dist/cli.mjs");
  const proc = spawn(
    process.execPath,
    [tsxCli, "--tsconfig", "tsconfig.server.json", "scripts/extrair-geometria-vento.ts", ...args],
    { cwd: process.cwd(), windowsHide: true },
  );
  const saida = new Promise<SaidaExtracao>((resolve, reject) => {
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => (stdout += d.toString()));
    proc.stderr.on("data", (d) => (stderr += d.toString()));
    proc.on("error", reject);
    proc.on("close", (code) => resolve({ code, stdout, stderr }));
  });
  return { pid: proc.pid, saida };
};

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
  opcoes: OpcoesExtracao = {},
): Promise<GeometriaIfc> {
  const upload = await prisma.upload.findUnique({
    where: { id: uploadId },
    select: { caminho: true, nomeArquivo: true },
  });
  if (!upload) throw new ActionError("Arquivo não encontrado.");
  if (!/\.ifc$/i.test(upload.nomeArquivo)) throw new ActionError("O arquivo não é um modelo IFC.");
  return lerGeometriaDoArquivo(upload.caminho, uploadId, spawnFn, opcoes);
}

/** Roda o leitor sobre `caminho` (relativo ao storage). Separado do banco para a verificação manual do tempo-limite. */
export async function lerGeometriaDoArquivo(
  caminho: string,
  uploadId: string,
  spawnFn: SpawnExtracao = spawnExtracaoReal,
  { encerrar = encerrarArvore, tempoLimiteMs = TEMPO_LIMITE_MS }: OpcoesExtracao = {},
): Promise<GeometriaIfc> {
  let processo: ProcessoExtracao;
  try {
    processo = spawnFn([caminho]);
  } catch (err) {
    console.error(`[estudos/vento] leitura do IFC ${uploadId} não iniciou:`, err);
    throw new ActionError(MOTIVO_LEITURA_IFC);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const limite = new Promise<typeof ESGOTADO>((resolve) => {
    timer = setTimeout(() => resolve(ESGOTADO), tempoLimiteMs);
  });

  let saida: SaidaExtracao | typeof ESGOTADO;
  try {
    saida = await Promise.race([processo.saida, limite]);
  } catch (err) {
    console.error(`[estudos/vento] leitura do IFC ${uploadId} não iniciou:`, err);
    throw new ActionError(MOTIVO_LEITURA_IFC);
  } finally {
    clearTimeout(timer);
  }
  if (saida === ESGOTADO) {
    processo.saida.catch(() => {}); // a saída do processo morto chega depois e não interessa
    if (processo.pid != null) encerrar(processo.pid);
    console.error(`[estudos/vento] leitura do IFC ${uploadId} passou de ${tempoLimiteMs / 1000} s e foi abortada.`);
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
