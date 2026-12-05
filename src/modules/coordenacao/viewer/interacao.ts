/**
 * Interação do visualizador 3D (Compatibilização e portal), PURO: histórico de visibilidade (desfazer isolar/ocultar),
 * seleção por área (retângulo na tela), duplo clique, atalhos de teclado e o menu do botão direito (descritor ADR-0002).
 * O engine e a tela aplicam; aqui não há three, React nem DOM.
 */
import type { AcaoItem } from "@/components/ui/acoes";

// ── Histórico de visibilidade ────────────────────────────────

/** Elementos escondidos de cada modelo (modeloId → localIds) num instante. */
export type FotoVisibilidade = ReadonlyMap<string, readonly number[]>;

/** Quantos passos o "Desfazer visibilidade" guarda. */
export const PASSOS_DE_VISIBILIDADE = 20;

/** Empilha a foto de antes de uma mudança; a mais velha sai quando passa do limite. */
export function empilharVisibilidade(
  pilha: readonly FotoVisibilidade[],
  foto: FotoVisibilidade,
  limite = PASSOS_DE_VISIBILIDADE,
): FotoVisibilidade[] {
  const nova = [...pilha, foto];
  return nova.length > limite ? nova.slice(nova.length - limite) : nova;
}

// ── Seleção por área ─────────────────────────────────────────

export type Retangulo = { x0: number; y0: number; x1: number; y1: number };

/** Retângulo normalizado (x0 ≤ x1, y0 ≤ y1) a partir de dois cantos quaisquer. */
export function retanguloDe(a: { x: number; y: number }, b: { x: number; y: number }): Retangulo {
  return { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) };
}

/** Arraste curto (menos de 5 px) é clique, não área. */
export function ehArrasteDeArea(r: Retangulo): boolean {
  return r.x1 - r.x0 >= 5 && r.y1 - r.y0 >= 5;
}

/**
 * Quais elementos entram na área: o centro da caixa de cada um, já projetado na tela (px, `null` = atrás da câmera ou
 * caixa vazia), cai dentro do retângulo. Devolve os índices.
 */
export function dentroDaArea(centros: readonly ({ x: number; y: number } | null)[], r: Retangulo): number[] {
  const saida: number[] = [];
  centros.forEach((c, i) => {
    if (c && c.x >= r.x0 && c.x <= r.x1 && c.y >= r.y0 && c.y <= r.y1) saida.push(i);
  });
  return saida;
}

// ── Duplo clique ─────────────────────────────────────────────

/** Dois cliques em até 350 ms e 6 px um do outro. */
export function ehDuploClique(
  anterior: { t: number; x: number; y: number } | null,
  atual: { t: number; x: number; y: number },
): boolean {
  return !!anterior && atual.t - anterior.t <= 350 && Math.hypot(atual.x - anterior.x, atual.y - anterior.y) <= 6;
}

// ── Atalhos e menu ───────────────────────────────────────────

export type AcaoDoViewer =
  | "isolar"
  | "ocultar"
  | "mostrar-tudo"
  | "enquadrar-selecao"
  | "propriedades"
  | "novo-apontamento"
  | "limpar-selecao"
  | "desfazer-visibilidade"
  | "atalhos";

/** Chave no localStorage: atalhos de uma tecla ligados (padrão) ou não (WCAG 2.1.4 — quem dita por voz desliga). */
export const CHAVE_ATALHOS_DE_UMA_TECLA = "senahub:viewer3d:atalhos-uma-tecla";

/** Atalhos do visualizador (Compatibilização), como aparecem no painel "?". */
export const ATALHOS_DO_VIEWER: readonly { teclas: string; acao: string }[] = [
  { teclas: "I", acao: "Isolar a seleção" },
  { teclas: "H", acao: "Ocultar a seleção" },
  { teclas: "Shift + H", acao: "Mostrar tudo" },
  { teclas: "F", acao: "Enquadrar a seleção (sem seleção, o modelo)" },
  { teclas: "Ctrl + Z", acao: "Desfazer a última mudança de visibilidade" },
  { teclas: "Esc", acao: "Limpar a seleção (no modo andar, sai dele)" },
  { teclas: "1 a 7", acao: "Vistas: superior, frontal, laterais, posterior, inferior e isométrica" },
  { teclas: "?", acao: "Esta lista" },
];

/** O que o mouse faz, para o mesmo painel. */
export const GESTOS_DO_VIEWER: readonly { gesto: string; acao: string }[] = [
  { gesto: "Arrastar", acao: "Girar em volta do ponto sob o cursor" },
  { gesto: "Botão direito arrastado (ou dois dedos)", acao: "Mover a vista" },
  { gesto: "Roda do mouse (ou pinça)", acao: "Aproximar no ponto do cursor" },
  { gesto: "Clique", acao: "Selecionar um elemento (Shift soma à seleção)" },
  { gesto: "Shift + arrastar", acao: "Selecionar os elementos dentro do retângulo" },
  { gesto: "Duplo clique", acao: "Enquadrar o elemento" },
  { gesto: "Botão direito (sem arrastar)", acao: "Menu do que está selecionado" },
];

/**
 * A tecla do visualizador (Compatibilização). Nunca em campo de texto nem andando (lá as teclas são do andar), nunca com
 * Ctrl/Alt/Meta (menos Ctrl+Z, o desfazer). As vistas 1–7 continuam com o Viewer3D.
 */
export function atalhoDoViewer(e: {
  key: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  alvoEditavel: boolean;
  andando: boolean;
  /** Atalhos de uma tecla desligados pela pessoa: só os com Ctrl (desfazer) continuam. */
  umaTeclaDesligada?: boolean;
}): AcaoDoViewer | null {
  if (e.alvoEditavel || e.andando || e.altKey) return null;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && k === "z") return "desfazer-visibilidade";
  if (e.ctrlKey || e.metaKey || e.umaTeclaDesligada) return null;
  if (k === "i" && !e.shiftKey) return "isolar";
  if (k === "h") return e.shiftKey ? "mostrar-tudo" : "ocultar";
  if (k === "f" && !e.shiftKey) return "enquadrar-selecao";
  if (e.key === "Escape") return "limpar-selecao";
  if (e.key === "?") return "atalhos";
  return null;
}

/**
 * Menu do botão direito sobre o visualizador (ADR-0002): só com algo selecionado. Ações que dependem de permissão saem
 * da lista (omitidas); as que dependem do estado ficam desabilitadas com o motivo.
 */
export function itensDoMenuDoViewer(estado: {
  temSelecao: boolean;
  podeApontar: boolean;
  podeDesfazerVisibilidade: boolean;
}): AcaoItem[] {
  if (!estado.temSelecao) return [];
  const itens: AcaoItem[] = [
    { tipo: "acao", id: "isolar", rotulo: "Isolar", atalho: "I" },
    { tipo: "acao", id: "ocultar", rotulo: "Ocultar", atalho: "H" },
    { tipo: "acao", id: "enquadrar-selecao", rotulo: "Enquadrar", atalho: "F" },
    { tipo: "acao", id: "propriedades", rotulo: "Propriedades" },
  ];
  if (estado.podeApontar) itens.push({ tipo: "acao", id: "novo-apontamento", rotulo: "Novo apontamento" });
  itens.push(
    { tipo: "separador", id: "sep-visibilidade" },
    { tipo: "acao", id: "mostrar-tudo", rotulo: "Mostrar tudo", atalho: "Shift+H" },
    {
      tipo: "acao",
      id: "desfazer-visibilidade",
      rotulo: "Desfazer visibilidade",
      atalho: "Ctrl+Z",
      desabilitado: estado.podeDesfazerVisibilidade ? undefined : "Nada para desfazer.",
    },
    { tipo: "acao", id: "limpar-selecao", rotulo: "Limpar seleção", atalho: "Esc" },
  );
  return itens;
}
