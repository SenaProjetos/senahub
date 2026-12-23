/**
 * Builder DXF do vento em cobertura isolada (NBR 6123:2023, 7.2). Método 2 (cobertura como galpão sem paredes): o desenho
 * do galpão. Método 1 (Tabelas 24 e 25): uma camada por caso (direção × carregamento), cada caso com a planta da cobertura
 * e os panos (retângulos entre terças, ao longo de b) com o cp e a pressão. As plantas dos casos ficam empilhadas em Y,
 * com 20 m de folga (decisão 10 da fase 1). Unidades em mm (o motor é em m), Y para cima, X ao longo de a.
 *
 * O texto do DXF é ASCII (R12), como o do galpão: o sentido vai em palavras ("para baixo"/"para cima"), sem seta. Puro:
 * quem confere pendências é o despachante (`dxf/index.ts`).
 */

import { AlinhamentoH, AlinhamentoV, DxfDocumento } from "@/lib/dxf";
import type { EntradaCobertura } from "../calc/vento/estruturas/cobertura-isolada/entrada";
import type { ResultadoCobertura } from "../calc/vento/estruturas/cobertura-isolada/calcular";
import type { CasoTabela } from "../calc/vento/estruturas/cobertura-isolada/metodo-tabelas";
import { paraGalpao } from "../calc/vento/estruturas/cobertura-isolada/para-galpao";
import { sentido } from "../calc/vento/estruturas/cobertura-isolada/tabelas";
import { desenharGalpaoVento } from "./vento-galpao";

const M_MM = 1000;
const FOLGA_ENTRE_PLANTAS = 20 * M_MM;
const LARGURA_CARACTERE = 0.8;
const CORES_DOS_CASOS = [5, 3, 2, 6];

const SENTIDO_DO_VENTO: Record<number, string> = {
  90: "sentido +Y, perpendicular a geratriz",
  270: "sentido -Y, perpendicular a geratriz",
};

/** Número com vírgula e hífen ASCII; zero arredondado não leva sinal. */
function numero(v: number, casas: number): string {
  const t = v.toFixed(casas);
  return (Number(t) === 0 ? t.replace("-", "") : t).replace(".", ",");
}

/** `CASO_<direção>_C<carregamento>` (id `90|C1`): só caracteres que o writer do DXF mantém. */
export function nomeCamadaDoCasoTabela(caso: Pick<CasoTabela, "id">): string {
  return `CASO_${caso.id.replace("|", "_").replace(/[^A-Za-z0-9_$.-]/g, "")}`;
}

/** O sentido de `sentido(cp)` em ASCII: a seta não cabe no R12. */
function sentidoAscii(cp: number): string {
  const s = sentido(cp);
  return s === "sem carga" ? s : s.startsWith("↓") ? "para baixo" : "para cima";
}

function desenharCasosDaTabela(e: EntradaCobertura, casos: CasoTabela[]): DxfDocumento {
  const doc = new DxfDocumento();
  doc.camada("CONTORNO", 7).camada("COTAS", 3).camada("TEXTO", 7);
  casos.forEach((caso, i) => doc.camada(nomeCamadaDoCasoTabela(caso), CORES_DOS_CASOS[i % CORES_DOS_CASOS.length]!));

  const altTexto = Math.max(150, (Math.min(e.a, e.b) * M_MM) / 80);
  let cursor = 0;

  casos.forEach((caso, i) => {
    const camada = nomeCamadaDoCasoTabela(caso);
    const P = (x: number, y: number) => ({ x: x * M_MM, y: y * M_MM + cursor });

    for (const pano of caso.panos) {
      const p0 = P(0, pano.v0);
      const p1 = P(e.a, pano.v1);
      doc.polilinha([p0, { x: p1.x, y: p0.y }, p1, { x: p0.x, y: p1.y }], { camada, fechada: true });
      const linhas = [
        `cp ${numero(pano.cp, 2)} (${sentidoAscii(pano.cp)})`,
        `p = ${numero(pano.pressao / 1000, 2)} kN/m2`,
      ];
      const h = Math.max(
        20,
        Math.min(altTexto, (p1.x - p0.x) / (Math.max(...linhas.map((l) => l.length)) * LARGURA_CARACTERE), (p1.y - p0.y) / (linhas.length * 1.4)),
      );
      const cx = (p0.x + p1.x) / 2;
      const cy = (p0.y + p1.y) / 2;
      linhas.forEach((linha, n) =>
        doc.texto({ x: cx, y: cy + (0.5 - n) * 1.4 * h }, h, linha, {
          camada,
          alinhamentoH: AlinhamentoH.centro,
          alinhamentoV: AlinhamentoV.meio,
        }),
      );
    }

    // Contorno da cobertura, por cima dos panos.
    const c0 = P(0, 0);
    const c1 = P(e.a, e.b);
    doc.polilinha([c0, { x: c1.x, y: c0.y }, c1, { x: c0.x, y: c1.y }], { camada: "CONTORNO", fechada: true });
    doc.cotaLinear(c0, { x: c1.x, y: c0.y }, -(2 * altTexto + 1500), { camada: "COTAS", altura: altTexto, texto: `a = ${numero(e.a, 2)} m` });
    doc.cotaLinear(c0, { x: c0.x, y: c1.y }, 2 * altTexto + 1500, { camada: "COTAS", altura: altTexto, texto: `b = ${numero(e.b, 2)} m` });

    doc.texto(
      { x: c0.x, y: c1.y + 4.5 * altTexto },
      altTexto * 1.4,
      `CASO ${i + 1} - vento a ${caso.direcao} graus (${SENTIDO_DO_VENTO[caso.direcao] ?? ""}) - carregamento ${caso.carregamento}`,
      { camada: "TEXTO" },
    );
    doc.texto(
      { x: c0.x, y: c1.y + 2.2 * altTexto },
      altTexto,
      "Convencao de sinais: positivo = comprime a cobertura (para baixo), negativo = levanta (para cima). Pressoes em kN/m2; coordenadas em mm." +
        (e.cobertura === "uma_agua" ? " Uma agua: beiral alto em y = 0." : ""),
      { camada: "TEXTO" },
    );

    cursor = c1.y + FOLGA_ENTRE_PLANTAS;
  });

  return doc;
}

export function desenharCoberturaIsolada(e: EntradaCobertura, r: ResultadoCobertura): DxfDocumento {
  if (r.metodo.tipo === "galpao" && r.galpao) return desenharGalpaoVento(paraGalpao(e), r.galpao);
  return desenharCasosDaTabela(e, r.tabelas?.casos ?? []);
}
