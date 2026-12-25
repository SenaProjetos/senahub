/**
 * Memória de cálculo do vento em galpão (NBR 6123:2023), seções da spec 6.2: objetivo, base e convenção de sinais, dados
 * de entrada, Vk e q, coeficientes/pressões/esforços por caso de carga, limites de validade e notas. Puro: monta o
 * `MemoriaDoc` a partir da entrada e do resultado do motor (`calcularGalpao`); os desenhos vêm de
 * `memoria/diagramas/vento-galpao-*`. Nenhum trecho do texto da norma além do nome das seções e dos valores.
 *
 * Pressões do motor em N/m²; a memória mostra kN/m² com tf/m² entre parênteses (`fmtKnTf`). Memória com pendência de
 * entrada é barrada em `export-util`: aqui o resultado sem casos (`qVedacao` nulo) não quebra, só sai vazio.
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
import { svgGalpaoCorte } from "../../../../memoria/diagramas/vento-galpao-corte";
import { svgGalpaoPlanta } from "../../../../memoria/diagramas/vento-galpao-planta";
import { pressaoDinamica, s3 } from "../../fatores";
import { ROTULO_ITEM_CONFIRMAVEL_GALPAO } from "../../confirmacoes";
import { descricaoS1, secaoConfirmados, type BaseMemoriaVento, type ContextoMemoriaVento } from "../../memoria";
import { s1NoPonto } from "../../s1";
import { DIRECOES, type Direcao } from "../../tipos";
import { qEstrutura } from "../q";
import type { CondicaoCpi, FaixaQ } from "../tipos";
import { fmtKnTf, fmtSinal } from "../unidades";
import type { CasoCarga } from "./casos";
import type { Cobertura, EntradaGalpao } from "./entrada";
import { alturaDeReferencia } from "./geometria";
import { posicoesDosPorticos, type CargaBarra } from "./porticos";
import type { ResultadoGalpao } from "./calcular";
import { ROTULO_SUPERFICIE, rotuloBarra, rotuloSuperficie, textoDoRet, tituloEnvoltoria } from "./rotulos";
import type { Leitura } from "../leituras";
import { secoesDasLeituras } from "../memoria-leituras";
import { avisosSemLeituras } from "./leituras";

const NORMA = "ABNT NBR 6123:2023";
const DIGITADO = "Digitado";
const REDUCAO_S3_VEDACAO = 0.92;

const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");

const ROTULO_COBERTURA: Record<Cobertura, string> = {
  duas_aguas: "duas águas",
  uma_agua: "uma água",
  calha_central: "calha central",
};

/** Tabela da cobertura (a das paredes é sempre a Tabela 6). */
const TABELA_DA_COBERTURA: Record<Cobertura, string> = {
  duas_aguas: "Tabela 7",
  uma_agua: "Tabela 8",
  calha_central: "Tabela 9",
};

const tituloDoCaso = (c: CasoCarga) => `Vento a ${c.direcao}°, ${c.rotuloCpi}`;

const kNm2 = (nPorM2: number, casas = 2) => fmtKnTf(nPorM2 / 1000, casas, "kN/m²");

/** A condição de cpi em palavras (também a do arco fechado). */
export function descricaoCpi(c: CondicaoCpi): string {
  switch (c.tipo) {
    case "duas_faces":
      return `duas faces opostas permeáveis (${c.facesPermeaveis === "empenas" ? "empenas x = 0 e x = a" : "laterais y = 0 e y = b"})`;
    case "quatro_faces":
      return "quatro faces igualmente permeáveis";
    case "estanque":
      return "faces impermeáveis";
    case "barlavento":
      return `abertura dominante a barlavento, proporção de áreas ${fmtNum(c.proporcao, 2)}`;
    case "informado":
      return `valores informados (${c.valores.map((v) => fmtSinal(v, 2)).join("; ")}); justificativa: ${c.justificativa}`;
  }
}

function numerar(secoes: MemoriaSecao[]): MemoriaSecao[] {
  return secoes.map((s, i) => ({ ...s, titulo: `${i + 1}. ${s.titulo}` }));
}

// ---------------------------------------------------------------------------------------------------------------
// 1 e 2: objetivo, base normativa e convenção de sinais

function secaoObjetivo(e: EntradaGalpao): MemoriaSecao {
  return {
    titulo: "Objetivo",
    paragrafos: [
      `Pressões e cargas do vento no galpão de ${ROTULO_COBERTURA[e.cobertura]}, ${fx(e.a, 2)} m × ${fx(e.b, 2)} m ` +
        `e pé-direito ${fx(e.h, 2)} m, conforme a ${NORMA}.`,
      "Para cada caso de carga (direção do vento × hipótese de pressão interna) saem os coeficientes e a pressão de " +
        "cada zona, as cargas nos pórticos transversais por grupo, as forças nos nós, as cargas nas terças de cobertura " +
        "e de fechamento, as ações locais e o atrito.",
    ],
  };
}

function secaoBase(e: EntradaGalpao): MemoriaSecao {
  return {
    titulo: "Base normativa e convenção de sinais",
    paragrafos: [
      `${NORMA}: velocidade básica V0 (5.1), fatores S1 (5.2), S2 (5.3) e S3 (5.4), pressão dinâmica, Tabela 6 ` +
        `(paredes), ${TABELA_DA_COBERTURA[e.cobertura]} (cobertura), pressão interna cpi (6.3.2) e atrito (6.1.5).`,
      "Pressão em cada zona: p = (Ce − cpi)·q. Positivo = sobrepressão (empurra a superfície); negativo = sucção.",
      "Eixos do galpão: X ao longo de a (cumeeira), Y ao longo de b, origem num canto, z a partir do chão. " +
        "Direção 0° = vento no sentido +X (bate na empena x = 0); 90° = +Y (bate na parede y = 0); 180° e 270° os opostos." +
        (e.cobertura === "uma_agua" ? " Uma água: beiral alto em y = 0, h medido no beiral baixo (y = b)." : ""),
      "Pressões em kN/m² e cargas em kN/m, com tf/m² e tf/m entre parênteses (1 kN = 0,101972 tf).",
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 3: dados de entrada

function secaoEntrada(e: EntradaGalpao, r: ResultadoGalpao, ctx: ContextoMemoriaVento): MemoriaSecao {
  const origem = (chave: string) => ctx.origem[chave] ?? DIGITADO;
  const calha = e.cobertura === "calha_central";
  const inclinacao = (() => {
    const v = fmtNum(e.inclinacao.valor, 3);
    return e.inclinacao.modo === "graus" ? `${v}°` : e.inclinacao.modo === "porcento" ? `${v}%` : `${v} m (altura c)`;
  })();
  const linhas: (string | number)[][] = [
    ["Velocidade básica V0", `${fmtNum(e.v0, 2)} m/s`, origem("v0")],
    ["Categoria de rugosidade", e.categoria, origem("categoria")],
    ["Classe (estrutura principal)", e.classe, origem("classe")],
    ["Grupo do fator S3", `Grupo ${e.grupoS3} (S3 = ${fx(s3(e.grupoS3), 2)})`, origem("grupoS3")],
    ["0,92·S3 na vedação", e.reduzirS3Vedacao ? "Sim" : "Não", origem("reduzirS3Vedacao")],
    ["Alta turbulência", e.altaTurbulencia ? "Sim" : "Não", origem("altaTurbulencia")],
    ["Cobertura", ROTULO_COBERTURA[e.cobertura], origem("cobertura")],
    ["Comprimento a", `${fx(e.a, 2)} m`, origem("a")],
    ["Largura b", `${fx(e.b, 2)} m`, origem("b")],
    ["Pé-direito h", `${fx(e.h, 2)} m`, origem("h")],
    ...(calha ? [["Platibanda h'p", `${fx(e.platibanda ?? 0, 2)} m`, origem("platibanda")]] : []),
    ["Inclinação digitada", inclinacao, origem("inclinacao")],
    ["Espaçamento dos pórticos", `${fx(e.espacamentoPorticos, 2)} m`, origem("espacamentoPorticos")],
    ["Espaçamento das terças de cobertura", `${fx(e.tercasCobertura, 2)} m`, origem("tercasCobertura")],
    ["Espaçamento das terças de fechamento", `${fx(e.tercasFechamento, 2)} m`, origem("tercasFechamento")],
    ["Pressão interna (cpi)", descricaoCpi(e.cpi), origem("cpi")],
    [
      "q das paredes",
      e.modoQ === "topo"
        ? "uma faixa só, avaliada no topo"
        : `por faixa de altura${e.cortes.length > 0 ? ` (cortes em ${e.cortes.map((z) => `${fmtNum(z, 2)} m`).join("; ")})` : ""}`,
      origem("modoQ"),
    ],
    ["Coeficiente de atrito Ct", fmtNum(e.ct, 2), origem("ct")],
    ...DIRECOES.map((d) => [`Terreno a barlavento (S1) — vento a ${d}°`, descricaoS1(e.s1[d]), origem("s1")]),
  ];

  const g = r.geometria;
  const valores: MemoriaValor[] = [
    { simbolo: "θ", descricao: "Inclinação da cobertura", valor: `${fx(g.theta, 2)}°` },
    { simbolo: "i", descricao: "Inclinação em porcento", valor: `${fx(g.i, 2)}%` },
    { simbolo: "c", descricao: calha ? "Profundidade da calha abaixo do beiral" : "Desnível da cobertura", valor: `${fx(g.c, 2)} m` },
    {
      simbolo: "H",
      descricao: calha ? "Topo da platibanda" : "Ponto mais alto da cobertura",
      valor: `${fx(g.H, 2)} m`,
    },
    { simbolo: "h/b", descricao: "Relação pé-direito / largura", valor: fx(g.hb, 3) },
    { simbolo: "a/b", descricao: "Relação comprimento / largura", valor: fx(g.ab, 3) },
    { simbolo: "x1", descricao: "Comprimento das zonas de canto", valor: `${fx(g.x1, 2)} m`, formula: "x1 = min(max(b/3; a/4); 2h)" },
    { simbolo: "y", descricao: "Largura das faixas de oitão", valor: `${fx(g.y, 2)} m`, formula: "y = min(h; 0,15·b)" },
    {
      descricao: "Largura da faixa de cpe médio das paredes",
      valor: `${fx(g.faixaCpeParede, 2)} m`,
      formula: "min(0,2·b; h)",
    },
  ];

  const confirmados = secaoConfirmados(ctx, ROTULO_ITEM_CONFIRMAVEL_GALPAO);
  return {
    titulo: "Dados de entrada",
    paragrafos: [...(confirmados.paragrafos ?? [])],
    valores,
    tabelas: [
      { titulo: "Dados de entrada e origem", colunas: ["Dado", "Valor", "Origem"], linhas },
      ...(confirmados.tabelas ?? []).map((t) => ({ ...t, titulo: "Itens confirmados pelo engenheiro" })),
    ],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 4 (5 com a seção das leituras, que entra antes): Vk e q

const linhaDeFaixa = (rotulo: string, f: FaixaQ): (string | number)[] => [
  rotulo,
  `${fx(f.z0, 2)}–${fx(f.z1, 2)}`,
  fx(f.s2, 3),
  fx(f.vk, 2),
  fx(f.q, 1),
  fx(f.q / 1000, 3),
];

/**
 * Seção "Vk e q" do galpão; com `r.semParedes`, sem as faixas das paredes. A cobertura isolada a reaproveita nos dois
 * métodos: lê só a geometria, o q da vedação e `semParedes`, por isso o tipo pede só esses campos.
 */
export function secaoVkQGalpao(
  e: EntradaGalpao,
  r: Pick<ResultadoGalpao, "geometria" | "qVedacao" | "semParedes">,
): MemoriaSecao {
  const q = r.qVedacao;
  if (!q) {
    return {
      titulo: "Vk e q",
      paragrafos: ["Sem Vk e q: a entrada tem pendências e nada foi calculado (veja a seção Limites de validade)."],
    };
  }
  const g = r.geometria;
  // Alturas de referência do q: a regra única do motor (`alturaDeReferencia`).
  const { cobertura: hq, paredes: hParedes } = alturaDeReferencia(g, e.cobertura);
  const s3Estrutura = s3(e.grupoS3);
  const s3Vedacao = s3Estrutura * (e.reduzirS3Vedacao ? REDUCAO_S3_VEDACAO : 1);

  const tabelas: MemoriaTabela[] = [];
  const valores: MemoriaValor[] = [];
  for (const d of DIRECOES) {
    const est = qEstrutura(e, d, e.modoQ, e.cortes, hParedes, hq);
    tabelas.push({
      titulo: `Vk e q — vento a ${d}°`,
      colunas: ["Superfície", "Faixa z (m)", "S2", "Vk (m/s)", "q (N/m²)", "q (kN/m²)"],
      linhas: [
        ...(r.semParedes ? [] : est.paredes.map((f) => linhaDeFaixa("Parede (estrutura principal)", f))),
        linhaDeFaixa("Cobertura (estrutura principal)", est.cobertura),
        linhaDeFaixa("Vedação, telha, terça e fixação (classe A)", q[d]),
      ],
    });
    const s1 = s1NoPonto(e.s1[d], hq);
    for (const [rotulo, faixa, s3Valor] of [
      ["cobertura", est.cobertura, s3Estrutura],
      ["vedação", q[d], s3Vedacao],
    ] as const) {
      valores.push(
        {
          simbolo: "Vk",
          descricao: `Vento a ${d}° — ${rotulo}, em z = ${fx(hq, 2)} m`,
          valor: `${fx(faixa.vk, 2)} m/s`,
          formula: "Vk = V0·S1·S2·S3",
          substituicao: `${fmtNum(e.v0, 2)}·${fx(s1, 3)}·${fx(faixa.s2, 3)}·${fx(s3Valor, 3)}`,
        },
        {
          simbolo: "q",
          descricao: `Vento a ${d}° — ${rotulo}`,
          valor: `${fx(pressaoDinamica(faixa.vk), 1)} N/m²`,
          formula: "q = 0,613·Vk²",
          substituicao: `0,613 · ${fx(faixa.vk, 2)}²`,
        },
      );
    }
  }
  return {
    titulo: "Vk e q",
    paragrafos: [
      "Estrutura principal (panos das zonas e pórticos): classe escolhida; " +
        (r.semParedes
          ? ""
          : "paredes " +
            (e.modoQ === "topo" ? "numa faixa só, avaliada no topo" : "por faixa de altura, cada faixa avaliada no topo dela") +
            "; ") +
        `cobertura sempre em z = ${fx(hq, 2)} m. Vedação, telha, terça e fixação: classe A, em z = ${fx(hq, 2)} m` +
        (e.reduzirS3Vedacao ? ", com S3 × 0,92." : "."),
      ...(e.cobertura === "calha_central"
        ? ["Calha central: o S2 é calculado na altura do beiral h (topo das paredes); a calha fica abaixo dele."]
        : []),
    ],
    valores,
    tabelas,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 5 (6 com a seção das leituras): coeficientes, pressões e esforços

/** Grupo de pórticos mais carregado do caso (maior |kN/m| em qualquer trecho): é o desenhado no corte. */
function grupoMaisCarregado(grupos: { porticos: number[]; cargas: CargaBarra[] }[]): number {
  let melhor = -1;
  let maior = -Infinity;
  grupos.forEach((g, i) => {
    const m = Math.max(0, ...g.cargas.flatMap((c) => c.trechos.map((t) => Math.abs(t.kNm))));
    if (m > maior) {
      maior = m;
      melhor = i;
    }
  });
  return melhor;
}

/**
 * Seção "Coeficientes, pressões e esforços" do galpão. Com `r.semParedes` o resultado já vem sem zonas de parede, colunas,
 * terças de fechamento e atrito (as tabelas vazias não saem); muda só o texto que fala delas.
 */
export function secaoEsforcosGalpao(e: EntradaGalpao, r: ResultadoGalpao): MemoriaSecao {
  const g = r.geometria;
  const cobertura = e.cobertura;
  const tabelas: MemoriaTabela[] = [];
  const imagens: MemoriaImagem[] = [];
  const paragrafos: string[] = [];

  if (r.casos.length === 0) {
    return {
      titulo: "Coeficientes, pressões e esforços",
      paragrafos: ["Nenhum caso de carga calculado: a entrada tem pendências (veja a seção Limites de validade)."],
    };
  }
  paragrafos.push(
    "Cada hipótese de pressão interna é um caso de carga independente. Por caso: planta das zonas, corte do pórtico " +
      "mais carregado, tabela de zonas, ações locais, grupos de pórticos e nós; depois a envoltória por barra, as " +
      (r.semParedes ? "terças da cobertura." : "terças e o atrito."),
  );

  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  const origensDoCe = new Map<Direcao, string[]>();
  for (const caso of r.casos) {
    const lista = origensDoCe.get(caso.direcao) ?? [];
    for (const z of caso.zonas) {
      const linha = `${z.nome}: ${z.origem}`;
      if (!lista.includes(linha)) lista.push(linha);
    }
    origensDoCe.set(caso.direcao, lista);
  }

  for (const caso of r.casos) {
    const titulo = tituloDoCaso(caso);
    const grupos = r.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
    imagens.push({ titulo: `Planta das zonas — ${titulo}`, svg: svgGalpaoPlanta(caso, g) });
    const mais = grupoMaisCarregado(grupos);
    if (mais >= 0) {
      imagens.push({
        titulo: `Corte do pórtico — grupo ${mais + 1}, o mais carregado — ${titulo}`,
        svg: svgGalpaoCorte(g, cobertura, grupos[mais]!.cargas, `Corte do pórtico — grupo ${mais + 1} — ${titulo}`),
      });
    }

    tabelas.push({
      titulo: `Zonas — ${titulo}`,
      colunas: ["Zona", "Superfície", "Retângulo (m)", "q (kN/m²)", "Ce", "cpi", "Ce − cpi", "Pressão kN/m² (tf/m²)"],
      linhas: caso.zonas.map((z) => [
        z.nome,
        rotuloSuperficie(z.superficie, cobertura),
        textoDoRet(z.superficie, z.ret),
        fx(z.q / 1000, 3),
        fmtSinal(z.ce, 2),
        fmtSinal(caso.cpi, 2),
        fmtSinal(z.ce - caso.cpi, 2),
        kNm2(z.pressao),
      ]),
    });

    if (caso.locais.length > 0) {
      tabelas.push({
        titulo: `Ações locais — ${titulo}`,
        colunas: [
          "Faixa",
          "Superfície",
          "Retângulos (m)",
          "cpe médio",
          "q vedação (kN/m²)",
          "cpe − cpi",
          "Pressão kN/m² (tf/m²)",
        ],
        linhas: caso.locais.map((l) => [
          l.faixa,
          rotuloSuperficie(l.superficie, cobertura),
          l.rets.map((rt) => textoDoRet(l.superficie, rt)).join("; "),
          fmtSinal(l.cpe, 2),
          fx(l.q / 1000, 3),
          fmtSinal(l.cpe - caso.cpi, 2),
          kNm2(l.pressao),
        ]),
      });
    }

    if (grupos.length > 0) {
      tabelas.push({
        titulo: `Pórticos — ${titulo}`,
        colunas: ["Grupo", "Pórticos (nº e posição x)", "Barra", "Trecho da barra (m)", "Carga kN/m (tf/m)"],
        linhas: grupos.flatMap((gr, i) =>
          gr.cargas.flatMap((cb) =>
            cb.trechos.map((t) => [
              i + 1,
              gr.porticos.map((k) => `${k + 1} (${fx(posicoes[k]!.x, 2)} m)`).join("; "),
              rotuloBarra(cb.barra, cobertura),
              `${fx(t.de, 2)}–${fx(t.ate, 2)}`,
              fmtKnTf(t.kNm, 3, "kN/m"),
            ]),
          ),
        ),
      });
    }

    const nos = r.nos.filter((n) => n.caso === caso.id);
    if (nos.length > 0) {
      tabelas.push({
        titulo: `Nós — ${titulo}`,
        colunas: ["Grupo", "Barra", "Posição na barra (m)", "Força kN (tf)"],
        linhas: nos.flatMap((n) =>
          n.nos.map((no) => [n.grupo + 1, rotuloBarra(no.barra, cobertura), fx(no.posicao, 2), fmtKnTf(no.kN, 2, "kN")]),
        ),
      });
    }
  }

  for (const d of DIRECOES) {
    const origens = origensDoCe.get(d);
    if (origens && origens.length > 0) paragrafos.push(`Origem dos Ce — vento a ${d}°: ${origens.join("; ")}.`);
  }

  if (r.envoltoria.length > 0) {
    tabelas.push({
      titulo: tituloEnvoltoria("Envoltória por barra (maior e menor carga entre todos os casos e pórticos)", cobertura),
      colunas: ["Barra", "Máxima kN/m (tf/m)", "Mínima kN/m (tf/m)"],
      linhas: r.envoltoria.map((b) => [
        rotuloBarra(b.barra, cobertura),
        fmtKnTf(b.max, 3, "kN/m"),
        fmtKnTf(b.min, 3, "kN/m"),
      ]),
    });
  }

  if (r.tercasCobertura.length > 0) {
    tabelas.push({
      titulo: tituloEnvoltoria("Terças de cobertura (envoltória entre os casos, q da vedação)", cobertura),
      colunas: [
        "y (m)",
        "Tipo",
        "Sobrepressão máx. kN/m² (tf/m²)",
        "Sucção máx. kN/m² (tf/m²)",
        "Carga máx. kN/m (tf/m)",
        "Carga mín. kN/m (tf/m)",
      ],
      linhas: r.tercasCobertura.map((t) => [
        fx(t.y, 2),
        t.tipo,
        kNm2(t.pressaoMax),
        kNm2(t.succaoMax),
        fmtKnTf(t.kNmMax, 3, "kN/m"),
        fmtKnTf(t.kNmMin, 3, "kN/m"),
      ]),
    });
  }
  if (r.tercasFechamento.length > 0) {
    tabelas.push({
      titulo: tituloEnvoltoria("Terças de fechamento (envoltória entre os casos, q da vedação)", cobertura),
      colunas: [
        "Parede",
        "z (m)",
        "Tipo",
        "Sobrepressão máx. kN/m² (tf/m²)",
        "Sucção máx. kN/m² (tf/m²)",
        "Carga máx. kN/m (tf/m)",
        "Carga mín. kN/m (tf/m)",
      ],
      linhas: r.tercasFechamento.map((t) => [
        ROTULO_SUPERFICIE[t.parede],
        fx(t.z, 2),
        t.tipo,
        kNm2(t.pressaoMax),
        kNm2(t.succaoMax),
        fmtKnTf(t.kNmMax, 3, "kN/m"),
        fmtKnTf(t.kNmMin, 3, "kN/m"),
      ]),
    });
  }

  if (r.atrito.length > 0) {
    // A altura h do atrito é a do motor (`atrito.ts`): o topo da platibanda na calha; na uma água as duas, a do beiral
    // baixo e a do alto; nas duas águas o pé-direito.
    const hDoAtrito =
      cobertura === "calha_central" ? fx(g.H, 2) : cobertura === "uma_agua" ? `${fx(g.h, 2)} e ${fx(g.H, 2)}` : fx(g.h, 2);
    tabelas.push({
      titulo: "Atrito",
      colunas: ["Vento", "ℓ1 (m)", "ℓ2 (m)", "h (m)", "Entra na análise", "Telhado kN (tf)", "Paredes kN (tf)", "Total kN (tf)"],
      linhas: r.atrito.map((a) => [
        `${a.direcao}°`,
        fx(a.l1, 2),
        fx(a.l2, 2),
        hDoAtrito,
        a.exige ? "Sim" : "Não",
        a.exige ? fmtKnTf(a.telhado, 2, "kN") : "—",
        a.exige ? fmtKnTf(a.paredes, 2, "kN") : "—",
        a.exige ? fmtKnTf(a.total, 2, "kN") : "—",
      ]),
    });
    paragrafos.push(
      "Atrito: força na direção do vento, com o q da estrutura principal da direção, nas direções em que entra na " +
        "análise (coluna da tabela); NÃO está nas cargas dos pórticos nem nas pressões das zonas: aplique-a à parte.",
    );
  }

  if (r.diagonais) {
    tabelas.push({
      titulo: "Direções de 45° (uma água) — Ce médio",
      colunas: ["Direção", "Ce lado alto (H)", "Ce lado baixo (L)"],
      linhas:
        r.diagonais.length > 0
          ? r.diagonais.map((dg) => [`${dg.direcao > 0 ? "+45°" : "−45°"}`, fmtSinal(dg.H, 2), fmtSinal(dg.L, 2)])
          : [["fora da tabela", "—", "—"]],
    });
    paragrafos.push(
      "Direções de 45° da uma água: só os Ce da tabela; a pressão não é calculada, aplique (Ce − cpi)·q com o q da direção.",
    );
  }

  return { titulo: "Coeficientes, pressões e esforços", paragrafos, tabelas, imagens };
}

// ---------------------------------------------------------------------------------------------------------------
// 6 e 7 (7 e 8 com a seção das leituras): limites e notas

function secaoLimites(r: ResultadoGalpao, leituras: Leitura[]): MemoriaSecao {
  return {
    titulo: "Limites de validade",
    paragrafos: [
      "Este cálculo vale para o galpão de duas águas, de uma água e com calha central, dentro dos campos das Tabelas 6 a 9 " +
        "(h/b, θ e a/b); fora deles não há extrapolação: o resultado fica como pendência. O comprimento a é o maior " +
        "(a ≥ b) e as zonas seguem a largura b.",
      "Não cobre: cobertura em shed, torres reticuladas, cpi pelo método detalhado (6.3.3, cobertura ou forro " +
        "permeáveis), calha central de cobertura isolada nem análise dinâmica.",
    ],
    // O aviso que virou leitura já está, por extenso, na seção das leituras.
    notas: [
      ...avisosSemLeituras(r.avisos, leituras).map((a) => `Aviso: ${a}`),
      ...r.pendencias.map((p) => `Pendência: ${p.mensagem}`),
    ],
  };
}

function secaoNotas(e: EntradaGalpao, r: ResultadoGalpao): MemoriaSecao {
  const hq = alturaDeReferencia(r.geometria, e.cobertura).cobertura;
  return {
    titulo: "Notas e responsabilidade técnica",
    notas: [
      "Cada hipótese de cpi é um caso de carga independente: a envoltória é tomada nos esforços do modelo, nunca nos coeficientes.",
      "As pressões das zonas dão as cargas dos pórticos; as ações locais valem para a vedação, a telha, a terça e a " +
        "fixação, e não para o pórtico.",
      `Terças: q da vedação (classe A em z = ${fx(hq, 2)} m) e o espaçamento inteiro como largura de influência, a favor da segurança. ` +
        "Em cada terça entram a zona e a ação local que a tocam, pelo caso mais desfavorável.",
      "Os valores do atrito, quando há, são à parte das cargas dos pórticos.",
      "O responsável técnico deve conferir os dados de entrada, os casos de carga e os resultados antes de usá-los no " +
        "projeto (ART/RRT).",
    ],
  };
}

/** Memória do estudo de vento em galpão. */
export function memoriaGalpao(
  e: EntradaGalpao,
  r: ResultadoGalpao,
  ctx: ContextoMemoriaVento,
  base: BaseMemoriaVento,
): MemoriaDoc {
  const secoes: MemoriaSecao[] = [
    secaoObjetivo(e),
    secaoBase(e),
    secaoEntrada(e, r, ctx),
    // Antes dos resultados, só com alguma leitura (spec da fase 3 §3.5).
    ...secoesDasLeituras(ctx.leituras),
    secaoVkQGalpao(e, r),
    secaoEsforcosGalpao(e, r),
    secaoLimites(r, ctx.leituras?.lista ?? []),
    secaoNotas(e, r),
  ];
  return montarMemoriaBase({
    ...base,
    subtitulo: "Vento em galpão",
    norma: NORMA,
    secoes: numerar(secoes),
  });
}
