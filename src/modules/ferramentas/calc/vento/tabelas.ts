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
  "1": "Grupo 1 (S3 = 1,11) — estruturas cuja ruína total ou parcial pode afetar a segurança ou a possibilidade de socorro a pessoas após uma tempestade destrutiva (hospitais, quartéis de bombeiros e de forças de segurança, edifícios de centrais de controle); pontes rodoviárias e ferroviárias; estruturas que abrigam substâncias inflamáveis, tóxicas e/ou explosivas",
  "2": "Grupo 2 (S3 = 1,06) — estruturas cuja ruína represente substancial risco à vida humana, particularmente a pessoas em aglomerações, crianças e jovens: edificações com capacidade de aglomeração de mais de 300 pessoas em um mesmo ambiente (centros de convenções, ginásios, estádios), creches com capacidade maior que 150 pessoas, escolas com capacidade maior que 250 pessoas",
  "3": "Grupo 3 (S3 = 1,00) — edificações para residências, hotéis, comércio e indústrias; estruturas ou elementos estruturais desmontáveis com vistas a reutilização",
  "4": "Grupo 4 (S3 = 0,95) — edificações não destinadas à ocupação humana (depósitos, silos) e sem circulação de pessoas no entorno",
  "5": "Grupo 5 (S3 = 0,83) — edificações temporárias não reutilizáveis; estruturas dos Grupos 1 a 4 durante a construção (prazo máximo de 2 anos)",
};

/** Nota da Tabela 4: vale para os cinco grupos. */
export const NOTA_GRUPO_S3 = "Cada grupo inclui as vedações das suas edificações.";

/** Ct do atrito (6.1.5), pelo acabamento da superfície paralela ao vento. */
export const ROTULO_CT: Record<"0.01" | "0.02" | "0.04", string> = {
  "0.01": "0,01 — superfície lisa, sem nervuras transversais ao vento",
  "0.02": "0,02 — nervuras arredondadas (ondulações) transversais ao vento",
  "0.04": "0,04 — nervuras retangulares transversais ao vento",
};

export const ROTULO_SISTEMA: Record<SistemaEstrutural, string> = {
  concreto_sem_cortinas: "Concreto aporticado sem cortinas",
  concreto_com_cortinas: "Concreto com cortinas",
  aco_soldada: "Aço soldado",
};
