/**
 * Que IFCs do projeto o estudo de vento pode ler, a pré-seleção pela disciplina e o arredondamento do que volta da
 * leitura — **puro**. A lista vem de `modelosCoordenacao` (a versão vigente de cada série, fora da lixeira e sem as
 * substituídas); os IFCs recebidos do cliente (`d:<versão>`) ficam de fora porque não são `Upload` e a leitura só
 * abre arquivo de disciplina. Modelo tirado da Compatibilização (`oculto`) pode ser lido.
 */

import type { GeometriaIfc } from "./geometria-ifc";

/** O que a tela precisa de cada modelo (sem caminho de arquivo). */
export type ModeloIfcOpcao = {
  uploadId: string;
  nomeArquivo: string;
  disciplinaId: string;
  disciplinaNome: string;
  versao: number;
  enviadoEm: string;
  oculto: boolean;
};

/** Forma mínima de `ModeloCoordenacao` (coordenacao/queries.ts) lida aqui. */
type ModeloDaCoordenacao = {
  tipo: "upload" | "documento";
  uploadId: string;
  nomeArquivo: string;
  disciplinaId: string;
  disciplinaNome: string;
  versao: number;
  enviadoEm: Date;
  oculto: boolean;
};

export const MOTIVO_MODELO_FORA_DO_PROJETO =
  "Esse arquivo não é um modelo IFC vigente deste projeto. Recarregue a página e escolha o modelo na lista.";
export const MOTIVO_MESMO_MODELO = "Escolha arquivos diferentes para a estrutura e a arquitetura.";

/** Modelos que o estudo pode ler: os IFCs de disciplina do projeto, na versão vigente. */
export function opcoesDeModelo(modelos: readonly ModeloDaCoordenacao[]): ModeloIfcOpcao[] {
  return modelos
    .filter((m) => m.tipo === "upload")
    .map((m) => ({
      uploadId: m.uploadId,
      nomeArquivo: m.nomeArquivo,
      disciplinaId: m.disciplinaId,
      disciplinaNome: m.disciplinaNome,
      versao: m.versao,
      enviadoEm: m.enviadoEm.toISOString(),
      oculto: m.oculto,
    }));
}

const sem = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const ehEstrutural = (m: ModeloIfcOpcao) => /estrutur/.test(sem(m.disciplinaNome));
const ehArquitetura = (m: ModeloIfcOpcao) => /arquitet/.test(sem(m.disciplinaNome));

/** Pré-seleção pela disciplina do arquivo: o mais recente de Estrutura e o de Arquitetura (nulos quando não há). */
export function preSelecao(opcoes: readonly ModeloIfcOpcao[]): { estrutural: string | null; arquitetura: string | null } {
  const recente = (lista: ModeloIfcOpcao[]) =>
    lista.length === 0 ? null : lista.reduce((a, b) => (b.enviadoEm > a.enviadoEm ? b : a)).uploadId;
  return { estrutural: recente(opcoes.filter(ehEstrutural)), arquitetura: recente(opcoes.filter(ehArquitetura)) };
}

/**
 * Confere os ids que a tela mandou contra a lista do projeto, ANTES de abrir qualquer processo. Devolve a frase da
 * recusa ou `null`.
 */
export function motivoParaNaoLer(
  opcoes: readonly ModeloIfcOpcao[],
  estruturalUploadId: string,
  arquiteturaUploadId: string | null,
): string | null {
  const ids = new Set(opcoes.map((o) => o.uploadId));
  if (!ids.has(estruturalUploadId)) return MOTIVO_MODELO_FORA_DO_PROJETO;
  if (arquiteturaUploadId !== null && !ids.has(arquiteturaUploadId)) return MOTIVO_MODELO_FORA_DO_PROJETO;
  if (arquiteturaUploadId === estruturalUploadId) return MOTIVO_MESMO_MODELO;
  return null;
}

/**
 * Série de um upload (disciplina + nome, sem caixa) e o vigente dela na lista: é com isto que a tela sabe que "o modelo
 * mudou desde a leitura". Série que saiu do projeto → `null`.
 */
export function vigenteDaSerie(
  opcoes: readonly ModeloIfcOpcao[],
  serie: { disciplinaId: string; nomeArquivo: string } | null,
): string | null {
  if (!serie) return null;
  const nome = serie.nomeArquivo.toLowerCase();
  return opcoes.find((o) => o.disciplinaId === serie.disciplinaId && o.nomeArquivo.toLowerCase() === nome)?.uploadId ?? null;
}

/**
 * Vigentes dos modelos do documento ABERTO na tela: o upload que está na lista é o próprio vigente (leitura feita
 * agora, que a página ainda não conhecia); fora dela, vale o que o servidor achou para a série ao abrir a página.
 */
export function vigentesNaTela(
  lidos: { estruturalUploadId: string | null; arquiteturaUploadId: string | null },
  opcoes: readonly ModeloIfcOpcao[],
  doServidor: { estrutural: string | null; arquitetura: string | null },
): { estrutural: string | null; arquitetura: string | null } {
  const vigente = (id: string | null, servidor: string | null) =>
    id !== null && opcoes.some((o) => o.uploadId === id) ? id : servidor;
  return {
    estrutural: vigente(lidos.estruturalUploadId, doServidor.estrutural),
    arquitetura: vigente(lidos.arquiteturaUploadId, doServidor.arquitetura),
  };
}

const mm = (n: number) => (Number.isFinite(n) ? Math.round(n * 1000) / 1000 : n);

/**
 * Coordenadas e cotas ao milímetro: o instantâneo vai ao navegador e volta no "Salvar" (limite de 1 MB do corpo da
 * Server Action); o milímetro está muito abaixo do que o cálculo do vento enxerga.
 */
export function geometriaAoMilimetro(g: GeometriaIfc): GeometriaIfc {
  return {
    uploadId: g.uploadId,
    predios: g.predios.map((p) => ({
      ...p,
      topo: mm(p.topo),
      pavimentos: p.pavimentos.map((pv) => ({
        ...pv,
        cota: mm(pv.cota),
        zMin: mm(pv.zMin),
        zMax: mm(pv.zMax),
        contorno: pv.contorno.map(([x, y]): [number, number] => [mm(x), mm(y)]),
      })),
    })),
  };
}
