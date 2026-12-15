/** Tabelas da NBR 6123:2023 usadas pelos fatores de velocidade. Puro: sem I/O. */

import type { Categoria, Classe, GrupoS3, SistemaEstrutural } from "./tipos";

/** Tabela 1 — parâmetros bm e p por categoria (I–V) e classe (A/B/C). */
export const PARAMS_S2: Record<Categoria, Record<Classe, { bm: number; p: number }>> = {
  I: { A: { bm: 1.1, p: 0.06 }, B: { bm: 1.11, p: 0.065 }, C: { bm: 1.12, p: 0.07 } },
  II: { A: { bm: 1.0, p: 0.085 }, B: { bm: 1.0, p: 0.09 }, C: { bm: 1.0, p: 0.1 } },
  III: { A: { bm: 0.94, p: 0.1 }, B: { bm: 0.94, p: 0.105 }, C: { bm: 0.93, p: 0.115 } },
  IV: { A: { bm: 0.86, p: 0.12 }, B: { bm: 0.85, p: 0.125 }, C: { bm: 0.84, p: 0.135 } },
  V: { A: { bm: 0.74, p: 0.15 }, B: { bm: 0.73, p: 0.16 }, C: { bm: 0.71, p: 0.175 } },
};

/** Tabela 2 — fator de rajada Fr por classe. */
export const FR: Record<Classe, number> = { A: 1.0, B: 0.98, C: 0.95 };

/** Tabela 1 — altura gradiente zg (m) por categoria. */
export const ZG: Record<Categoria, number> = { I: 250, II: 300, III: 350, IV: 420, V: 500 };

/** Tabela 4 — fator estatístico S3 por grupo. */
export const S3_POR_GRUPO: Record<GrupoS3, number> = {
  "1": 1.11,
  "2": 1.06,
  "3": 1.0,
  "4": 0.95,
  "5": 0.83,
};

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  I: "Categoria I — superfícies lisas de grandes dimensões (mar, lagos, pântanos)",
  II: "Categoria II — terreno aberto, poucos obstáculos isolados",
  III: "Categoria III — terreno plano ou ondulado com obstáculos baixos e esparsos",
  IV: "Categoria IV — obstáculos numerosos e pouco espaçados (zona urbana, industrial, florestal)",
  V: "Categoria V — obstáculos numerosos, grandes, altos e pouco espaçados (centro de grandes cidades)",
};

export const ROTULO_GRUPO_S3: Record<GrupoS3, string> = {
  "1": "Grupo 1 — edificações essenciais: hospitais, quartéis, comunicações (S3 = 1,11)",
  "2": "Grupo 2 — edificações de ocupação elevada: escolas, teatros, centros de reunião (S3 = 1,06)",
  "3": "Grupo 3 — residências, hotéis, comércio, indústria (S3 = 1,00)",
  "4": "Grupo 4 — edificações de baixa ocupação: depósitos, silos, construções rurais (S3 = 0,95)",
  "5": "Grupo 5 — edificações temporárias e estruturas em construção (S3 = 0,83)",
};

export const ROTULO_SISTEMA: Record<SistemaEstrutural, string> = {
  concreto_sem_cortinas: "Concreto aporticado sem cortinas",
  concreto_com_cortinas: "Concreto com cortinas",
  aco_soldada: "Aço soldado",
};
