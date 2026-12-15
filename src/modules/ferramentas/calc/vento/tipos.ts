/** Tipos compartilhados do motor de vento (NBR 6123:2023). Puro: sem I/O. */

/** Categoria de rugosidade do terreno (Tabela 1). */
export type Categoria = "I" | "II" | "III" | "IV" | "V";

/** Classe da edificação pela maior dimensão (Tabela 1). */
export type Classe = "A" | "B" | "C";

/** Grupo do fator estatístico S3 (Tabela 4). */
export type GrupoS3 = "1" | "2" | "3" | "4" | "5";

/** Direção do vento, em graus a partir do eixo X do modelo. */
export type Direcao = 0 | 90 | 180 | 270;

export const DIRECOES: readonly Direcao[] = [0, 90, 180, 270];

/** Sistema estrutural para o período fundamental T1 (Tabela 31). */
export type SistemaEstrutural = "concreto_sem_cortinas" | "concreto_com_cortinas" | "aco_soldada";
