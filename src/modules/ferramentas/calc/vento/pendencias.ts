/**
 * Pendências do cálculo de vento: o que impede a exportação da memória e só some mudando a
 * entrada (ou informando o Ca manual). Puro: sem I/O. As frases dizem o que fazer.
 */

export type Pendencia = {
  codigo:
    | "ca_fora_do_abaco"
    | "t1_acima_de_1s"
    | "altura_acima_de_80m"
    | "alta_turbulencia_invalida"
    | "nao_confirmado"
    | "cotas_nao_batem"
    | "sem_terreno";
  mensagem: string;
  /** Onde corrigir: `faixa:direção` (0 ou 90) nas pendências de Ca e de turbulência. */
  alvo?: string;
};

/** Número com vírgula decimal e as casas pedidas, para as frases. */
export const virgula = (n: number, casas = 2): string => n.toFixed(casas).replace(".", ",");

export const LIMITE_T1 = 1;
export const LIMITE_ALTURA = 80;

export function pendenciaT1(t1: number): Pendencia {
  return {
    codigo: "t1_acima_de_1s",
    mensagem:
      `O período fundamental T1 = ${virgula(t1)} s passa de 1 s, e este cálculo estático não vale. ` +
      "Confira a altura e o sistema estrutural, ou faça a análise dinâmica fora desta calculadora.",
  };
}

export function pendenciaAltura(h: number): Pendencia {
  return {
    codigo: "altura_acima_de_80m",
    mensagem:
      `A altura de ${virgula(h, 1)} m passa de 80 m, limite desta calculadora. ` +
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

export function pendenciaAltaTurbulencia(
  faixa: number,
  nomeFaixa: string,
  direcao: 0 | 90,
  l2SobreL1: number,
): Pendencia {
  return {
    codigo: "alta_turbulencia_invalida",
    alvo: `${faixa}:${direcao}`,
    mensagem:
      `Faixa "${nomeFaixa}", vento a ${direcao}°: com alta turbulência, ℓ2/ℓ1 = ${virgula(l2SobreL1)} ` +
      "(até 1/3) fica fora do que a Figura 5 cobre. Confira se as condições de alta turbulência valem " +
      "ou marque baixa turbulência.",
  };
}
