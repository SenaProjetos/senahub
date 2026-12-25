/**
 * Paredes do arco fechado (NBR 6123:2023, 6.2.3: paredes pela Tab. 6, cpi por 6.3.2; spec do arco §5.1, §5.3 a §5.5;
 * decisões 5 e 6 do plano). Puro: sem I/O. O arco não tem motor próprio de paredes: chama as peças do galpão de duas águas
 * equivalente (a, b, h e a flecha como altura da cumeeira) com `soParedes`, então as Tabelas 7 a 9 nem são lidas.
 *
 * Eixos (decisão 5): a Tab. 6 supõe a ≥ b. Com a < b o galpão é chamado com os eixos trocados — a′ = b, b′ = a e a direção
 * d′ = d + 90° (x′ = b − y, y′ = x: uma rotação, sem espelho) — e tudo volta nos eixos do ARCO: ids, direções, superfícies e
 * coordenadas das zonas e das ações locais. O S1 de cada direção e as faces permeáveis do cpi giram junto, para cada caso ter
 * o mesmo q e o mesmo cpi do caso da cobertura de mesmo id.
 *
 * Superfícies nos eixos do arco: `parede_y0`/`parede_yb` são as paredes y = 0 e y = b (de 0 a h, retângulo), sempre as
 * colunas do pórtico; `empena_x0`/`empena_xa` são os oitões (de 0 ao topo do arco no trecho, com `recorteTelhado`: a área real
 * é recortada pelo perfil do arco). Atrito (decisão 6): 6.1.5 do galpão sobre essa geometria, com o Ct do arco.
 */

import type { Pendencia } from "../../pendencias";
import { DIRECOES, type Direcao } from "../../tipos";
import { atrito, type AtritoDaDirecao } from "../galpao/atrito";
import { casosDeCarga, cpiNoId, type CasoCarga, type LocalComPressao, type ZonaComPressao } from "../galpao/casos";
import type { EntradaGalpao, GeometriaGalpao } from "../galpao/entrada";
import { geometriaGalpao } from "../galpao/geometria";
import { leiturasCpi, leiturasTab6 } from "../galpao/leituras";
import { gruposDePorticos, posicoesDosPorticos, type CargaBarra } from "../galpao/porticos";
import { tercasDoFechamento, type TercaDoFechamento } from "../galpao/tercas";
import type { Ret, Superficie } from "../galpao/zonas";
import { juntarLeituras, type Leitura } from "../leituras";
import { qEstrutura } from "../q";
import type { CondicaoCpi, EscolhasVento } from "../tipos";
import type { EntradaArco } from "./entrada";
import type { GeometriaArco } from "./geometria";

const EPS = 1e-9;

/** S1 do galpão girado: a direção d′ do galpão é a d = d′ − 90° do arco. */
const girarS1 = (s1: EscolhasVento["s1"]): EscolhasVento["s1"] => ({ 0: s1[270], 90: s1[0], 180: s1[90], 270: s1[180] });

/** As empenas do arco (x = 0 e x = a) são as laterais do galpão girado, e vice-versa. */
function girarCpi(c: CondicaoCpi): CondicaoCpi {
  if (c.tipo !== "duas_faces") return c;
  return { tipo: "duas_faces", facesPermeaveis: c.facesPermeaveis === "empenas" ? "laterais" : "empenas" };
}

function comoGalpao(e: EntradaArco, trocar: boolean): EntradaGalpao {
  return {
    v0: e.v0,
    s1: trocar ? girarS1(e.s1) : e.s1,
    categoria: e.categoria,
    classe: e.classe,
    grupoS3: e.grupoS3,
    reduzirS3Vedacao: e.reduzirS3Vedacao,
    cobertura: "duas_aguas",
    a: trocar ? e.b : e.a,
    b: trocar ? e.a : e.b,
    h: e.h,
    platibanda: 0,
    inclinacao: { modo: "altura", valor: e.f },
    espacamentoPorticos: e.espacamentoPorticos,
    tercasCobertura: e.tercasCobertura,
    tercasFechamento: e.tercasFechamento,
    cpi: trocar ? girarCpi(e.cpi) : e.cpi,
    modoQ: "topo",
    cortes: [],
    ct: e.ct,
    altaTurbulencia: false,
  };
}

/**
 * A entrada do galpão de duas águas que dá as paredes do arco: a′ = max(a, b), b′ = min(a, b), h, a flecha como altura da
 * cumeeira, q no topo, sem cortes, o cpi, o Ct e as terças de fechamento do arco, sem alta turbulência nem platibanda.
 */
export function paraGalpaoDasParedes(e: EntradaArco): { entrada: EntradaGalpao; trocouEixos: boolean } {
  const trocouEixos = e.a < e.b;
  return { entrada: comoGalpao(e, trocouEixos), trocouEixos };
}

/**
 * A mesma entrada de galpão nos eixos do ARCO (sem troca): a das colunas e a do q da memória (`secaoVkQGalpao`), para as
 * duas lerem o mesmo galpão das paredes.
 */
export function galpaoNosEixosDoArco(e: EntradaArco): EntradaGalpao {
  return comoGalpao(e, false);
}

/** Geometria de galpão nos eixos do ARCO (a e b do arco): a das colunas, das terças de fechamento e das envoltórias. */
export function geometriaDasColunas(e: EntradaArco): GeometriaGalpao {
  return geometriaGalpao(galpaoNosEixosDoArco(e));
}

type Lado = "parede_y0" | "parede_yb" | "empena_x0" | "empena_xa";

/** Superfície do galpão girado → superfície do arco (x′ = b − y, y′ = x). */
const LADO_NO_ARCO: Record<Lado, Lado> = {
  empena_xa: "parede_y0",
  empena_x0: "parede_yb",
  parede_y0: "empena_x0",
  parede_yb: "empena_xa",
};

const ehLado = (s: Superficie): s is Lado => s !== "agua_1" && s !== "agua_2";

/** Topo do arco (m) entre y0 e y1: o ponto do trecho mais perto do meio do vão. */
function topoDoArco(g: GeometriaArco, y0: number, y1: number): number {
  const y = Math.min(Math.max(g.b / 2, y0), y1);
  const dy = y - g.b / 2;
  return g.H - g.R + Math.sqrt(Math.max(0, g.R * g.R - dy * dy));
}

/** Converte superfície e retângulo do galpão para os eixos do arco; parede de 0 a h, empena até o topo do arco. */
function paraOArco(s: Superficie, r: Ret, trocou: boolean, g: GeometriaArco): { superficie: Superficie; ret: Ret } {
  if (!ehLado(s)) return { superficie: s, ret: { ...r } };
  const superficie = trocou ? LADO_NO_ARCO[s] : s;
  // A parede do galpão girado corre ao longo de x′ = b − y: no arco ela é empena, com u = y.
  const u = trocou && s.startsWith("parede") ? { u0: g.b - r.u1, u1: g.b - r.u0 } : { u0: r.u0, u1: r.u1 };
  const v1 = superficie.startsWith("parede") ? Math.min(r.v1, g.h) : topoDoArco(g, u.u0, u.u1);
  return { superficie, ret: { ...u, v0: r.v0, v1 } };
}

function zonaNoArco(z: ZonaComPressao, trocou: boolean, g: GeometriaArco): ZonaComPressao {
  const { superficie, ret } = paraOArco(z.superficie, z.ret, trocou, g);
  const zona: ZonaComPressao = { ...z, superficie, ret };
  if (superficie.startsWith("empena")) zona.recorteTelhado = true;
  else delete zona.recorteTelhado;
  return zona;
}

/** Retângulo com altura: o recorte em h (parede de altura zero) não deixa faixa de altura zero. */
const temAltura = (r: Ret) => r.v1 - r.v0 > EPS;

/** A ação local nos eixos do arco, só com os retângulos que têm altura; null quando nenhum sobra. */
function localNoArco(l: LocalComPressao, trocou: boolean, g: GeometriaArco): LocalComPressao | null {
  let superficie = l.superficie;
  const rets = l.rets
    .map((r) => {
      const m = paraOArco(l.superficie, r, trocou, g);
      superficie = m.superficie;
      return m.ret;
    })
    .filter(temAltura);
  return rets.length > 0 ? { ...l, superficie, rets } : null;
}

const direcaoNoArco = (d: Direcao, trocou: boolean): Direcao => (trocou ? (((d + 270) % 360) as Direcao) : d);
const direcaoNoGalpao = (d: Direcao, trocou: boolean): Direcao => (trocou ? (((d + 90) % 360) as Direcao) : d);

/**
 * Paredes do arco fechado: casos (direção × cpi, só zonas e ações locais de parede e empena, nos eixos do arco), as
 * colunas do pórtico por grupo de pórticos (as paredes y = 0 e y = b), as terças de fechamento dessas paredes, o atrito de
 * 6.1.5 nas quatro direções e as leituras da Tab. 6 e do cpi. q no topo, z = h + f (D8), classe escolhida.
 */
export function paredesDoArco(
  e: EntradaArco,
  g: GeometriaArco,
): {
  casos: CasoCarga[];
  colunas: { caso: string; grupos: { porticos: number[]; cargas: CargaBarra[] }[] }[];
  tercasFechamento: TercaDoFechamento[];
  atrito: AtritoDaDirecao[];
  leituras: Leitura[];
  pendencias: Pendencia[];
  avisos: string[];
} {
  const { entrada, trocouEixos } = paraGalpaoDasParedes(e);
  const gGalpao = geometriaGalpao(entrada);
  const bruto = casosDeCarga(entrada, gGalpao, false, true);

  const ordem = (c: CasoCarga) => DIRECOES.indexOf(c.direcao);
  const casos = bruto.casos
    .map((c): CasoCarga => {
      const direcao = direcaoNoArco(c.direcao, trocouEixos);
      return {
        ...c,
        id: `${direcao}|${cpiNoId(c.cpi)}`,
        direcao,
        zonas: c.zonas.map((z) => zonaNoArco(z, trocouEixos, g)).filter((z) => temAltura(z.ret)),
        locais: c.locais.flatMap((l) => localNoArco(l, trocouEixos, g) ?? []),
      };
    })
    .sort((m, n) => ordem(m) - ordem(n));

  const gColunas = geometriaDasColunas(e);
  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  const colunas = casos.map((c) => ({ caso: c.id, grupos: gruposDePorticos(c, posicoes, gColunas, "duas_aguas") }));

  const atritos = DIRECOES.flatMap((d) => {
    const q = qEstrutura(e, d, "topo", [], e.h, g.H).cobertura.q;
    return atrito(gGalpao, q, e.ct, "duas_aguas", [direcaoNoGalpao(d, trocouEixos)]).map((a) => ({ ...a, direcao: d }));
  });

  return {
    casos,
    colunas,
    tercasFechamento: tercasDoFechamento(casos, gColunas, e.tercasFechamento),
    atrito: atritos,
    leituras: juntarLeituras(leiturasTab6(gGalpao.hb, gGalpao.ab), leiturasCpi(e.cpi)),
    pendencias: bruto.pendencias,
    avisos: bruto.avisos,
  };
}
