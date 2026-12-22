/**
 * Coeficiente de arrasto Ca de edificações paralelepipédicas pelos ábacos da NBR 6123:2023
 * (Figura 4, baixa turbulência; Figura 5, alta turbulência — 6.1.2 e 6.1.3). Puro: sem I/O.
 */

import { CURVAS_CA_ALTA, CURVAS_CA_BAIXA } from "./abaco-ca-dados";
import { valorEntreCurvas, type Curva } from "./curvas";

export type Turbulencia = "baixa" | "alta";

/** Curvas de nível em [log10(ℓ1/ℓ2), log10(h/ℓ1)] (também para o desenho na memória). */
export const CURVAS_CA: Record<Turbulencia, Curva[]> = {
  baixa: CURVAS_CA_BAIXA,
  alta: CURVAS_CA_ALTA,
};

/**
 * Domínio de leitura de cada figura: h/ℓ1 pelos eixos rotulados; ℓ1/ℓ2 só onde há curva desenhada
 * (o eixo vai a 0,2, mas as curvas param em 0,25 na Figura 4; na Figura 5 só a 0,7 passa de 0,25 e
 * para em ≈ 0,24, então o limite fica na linha de 0,25). Abaixo disso o Ca é manual.
 */
const DOMINIO: Record<
  Turbulencia,
  { figura: number; hMin: number; hMax: number; lMin: number; lMax: number }
> = {
  baixa: { figura: 4, hMin: 0.5, hMax: 40, lMin: 0.25, lMax: 4 },
  alta: { figura: 5, hMin: 0.5, hMax: 6, lMin: 0.25, lMax: 4 },
};

/** Espaçamento entre as curvas dos ábacos. */
const PASSO = 0.1;

const comVirgula = (n: number) => String(n).replace(".", ",");
/** Duas casas, ou três quando com duas o valor pareceria estar no limite de que ficou fora. */
const casasAteOLimite = (n: number, min: number, max: number) => {
  const duas = Number(n.toFixed(2));
  return n.toFixed((n < min && duas >= min) || (n > max && duas <= max) ? 3 : 2).replace(".", ",");
};

export function MOTIVO_CA_FORA_DO_ABACO(
  hSobreL1: number,
  l1SobreL2: number,
  turbulencia: Turbulencia = "baixa",
): string {
  const { figura, hMin, hMax, lMin, lMax } = DOMINIO[turbulencia];
  return (
    `h/ℓ1 = ${casasAteOLimite(hSobreL1, hMin, hMax)} e ℓ1/ℓ2 = ${casasAteOLimite(l1SobreL2, lMin, lMax)} ficam fora do ábaco da Figura ${figura} ` +
    `(h/ℓ1 de ${comVirgula(hMin)} a ${comVirgula(hMax)}; ℓ1/ℓ2 de ${comVirgula(lMin)} a ${comVirgula(lMax)}). ` +
    "Informe o Ca manual com a justificativa."
  );
}

/** Ca lido no ábaco, arredondado a 0,01; fora do domínio da figura devolve o motivo. */
export function caDoAbaco(
  turbulencia: Turbulencia,
  hSobreL1: number,
  l1SobreL2: number,
): { ok: true; ca: number } | { ok: false; motivo: string } {
  const { hMin, hMax, lMin, lMax } = DOMINIO[turbulencia];
  const dentro = hSobreL1 >= hMin && hSobreL1 <= hMax && l1SobreL2 >= lMin && l1SobreL2 <= lMax;
  const lido = dentro
    ? valorEntreCurvas([Math.log10(l1SobreL2), Math.log10(hSobreL1)], CURVAS_CA[turbulencia], PASSO)
    : null;
  if (!lido) return { ok: false, motivo: MOTIVO_CA_FORA_DO_ABACO(hSobreL1, l1SobreL2, turbulencia) };
  return { ok: true, ca: Math.round(lido.valor * 100) / 100 };
}

/**
 * Ca lido na BORDA do ábaco para um ponto fora dele, só quando ficar a favor da segurança: o Ca cresce com h/ℓ1 e com
 * ℓ1/ℓ2, então trazer para a borda um h/ℓ1 ou um ℓ1/ℓ2 ABAIXO do limite dá um Ca igual ou maior que o real. Acima do
 * limite (h/ℓ1 > máximo ou ℓ1/ℓ2 > 4) a borda daria um Ca menor: nulo, a pessoa decide à mão. Nulo também dentro do
 * ábaco e quando a borda não tem leitura. A justificativa é a frase que sai na memória ao lado do valor.
 */
export function caNaBorda(
  turbulencia: Turbulencia,
  hSobreL1: number,
  l1SobreL2: number,
): { ca: number; hSobreL1: number; l1SobreL2: number; justificativa: string } | null {
  const { figura, hMin, hMax, lMin, lMax } = DOMINIO[turbulencia];
  if (!(hSobreL1 > 0) || !(l1SobreL2 > 0)) return null;
  if (hSobreL1 > hMax || l1SobreL2 > lMax) return null;
  const hBaixo = hSobreL1 < hMin;
  const lBaixo = l1SobreL2 < lMin;
  if (!hBaixo && !lBaixo) return null;
  const h = hBaixo ? hMin : hSobreL1;
  const l = lBaixo ? lMin : l1SobreL2;
  const lido = caDoAbaco(turbulencia, h, l);
  if (!lido.ok) return null;
  const fora = [
    hBaixo ? `h/ℓ1 = ${casasAteOLimite(hSobreL1, hMin, hMax)} abaixo de ${comVirgula(hMin)}` : null,
    lBaixo ? `ℓ1/ℓ2 = ${casasAteOLimite(l1SobreL2, lMin, lMax)} abaixo de ${comVirgula(lMin)}` : null,
  ].filter(Boolean);
  const justificativa =
    `${fora.join(" e ")}: fora do ábaco da Figura ${figura}. Ca lido na borda do ábaco, em h/ℓ1 = ${comVirgula(Number(h.toFixed(2)))} ` +
    `e ℓ1/ℓ2 = ${comVirgula(Number(l.toFixed(2)))}, sem extrapolar as curvas. Como o Ca cresce com h/ℓ1 e com ℓ1/ℓ2, ` +
    "o valor da borda fica a favor da segurança.";
  return { ca: lido.ca, hSobreL1: h, l1SobreL2: l, justificativa };
}
