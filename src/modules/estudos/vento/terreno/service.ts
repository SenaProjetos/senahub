import "server-only";

import { randomBytes } from "node:crypto";
import { createWriteStream, promises as fs } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as ReadableStreamWeb } from "node:stream/web";
import type { PgBoss } from "pg-boss";
import { resolverCaminho } from "@/lib/storage";
import { DIRECOES, type Direcao } from "@/modules/ferramentas/calc/vento/tipos";
import {
  amostrasDaDirecao,
  caminhoDaFolha,
  FILA_BAIXAR_FOLHA_TERRENO,
  folhaDoPonto,
  folhasValidas,
  urlDaFolha,
} from "./folhas";
import { cotasNaFolha, RAIO_CELULA_DO_PREDIO } from "./leitor";
import { type AmostraPerfil, DISTANCIAS_PERFIL, montarPerfilDoTerreno } from "./perfil";

/**
 * Terreno do estudo de vento (spec §5.8): perfis das quatro direções lidos das folhas do ANADEM em disco e a baixa das
 * folhas que faltam. A coordenada do projeto nunca sai do servidor — a baixa pede só o nome da folha e traz o arquivo
 * inteiro.
 */

export type PerfisDoTerreno =
  /** `avisos`: direções com trecho sem dado (mar, no ANADEM) tratado como cota 0 m (`AVISO_MAR`). */
  | { ok: true; perfis: Record<Direcao, AmostraPerfil[]>; avisos: Partial<Record<Direcao, string>> }
  /**
   * `faltam` = folhas que ainda não estão em disco (nada é lido); `semDado` = direções sem perfil porque o próprio
   * prédio caiu sem dado (fora da cobertura ou num vazio do ANADEM) — na prática as quatro, que partem do mesmo ponto.
   */
  | { ok: false; faltam: string[]; semDado: Direcao[]; perfis: Partial<Record<Direcao, AmostraPerfil[]>> };

async function existe(caminho: string): Promise<boolean> {
  try {
    await fs.access(caminho);
    return true;
  } catch {
    return false;
  }
}

/** Folha já baixada? */
export async function folhaEmDisco(folha: string): Promise<boolean> {
  return existe(resolverCaminho(caminhoDaFolha(folha)));
}

/**
 * Perfis do terreno nas quatro direções do vento (−3000 a +1000 m, cotas lidas): cada direção olha a barlavento no
 * azimute de onde o vento vem (`azimuteDaDirecao`) e a sotavento no oposto. Pode precisar de mais de uma folha (prédio
 * perto da borda): faltando alguma, devolve `ok: false` com as folhas a baixar (`pedirFolhas`). Amostra sem dado (mar,
 * ou fora da cobertura) vira cota 0 m com aviso, desde que o prédio tenha dado (`montarPerfilDoTerreno`).
 */
export async function perfisDoTerreno(
  lat: number,
  lon: number,
  anguloEixoUGraus: number,
  norteGraus: number,
): Promise<PerfisDoTerreno> {
  const pontos = DIRECOES.map((direcao) =>
    amostrasDaDirecao(lat, lon, direcao, anguloEixoUGraus, norteGraus, DISTANCIAS_PERFIL).map(
      ([, la, lo]): [number, number] => [la, lo],
    ),
  );

  // Agrupa os pontos por folha (índice da direção e da amostra).
  const porFolha = new Map<string, { d: number; i: number; ponto: [number, number] }[]>();
  pontos.forEach((lista, d) =>
    lista.forEach((ponto, i) => {
      const folha = folhaDoPonto(ponto[0], ponto[1]);
      if (folha === null) return; // fica NaN: sem dado
      const grupo = porFolha.get(folha) ?? [];
      grupo.push({ d, i, ponto });
      porFolha.set(folha, grupo);
    }),
  );

  const faltam: string[] = [];
  for (const folha of porFolha.keys()) {
    if (!(await folhaEmDisco(folha))) faltam.push(folha);
  }
  if (faltam.length > 0) return { ok: false, faltam: faltam.sort(), semDado: [], perfis: {} };

  const cotas = DIRECOES.map(() => DISTANCIAS_PERFIL.map(() => Number.NaN));
  for (const [folha, grupo] of porFolha) {
    // O prédio (distância 0) junto ao mar: interpolação no mar → a célula com dado mais próxima, a até 2 células.
    const lidas = await cotasNaFolha(
      resolverCaminho(caminhoDaFolha(folha)),
      grupo.map((g) => g.ponto),
      grupo.map((g) => (DISTANCIAS_PERFIL[g.i] === 0 ? RAIO_CELULA_DO_PREDIO : 0)),
    );
    grupo.forEach((g, k) => {
      cotas[g.d][g.i] = lidas[k];
    });
  }

  const perfis: Partial<Record<Direcao, AmostraPerfil[]>> = {};
  const avisos: Partial<Record<Direcao, string>> = {};
  const semDado: Direcao[] = [];
  DIRECOES.forEach((direcao, d) => {
    const r = montarPerfilDoTerreno(cotas[d]);
    if (!r.ok) {
      semDado.push(direcao);
      return;
    }
    perfis[direcao] = r.perfil;
    if (r.aviso) avisos[direcao] = r.aviso;
  });
  if (semDado.length > 0) return { ok: false, faltam: [], semDado, perfis };
  return { ok: true, perfis: perfis as Record<Direcao, AmostraPerfil[]>, avisos };
}

/** pg-boss vivo pelo `globalThis` (mesma ponte de `lib/jobs.ts`); null em `npm run dev`, sem worker. */
function bossVivo(): PgBoss | null {
  return (globalThis as unknown as { __senahubBoss?: PgBoss | null }).__senahubBoss ?? null;
}

/**
 * Enfileira a baixa das folhas que ainda não estão em disco (uma tarefa por folha, `singletonKey` = folha, então dois
 * pedidos seguidos não baixam duas vezes). Sem worker (`npm run dev`) só avisa no log: a baixa fica para o script
 * `terreno:baixar` ou para o `dev:server`.
 */
export async function pedirFolhas(folhas: string[]): Promise<void> {
  const nomes = folhasValidas(folhas);
  const boss = bossVivo();
  for (const folha of nomes) {
    if (await folhaEmDisco(folha)) continue;
    if (!boss) {
      console.warn(`[terreno] sem worker do pg-boss: a folha ${folha} não foi enfileirada (use npm run terreno:baixar).`);
      continue;
    }
    await boss.send(FILA_BAIXAR_FOLHA_TERRENO, { folha }, { singletonKey: folha });
  }
}

/** Folga de disco além do tamanho da folha (bytes). */
const FOLGA_DISCO = 256 * 1024 * 1024;

export type ResultadoBaixa = { folha: string; caminho: string; situacao: "ja_existia" | "baixada"; bytes: number; ms: number };

/** Os primeiros bytes de um TIFF (II*\0, MM\0*) ou BigTIFF (II+\0, MM\0+); uma página de erro em HTML não passa. */
function cabecalhoDeTiff(b: Buffer): boolean {
  const s = b.subarray(0, 4).toString("latin1");
  return s === "II*\0" || s === "MM\0*" || s === "II+\0" || s === "MM\0+";
}

/**
 * Baixa a folha INTEIRA do servidor da ANA para `<STORAGE_BASE_PATH>/terreno/anadem/anadem_v1_<folha>.tif`. Grava num
 * `.parcial` (nome único: o script e o job podem baixar a mesma folha ao mesmo tempo) e só renomeia quando o arquivo
 * chegou inteiro e é um TIFF; qualquer falha (rede, disco cheio, resposta truncada) apaga o `.parcial`. Já existe →
 * não baixa. Nunca pede faixa de bytes: os bytes pedidos revelariam o local do projeto.
 */
export async function baixarFolha(folha: string): Promise<ResultadoBaixa> {
  const [nome] = folhasValidas([folha]);
  const destino = resolverCaminho(caminhoDaFolha(nome));
  if (await existe(destino)) {
    const { size } = await fs.stat(destino);
    return { folha: nome, caminho: destino, situacao: "ja_existia", bytes: size, ms: 0 };
  }
  await fs.mkdir(path.dirname(destino), { recursive: true });
  const parcial = `${destino}.${randomBytes(4).toString("hex")}.parcial`;
  const inicio = Date.now();
  try {
    const resposta = await fetch(urlDaFolha(nome));
    if (!resposta.ok || !resposta.body) {
      throw new Error(`O servidor da ANA respondeu ${resposta.status} para a folha ${nome}.`);
    }
    const total = Number(resposta.headers.get("content-length")) || null;
    if (total !== null) {
      const disco = await fs.statfs(path.dirname(destino));
      if (disco.bavail * disco.bsize < total + FOLGA_DISCO) {
        await resposta.body.cancel();
        throw new Error(
          `Sem espaço em disco para a folha ${nome} (${(total / 1e6).toFixed(0)} MB, livre ` +
            `${((disco.bavail * disco.bsize) / 1e6).toFixed(0)} MB).`,
        );
      }
    }
    await pipeline(Readable.fromWeb(resposta.body as ReadableStreamWeb), createWriteStream(parcial));
    const { size } = await fs.stat(parcial);
    if (total !== null && size !== total) {
      throw new Error(`A folha ${nome} chegou incompleta (${size} de ${total} bytes).`);
    }
    const arquivo = await fs.open(parcial, "r");
    const cabecalho = Buffer.alloc(4);
    try {
      await arquivo.read(cabecalho, 0, 4, 0);
    } finally {
      await arquivo.close();
    }
    if (!cabecalhoDeTiff(cabecalho)) throw new Error(`O arquivo recebido para a folha ${nome} não é um GeoTIFF.`);
    await fs.rename(parcial, destino);
    return { folha: nome, caminho: destino, situacao: "baixada", bytes: size, ms: Date.now() - inicio };
  } catch (erro) {
    await fs.rm(parcial, { force: true });
    // Outra baixa da mesma folha terminou antes (e o arquivo pode estar aberto por um leitor): vale o que já está lá.
    if (await existe(destino)) {
      const { size } = await fs.stat(destino);
      return { folha: nome, caminho: destino, situacao: "ja_existia", bytes: size, ms: Date.now() - inicio };
    }
    throw erro;
  }
}
