/**
 * Configuração do planejador de caixa (`ConfigSistema` chave `financeiro.liquidez`), spec §12.
 * Puro e sem Zod (a tela importa este arquivo): o esquema e a normalização ficam em `liquidez-schema.ts`; leitura em
 * `queries.ts`, gravação em `actions.ts`.
 */
export const CHAVE_CONFIG_LIQUIDEZ = "financeiro.liquidez";

export const HORIZONTES_DIAS = [30, 60, 90, 180] as const;
export type HorizontePadrao = (typeof HORIZONTES_DIAS)[number];

export type ConfigLiquidez = {
  /** Piso do saldo projetado, em centavos. 0 = sem alerta até alguém configurar. */
  reservaMinima: number;
  horizontePadraoDias: HorizontePadrao;
  /** Receita pendente vencida há mais que isto conta como incerta na projeção. */
  diasParaIncerta: number;
  /**
   * `YYYY-MM-DD`: só recebimentos de hoje para trás até esta data entram em "Recebimentos a
   * distribuir" (F5). Nulo = nada é oferecido até alguém escolher, para a fila não abrir com todo o histórico.
   */
  distribuirDesde: string | null;
};

export const CONFIG_LIQUIDEZ_PADRAO: ConfigLiquidez = { reservaMinima: 0, horizontePadraoDias: 30, diasParaIncerta: 30, distribuirDesde: null };

