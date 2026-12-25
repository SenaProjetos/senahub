/**
 * Builder DXF do vento em cobertura em arco (NBR 6123:2023, 6.2.3; spec do arco §6): uma camada por caso (direção × cpi e,
 * no aberto, o caso para baixo), cada caso com a planta dos panos da cobertura — cada pano é a corda de uma parte projetada
 * em planta (y de uma ponta à outra da corda) no trecho de x do pano: seis panos em 90°/270°, as quatro faixas da Tabela 16 ×
 * seis partes em 0°/180° — com a parte, o c com o sentido em palavras e a pressão. As plantas dos casos ficam empilhadas em Y,
 * com 20 m de folga, como no galpão. Unidades em mm (o motor é em m), Y para cima, X ao longo de a.
 *
 * Só a cobertura: no fechado, as paredes (e as empenas, que no arco são recortadas pelo perfil) ficam na memória e o desenho
 * diz isso. O texto do DXF é ASCII (R12): sem acento, sem "−", sem seta; o sentido vai em palavras. Puro: quem confere
 * pendências e a aprovação das leituras é o despachante (`dxf/index.ts`).
 */

import { AlinhamentoH, AlinhamentoV, DxfDocumento } from "@/lib/dxf";
import type { ResultadoArco } from "../calc/vento/estruturas/arco/calcular";
import type { CasoArco } from "../calc/vento/estruturas/arco/casos";
import type { EntradaArco } from "../calc/vento/estruturas/arco/entrada";
import { ROTULO_CASO_PARA_BAIXO, sentidoNoArco } from "../calc/vento/estruturas/arco/rotulos";
import { kNParaTf } from "../calc/vento/estruturas/unidades";
import { nomeCamadaDoCaso } from "./vento-galpao";

const M_MM = 1000;
const FOLGA_ENTRE_PLANTAS = 20 * M_MM;
const LARGURA_CARACTERE = 0.8;
const CORES_DOS_CASOS = [5, 3, 2, 6, 4, 30, 140, 8];

const SENTIDO_DO_VENTO: Record<number, string> = {
  0: "sentido +X, paralelo a geratriz",
  90: "sentido +Y, perpendicular a geratriz",
  180: "sentido -X, paralelo a geratriz",
  270: "sentido -Y, perpendicular a geratriz",
};

/** Número com vírgula e hífen ASCII; zero arredondado não leva sinal. */
function numero(v: number, casas: number): string {
  const t = v.toFixed(casas);
  return (Number(t) === 0 ? t.replace("-", "") : t).replace(".", ",");
}

/** Texto em ASCII para o R12: sem acento, travessão e sinal de menos viram hífen, setas saem. */
export function ascii(t: string): string {
  return t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[—–−]/g, "-")
    .replace(/[↓↑]\s*/g, "")
    .replace(/·/g, ".")
    .replace(/²/g, "2")
    .replace(/θ/g, "teta")
    .replace(/[^\x20-\x7e]/g, "");
}

/**
 * Nome da camada do caso: o de `nomeCamadaDoCaso` do galpão para os casos com cpi (`CASO_90_CPI0_8`, `CASO_90_CPI-0_3`) e
 * `CASO_<direção>_BAIXO` para o caso para baixo (id `90|baixo`). Só caracteres que o writer do DXF mantém.
 */
export function nomeCamadaDoCasoArco(caso: Pick<CasoArco, "id" | "tipo">): string {
  if (caso.tipo === "para_baixo") return `CASO_${caso.id.split("|")[0]}_BAIXO`;
  return nomeCamadaDoCaso(caso);
}

/** O sentido do coeficiente no caso, em ASCII ("para baixo, comprime a cobertura", "succao, puxa a cobertura"). */
function sentidoAscii(c: number, tipo: CasoArco["tipo"]): string {
  const s = sentidoNoArco(c, tipo);
  if (tipo === "para_baixo" && s !== "sem carga") {
    return s.startsWith("↓") ? "para baixo, comprime a cobertura" : "para cima, levanta a cobertura";
  }
  return ascii(s);
}

function tituloDoCaso(caso: CasoArco, i: number, opcaoParaBaixo: EntradaArco["casoParaBaixo"]["tipo"]): string {
  const vento = `CASO ${i + 1} - vento a ${caso.direcao} graus (${SENTIDO_DO_VENTO[caso.direcao] ?? ""})`;
  // O sufixo é o nome da opção escolhida (o mesmo do seletor), nunca um pedaço do rótulo do caso.
  if (caso.tipo === "para_baixo") return ascii(`${vento} - para baixo - ${ROTULO_CASO_PARA_BAIXO[opcaoParaBaixo]}`);
  return `${vento} - cpi = ${numero(Number((caso.cpi ?? 0).toFixed(3)), 3).replace(/,?0+$/, "")}`;
}

function convencao(caso: CasoArco, fechado: boolean): string {
  const sinais =
    caso.tipo === "para_baixo"
      ? "Convencao de sinais (caso para baixo): positivo = para baixo (comprime a cobertura), negativo = para cima (levanta a cobertura)."
      : "Convencao de sinais: c = cpe - cpi, p = c.q; positivo = sobrepressao (empurra a cobertura), negativo = succao (puxa a cobertura).";
  return (
    `${sinais} Planta: cada pano e a corda da parte projetada, parte 1 em y = 0. Pressoes em kN/m2 (tf/m2); coordenadas em mm.` +
    (fechado ? " Paredes nao desenhadas (ver a memoria)." : "")
  );
}

export function desenharArco(e: EntradaArco, r: ResultadoArco): DxfDocumento {
  const doc = new DxfDocumento();
  doc.camada("CONTORNO", 7).camada("COTAS", 3).camada("TEXTO", 7);
  r.casos.forEach((caso, i) => doc.camada(nomeCamadaDoCasoArco(caso), CORES_DOS_CASOS[i % CORES_DOS_CASOS.length]!));

  const g = r.geometria;
  const fechado = e.condicao === "fechado";
  const altTexto = Math.max(150, (Math.min(e.a, e.b) * M_MM) / 80);
  let cursor = 0;

  r.casos.forEach((caso, i) => {
    const camada = nomeCamadaDoCasoArco(caso);
    const P = (x: number, y: number) => ({ x: x * M_MM, y: y * M_MM + cursor });

    for (const pano of caso.panos) {
      const parte = g.partes.find((p) => p.parte === pano.parte);
      if (!parte) continue;
      const p0 = P(pano.x0, Math.min(parte.y0, parte.y1));
      const p1 = P(pano.x1, Math.max(parte.y0, parte.y1));
      doc.polilinha([p0, { x: p1.x, y: p0.y }, p1, { x: p0.x, y: p1.y }], { camada, fechada: true });
      const linhas = [
        `Parte ${pano.parte}`,
        `c ${numero(pano.c, 2)} (${sentidoAscii(pano.c, caso.tipo)})`,
        `p = ${numero(pano.pressao / 1000, 2)} kN/m2 (${numero(kNParaTf(pano.pressao / 1000), 3)} tf/m2)`,
      ];
      // Texto pequeno em pano estreito: cabe na largura (a linha mais longa) e nas três linhas da altura.
      const h = Math.max(
        20,
        Math.min(
          altTexto,
          (p1.x - p0.x) / (Math.max(...linhas.map((l) => l.length)) * LARGURA_CARACTERE),
          (p1.y - p0.y) / (linhas.length * 1.4),
        ),
      );
      const cx = (p0.x + p1.x) / 2;
      const cy = (p0.y + p1.y) / 2;
      linhas.forEach((linha, n) =>
        doc.texto({ x: cx, y: cy + (1 - n) * 1.4 * h }, h, linha, {
          camada,
          alinhamentoH: AlinhamentoH.centro,
          alinhamentoV: AlinhamentoV.meio,
        }),
      );
    }

    // Contorno da cobertura em planta, por cima dos panos.
    const c0 = P(0, 0);
    const c1 = P(e.a, e.b);
    doc.polilinha([c0, { x: c1.x, y: c0.y }, c1, { x: c0.x, y: c1.y }], { camada: "CONTORNO", fechada: true });
    doc.cotaLinear(c0, { x: c1.x, y: c0.y }, -(2 * altTexto + 1500), { camada: "COTAS", altura: altTexto, texto: `a = ${numero(e.a, 2)} m` });
    doc.cotaLinear(c0, { x: c0.x, y: c1.y }, 2 * altTexto + 1500, { camada: "COTAS", altura: altTexto, texto: `b = ${numero(e.b, 2)} m` });

    doc.texto({ x: c0.x, y: c1.y + 4.5 * altTexto }, altTexto * 1.4, tituloDoCaso(caso, i, e.casoParaBaixo.tipo), { camada: "TEXTO" });
    doc.texto({ x: c0.x, y: c1.y + 2.2 * altTexto }, altTexto, convencao(caso, fechado), { camada: "TEXTO" });

    cursor = c1.y + FOLGA_ENTRE_PLANTAS;
  });

  return doc;
}
