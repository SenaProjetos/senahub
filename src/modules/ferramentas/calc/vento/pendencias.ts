/**
 * Pendências do cálculo de vento: o que impede a exportação da memória e só some mudando a
 * entrada (ou informando o Ca manual). Puro: sem I/O. As frases dizem o que fazer.
 */

import { fmtFixo } from "../../memoria";

export type Pendencia = {
  codigo:
    | "ca_fora_do_abaco"
    | "t1_acima_de_1s"
    | "altura_acima_de_80m"
    | "alta_turbulencia_invalida"
    | "nao_confirmado"
    | "cotas_nao_batem"
    | "sem_terreno"
    /** Estudo do projeto: dado que falta ou não fecha (modelos não lidos, categoria, faixas…). */
    | "entrada_incompleta"
    /** Galpão: h/b, θ ou a/b sem valor na tabela da norma (Tabelas 6 a 9); nunca se extrapola. */
    | "fora_da_tabela";
  mensagem: string;
  /**
   * Onde corrigir: `faixa:direção` (0 ou 90) nas pendências de Ca e de turbulência; no estudo do projeto, o item
   * confirmável (`v0`, `s1_90`…) ou a parte do estudo (`local`, `modelos`, `faixas`, `escolhas`, `terreno:90`).
   */
  alvo?: string;
};

export const LIMITE_T1 = 1;
export const LIMITE_ALTURA = 80;

export function pendenciaT1(t1: number): Pendencia {
  return {
    codigo: "t1_acima_de_1s",
    mensagem:
      `O período fundamental T1 = ${fmtFixo(t1, 2)} s passa de 1 s, e este cálculo estático não vale. ` +
      "Confira a altura e o sistema estrutural, ou faça a análise dinâmica fora desta calculadora.",
  };
}

export function pendenciaAltura(h: number): Pendencia {
  return {
    codigo: "altura_acima_de_80m",
    mensagem:
      `A altura de ${fmtFixo(h, 1)} m passa de 80 m, limite desta calculadora. ` +
      "Confira a cota do topo e a do terreno, ou faça o estudo específico do edifício.",
  };
}

export function pendenciaCaForaDoAbaco(
  faixa: number,
  nomeFaixa: string,
  direcao: 0 | 90,
  motivo: string,
): Pendencia {
  return {
    codigo: "ca_fora_do_abaco",
    alvo: `${faixa}:${direcao}`,
    mensagem: `Faixa "${nomeFaixa}", vento a ${direcao}°: ${motivo}`,
  };
}

const textoAltaTurbulencia = (l2SobreL1: number) =>
  `com alta turbulência, ℓ2/ℓ1 = ${fmtFixo(l2SobreL1, 2)} (até 1/3) fica fora do que a Figura 5 cobre. ` +
  "Confira se as condições de alta turbulência valem ou marque baixa turbulência.";

/** Alta turbulência com ℓ2/ℓ1 ≤ 1/3 numa faixa do edifício. */
export function pendenciaAltaTurbulencia(
  faixa: number,
  nomeFaixa: string,
  direcao: 0 | 90,
  l2SobreL1: number,
): Pendencia {
  return {
    codigo: "alta_turbulencia_invalida",
    alvo: `${faixa}:${direcao}`,
    mensagem: `Faixa "${nomeFaixa}", vento a ${direcao}°: ${textoAltaTurbulencia(l2SobreL1)}`,
  };
}

/** O mesmo bloqueio na calculadora avulsa, que tem uma só face. */
export function pendenciaAltaTurbulenciaAvulsa(l2SobreL1: number): Pendencia {
  const t = textoAltaTurbulencia(l2SobreL1);
  return {
    codigo: "alta_turbulencia_invalida",
    mensagem: t.charAt(0).toUpperCase() + t.slice(1),
  };
}

/** Frase do botão de exportar desabilitado e da recusa do servidor enquanto há pendência. */
export const MOTIVO_EXPORTAR_COM_PENDENCIAS = "Resolva as pendências para exportar a memória.";
