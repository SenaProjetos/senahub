/** Casos de pressão interna (cpi) do galpão (NBR 6123:2023, 6.3.2). Puro. Cada hipótese é um caso de carga. */

import type { Direcao } from "../tipos";
import { cpiAberturaBarlavento } from "./coeficientes";
import type { CasoCpi, CondicaoCpi } from "./tipos";

const sinal = (cpi: number) => `cpi ${cpi < 0 ? "−" : "+"}${Math.abs(cpi).toFixed(2).replace(".", ",")}`;

const caso = (cpi: number, contexto?: string): CasoCpi => ({
  cpi,
  rotulo: contexto ? `${sinal(cpi)} (${contexto})` : sinal(cpi),
});

/** O vento bate numa face perpendicular? Empenas = 0/180; laterais = 90/270. */
const perpendicularA = (faces: "empenas" | "laterais", d: Direcao) =>
  faces === "empenas" ? d === 0 || d === 180 : d === 90 || d === 270;

/**
 * Casos de cpi da condição para a direção do vento. Abertura dominante a barlavento com proporção < 1 não tem valor na
 * norma: devolve [] (a pendência é levantada na validação do galpão, não aqui).
 */
export function casosDeCpi(c: CondicaoCpi, d: Direcao): CasoCpi[] {
  switch (c.tipo) {
    case "duas_faces":
      return [
        perpendicularA(c.facesPermeaveis, d)
          ? caso(0.2, "vento perpendicular à face permeável")
          : caso(-0.3, "vento perpendicular à face impermeável"),
      ];
    case "quatro_faces":
      return [caso(-0.3, "quatro faces permeáveis"), caso(0, "quatro faces permeáveis")];
    case "estanque":
      return [caso(-0.2, "faces impermeáveis"), caso(0, "faces impermeáveis")];
    case "barlavento": {
      const cpi = cpiAberturaBarlavento(c.proporcao);
      return cpi === null ? [] : [caso(cpi, "abertura dominante a barlavento")];
    }
    case "informado":
      return c.valores.map((v) => caso(v, "informado"));
  }
}
