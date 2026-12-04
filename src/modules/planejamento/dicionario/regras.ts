/**
 * Regras do dicionário de tarefas — PURO (sem Prisma, server-only ou Next). Spec
 * `docs/superpowers/specs/2026-12-03-dicionario-tarefas-design.md`; decisões R1–R35 em
 * `2026-12-03-relatorios-por-tarefa-decisoes-equipe.md`.
 *
 * O item do dicionário é a ÚNICA morada de tipo, sistema e mãe: a linha da EAP só aponta para ele. O código é imutável
 * (R8) e `GEN` é um item fixo, criado pela migração com id conhecido.
 */
import { chaveDeNome } from "../modelos/mapeamento";
import { efetivasDaArvore, type LinhaArvore } from "../card-eap/arvore";

/** Id fixo do `GEN` — gravado pela migração `20261204120000_dicionario_tarefas`. */
export const ID_GEN = "dicionario-gen";
export const CODIGO_GEN = "GEN";
/** Separador do código (U+00B7). */
export const SEP = "·";

/**
 * Nome padrão do item como é gravado: sem espaço nas pontas e em MAIÚSCULAS (decisão do dono, 2026-12-04). Vale para a
 * carga, a tela e o pedido atendido — e, por ir para a linha da EAP, para o nome das linhas classificadas. O `GEN` não passa
 * por aqui (nasce na migração e não se edita); os sistemas também não.
 */
export function nomeDoItem(nome: string): string {
  return nome.trim().toLocaleUpperCase("pt-BR");
}

/**
 * Sigla do catálogo de tipos de atividade (`EapCatalogo` `tipo_atividade`) → abreviação usada no código (fonte §4).
 * São duas listas de propósito: o catálogo é anterior ao dicionário e o código é rótulo congelado.
 */
export const ABREVIACAO_TIPO: Readonly<Record<string, string>> = {
  PLN: "PLA",
  LEV: "LEV",
  MOD: "MOD",
  LAN: "LAN",
  DIM: "DIM",
  CAL: "CAL",
  DET: "DET",
  DOC: "DOC",
  CMP: "COM",
  ANA: "ANA",
  COR: "COR",
  REV: "REV",
  VAL: "VAL",
  APR: "APR",
  EMT: "EMI",
  RCL: "RCL",
  RIN: "RIN",
};

export const MOTIVO_GEN_FIXO = 'GEN é o item fixo de "Fora do dicionário" e não muda.';
export const MOTIVO_MAE_TEM_MAE = "A tarefa-mãe escolhida já é variante de outra. O dicionário tem só dois níveis.";
export const MOTIVO_ITEM_COM_VARIANTES = "Esta tarefa já é mãe de variantes e não pode virar variante.";
export const MOTIVO_MAE_OUTRA_DISCIPLINA = "A tarefa-mãe é de outra disciplina.";
export const MOTIVO_MAE_ELA_MESMA = "Uma tarefa não pode ser mãe de si mesma.";
export const MOTIVO_NOME_REPETIDO = "Já existe uma tarefa ativa com este nome nesta disciplina.";
export const MOTIVO_NOME_DO_DICIONARIO = "Nome padrão do dicionário. Para mudar, troque a tarefa ou use GEN.";
/** Classificação assistida (R18): concluídos, arquivados e cancelados ficam de fora. */
export const MOTIVO_PROJETO_FORA = "Só projetos em andamento são classificados.";
export const MOTIVO_LINHA_SEM_CODIGO = "Só atividades e marcos recebem tarefa do dicionário.";
export const MOTIVO_CODIGO_INVALIDO =
  "Código fora do formato: três letras da disciplina, do tipo e até quatro do sistema, separadas por · (ex.: EST·MOD·SUP).";

export type ItemRegra = {
  id: string;
  codigo: string;
  nome: string;
  disciplinaCatalogoId: string | null;
  maeId: string | null;
  ativo: boolean;
};

const limpa = (s: string | null) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Sugestão de código (R34). Colisão com um código existente ganha `-02`, `-03`… */
export function sugerirCodigo(
  p: { siglaDisciplina: string | null; siglaTipo: string; siglaSistema: string | null },
  existentes: ReadonlySet<string>,
): string {
  const tipo = ABREVIACAO_TIPO[p.siglaTipo] ?? limpa(p.siglaTipo).slice(0, 3);
  const base = [limpa(p.siglaDisciplina) || "GER", tipo, limpa(p.siglaSistema) || "GER"].join(SEP);
  if (!existentes.has(base)) return base;
  for (let n = 2; n < 100; n++) {
    const c = `${base}-${String(n).padStart(2, "0")}`;
    if (!existentes.has(c)) return c;
  }
  return `${base}-99`;
}

const FORMATO = /^(GEN|[A-Z]{3}·[A-Z]{3}·[A-Z0-9]{2,4}(-\d{2})?)$/;

export function validarCodigo(codigo: string): string | null {
  return FORMATO.test(codigo) ? null : MOTIVO_CODIGO_INVALIDO;
}

export function motivoParaAlterarGen(codigo: string): string | null {
  return codigo === CODIGO_GEN ? MOTIVO_GEN_FIXO : null;
}

/** A mãe escolhida para um item (novo: `id` nulo) respeita os dois níveis e a disciplina? */
export function motivoParaMae(
  item: { id: string | null; disciplinaCatalogoId: string | null; temVariantes: boolean },
  mae: ItemRegra | null,
): string | null {
  if (!mae) return null;
  if (mae.codigo === CODIGO_GEN || mae.id === ID_GEN) return MOTIVO_GEN_FIXO;
  if (item.id && mae.id === item.id) return MOTIVO_MAE_ELA_MESMA;
  if (mae.maeId) return MOTIVO_MAE_TEM_MAE;
  if (item.temVariantes) return MOTIVO_ITEM_COM_VARIANTES;
  if ((mae.disciplinaCatalogoId ?? null) !== (item.disciplinaCatalogoId ?? null)) return MOTIVO_MAE_OUTRA_DISCIPLINA;
  return null;
}

/** Dois itens ATIVOS com o mesmo nome (sem acento e caixa) na mesma disciplina viram duas tarefas iguais na lista. */
export function motivoNomeRepetido(
  nome: string,
  disciplinaCatalogoId: string | null,
  itens: readonly ItemRegra[],
  ignorarId?: string,
): string | null {
  const chave = chaveDeNome(nome);
  const repetido = itens.some(
    (i) => i.ativo && i.id !== ignorarId && (i.disciplinaCatalogoId ?? null) === (disciplinaCatalogoId ?? null) && chaveDeNome(i.nome) === chave,
  );
  return repetido ? MOTIVO_NOME_REPETIDO : null;
}

/** Só atividade e marco que NÃO são agrupamento carregam código (agrupamento não tem horas próprias nem card). */
export function linhaCarregaCodigo(l: { tipoEap: string; ehResumo: boolean }): boolean {
  return !l.ehResumo && (l.tipoEap === "atv" || l.tipoEap === "mrc");
}

/** O que uma linha NOVA grava (R6): atividade e marco nascem `GEN`; agrupamento, nada. */
export function valorInicialDaLinha(tipoEap: string): string | null {
  return tipoEap === "atv" || tipoEap === "mrc" ? ID_GEN : null;
}

/**
 * A lista da linha: itens ativos da disciplina efetiva + itens sem disciplina (`GER·…`, `GEN`); sem disciplina conhecida
 * (ou "todas") mostra tudo. `GEN` primeiro; variantes debaixo da mãe; a ordem de entrada é mantida no resto.
 */
export function opcoesParaLinha<T extends ItemRegra>(
  itens: readonly T[],
  f: { disciplinaCatalogoId: string | null; todas: boolean },
): { mae: T; variantes: T[] }[] {
  const ativos = itens.filter((i) => i.ativo);
  const entra = (i: T) => f.todas || !f.disciplinaCatalogoId || !i.disciplinaCatalogoId || i.disciplinaCatalogoId === f.disciplinaCatalogoId;
  const visiveis = ativos.filter(entra);
  const ids = new Set(visiveis.map((i) => i.id));
  const grupos: { mae: T; variantes: T[] }[] = [];
  const porMae = new Map<string, T[]>();
  for (const i of visiveis) {
    if (i.maeId && ids.has(i.maeId)) {
      const v = porMae.get(i.maeId) ?? [];
      v.push(i);
      porMae.set(i.maeId, v);
    }
  }
  for (const i of visiveis) {
    if (i.maeId && ids.has(i.maeId)) continue;
    grupos.push({ mae: i, variantes: porMae.get(i.id) ?? [] });
  }
  return grupos.sort((a, b) => Number(b.mae.id === ID_GEN) - Number(a.mae.id === ID_GEN));
}

/** Achado do verificador: a disciplina efetiva da linha e a do item são conhecidas e diferentes. */
export function divergeDoDicionario(efetivaCatalogoId: string | null, itemCatalogoId: string | null): boolean {
  return !!efetivaCatalogoId && !!itemCatalogoId && efetivaCatalogoId !== itemCatalogoId;
}

/** R7/R9: linha de atividade com item do dicionário (não `GEN`) tem o nome do item. */
export function motivoParaRenomearLinha(l: { codigoItem: string | null; tipoEap: string; ehResumo: boolean }): string | null {
  if (!l.codigoItem || l.codigoItem === CODIGO_GEN) return null;
  return linhaCarregaCodigo(l) ? MOTIVO_NOME_DO_DICIONARIO : null;
}

/**
 * Disciplina efetiva de CATÁLOGO de cada linha: a disciplina própria ou herdada do agrupamento (`efetivasDaArvore`), traduzida
 * para a do catálogo. Disciplina legada sem catálogo (ou nenhuma) = nulo — a lista abre com todas e o verificador não acusa.
 */
export function catalogoEfetivoDasLinhas(
  linhas: readonly LinhaArvore[],
  catalogoDaDisciplina: ReadonlyMap<string, string | null>,
): Map<string, string | null> {
  const efetivas = efetivasDaArvore(linhas);
  const r = new Map<string, string | null>();
  for (const l of linhas) {
    const d = efetivas.get(l.id)?.disciplinaId ?? null;
    r.set(l.id, d ? (catalogoDaDisciplina.get(d) ?? null) : null);
  }
  return r;
}
