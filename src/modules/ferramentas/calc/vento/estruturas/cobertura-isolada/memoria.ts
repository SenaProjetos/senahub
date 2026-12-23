/**
 * Memória de cálculo do vento em cobertura isolada (NBR 6123:2023, 7.2), seções da spec-mãe 6.2: objetivo, base e
 * convenção de sinais, dados de entrada, Vk e q, coeficientes/pressões/esforços, limites de validade e notas. Puro: monta o
 * `MemoriaDoc` a partir da entrada e do resultado do motor (`calcularCoberturaIsolada`).
 *
 * A seção 5 abre com o cartão "Método" (método e motivo) e muda inteira com ele:
 * - método 2 (edificação fechada com cpi de obstrução): a seção de esforços do galpão sem paredes (`secaoEsforcosGalpao`
 *   sobre `paraGalpao(e)`), sem uma palavra do método 1;
 * - método 1 (Tabelas 24/25): panos por caso com o sentido escrito, corte, pórticos por grupo, envoltória ↓/↑ e terças, sem
 *   cpi (os coeficientes já englobam as duas faces) e sem uma palavra do método 2.
 * Depois, nos dois: atrito de 7.2.2, abas de 7.2.5 e vedações de 7.2.6. A seção 6 traz os limites e os avisos fixos.
 *
 * Pressões do motor em N/m²; a memória mostra kN/m² com tf/m² entre parênteses (`fmtKnTf`). Memória com pendência é
 * barrada em quem exporta: aqui o resultado sem cálculo (`q` nulo) não quebra, só sai vazio.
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
import { svgCoberturaCorte } from "../../../../memoria/diagramas/vento-cobertura-corte";
import { ROTULO_ITEM_CONFIRMAVEL_GALPAO } from "../../confirmacoes";
import { s3 } from "../../fatores";
import { descricaoS1, secaoConfirmados, type BaseMemoriaVento, type ContextoMemoriaVento } from "../../memoria";
import { DIRECOES, type Direcao } from "../../tipos";
import type { FaixaQ } from "../tipos";
import { fmtKnTf, fmtSinal } from "../unidades";
import { secaoEsforcosGalpao, secaoVkQGalpao } from "../galpao/memoria";
import { posicoesDosPorticos } from "../galpao/porticos";
import { rotuloBarra } from "../galpao/rotulos";
import type { ResultadoCobertura } from "./calcular";
import type { BordaAba, TipoAba } from "./complementos";
import type { CoberturaIsolada, EntradaCobertura } from "./entrada";
import type { CasoTabela, GrupoTabela } from "./metodo-tabelas";
import { paraGalpao } from "./para-galpao";
import { sentido } from "./tabelas";

const NORMA = "ABNT NBR 6123:2023";
const DIGITADO = "Digitado";
const RAD = Math.PI / 180;

const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");
const kNm2 = (nPorM2: number, casas = 2) => fmtKnTf(nPorM2 / 1000, casas, "kN/m²");

const ROTULO_COBERTURA: Record<CoberturaIsolada, string> = { duas_aguas: "duas águas", uma_agua: "uma água" };
/** Tabela do método 1 (7.2.1). */
const TABELA_METODO_1: Record<CoberturaIsolada, string> = { uma_agua: "Tabela 24", duas_aguas: "Tabela 25" };
/** Tabela da cobertura no método 2 (edificação fechada). */
const TABELA_METODO_2: Record<CoberturaIsolada, string> = { duas_aguas: "Tabela 7", uma_agua: "Tabela 8" };

const ROTULO_BORDA_ABA: Record<BordaAba, string> = {
  y0: "Longitudinal y = 0",
  yb: "Longitudinal y = b",
  x0: "Transversal x = 0",
  xa: "Transversal x = a",
};
const ROTULO_TIPO_ABA: Record<TipoAba, string> = {
  perpendicular_barlavento: "Perpendicular ao vento, a barlavento",
  perpendicular_sotavento: "Perpendicular ao vento, a sotavento",
  paralela: "Paralela ao vento (a meia altura)",
};

const SEM_CALCULO = "nada foi calculado: a entrada tem pendências (veja a seção Limites de validade).";

const ehMetodo1 = (r: ResultadoCobertura) => r.metodo.tipo === "tabelas";
const tituloDoCaso = (c: Pick<CasoTabela, "direcao" | "carregamento">) =>
  `Vento a ${c.direcao}°, carregamento ${c.carregamento}`;
const comSentido = (kN: number, unidade: "kN/m²" | "kN/m") => `${fmtKnTf(kN, unidade === "kN/m" ? 3 : 2, unidade)} ${sentido(kN)}`;
const pontoFinal = (t: string) => (t.endsWith(".") ? t : `${t}.`);

function numerar(secoes: MemoriaSecao[]): MemoriaSecao[] {
  return secoes.map((s, i) => ({ ...s, titulo: `${i + 1}. ${s.titulo}` }));
}

// ---------------------------------------------------------------------------------------------------------------
// 1 e 2: objetivo, base normativa e convenção de sinais

function secaoObjetivo(e: EntradaCobertura): MemoriaSecao {
  return {
    titulo: "Objetivo",
    paragrafos: [
      `Pressões e cargas do vento na cobertura isolada de ${ROTULO_COBERTURA[e.cobertura]}, ${fx(e.a, 2)} m × ` +
        `${fx(e.b, 2)} m e altura livre ${fx(e.h, 2)} m, conforme a ${NORMA} (7.2).`,
      "Por caso de carga saem os coeficientes e as pressões da cobertura, as cargas nos pórticos transversais por grupo e " +
        "as cargas nas terças; à parte, o atrito com o vento paralelo à geratriz, as abas e as vedações.",
    ],
  };
}

function secaoBase(e: EntradaCobertura, r: ResultadoCobertura): MemoriaSecao {
  const comum = `${NORMA}: velocidade básica V0 (5.1), fatores S1 (5.2), S2 (5.3) e S3 (5.4), pressão dinâmica, `;
  const complementos = "atrito com o vento paralelo à geratriz (7.2.2), abas (7.2.5) e vedações (7.2.6).";
  const paragrafos = ehMetodo1(r)
    ? [
        comum + `${TABELA_METODO_1[e.cobertura]} da cobertura isolada (7.2.1), ` + complementos,
        `Sinal dos coeficientes da tabela: positivo = ${sentido(1)}, negativo = ${sentido(-1)}. Os coeficientes já ` +
          "englobam as duas faces da cobertura; a pressão de cada pano é cp·q.",
      ]
    : [
        comum +
          `${TABELA_METODO_2[e.cobertura]} (cobertura de edificação fechada, sem paredes), pressão interna de obstrução ` +
          "cpi (7.2.1), " +
          complementos,
        "Pressão em cada zona: p = (Ce − cpi)·q. Positivo = sobrepressão (empurra a superfície); negativo = sucção.",
      ];
  paragrafos.push(
    "Eixos: X ao longo de a (geratriz), Y ao longo de b = ℓ2, origem num canto, z a partir do chão. Direção 0° = vento no " +
      "sentido +X (paralelo à geratriz); 90° = +Y (perpendicular); 180° e 270° os opostos." +
      (e.cobertura === "uma_agua" ? " Uma água: beiral alto em y = 0, h medido no beiral baixo (y = b)." : ""),
    "Pressões em kN/m², cargas em kN/m e forças em kN, com tf entre parênteses (1 kN = 0,101972 tf).",
  );
  return { titulo: "Base normativa e convenção de sinais", paragrafos };
}

// ---------------------------------------------------------------------------------------------------------------
// 3: dados de entrada

function secaoEntrada(e: EntradaCobertura, r: ResultadoCobertura, ctx: ContextoMemoriaVento): MemoriaSecao {
  const origem = (chave: string) => ctx.origem[chave] ?? DIGITADO;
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
    ["Cobertura", ROTULO_COBERTURA[e.cobertura], origem("cobertura")],
    ["Comprimento a (ao longo da geratriz)", `${fx(e.a, 2)} m`, origem("a")],
    ["Largura b = ℓ2", `${fx(e.b, 2)} m`, origem("b")],
    ["Altura livre h (até o beiral mais baixo)", `${fx(e.h, 2)} m`, origem("h")],
    ["Inclinação digitada", inclinacao, origem("inclinacao")],
    ["Espaçamento dos pórticos", `${fx(e.espacamentoPorticos, 2)} m`, origem("espacamentoPorticos")],
    ["Distância entre terças (ao longo da água)", `${fx(e.tercas, 2)} m`, origem("tercas")],
    ["Pode haver obstrução sob ou junto à cobertura", e.obstrucao ? "Sim" : "Não", origem("obstrucao")],
    ["Aba nas bordas longitudinais", e.abas.longitudinal > 0 ? `${fx(e.abas.longitudinal, 2)} m` : "Sem aba", origem("abas")],
    ["Aba nas bordas transversais", e.abas.transversal > 0 ? `${fx(e.abas.transversal, 2)} m` : "Sem aba", origem("abas")],
    ...DIRECOES.map((d) => [`Terreno a barlavento (S1) — vento a ${d}°`, descricaoS1(e.s1[d]), origem("s1")]),
  ];

  const g = r.geometria;
  const valores: MemoriaValor[] = [
    { simbolo: "θ", descricao: "Inclinação da cobertura", valor: `${fx(g.theta, 2)}°` },
    { simbolo: "tgθ", descricao: "Tangente da inclinação", valor: fx(Math.tan(Math.abs(g.theta) * RAD), 3) },
    { simbolo: "c", descricao: "Desnível da cobertura", valor: `${fx(g.c, 2)} m` },
    { simbolo: "H", descricao: "Ponto mais alto da cobertura", valor: `${fx(g.H, 2)} m`, formula: "H = h + c" },
    { simbolo: "0,5·ℓ2", descricao: "Altura livre mínima do campo das tabelas (7.2.1)", valor: `${fx(0.5 * e.b, 2)} m` },
  ];

  // No método 1 não há pressão interna: uma confirmação antiga de cpi não vale para este cálculo.
  const ctxConfirmados = ehMetodo1(r) ? { ...ctx, confirmacoes: ctx.confirmacoes.filter((c) => c.item !== "cpi") } : ctx;
  const confirmados = secaoConfirmados(ctxConfirmados, ROTULO_ITEM_CONFIRMAVEL_GALPAO);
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
// 4: Vk e q — a seção do galpão, que lê só a geometria e o q da vedação (o mesmo `r.q` do motor nos dois métodos).

function secaoVkQ(e: EntradaCobertura, r: ResultadoCobertura): MemoriaSecao {
  const qVedacao = r.q
    ? (Object.fromEntries(DIRECOES.map((d) => [d, r.q![d].vedacao])) as Record<Direcao, FaixaQ>)
    : null;
  return secaoVkQGalpao(paraGalpao(e), { geometria: r.geometria, qVedacao, semParedes: true });
}

// ---------------------------------------------------------------------------------------------------------------
// 5: cartão Método, esforços do método, atrito, abas e vedações

function cartaoMetodo(e: EntradaCobertura, r: ResultadoCobertura): string[] {
  const motivo = `Motivo: ${pontoFinal(r.metodo.motivo)}`;
  if (ehMetodo1(r)) {
    return [
      `Método: ${TABELA_METODO_1[e.cobertura]} da cobertura isolada de ${ROTULO_COBERTURA[e.cobertura]} (7.2.1).`,
      motivo,
      "Casos: 90° e 270° (perpendiculares à geratriz) × carregamentos 1 e 2, cada um independente; 0° e 180° (paralelos " +
        "à geratriz) só têm o atrito (7.2.2).",
    ];
  }
  return [
    "Método: edificação fechada com cpi de obstrução (7.2.1).",
    motivo,
    "Casos: 90°/270° e 0°/180° × cpi +0,8 (obstrução na borda de sotavento) e −0,3 (obstrução na borda de " +
      "barlavento), cada um independente; a cobertura inteira recebe os dois casos, a favor da segurança.",
  ];
}

/** Grupo de pórticos mais carregado do caso (maior |kN/m| nas pontas das águas): é o desenhado no corte. */
function grupoMaisCarregado(grupos: GrupoTabela[]): number {
  let melhor = -1;
  let maior = -Infinity;
  grupos.forEach((g, i) => {
    const m = Math.max(0, ...g.cargas.flatMap((c) => [Math.abs(c.inicio), Math.abs(c.fim)]));
    if (m > maior) {
      maior = m;
      melhor = i;
    }
  });
  return melhor;
}

function esforcosMetodo1(e: EntradaCobertura, r: ResultadoCobertura): Omit<MemoriaSecao, "titulo"> {
  const t = r.tabelas;
  if (!t) return { paragrafos: [`Nenhum caso de carga: ${SEM_CALCULO}`] };
  const cobertura = e.cobertura;
  const umaAgua = cobertura === "uma_agua";
  const g = r.geometria;
  const posicoes = posicoesDosPorticos(e.a, e.espacamentoPorticos);
  const tabelas: MemoriaTabela[] = [];
  const imagens: MemoriaImagem[] = [];
  const paragrafos: string[] = [
    "Cada carregamento é um caso de carga independente. Por caso: panos com o coeficiente e o sentido, corte do pórtico " +
      "mais carregado e os grupos de pórticos; depois a envoltória por barra e as terças.",
    umaAgua
      ? "Panos da uma água: a água é cortada nas linhas das terças e cada faixa leva o valor no meio dela, para lançar " +
        "como pano uniforme; o coeficiente varia linearmente entre as duas bordas, que vão na tabela própria de cada caso. " +
        "No pórtico a carga é trapezoidal: início na borda alta (y = 0), fim na baixa (y = b)."
      : "Panos da duas águas: um por água, uniforme (cpb na água de barlavento, cps na de sotavento). No pórtico a carga " +
        "é uniforme em cada água.",
    "Carga no pórtico = cp·q da estrutura·largura de influência do pórtico; os grupos juntam os pórticos de mesma largura.",
  ];

  for (const caso of t.casos) {
    const titulo = tituloDoCaso(caso);
    const grupos = t.porticos.find((p) => p.caso === caso.id)?.grupos ?? [];
    const mais = grupoMaisCarregado(grupos);
    if (mais >= 0) {
      imagens.push({
        titulo: `Corte do pórtico — grupo ${mais + 1}, o mais carregado — ${titulo}`,
        svg: svgCoberturaCorte(g, cobertura, grupos[mais]!.cargas, `Corte do pórtico — grupo ${mais + 1} — ${titulo}`),
      });
    }

    tabelas.push({
      titulo: `Panos — ${titulo}`,
      colunas: ["Água", "Trecho em planta y (m)", "cp", "Sentido", "q (kN/m²)", "Pressão kN/m² (tf/m²)"],
      linhas: caso.panos.map((p) => [
        rotuloBarra(p.agua, cobertura),
        `${fx(p.v0, 2)}–${fx(p.v1, 2)}`,
        fmtSinal(p.cp, 2),
        sentido(p.cp),
        fx(caso.q / 1000, 3),
        kNm2(p.pressao),
      ]),
    });

    if (umaAgua) {
      const borda = caso.bordas[0]!;
      // O vento a 90° entra pela borda alta (y = 0); a 270°, pela baixa (y = b).
      const [alta, baixa] = caso.direcao === 90 ? [borda.barlavento, borda.sotavento] : [borda.sotavento, borda.barlavento];
      tabelas.push({
        titulo: `Valores nas bordas — ${titulo}`,
        colunas: ["Borda", "cp", "Sentido", "Pressão kN/m² (tf/m²)"],
        linhas: [
          [`Alta (y = 0)${caso.direcao === 90 ? ", barlavento" : ", sotavento"}`, fmtSinal(alta, 2), sentido(alta), kNm2(alta * caso.q)],
          [`Baixa (y = b)${caso.direcao === 90 ? ", sotavento" : ", barlavento"}`, fmtSinal(baixa, 2), sentido(baixa), kNm2(baixa * caso.q)],
        ],
      });
    }

    if (grupos.length > 0) {
      tabelas.push({
        titulo: `Pórticos — ${titulo}`,
        colunas: [
          "Grupo",
          "Pórticos (nº e posição x)",
          "Largura de influência (m)",
          "Barra",
          "Início kN/m (tf/m)",
          "Fim kN/m (tf/m)",
          "Sentido",
        ],
        linhas: grupos.flatMap((gr, i) =>
          gr.cargas.map((cb) => [
            i + 1,
            gr.porticos.map((k) => `${k + 1} (${fx(posicoes[k]!.x, 2)} m)`).join("; "),
            fx(gr.largura, 2),
            rotuloBarra(cb.barra, cobertura),
            fmtKnTf(cb.inicio, 3, "kN/m"),
            fmtKnTf(cb.fim, 3, "kN/m"),
            sentido(cb.inicio !== 0 ? cb.inicio : cb.fim),
          ]),
        ),
      });
    }
  }

  if (t.envoltoria.length > 0) {
    tabelas.push({
      titulo: "Envoltória por barra (maior carga ↓ e maior ↑ entre todos os casos e pórticos)",
      colunas: ["Barra", "Maior ↓ kN/m (tf/m)", "Maior ↑ kN/m (tf/m)"],
      linhas: t.envoltoria.map((b) => [
        rotuloBarra(b.barra, cobertura),
        b.baixo > 0 ? comSentido(b.baixo, "kN/m") : "—",
        b.cima < 0 ? comSentido(b.cima, "kN/m") : "—",
      ]),
    });
  }

  if (t.tercas.length > 0) {
    const casoPorId = new Map(t.casos.map((c) => [c.id, tituloDoCaso(c)]));
    tabelas.push({
      titulo: "Terças (envoltória entre os casos, q da vedação)",
      colunas: ["y em planta (m)", "Maior ↓ kN/m (tf/m)", "Caso do ↓", "Maior ↑ kN/m (tf/m)", "Caso do ↑"],
      linhas: t.tercas.map((tc) => [
        fx(tc.posicao, 2),
        tc.governa.baixo ? comSentido(tc.baixo, "kN/m") : "—",
        casoPorId.get(tc.governa.baixo) ?? "—",
        tc.governa.cima ? comSentido(tc.cima, "kN/m") : "—",
        casoPorId.get(tc.governa.cima) ?? "—",
      ]),
    });
    paragrafos.push(
      `Terças: cp com sentido na posição da terça × q da vedação (classe A, z = ${fx(g.H, 2)} m) × distância entre ` +
        `terças (${fx(e.tercas, 2)} m, ao longo da água). As terças dos beirais tomam a distância inteira entre terças ` +
        "como largura de influência, a favor da segurança, como no galpão. Cada terça leva o maior valor ↓ e o maior ↑, " +
        "porque precisa dos dois; o ±2,0 das vedações (7.2.6) não entra na terça.",
    );
  }

  return { paragrafos, tabelas, imagens };
}

function esforcosMetodo2(e: EntradaCobertura, r: ResultadoCobertura): Omit<MemoriaSecao, "titulo"> {
  if (!r.galpao) return { paragrafos: [`Nenhum caso de carga: ${SEM_CALCULO}`] };
  return secaoEsforcosGalpao(paraGalpao(e), r.galpao);
}

function complementos(e: EntradaCobertura, r: ResultadoCobertura): Omit<MemoriaSecao, "titulo"> {
  if (!r.q) return {};
  const paragrafos: string[] = [];
  const tabelas: MemoriaTabela[] = [];
  const valores: MemoriaValor[] = [];

  if (r.atrito.length > 0) {
    tabelas.push({
      titulo: "Atrito (7.2.2) — vento paralelo à geratriz",
      colunas: ["Vento", "q (kN/m²)", "a (m)", "b (m)", "Ft kN (tf)", "Pórticos", "Por pórtico kN (tf)"],
      linhas: r.atrito.map((a) => [
        `${a.direcao}°`,
        fx(a.q / 1000, 3),
        fx(e.a, 2),
        fx(e.b, 2),
        fmtKnTf(a.ft / 1000, 2, "kN"),
        a.nPorticos,
        fmtKnTf(a.porPortico / 1000, 2, "kN"),
      ]),
    });
    for (const a of r.atrito) {
      valores.push({
        simbolo: "Ft",
        descricao: `Atrito — vento a ${a.direcao}°`,
        valor: fmtKnTf(a.ft / 1000, 2, "kN"),
        formula: "Ft = 0,5·q·a·b",
        substituicao: `0,5 · ${fx(a.q / 1000, 3)} · ${fx(e.a, 2)} · ${fx(e.b, 2)}`,
      });
    }
    paragrafos.push(
      "Atrito com o vento paralelo à geratriz (0° e 180°, 7.2.2): Ft = 0,5·q·a·b, com o coeficiente 0,5 como impresso na " +
        "edição 2023, e o q da estrutura da direção; a parte de cada pórtico é Ft ÷ número de pórticos. Não está nas " +
        "cargas dos pórticos nem nas pressões da cobertura: aplique-o à parte.",
    );
  }

  if (r.abas.length > 0) {
    tabelas.push({
      titulo: "Abas (7.2.5)",
      colunas: [
        "Vento",
        "Borda",
        "Tipo",
        "Coeficiente",
        "Altura da aba (m)",
        "Pressão kN/m² (tf/m²)",
        "Por metro de borda kN/m (tf/m)",
      ],
      linhas: r.abas.map((ab) => [
        `${ab.direcao}°`,
        ROTULO_BORDA_ABA[ab.borda],
        ROTULO_TIPO_ABA[ab.tipo],
        fmtNum(ab.coef, 2),
        fx(ab.altura, 2),
        kNm2(ab.pressao),
        fmtKnTf(ab.porMetro, 3, "kN/m"),
      ]),
    });
    paragrafos.push(
      "Abas (7.2.5): perpendicular ao vento, 1,3·q a barlavento e 0,8·q a sotavento; paralela ao vento, 0,05·q, aplicada " +
        "a meia altura. q da estrutura da direção; a força por metro de borda é a pressão × a altura da aba.",
    );
  } else {
    paragrafos.push("Abas (7.2.5): sem aba nas bordas da cobertura.");
  }

  if (r.vedacoes) {
    tabelas.push({
      titulo: "Vedações (7.2.6) — telha e fixação",
      colunas: ["Sentido", "cp", "Pressão kN/m² (tf/m²)"],
      linhas: [
        ["Empurra a telha (pressão)", fmtSinal(2, 2), kNm2(r.vedacoes.pressao)],
        ["Puxa a telha (sucção)", fmtSinal(-2, 2), kNm2(r.vedacoes.succao)],
      ],
    });
    paragrafos.push(
      "Vedações (7.2.6): cp = ±2,0 com o q da vedação (classe A), o maior entre as quatro direções, a favor da segurança. " +
        "Dimensiona a telha e a fixação; não entra nas terças nem nos pórticos.",
    );
  }

  return { paragrafos, tabelas, valores };
}

function secaoEsforcos(e: EntradaCobertura, r: ResultadoCobertura): MemoriaSecao {
  const partes = [ehMetodo1(r) ? esforcosMetodo1(e, r) : esforcosMetodo2(e, r), complementos(e, r)];
  return {
    titulo: "Coeficientes, pressões e esforços",
    paragrafos: [...cartaoMetodo(e, r), ...partes.flatMap((p) => p.paragrafos ?? [])],
    valores: partes.flatMap((p) => p.valores ?? []),
    tabelas: partes.flatMap((p) => p.tabelas ?? []),
    imagens: partes.flatMap((p) => p.imagens ?? []),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// 6 e 7: limites e notas

function secaoLimites(r: ResultadoCobertura): MemoriaSecao {
  return {
    titulo: "Limites de validade",
    paragrafos: [
      "Este cálculo vale para a cobertura isolada de uma água e de duas águas (7.2). Com h ≥ 0,5·ℓ2, sem obstrução e " +
        "dentro do campo da Tabela 24 (uma água, 0 ≤ tgθ ≤ 0,7) ou da Tabela 25 (duas águas, 0,07 ≤ tgθ ≤ 0,6), vale o " +
        "método das tabelas; fora dele, ou com obstrução, a cobertura é calculada como edificação fechada sem paredes " +
        "(Tabelas 7 e 8), com os limites dessas tabelas. Fora de todos os campos não há extrapolação: o resultado fica " +
        "como pendência.",
      "Não cobre: os suportes (colunas), placas acima ou abaixo da cobertura (7.2.3), reticulados expostos (7.2.4), " +
        "cobertura isolada com calha central ou em shed, nem análise dinâmica.",
    ],
    notas: [
      "Cada caso de carga é um caso independente: a envoltória se faz nos esforços (pórtico e terças), nunca nos " +
        "coeficientes.",
      ...r.avisos.map((a) => `Aviso: ${a}`),
      ...r.pendencias.map((p) => `Pendência: ${p.mensagem}`),
    ],
  };
}

function secaoNotas(r: ResultadoCobertura): MemoriaSecao {
  const H = fx(r.geometria.H, 2);
  const doMetodo = ehMetodo1(r)
    ? [
        "Cada carregamento das tabelas é um caso independente; os coeficientes já englobam as duas faces da cobertura.",
        `Panos: lance cada um como pano uniforme com a pressão da tabela do caso, no sentido escrito (${sentido(1)} ou ` +
          `${sentido(-1)}).`,
        `Terças: q da vedação (classe A em z = ${H} m) e a distância inteira entre terças como largura de influência, ` +
          "também nos beirais, a favor da segurança.",
      ]
    : [
        "Cada hipótese de cpi é um caso de carga independente: a envoltória é tomada nos esforços do modelo, nunca nos " +
          "coeficientes.",
        "As pressões das zonas dão as cargas dos pórticos; as ações locais valem para a vedação, a telha, a terça e a " +
          "fixação, e não para o pórtico.",
        `Terças: q da vedação (classe A em z = ${H} m) e o espaçamento inteiro como largura de influência, também nos ` +
          "beirais, a favor da segurança. Em cada terça entram a zona e a ação local que a tocam, pelo caso mais desfavorável.",
      ];
  return {
    titulo: "Notas e responsabilidade técnica",
    notas: [
      ...doMetodo,
      "O atrito (7.2.2) e as abas (7.2.5) são à parte das cargas dos pórticos; o ±2,0 das vedações (7.2.6) é só da telha " +
        "e da fixação.",
      "O responsável técnico deve conferir os dados de entrada, o método, os casos de carga e os resultados antes de " +
        "usá-los no projeto (ART/RRT).",
    ],
  };
}

/** Memória do estudo de vento em cobertura isolada. */
export function memoriaCoberturaIsolada(
  e: EntradaCobertura,
  r: ResultadoCobertura,
  ctx: ContextoMemoriaVento,
  base: BaseMemoriaVento,
): MemoriaDoc {
  const secoes: MemoriaSecao[] = [
    secaoObjetivo(e),
    secaoBase(e, r),
    secaoEntrada(e, r, ctx),
    secaoVkQ(e, r),
    secaoEsforcos(e, r),
    secaoLimites(r),
    secaoNotas(r),
  ];
  return montarMemoriaBase({
    ...base,
    subtitulo: "Vento em cobertura isolada",
    norma: NORMA,
    secoes: numerar(secoes),
  });
}
