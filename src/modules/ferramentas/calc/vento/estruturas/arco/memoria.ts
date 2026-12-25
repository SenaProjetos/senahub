/**
 * Memória de cálculo do vento em cobertura em arco (NBR 6123:2023, 6.2.3 e, no aberto, a extensão de 7.2; spec do arco §6),
 * seções da spec-mãe 6.2: objetivo, base e convenção de sinais, dados de entrada, a seção das leituras (§3.5), Vk e q,
 * coeficientes/pressões/esforços, limites de validade e notas. Puro: monta o `MemoriaDoc` a partir da entrada e do resultado
 * do motor (`calcularArco`).
 *
 * A seção 5 abre com o cartão "Método" (a condição e, no aberto, a extensão por extenso, os mesmos da tela em `rotulos.ts`),
 * traz a Tabela 15 por parte e a 16 por faixa e, por caso: corte do pórtico mais carregado, panos com c e o sentido escrito,
 * pórticos por grupo (w, Fh e Fv por corda), nós e, no fechado, zonas das paredes, ações locais e colunas. Depois: envoltória,
 * terças, telhas, atrito, abas (aberto) e terças de fechamento (fechado). Os avisos fixos vão nos limites.
 *
 * Empenas do fechado: as zonas e ações locais sobem até o topo do arco no trecho, com o retângulo recortado pelo perfil do
 * arco; a memória escreve só o retângulo envolvente e diz que é recortado — nunca a área da zona do galpão (telhado reto).
 *
 * Com pendência nada que saia da geometria é escrito (entrada inválida pode dar R infinito): só os dados digitados, a frase
 * de que nada foi calculado e as pendências. Quem exporta barra a memória com pendência de qualquer jeito.
 */

import {
  fmtFixo,
  fmtNum,
  montarMemoriaBase,
  type MemoriaDoc,
  type MemoriaImagem,
  type MemoriaSecao,
  type MemoriaTabela,
  type MemoriaValor,
} from "../../../../memoria";
import { svgArcoCorte } from "../../../../memoria/diagramas/vento-arco-corte";
import { ROTULO_ITEM_CONFIRMAVEL_GALPAO } from "../../confirmacoes";
import { s3 } from "../../fatores";
import { descricaoS1, secaoConfirmados, type BaseMemoriaVento, type ContextoMemoriaVento } from "../../memoria";
import { DIRECOES, type Direcao } from "../../tipos";
import { ROTULO_BORDA_ABA, ROTULO_TIPO_ABA } from "../cobertura-isolada/rotulos";
import { gruposDoAtrito } from "../cobertura-isolada/complementos";
import { avisosSemLeituras } from "../galpao/leituras";
import type { EntradaGalpao } from "../galpao/entrada";
import { descricaoCpi, secaoVkQGalpao } from "../galpao/memoria";
import { posicoesDosPorticos } from "../galpao/porticos";
import { ROTULO_SUPERFICIE, rotuloBarra, rotuloSuperficie, textoDoRet } from "../galpao/rotulos";
import type { Ret, Superficie } from "../galpao/zonas";
import type { Leitura } from "../leituras";
import { secoesDasLeituras } from "../memoria-leituras";
import type { FaixaQ } from "../tipos";
import { fmtKnTf, fmtSinal } from "../unidades";
import type { ResultadoArco } from "./calcular";
import type { CasoArco, PanoArco } from "./casos";
import type { EntradaArco } from "./entrada";
import { geometriaDasColunas, paraGalpaoDasParedes } from "./paredes";
import type { CargaArco } from "./porticos";
import {
  descricaoCasoParaBaixo,
  linhasDoMetodoArco,
  ROTULO_CONDICAO,
  sentidoDaTerca,
  sentidoFh,
  sentidoFv,
  sentidoNoArco,
  tituloDoCasoArco,
} from "./rotulos";
import { TAB16, tab15, TAB17_LOCAL, type Parte } from "./tabelas";

const NORMA = "ABNT NBR 6123:2023";
const DIGITADO = "Digitado";
const GRAUS = 180 / Math.PI;
const EPS = 1e-9;
const SEM_CALCULO = "nada foi calculado: a entrada tem pendências (veja a seção Limites de validade).";

const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");
const kNm2 = (nPorM2: number, casas = 2) => fmtKnTf(nPorM2 / 1000, casas, "kN/m²");
const kNm = (v: number) => fmtKnTf(v, 3, "kN/m");
const kN = (v: number) => fmtKnTf(v, 2, "kN");
const comPalavras = (valor: string, palavras: string) => (palavras ? `${valor} ${palavras}` : valor);

/** Nada que sai da geometria é escrito com pendência (ou sem q). */
const calculado = (r: ResultadoArco) => r.q !== null && r.pendencias.length === 0;

function numerar(secoes: MemoriaSecao[]): MemoriaSecao[] {
  return secoes.map((s, i) => ({ ...s, titulo: `${i + 1}. ${s.titulo}` }));
}

// ---------------------------------------------------------------------------------------------------------------
// 1 e 2: objetivo, base normativa e convenção de sinais

function secaoObjetivo(e: EntradaArco): MemoriaSecao {
  const fechado = e.condicao === "fechado";
  return {
    titulo: "Objetivo",
    paragrafos: [
      `Pressões e cargas do vento na cobertura em arco ${ROTULO_CONDICAO[e.condicao]}, ${fx(e.a, 2)} m de comprimento × ` +
        `${fx(e.b, 2)} m de vão, flecha ${fx(e.f, 2)} m e arranque a ${fx(e.h, 2)} m do chão, conforme a ${NORMA} (6.2.3` +
        `${fechado ? "" : " e a extensão de 7.2"}).`,
      "Por caso de carga saem os coeficientes e as pressões das seis partes do arco, as cargas nos pórticos por grupo " +
        "(normal e componentes por corda), as forças nos nós das terças e as cargas nas terças; à parte, as telhas, o atrito" +
        (fechado ? ", as paredes e as terças de fechamento." : " e as abas."),
    ],
  };
}

function secaoBase(e: EntradaArco): MemoriaSecao {
  const fechado = e.condicao === "fechado";
  return {
    titulo: "Base normativa e convenção de sinais",
    paragrafos: [
      `${NORMA}: velocidade básica V0 (5.1), fatores S1 (5.2), S2 (5.3) e S3 (5.4), pressão dinâmica, Tabelas 15, 16 e 17 ` +
        "da cobertura em arco (6.2.3), " +
        (fechado
          ? "Tabela 6 (paredes), pressão interna cpi (6.3.2) e atrito (6.1.5)."
          : "pressão interna de obstrução cpi +0,8 e −0,3 pela extensão de 7.2 (7.2.1), atrito (7.2.2), abas (7.2.5) e " +
            "telhas (7.2.6)."),
      "Coeficiente de cada parte: c = cpe − cpi; pressão p = c·q. Positivo = sobrepressão, empurra a superfície; negativo = " +
        "sucção, puxa (4.2.4)." +
        (fechado ? "" : " No caso para baixo (sem cpi) positivo = ↓ comprime a cobertura e negativo = ↑ levanta."),
      "Eixos: X ao longo de a (geratriz), Y ao longo de b = ℓ2 (vão), origem num canto, z a partir do chão. Direção 0° = " +
        "vento no sentido +X (paralelo à geratriz); 90° = +Y (perpendicular); 180° e 270° os opostos. As seis partes iguais " +
        "em ângulo são numeradas a partir de y = 0; a Tabela 15 conta a partir do barlavento, então a 270° a parte p leva o " +
        "cpe da parte 7 − p da tabela.",
      "φ de uma parte = ângulo da normal externa da corda com a vertical, positivo para +Y (a parte 1 tem φ < 0). Uma carga " +
        "normal w (positiva empurra) tem as componentes Fh = −w·sen φ (positivo = +Y) e Fv = w·cos φ (positivo = para baixo).",
      "Pressões em kN/m², cargas em kN/m e forças em kN, com tf entre parênteses (1 kN = 0,101972 tf).",
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3: dados de entrada

function secaoEntrada(e: EntradaArco, r: ResultadoArco, ctx: ContextoMemoriaVento): MemoriaSecao {
  const origem = (chave: string) => ctx.origem[chave] ?? DIGITADO;
  const fechado = e.condicao === "fechado";
  const linhas: (string | number)[][] = [
    ["Velocidade básica V0", `${fmtNum(e.v0, 2)} m/s`, origem("v0")],
    ["Categoria de rugosidade", e.categoria, origem("categoria")],
    ["Classe (estrutura principal)", e.classe, origem("classe")],
    ["Grupo do fator S3", `Grupo ${e.grupoS3} (S3 = ${fx(s3(e.grupoS3), 2)})`, origem("grupoS3")],
    ["0,92·S3 na vedação", e.reduzirS3Vedacao ? "Sim" : "Não", origem("reduzirS3Vedacao")],
    ["Condição", ROTULO_CONDICAO[e.condicao], origem("condicao")],
    ["Comprimento a (ao longo da geratriz)", `${fx(e.a, 2)} m`, origem("a")],
    ["Vão b = ℓ2", `${fx(e.b, 2)} m`, origem("b")],
    [`Altura h do chão ao arranque (${fechado ? "paredes" : "pilares"})`, `${fx(e.h, 2)} m`, origem("h")],
    ["Flecha f", `${fx(e.f, 2)} m`, origem("f")],
    ["Espaçamento dos pórticos", `${fx(e.espacamentoPorticos, 2)} m`, origem("espacamentoPorticos")],
    ["Distância entre terças da cobertura (ao longo do arco)", `${fx(e.tercasCobertura, 2)} m`, origem("tercasCobertura")],
    ...(fechado
      ? [
          ["Distância entre terças de fechamento", `${fx(e.tercasFechamento, 2)} m`, origem("tercasFechamento")],
          ["Pressão interna (cpi)", descricaoCpi(e.cpi), origem("cpi")],
          ["Coeficiente de atrito Ct", fmtNum(e.ct, 2), origem("ct")],
        ]
      : [
          ["Caso para baixo", descricaoCasoParaBaixo(e.casoParaBaixo), origem("casoParaBaixo")],
          ["Aba nas bordas longitudinais", e.abas.longitudinal > 0 ? `${fx(e.abas.longitudinal, 2)} m` : "Sem aba", origem("abas")],
          ["Aba nos oitões", e.abas.transversal > 0 ? `${fx(e.abas.transversal, 2)} m` : "Sem aba", origem("abas")],
        ]),
    ...DIRECOES.map((d) => [`Terreno a barlavento (S1) — vento a ${d}°`, descricaoS1(e.s1[d]), origem("s1")]),
  ];

  const paragrafos: string[] = [];
  const valores: MemoriaValor[] = [];
  const tabelas: MemoriaTabela[] = [{ titulo: "Dados de entrada e origem", colunas: ["Dado", "Valor", "Origem"], linhas }];
  if (calculado(r)) {
    const g = r.geometria;
    paragrafos.push(
      `Arco circular de raio R = ${fx(g.R, 2)} m, semiângulo α0 = ${fx(g.alfa0 * GRAUS, 2)}°, comprimento do arco ` +
        `${fx(g.comprimentoArco, 2)} m e topo em z = h + f = ${fx(g.H, 2)} m.`,
    );
    valores.push(
      {
        simbolo: "R",
        descricao: "Raio do arco",
        valor: `${fx(g.R, 2)} m`,
        formula: "R = (b²/4 + f²)/(2f)",
        substituicao: `(${fx(g.b, 2)}²/4 + ${fx(g.f, 2)}²)/(2·${fx(g.f, 2)})`,
      },
      { simbolo: "α0", descricao: "Semiângulo do arco", valor: `${fx(g.alfa0 * GRAUS, 2)}°`, formula: "α0 = arcsen(b/(2R))" },
      { descricao: "Comprimento do arco", valor: `${fx(g.comprimentoArco, 2)} m`, formula: "2·R·α0" },
      { simbolo: "H", descricao: "Topo do arco (altura do q)", valor: `${fx(g.H, 2)} m`, formula: "H = h + f" },
      { simbolo: "f/b", descricao: "Relação flecha / vão", valor: fx(g.fb, 3) },
      { simbolo: "h/b", descricao: "Relação altura do arranque / vão", valor: fx(g.hb, 3) },
      { simbolo: "a/b", descricao: "Relação comprimento / vão (campo dos ensaios: 0,5 < a/b < 3)", valor: fx(g.ab, 3) },
      ...(fechado
        ? []
        : [
            {
              simbolo: "tgθeq",
              descricao: "Inclinação da duas águas equivalente (caso para baixo)",
              valor: fx((2 * g.f) / g.b, 3),
              formula: "tgθeq = 2f/b",
            },
          ]),
    );
    tabelas.push({
      titulo: "Partes do arco (seis partes iguais em ângulo, a partir de y = 0)",
      colunas: ["Parte", "s ao longo do arco (m)", "Corda (m)", "φ (°)", "Início (y; z) (m)", "Fim (y; z) (m)"],
      linhas: g.partes.map((p) => [
        p.parte,
        `${fx(p.s0, 2)}–${fx(p.s1, 2)}`,
        fx(p.corda, 3),
        fmtSinal(p.phi * GRAUS, 2),
        `${fx(p.y0, 2)}; ${fx(p.z0, 2)}`,
        `${fx(p.y1, 2)}; ${fx(p.z1, 2)}`,
      ]),
    });
  }

  const confirmados = secaoConfirmados(ctx, ROTULO_ITEM_CONFIRMAVEL_GALPAO);
  return {
    titulo: "Dados de entrada",
    paragrafos: [...paragrafos, ...(confirmados.paragrafos ?? [])],
    valores,
    tabelas: [...tabelas, ...(confirmados.tabelas ?? []).map((t) => ({ ...t, titulo: "Itens confirmados pelo engenheiro" }))],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 4 (5 com a seção das leituras): Vk e q — a seção do galpão sobre o galpão de duas águas de mesmo a, b, h e flecha como
// cumeeira (q no topo, z = h + f, D8); no aberto sem as faixas das paredes.

function entradaDoQ(e: EntradaArco): EntradaGalpao {
  return {
    v0: e.v0,
    s1: e.s1,
    categoria: e.categoria,
    classe: e.classe,
    grupoS3: e.grupoS3,
    reduzirS3Vedacao: e.reduzirS3Vedacao,
    cobertura: "duas_aguas",
    a: e.a,
    b: e.b,
    h: e.h,
    platibanda: 0,
    inclinacao: { modo: "altura", valor: e.f },
    espacamentoPorticos: e.espacamentoPorticos,
    tercasCobertura: e.tercasCobertura,
    tercasFechamento: e.tercasFechamento,
    cpi: e.cpi,
    modoQ: "topo",
    cortes: [],
    ct: e.ct,
    altaTurbulencia: false,
  };
}

function secaoVkQ(e: EntradaArco, r: ResultadoArco): MemoriaSecao {
  if (!calculado(r)) return { titulo: "Vk e q", paragrafos: [`Sem Vk e q: ${SEM_CALCULO}`] };
  const qVedacao = Object.fromEntries(DIRECOES.map((d) => [d, r.q![d].vedacao])) as Record<Direcao, FaixaQ>;
  return secaoVkQGalpao(entradaDoQ(e), {
    geometria: geometriaDasColunas(e),
    qVedacao,
    semParedes: e.condicao === "aberto",
  });
}

// ---------------------------------------------------------------------------------------------------------------
// 5 (6 com a seção das leituras): coeficientes, pressões e esforços

const rotuloPartes = (partes: Parte[]) => (partes.length === 1 ? `${partes[0]}` : `${partes[0]}–${partes[partes.length - 1]}`);

/** Linhas dos panos: uma por parte em 90°/270°; em 0°/180° as seis partes de uma faixa (mesmo c) numa linha só. */
function linhasDosPanos(caso: CasoArco): (string | number)[][] {
  const paralelo = caso.direcao === 0 || caso.direcao === 180;
  const grupos: { partes: Parte[]; pano: PanoArco }[] = [];
  for (const p of caso.panos) {
    const ultimo = grupos[grupos.length - 1];
    if (paralelo && ultimo && ultimo.pano.x0 === p.x0 && ultimo.pano.x1 === p.x1 && Math.abs(ultimo.pano.c - p.c) < EPS) {
      ultimo.partes.push(p.parte);
    } else {
      grupos.push({ partes: [p.parte], pano: p });
    }
  }
  return grupos.map(({ partes, pano }) => [
    rotuloPartes(partes),
    `${fx(pano.x0, 2)}–${fx(pano.x1, 2)}`,
    fmtSinal(pano.c, 2),
    sentidoNoArco(pano.c, caso.tipo),
    fx(caso.q / 1000, 3),
    kNm2(pano.pressao),
  ]);
}

/** Grupo de pórticos mais carregado do caso (maior |w| numa corda): é o desenhado no corte. */
function grupoMaisCarregado(grupos: { cargas: CargaArco[] }[]): number {
  let melhor = -1;
  let maior = -Infinity;
  grupos.forEach((g, i) => {
    const m = Math.max(0, ...g.cargas.map((c) => Math.abs(c.w)));
    if (m > maior) {
      maior = m;
      melhor = i;
    }
  });
  return melhor;
}

/** Retângulo de uma zona ou ação local de parede/empena; a empena sobe ao topo do arco e é recortada pelo perfil. */
const retDoArco = (s: Superficie, ret: Ret) =>
  s.startsWith("empena") ? `${textoDoRet(s, ret)} (recortado pelo perfil do arco)` : textoDoRet(s, ret);

const sentidoDaParede = (p: number) =>
  Math.abs(p) < EPS ? "sem carga" : p > 0 ? "sobrepressão, empurra a superfície" : "sucção, puxa a superfície";

function tabelasDasTabelas15e16(e: EntradaArco, r: ResultadoArco): { tabelas: MemoriaTabela[]; paragrafos: string[] } {
  const g = r.geometria;
  const { cpe } = tab15(g.fb, g.hb);
  const quarto = e.a / 4;
  return {
    tabelas: [
      {
        titulo: `Tabela 15 — cpe por parte, contada a partir do barlavento (f/b = ${fx(g.fb, 3)}; h/b = ${fx(g.hb, 3)})`,
        colunas: ["Parte (do barlavento)", "1", "2", "3", "4", "5", "6"],
        linhas: [["cpe", ...cpe.map((v) => fmtSinal(v, 2))]],
      },
      {
        titulo: "Tabela 16 — cpe com o vento paralelo à geratriz (quatro faixas iguais de a/4 a partir do barlavento)",
        colunas: ["Faixa", "Trecho a partir do barlavento (m)", "cpe"],
        linhas: (
          [
            ["A1 + A2", "A"],
            ["B", "B"],
            ["C", "C"],
            ["D1 + D2", "D"],
          ] as const
        ).map(([rotulo, faixa], k) => [rotulo, `${fx(k * quarto, 2)}–${fx((k + 1) * quarto, 2)}`, fmtSinal(TAB16[faixa], 2)]),
      },
    ],
    paragrafos: [
      `Tabela 17 (ação local): A1 e D1 = ${fmtSinal(TAB17_LOCAL, 2)}, com o cpi de cada caso, em faixas de 0,1·b = ` +
        `${fx(0.1 * e.b, 2)} m nas duas extremidades do comprimento a, nos casos de 0° e 180°. Vale só para telhas e terças ` +
        "dos vãos extremos, nunca para o pórtico nem para os panos.",
    ],
  };
}

function esforcosDosCasos(e: EntradaArco, r: ResultadoArco): Omit<MemoriaSecao, "titulo"> {
  const g = r.geometria;
  const fechado = e.condicao === "fechado";
  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  const nomeDosPorticos = (porticos: number[]) => porticos.map((k) => `${k + 1} (${fx(posicoes[k]!.x, 2)} m)`).join("; ");
  const tabelas: MemoriaTabela[] = [];
  const imagens: MemoriaImagem[] = [];
  const paragrafos: string[] = [
    "Cada caso de carga é independente. Por caso: corte do pórtico mais carregado, panos com o coeficiente e o sentido, " +
      `pórticos por grupo e as forças nos nós das terças${fechado ? ", e as zonas das paredes, as ações locais e as colunas" : ""}; ` +
      "depois a envoltória por corda, as terças, as telhas e o atrito.",
    "Panos: cada parte entre os trechos de x é um pano plano na corda, com a pressão uniforme normal. No pórtico, a carga " +
      "normal de cada corda é w = c·q da estrutura·largura de influência (constante na corda); Fh e Fv são as componentes " +
      "por metro de corda. Os grupos juntam os pórticos de mesma carga e mesma largura.",
  ];

  if (fechado && r.paredes) {
    const { trocouEixos } = paraGalpaoDasParedes(e);
    paragrafos.push(
      trocouEixos
        ? `Paredes: como a < b, foram calculadas como o galpão de duas águas com os eixos trocados, a′ = max(a, b) = ` +
            `${fx(Math.max(e.a, e.b), 2)} m e b′ = min(a, b) = ${fx(Math.min(e.a, e.b), 2)} m, mesmo h e a flecha como ` +
            "altura da cumeeira (a Tabela 6 supõe a ≥ b). As letras das zonas da Tabela 6 são as desse galpão girado; " +
            "superfícies, direções e coordenadas já estão nos eixos do arco."
        : "Paredes: pela Tabela 6, como o galpão de duas águas de mesmo a, b e h, com a flecha como altura da cumeeira; cpi " +
            "por 6.3.2, o mesmo de cada caso da cobertura. As paredes y = 0 e y = b são as colunas do pórtico.",
      "Empenas (x = 0 e x = a): as zonas e as ações locais sobem até o topo do arco no trecho; o retângulo escrito é o " +
        "envolvente, recortado pelo perfil do arco.",
    );
  }

  for (const caso of r.casos) {
    const titulo = tituloDoCasoArco(caso);
    const grupos = r.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
    const mais = grupoMaisCarregado(grupos);
    if (mais >= 0) {
      imagens.push({
        titulo: `Corte do pórtico — grupo ${mais + 1}, o mais carregado — ${titulo}`,
        svg: svgArcoCorte(g, grupos[mais]!.cargas, `Corte do pórtico — grupo ${mais + 1} — ${titulo}`, caso.tipo),
      });
    }

    tabelas.push({
      titulo: `Panos — ${titulo}`,
      colunas: [
        "Parte (de y = 0)",
        "Trecho x (m)",
        caso.tipo === "cpi" ? "c = cpe − cpi" : "c",
        "Sentido",
        "q (kN/m²)",
        "Pressão kN/m² (tf/m²)",
      ],
      linhas: linhasDosPanos(caso),
    });

    if (grupos.length > 0) {
      tabelas.push({
        titulo: `Pórticos — ${titulo}`,
        colunas: [
          "Grupo",
          "Pórticos (nº e posição x)",
          "Largura de influência (m)",
          "Corda (parte)",
          "w kN/m (tf/m)",
          "Sentido",
          "Fh kN/m (tf/m)",
          "Fv kN/m (tf/m)",
        ],
        linhas: grupos.flatMap((gr, i) =>
          gr.cargas.map((cg) => [
            i + 1,
            nomeDosPorticos(gr.porticos),
            fx(gr.largura, 2),
            cg.parte,
            kNm(cg.w),
            sentidoNoArco(cg.w, caso.tipo),
            comPalavras(kNm(cg.fh), sentidoFh(cg.fh)),
            comPalavras(kNm(cg.fv), sentidoFv(cg.fv)),
          ]),
        ),
      });
      const colunas = grupos.flatMap((gr, i) =>
        gr.colunas.flatMap((cb) =>
          cb.trechos.map((t) => [
            i + 1,
            nomeDosPorticos(gr.porticos),
            rotuloBarra(cb.barra, "duas_aguas"),
            `${fx(t.de, 2)}–${fx(t.ate, 2)}`,
            kNm(t.kNm),
            sentidoDaParede(t.kNm),
          ]),
        ),
      );
      if (colunas.length > 0) {
        tabelas.push({
          titulo: `Colunas — ${titulo}`,
          colunas: ["Grupo", "Pórticos (nº e posição x)", "Coluna", "Trecho da coluna z (m)", "Carga kN/m (tf/m)", "Sentido"],
          linhas: colunas,
        });
      }
    }

    const nos = r.nos.filter((n) => n.caso === caso.id);
    if (nos.some((n) => n.nos.length > 0)) {
      tabelas.push({
        titulo: `Nós — ${titulo}`,
        colunas: ["Grupo", "s ao longo do arco (m)", "Força normal kN (tf)", "Sentido", "Fh kN (tf)", "Fv kN (tf)"],
        linhas: nos.flatMap((n) =>
          n.nos.map((no) => [
            n.grupo + 1,
            fx(no.s, 2),
            kN(no.kN),
            sentidoNoArco(no.kN, caso.tipo),
            comPalavras(kN(no.fh), sentidoFh(no.fh)),
            comPalavras(kN(no.fv), sentidoFv(no.fv)),
          ]),
        ),
      });
    }

    const parede = r.paredes?.casos.find((c) => c.id === caso.id);
    if (parede) {
      tabelas.push({
        titulo: `Zonas das paredes — ${titulo}`,
        colunas: ["Zona", "Superfície", "Retângulo (m)", "q (kN/m²)", "Ce", "cpi", "Ce − cpi", "Pressão kN/m² (tf/m²)", "Sentido"],
        linhas: parede.zonas.map((z) => [
          z.nome,
          rotuloSuperficie(z.superficie, "duas_aguas"),
          retDoArco(z.superficie, z.ret),
          fx(z.q / 1000, 3),
          fmtSinal(z.ce, 2),
          fmtSinal(parede.cpi, 2),
          fmtSinal(z.ce - parede.cpi, 2),
          kNm2(z.pressao),
          sentidoDaParede(z.pressao),
        ]),
      });
      if (parede.locais.length > 0) {
        tabelas.push({
          titulo: `Ações locais das paredes — ${titulo}`,
          colunas: ["Faixa", "Superfície", "Retângulos (m)", "cpe médio", "q vedação (kN/m²)", "cpe − cpi", "Pressão kN/m² (tf/m²)"],
          linhas: parede.locais.map((l) => [
            l.faixa,
            rotuloSuperficie(l.superficie, "duas_aguas"),
            l.rets.map((rt) => retDoArco(l.superficie, rt)).join("; "),
            fmtSinal(l.cpe, 2),
            fx(l.q / 1000, 3),
            fmtSinal(l.cpe - parede.cpi, 2),
            comPalavras(kNm2(l.pressao), sentidoDaParede(l.pressao)),
          ]),
        });
      }
    }
  }

  return { paragrafos, tabelas, imagens };
}

function envoltoriaETercas(e: EntradaArco, r: ResultadoArco): Omit<MemoriaSecao, "titulo"> {
  const tabelas: MemoriaTabela[] = [];
  const paragrafos: string[] = [];
  const tituloPorId = new Map(r.casos.map((c) => [c.id, tituloDoCasoArco(c)]));
  const extremoDaCorda = (v: number) => comPalavras(kNm(v), sentidoDaTerca(v));

  if (r.envoltoria.cordas.length > 0) {
    tabelas.push({
      titulo: "Envoltória por corda (maior e menor carga normal entre todos os casos e pórticos)",
      colunas: ["Corda (parte)", "Máxima kN/m (tf/m)", "Mínima kN/m (tf/m)"],
      linhas: r.envoltoria.cordas.map((b) => [b.parte, extremoDaCorda(b.max), extremoDaCorda(b.min)]),
    });
  }
  if (r.envoltoria.colunas.length > 0) {
    tabelas.push({
      titulo: "Envoltória por coluna (maior e menor carga entre todos os casos e pórticos)",
      colunas: ["Coluna", "Máxima kN/m (tf/m)", "Mínima kN/m (tf/m)"],
      linhas: r.envoltoria.colunas.map((b) => [
        rotuloBarra(b.barra, "duas_aguas"),
        comPalavras(kNm(b.max), sentidoDaParede(b.max)),
        comPalavras(kNm(b.min), sentidoDaParede(b.min)),
      ]),
    });
  }

  if (r.tercas.length > 0) {
    const casa = (v: number) => (Math.abs(v) < EPS ? "—" : comPalavras(kNm(v), sentidoDaTerca(v)));
    tabelas.push({
      titulo: "Terças da cobertura (envoltória entre os casos, q da vedação)",
      colunas: [
        "s ao longo do arco (m)",
        "Parte",
        "Maior empurrando kN/m (tf/m)",
        "Caso",
        "Maior puxando kN/m (tf/m)",
        "Caso",
        "Vão extremo, empurrando kN/m (tf/m)",
        "Vão extremo, puxando kN/m (tf/m)",
      ],
      linhas: r.tercas.map((t) => [
        fx(t.s, 2),
        Array.isArray(t.parte) ? `${t.parte[0]} e ${t.parte[1]} (divisa)` : t.parte,
        casa(t.baixo),
        tituloPorId.get(t.governa.baixo) ?? "—",
        casa(t.cima),
        tituloPorId.get(t.governa.cima) ?? "—",
        casa(t.baixoExtremo),
        casa(t.cimaExtremo),
      ]),
    });
    paragrafos.push(
      "Terças: c da parte onde a terça está × q da vedação (classe A, no topo, z = h + f) × distância entre terças " +
        `(${fx(e.tercasCobertura, 2)} m, ao longo do arco); a terça na divisa de duas partes toma as duas e, com o vento ` +
        "paralelo à geratriz, todas as faixas da Tabela 16 da sua parte. Cada terça leva a maior carga empurrando e a maior " +
        "puxando; nos vãos extremos entra também a ação local da Tabela 17 com o cpi do caso.",
    );
  }

  if (r.telhas) {
    const aberto = e.condicao === "aberto";
    tabelas.push({
      titulo: "Telhas e fixação (q da vedação)",
      colunas: ["Região", "Sentido", "Pressão kN/m² (tf/m²)"],
      linhas: [
        ["Geral", "Sobrepressão, empurra a telha", kNm2(r.telhas.geral.pressao)],
        ["Geral", "Sucção, puxa a telha", kNm2(r.telhas.geral.succao)],
        ["Vãos extremos (Tabela 17)", "Sucção, puxa a telha", kNm2(r.telhas.extremo.succao)],
      ],
    });
    paragrafos.push(
      "Telhas: a maior sobrepressão e a maior sucção entre os panos de todos os casos, com o q da vedação" +
        (aberto
          ? "; no aberto entra também o ±2,0 de 7.2.6 com o maior q da vedação entre as direções."
          : "; nos vãos extremos, a ação local da Tabela 17 com o cpi, quando é mais severa."),
    );
  }

  return { paragrafos, tabelas };
}

function complementos(e: EntradaArco, r: ResultadoArco): Omit<MemoriaSecao, "titulo"> {
  const paragrafos: string[] = [];
  const tabelas: MemoriaTabela[] = [];
  const valores: MemoriaValor[] = [];
  const atrito = r.atrito;

  if (atrito?.metodo === "6.1.5" && atrito.direcoes.length > 0) {
    tabelas.push({
      titulo: "Atrito (6.1.5)",
      colunas: ["Vento", "ℓ1 (m)", "ℓ2 (m)", "h (m)", "Entra na análise", "Telhado kN (tf)", "Paredes kN (tf)", "Total kN (tf)"],
      linhas: atrito.direcoes.map((a) => [
        `${a.direcao}°`,
        fx(a.l1, 2),
        fx(a.l2, 2),
        fx(e.h, 2),
        a.exige ? "Sim" : "Não",
        a.exige ? kN(a.telhado) : "—",
        a.exige ? kN(a.paredes) : "—",
        a.exige ? kN(a.total) : "—",
      ]),
    });
    paragrafos.push(
      `Atrito (6.1.5): como no galpão, com Ct = ${fmtNum(e.ct, 2)} e o q da estrutura da direção, nas direções em que entra ` +
        "na análise; força na direção do vento, à parte das cargas dos pórticos e das pressões: aplique-a à parte.",
    );
  }

  if (atrito?.metodo === "7.2.2" && atrito.direcoes.length > 0) {
    tabelas.push({
      titulo: "Atrito (7.2.2) — vento paralelo à geratriz",
      colunas: ["Vento", "q (kN/m²)", "Ft kN (tf)", "Pórticos", "Pórticos (nº e posição x)", "Largura de influência (m)", "Por pórtico kN (tf)"],
      linhas: atrito.direcoes.flatMap((a) =>
        gruposDoAtrito(a.porPortico, e.a).map((gr) => [
          `${a.direcao}°`,
          fx(a.q / 1000, 3),
          kN(a.ft / 1000),
          gr.rotulo,
          gr.porticos.map((k) => `${k + 1} (${fx(a.porPortico[k]!.x, 2)} m)`).join("; "),
          fx(gr.largura, 2),
          kN(gr.ft / 1000),
        ]),
      ),
    });
    for (const a of atrito.direcoes) {
      valores.push({
        simbolo: "Ft",
        descricao: `Atrito — vento a ${a.direcao}°`,
        valor: kN(a.ft / 1000),
        formula: "Ft = 0,5·q·a·b",
        substituicao: `0,5 · ${fx(a.q / 1000, 3)} · ${fx(e.a, 2)} · ${fx(e.b, 2)}`,
      });
    }
    paragrafos.push(
      "Atrito com o vento paralelo à geratriz (0° e 180°, 7.2.2): Ft = 0,5·q·a·b, com a e b em planta e o q da estrutura da " +
        "direção; a parte de cada pórtico é Ft × largura de influência ÷ a, então o pórtico de extremidade leva meio vão. " +
        "Não está nas cargas dos pórticos nem nas pressões: aplique-o à parte.",
    );
  }

  if (e.condicao === "aberto") {
    if (r.abas.length > 0) {
      tabelas.push({
        titulo: "Abas (7.2.5)",
        colunas: ["Vento", "Borda", "Tipo", "Coeficiente", "Altura da aba (m)", "Pressão kN/m² (tf/m²)", "Por metro de borda kN/m (tf/m)"],
        linhas: r.abas.map((ab) => [
          `${ab.direcao}°`,
          ROTULO_BORDA_ABA[ab.borda],
          ROTULO_TIPO_ABA[ab.tipo],
          fmtNum(ab.coef, 2),
          fx(ab.altura, 2),
          kNm2(ab.pressao),
          kNm(ab.porMetro),
        ]),
      });
      paragrafos.push(
        "Abas (7.2.5): perpendicular ao vento, 1,3·q a barlavento e 0,8·q a sotavento; paralela ao vento, 0,05·q, aplicada " +
          "a meia altura. q da estrutura da direção; a força por metro de borda é a pressão × a altura da aba.",
      );
    } else {
      paragrafos.push("Abas (7.2.5): sem aba nas bordas da cobertura.");
    }
  }

  const fechamento = r.paredes?.tercasFechamento ?? [];
  if (fechamento.length > 0) {
    tabelas.push({
      titulo: "Terças de fechamento (envoltória entre os casos, q da vedação)",
      colunas: [
        "Parede",
        "z (m)",
        "Tipo",
        "Sobrepressão máx. kN/m² (tf/m²)",
        "Sucção máx. kN/m² (tf/m²)",
        "Carga máx. kN/m (tf/m)",
        "Carga mín. kN/m (tf/m)",
      ],
      linhas: fechamento.map((t) => [
        ROTULO_SUPERFICIE[t.parede],
        fx(t.z, 2),
        t.tipo,
        kNm2(t.pressaoMax),
        kNm2(t.succaoMax),
        kNm(t.kNmMax),
        kNm(t.kNmMin),
      ]),
    });
    paragrafos.push(
      `Terças de fechamento das paredes y = 0 e y = b, a cada ${fx(e.tercasFechamento, 2)} m, como no galpão: a zona e a ` +
        "ação local que tocam a terça, pelo caso mais desfavorável, com o q da vedação.",
    );
  }

  return { paragrafos, tabelas, valores };
}

function secaoEsforcos(e: EntradaArco, r: ResultadoArco): MemoriaSecao {
  const metodo = linhasDoMetodoArco(e.condicao);
  if (!calculado(r)) {
    return { titulo: "Coeficientes, pressões e esforços", paragrafos: [...metodo, `Nenhum caso de carga: ${SEM_CALCULO}`] };
  }
  const t1516 = tabelasDasTabelas15e16(e, r);
  const partes = [esforcosDosCasos(e, r), envoltoriaETercas(e, r), complementos(e, r)];
  return {
    titulo: "Coeficientes, pressões e esforços",
    paragrafos: [...metodo, ...t1516.paragrafos, ...partes.flatMap((p) => p.paragrafos ?? [])],
    valores: partes.flatMap((p) => p.valores ?? []),
    tabelas: [...t1516.tabelas, ...partes.flatMap((p) => p.tabelas ?? [])],
    imagens: partes.flatMap((p) => p.imagens ?? []),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 6 e 7 (7 e 8 com a seção das leituras): limites e notas

function secaoLimites(e: EntradaArco, r: ResultadoArco, leituras: Leitura[]): MemoriaSecao {
  return {
    titulo: "Limites de validade",
    paragrafos: [
      "Este cálculo vale para a cobertura em arco de seção circular (6.2.3, Tabelas 15 a 17), fechada com paredes (Tabela 6, " +
        "cpi por 6.3.2) ou aberta, pela extensão de 7.2 com cpi +0,8 e −0,3. A Tabela 15 é lida por interpolação dupla " +
        "(h/b em cada linha de f/b, depois f/b); fora da região tabelada vale a linha extrema mais próxima, e a leitura fica na " +
        "seção das leituras para o responsável técnico aprovar. O campo dos ensaios de 6.2.3 é 0,5·b < a < 3·b.",
      "Não cobre: arco parabólico, ogival ou de outra forma, as Tabelas 18 a 20 e as faixas da Fig. 8, os suportes do arco " +
        "aberto, placas acima ou abaixo da cobertura, reticulados expostos, nem análise dinâmica.",
    ],
    notas: [
      ...(e.condicao === "fechado"
        ? [
            "Cada hipótese de cpi é um caso de carga independente: os casos não se somam, e a envoltória sai só nos esforços " +
              "(pórtico e terças), nunca nos coeficientes.",
          ]
        : []),
      // O aviso que virou leitura já está, por extenso, na seção das leituras.
      ...avisosSemLeituras(r.avisos, leituras).map((a) => `Aviso: ${a}`),
      ...r.pendencias.map((p) => `Pendência: ${p.mensagem}`),
    ],
  };
}

function secaoNotas(e: EntradaArco): MemoriaSecao {
  return {
    titulo: "Notas e responsabilidade técnica",
    notas: [
      "Cada caso de carga é independente: a envoltória é tomada nos esforços do modelo, nunca nos coeficientes.",
      "Pórtico: lance a carga normal w de cada corda (ou as componentes Fh e Fv por metro de corda) no sentido escrito; quem " +
        "modela só barras pode usar as forças nos nós das terças. A ação local da Tabela 17 não entra no pórtico.",
      "Terças e telhas: q da vedação (classe A, no topo, z = h + f) e a distância inteira entre terças como largura de " +
        "influência, também nos arranques, a favor da segurança.",
      e.condicao === "fechado"
        ? "O atrito (6.1.5) é à parte das cargas dos pórticos; as ações locais das paredes valem para a vedação, a terça de " +
          "fechamento e a fixação, não para o pórtico."
        : "O atrito (7.2.2) e as abas (7.2.5) são à parte das cargas dos pórticos; o ±2,0 de 7.2.6 é só da telha e da fixação.",
      "O responsável técnico deve conferir os dados de entrada, a condição, os casos de carga e os resultados antes de " +
        "usá-los no projeto (ART/RRT).",
    ],
  };
}

/** Memória do estudo de vento em cobertura em arco. */
export function memoriaArco(
  e: EntradaArco,
  r: ResultadoArco,
  ctx: ContextoMemoriaVento,
  base: BaseMemoriaVento,
): MemoriaDoc {
  const secoes: MemoriaSecao[] = [
    secaoObjetivo(e),
    secaoBase(e),
    secaoEntrada(e, r, ctx),
    // Antes dos resultados, só com alguma leitura (spec da fase 3 §3.5).
    ...secoesDasLeituras(ctx.leituras),
    secaoVkQ(e, r),
    secaoEsforcos(e, r),
    secaoLimites(e, r, ctx.leituras?.lista ?? []),
    secaoNotas(e),
  ];
  return montarMemoriaBase({
    ...base,
    subtitulo: "Vento em cobertura em arco",
    norma: NORMA,
    secoes: numerar(secoes),
  });
}
