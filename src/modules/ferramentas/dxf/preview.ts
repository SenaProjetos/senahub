/**
 * Desenhos DXF que a tela pré-visualiza (`components/ferramentas/dxf-preview.tsx`): só os leves, que montam a geometria
 * direto da entrada. O galpão de vento roda o motor inteiro e fica em `index.ts`, só no servidor (rota do DXF e
 * auto-store), fora do pacote do navegador. Puro (sem server-only).
 */

import type { DxfDocumento } from "@/lib/dxf";
import { calcular as calcularSecao, entradaSchema as secaoSchema } from "../calc/section-properties";
import { entradaSchema as vigaSchema } from "../calc/concrete-beam-flexure";
import { entradaSchema as pilarSchema } from "../calc/concrete-column";
import { entradaSchema as lajeSchema } from "../calc/slab-bares";
import { entradaSchema as escadaSchema } from "../calc/stair";
import { entradaSchema as sapataSchema } from "../calc/footing";
import { entradaSchema as sapataExcSchema } from "../calc/eccentric-footing";
import { desenharSecao } from "./section";
import { desenharVigaSecao } from "./beam-section";
import { desenharPilarSecao } from "./column-section";
import { desenharLajePainel } from "./slab-panel";
import { desenharEscadaPerfil } from "./stair-section";
import { desenharSapata } from "./footing";
import { desenharSapataExc } from "./eccentric-footing";

/** Documento DXF de uma ferramenta com prévia na tela, ou null. Lança se as entradas forem inválidas. */
export function documentoDxfDaTela(ferramenta: string, entradas: unknown): DxfDocumento | null {
  switch (ferramenta) {
    case "propriedades-secao":
      return desenharSecao(calcularSecao(secaoSchema.parse(entradas)));
    case "viga-concreto":
      return desenharVigaSecao(vigaSchema.parse(entradas));
    case "pilar-concreto":
      return desenharPilarSecao(pilarSchema.parse(entradas));
    case "laje-macica":
      return desenharLajePainel(lajeSchema.parse(entradas));
    case "escada":
      return desenharEscadaPerfil(escadaSchema.parse(entradas));
    case "sapata-isolada":
      return desenharSapata(sapataSchema.parse(entradas));
    case "sapata-excentrica":
      return desenharSapataExc(sapataExcSchema.parse(entradas));
    default:
      return null;
  }
}
