/**
 * O que o relatório de conflitos recebe: cada conflito já com os rótulos da tela, as imagens (data URL JPEG) e o link
 * prontos. Os módulos desta pasta são puros: quem tira as fotos e monta o link é o painel (precisa do 3D e da janela).
 */
import type { AjustesRelatorio } from "@/modules/coordenacao/conflitos/relatorio/ajustes";
import type { Situacao } from "@/modules/coordenacao/conflitos/situacao";

export type PlantaDoConflito = {
  /** Planta do pavimento inteiro com a marca no ponto (data URL). */
  imagem: string;
  /** Planta de ~8 m em volta do ponto, para o quadro de zoom (data URL). */
  zoom: string | null;
  /** O pavimento da planta (o do elemento A). */
  pavimento: string | null;
};

export type ConflitoDoRelatorio = {
  id: string;
  numero: number;
  guidA: string;
  guidB: string;
  nomeA: string | null;
  nomeB: string | null;
  classeA: string | null;
  classeB: string | null;
  /** "Disciplina · arquivo.ifc" de cada lado. */
  arquivoA: string;
  arquivoB: string;
  /** Metros. */
  profundidade: number;
  soPelaCaixa: boolean;
  situacao: Situacao;
  /** Nome da disciplina responsável; null = sem responsável. */
  responsavel: string | null;
  /** Grupo do teste (seção do relatório); null = o teste não tem grupos. */
  secao: string | null;
  comentario: string | null;
  /** Pavimento(s) dos dois lados ("Térreo" ou "Térreo / 1º Pav."). */
  pavimento: string | null;
  /** Abre o conflito no 3D do SenaHub. */
  link: string | null;
  /** Foto do conflito (data URL JPEG); null no Excel e no BCF sem fotos. */
  foto: string | null;
  planta: PlantaDoConflito | null;
  /** ISO — quando a execução achou o conflito pela 1ª vez. */
  encontradoEm: string;
};

export type OpcoesDoRelatorio = {
  /** Capa com resumo e índice. */
  capa: boolean;
  /** Fichas agrupadas pelo elemento que se repete. */
  agrupar: boolean;
  /** Campos em branco para a reunião (ação, responsável, prazo, resolvido em). */
  reuniao: boolean;
  /** Link e QR em cada ficha. */
  link: boolean;
};

export const OPCOES_PADRAO: OpcoesDoRelatorio = { capa: true, agrupar: true, reuniao: true, link: true };

export type MetaRelatorio = {
  projetoCodigo: string;
  projetoNome: string;
  /** Já formatado ("06/12/2026 às 10:44"). */
  geradoEm: string;
  autor: string | null;
  teste: string;
  /** Resumo legível da Seleção A e da B. */
  selecaoA: string;
  selecaoB: string;
  /** "tolerância 1 mm, conferido pela malha". */
  regra: string;
  /** "06/12/2026 às 10:31 · 4.890 conflitos no teste"; null = nunca rodou. */
  ultimaExecucao: string | null;
  /** "Novos, Ativos e Revisados". */
  situacoes: string;
  soMarcados: boolean;
  /** Um arquivo por responsável: de quem é este. */
  responsavel: string | null;
  ajustes: AjustesRelatorio;
  /** Logo da faixa (data URL) e o texto alternativo; null = o nome escrito. */
  logo: { dataUrl: string; alt: string } | null;
  opcoes: OpcoesDoRelatorio;
};
