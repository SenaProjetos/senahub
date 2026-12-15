/**
 * Pressão do vento numa só altura (calculadora avulsa): S1, S2, S3, Vk, q e, se pedida,
 * a força sobre uma face. Puro: sem I/O. q em N/m², força em kN.
 */

import type { Turbulencia } from "./abaco-ca";
import { lerCa, type CaDaFaixa, type CaManual } from "./edificio";
import { pressaoDinamica, s2, s3, vk } from "./fatores";
import {
  LIMITE_ALTURA,
  pendenciaAltaTurbulenciaAvulsa,
  pendenciaAltura,
  type Pendencia,
} from "./pendencias";
import { s1NoPonto, type ParametrosS1 } from "./s1";
import type { Categoria, Classe, GrupoS3 } from "./tipos";

export type EntradaPressao = {
  v0: number;
  categoria: Categoria;
  classe: Classe;
  grupoS3: GrupoS3;
  /** Altura acima do terreno (m). */
  z: number;
  s1: ParametrosS1;
  /** Face de ℓ1 × altura h, para a força; o Ca vem do ábaco ou do `caManual`. */
  forca?: { l1: number; l2: number; h: number; turbulencia: Turbulencia; caManual?: CaManual };
};

export type ResultadoPressao = {
  s1: number;
  s2: number;
  s3: number;
  vk: number;
  q: number;
  /** Nulo sem `forca` na entrada ou com Ca fora do ábaco e sem manual (há pendência). */
  forca: { ca: CaDaFaixa; f: number } | null;
  pendencias: Pendencia[];
};

export function calcularPressao(e: EntradaPressao): ResultadoPressao {
  const s1z = s1NoPonto(e.s1, e.z);
  const s2z = s2(e.z, e.categoria, e.classe);
  const s3z = s3(e.grupoS3);
  const vkz = vk(e.v0, s1z, s2z, s3z);
  const q = pressaoDinamica(vkz);

  const pendencias: Pendencia[] = [];
  let forca: ResultadoPressao["forca"] = null;
  if (e.forca) {
    const { l1, l2, h, turbulencia, caManual } = e.forca;
    const { ca, motivo } = lerCa(0, 0, l1, l2, h, turbulencia, caManual ?? null);
    if (motivo) pendencias.push({ codigo: "ca_fora_do_abaco", mensagem: motivo });
    if (h > LIMITE_ALTURA) pendencias.push(pendenciaAltura(h));
    if (turbulencia === "alta" && l2 <= l1 / 3 + 1e-9) {
      pendencias.push(pendenciaAltaTurbulenciaAvulsa(l2 / l1));
    }
    if (ca.ca !== null) forca = { ca, f: (ca.ca * q * l1 * h) / 1000 };
  }
  return { s1: s1z, s2: s2z, s3: s3z, vk: vkz, q, forca, pendencias };
}
