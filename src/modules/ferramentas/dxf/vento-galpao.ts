/**
 * Builder DXF do vento em galpão (NBR 6123:2023): uma camada por caso de carga (direção × cpi), cada caso com a sua planta
 * das zonas (cobertura em planta e paredes rebatidas em volta, a mesma dobra do SVG da memória). As plantas dos casos
 * ficam empilhadas em Y, com 20 m de folga. Unidades em mm (as zonas do motor são em m), Y para cima, X ao longo de a.
 *
 * O texto do DXF é ASCII (R12): sem acento, sem "−", sem "²". A vírgula decimal pt-BR vale no texto; o nome da camada
 * não leva vírgula (o writer a descartaria), então o ponto decimal do cpi vira sublinhado: `CASO_0_CPI-0_3`.
 * Puro: quem confere pendências é o despachante (`dxf/index.ts`).
 */

import { AlinhamentoH, AlinhamentoV, DxfDocumento } from "@/lib/dxf";
import type { CasoCarga } from "../calc/vento/estruturas/galpao/casos";
import type { ResultadoGalpao } from "../calc/vento/estruturas/galpao/calcular";
import type { EntradaGalpao } from "../calc/vento/estruturas/galpao/entrada";
import { retanguloDobrado, type RetanguloDobrado } from "../memoria/diagramas/vento-galpao-planta";

const M_MM = 1000;
/** Folga entre o topo de uma planta e a base da seguinte. */
const FOLGA_ENTRE_PLANTAS = 20 * M_MM;
/** Largura média de um caractere do TEXT, em múltiplos da altura. */
const LARGURA_CARACTERE = 0.8;

const CORES_DOS_CASOS = [5, 3, 2, 6, 4, 30, 140, 8];

const SENTIDO_DO_VENTO: Record<number, string> = {
  0: "sentido +X, bate na empena x = 0",
  90: "sentido +Y, bate na parede y = 0",
  180: "sentido -X, bate na empena x = a",
  270: "sentido -Y, bate na parede y = b",
};

/** Sem paredes (cobertura isolada): o sentido pela geratriz, sem falar em parede nem empena. */
const SENTIDO_SEM_PAREDES: Record<number, string> = {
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

/**
 * Nome da camada do caso: `CASO_<direção>_CPI<cpi>`, com o cpi arredondado em 3 casas (o do id do caso) e o ponto decimal
 * trocado por sublinhado. Só caracteres que o writer do DXF mantém.
 */
export function nomeCamadaDoCaso(caso: Pick<CasoCarga, "id">): string {
  const [direcao, cpi] = caso.id.split("|");
  return `CASO_${direcao}_CPI${(cpi ?? "").replace(".", "_")}`;
}

type Caixa = { x0: number; y0: number; x1: number; y1: number };

/** Retângulos das zonas no plano do desenho (m) e a caixa que os contém junto com a cobertura. */
function geometriaDoCaso(caso: CasoCarga, e: EntradaGalpao): { rets: (RetanguloDobrado | null)[]; caixa: Caixa } {
  const caixa: Caixa = { x0: 0, y0: 0, x1: e.a, y1: e.b };
  const rets = caso.zonas.map((z) => {
    const r = retanguloDobrado(z.superficie, z.ret, e.a, e.b);
    if (!(r.x1 - r.x0 > 0) || !(r.y1 - r.y0 > 0)) return null;
    caixa.x0 = Math.min(caixa.x0, r.x0);
    caixa.y0 = Math.min(caixa.y0, r.y0);
    caixa.x1 = Math.max(caixa.x1, r.x1);
    caixa.y1 = Math.max(caixa.y1, r.y1);
    return r;
  });
  return { rets, caixa };
}

export function desenharGalpaoVento(e: EntradaGalpao, r: ResultadoGalpao): DxfDocumento {
  const doc = new DxfDocumento();
  doc.camada("CONTORNO", 7).camada("COTAS", 3).camada("TEXTO", 7);
  r.casos.forEach((caso, i) => doc.camada(nomeCamadaDoCaso(caso), CORES_DOS_CASOS[i % CORES_DOS_CASOS.length]!));

  const altTexto = Math.max(150, (Math.min(e.a, e.b) * M_MM) / 80);
  let cursor = 0;

  r.casos.forEach((caso, i) => {
    const camada = nomeCamadaDoCaso(caso);
    const { rets, caixa } = geometriaDoCaso(caso, e);
    // Desloca a planta para que a base da sua caixa caia no cursor; mm, Y para cima.
    const dy = cursor - caixa.y0 * M_MM;
    const P = (x: number, y: number) => ({ x: x * M_MM, y: y * M_MM + dy });

    caso.zonas.forEach((z, k) => {
      const ret = rets[k];
      if (!ret) return;
      const p0 = P(ret.x0, ret.y0);
      const p1 = P(ret.x1, ret.y1);
      doc.polilinha(
        [p0, { x: p1.x, y: p0.y }, p1, { x: p0.x, y: p1.y }],
        { camada, fechada: true },
      );
      const linhas = [z.nome, `Ce ${numero(z.ce, 2)}  cpi ${numero(caso.cpi, 2)}`, `p = ${numero(z.pressao / 1000, 2)} kN/m2`];
      const largura = p1.x - p0.x;
      const altura = p1.y - p0.y;
      // Texto pequeno em zona pequena: cabe na largura (a linha mais longa) e nas três linhas da altura.
      const h = Math.max(20, Math.min(altTexto, largura / (Math.max(...linhas.map((l) => l.length)) * LARGURA_CARACTERE), altura / (linhas.length * 1.4)));
      const cx = (p0.x + p1.x) / 2;
      const cy = (p0.y + p1.y) / 2;
      linhas.forEach((linha, n) =>
        doc.texto({ x: cx, y: cy + (1 - n) * 1.4 * h }, h, linha, {
          camada,
          alinhamentoH: AlinhamentoH.centro,
          alinhamentoV: AlinhamentoV.meio,
        }),
      );
    });

    // Contorno da cobertura, por cima das zonas.
    const c0 = P(0, 0);
    const c1 = P(e.a, e.b);
    doc.polilinha([c0, { x: c1.x, y: c0.y }, c1, { x: c0.x, y: c1.y }], { camada: "CONTORNO", fechada: true });

    // Cotas: a por baixo das paredes rebatidas, b à esquerda das empenas.
    const baixo = c0.y - P(0, caixa.y0).y + 2 * altTexto + 1500;
    doc.cotaLinear(c0, { x: c1.x, y: c0.y }, -baixo, { camada: "COTAS", altura: altTexto, texto: `a = ${numero(e.a, 2)} m` });
    doc.cotaLinear(c0, { x: c0.x, y: c1.y }, -caixa.x0 * M_MM + 2 * altTexto + 1500, {
      camada: "COTAS",
      altura: altTexto,
      texto: `b = ${numero(e.b, 2)} m`,
    });

    // Título do caso e convenção de sinais, acima da planta (dentro da folga de 20 m).
    const topo = P(caixa.x0, caixa.y1);
    doc.texto(
      { x: topo.x, y: topo.y + 4.5 * altTexto },
      altTexto * 1.4,
      `CASO ${i + 1} - vento a ${caso.direcao} graus (${(r.semParedes ? SENTIDO_SEM_PAREDES : SENTIDO_DO_VENTO)[caso.direcao] ?? ""}) - cpi = ${numero(Number(caso.cpi.toFixed(3)), 3).replace(/,?0+$/, "")}`,
      { camada: "TEXTO" },
    );
    doc.texto(
      { x: topo.x, y: topo.y + 2.2 * altTexto },
      altTexto,
      "Convencao de sinais: p = (Ce - cpi).q; positivo = sobrepressao, negativo = succao. Pressoes em kN/m2; coordenadas em mm" +
        (r.semParedes ? "." : "; paredes rebatidas a partir da base."),
      { camada: "TEXTO" },
    );

    cursor = topo.y + FOLGA_ENTRE_PLANTAS;
  });

  return doc;
}
