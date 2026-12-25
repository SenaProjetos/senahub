/**
 * Memória de cálculo do vento (NBR 6123:2023): o estudo do edifício (seções 5.1 a 6.1.5, o bloco "Lançar no TQS",
 * verificações e itens confirmados) e a calculadora de pressão avulsa. Puro: monta o `MemoriaDoc` a partir da entrada
 * e do resultado do motor; os desenhos vêm de `memoria/diagramas/vento-*`. Nenhum trecho do texto da norma além do
 * nome das seções e dos valores.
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
} from "../../memoria";
import { svgAbaco, type PontoAbaco } from "../../memoria/diagramas/vento-abaco";
import { svgElevacao } from "../../memoria/diagramas/vento-elevacao";
import { svgMapa } from "../../memoria/diagramas/vento-mapa";
import { svgPerfil } from "../../memoria/diagramas/vento-perfil";
import { svgPlanta } from "../../memoria/diagramas/vento-planta";
import type { Turbulencia } from "./abaco-ca";
import { ROTULO_ITEM_CONFIRMAVEL, type ItemConfirmavel } from "./confirmacoes";
import { azimuteDaDirecao } from "./direcoes";
import {
  alturasDasFaixas,
  eixoDaDirecao,
  classeDaFaixa,
  ladosDaDirecao,
  type CaDaFaixa,
  type EntradaEdificio,
  type LinhaPavimento,
  type ResultadoEdificio,
} from "./edificio";
import { esforcosAcumulados } from "./esforcos";
import type { Leitura } from "./estruturas/leituras";
import { periodoFundamental, pressaoDinamica, s2, vk } from "./fatores";
import {
  alturaDaFaixa,
  APROVEITAMENTO_MINIMO,
  aproveitamentoDoRetangulo,
  faixaDoPavimento,
  retanguloMinimo,
  type Ponto2,
} from "./geometria";
import { v0NoPonto } from "./isopletas";
import { LIMITE_ALTURA, LIMITE_T1 } from "./pendencias";
import { calcularPressao, type EntradaPressao } from "./pressao";
import { feicoesDoS1, FRASE_ENVOLTORIA, NOTA_TERRENO_GRADE, s1NoPonto, type ParametrosS1, type ParametrosS1Feicao } from "./s1";
import { FR, PARAMS_S2, ROTULO_CATEGORIA, ROTULO_CT, ROTULO_GRUPO_S3, ROTULO_SISTEMA, ZG } from "./tabelas";
import { blocoTqs, NOTA_COT_INI_TQS, notaDoAtritoNaDirecao } from "./tqs";
import { DIRECOES, type Categoria, type Classe, type Direcao } from "./tipos";

export type ContextoMemoriaVento = {
  /** De onde veio cada entrada, pela chave do campo (`v0`, `pavimentos`, `faixas`, `s1`…); ausente = "Digitado". */
  origem: Record<string, string>;
  confirmacoes: { item: string; por: string; em: string }[];
  /** Arquivos IFC de onde saiu a geometria, com a versão e quando foram lidos (ISO). */
  modelos?: { papel: string; arquivo: string; versao: number | null; lidoEm: string | null }[];
  /** Avisos da leitura dos modelos (contornos, pavimentos, falta da arquitetura…). */
  avisosModelos?: string[];
  /** Avisos do perfil do terreno por direção (trecho sem dado tratado como mar…). */
  avisosTerreno?: Partial<Record<Direcao, string>>;
  /** Perfil do terreno a barlavento de cada direção (distância negativa = barlavento). */
  perfis?: Record<Direcao, { distancia: number; cota: number }[]>;
  /** Contorno da planta no X/Y do modelo, giro dos eixos U/V e norte (horário a partir do +Y). */
  planta?: { contorno: Ponto2[]; anguloGraus: number; norteGraus: number };
  /** Local da obra, para o mapa das isopletas. */
  local?: { lat: number; lon: number };
  /**
   * Leituras de tabela (galpão, cobertura isolada) e a aprovação do RT: lista não vazia = a seção das leituras sai, e os
   * avisos que viraram leitura não se repetem nos limites. Ausente = nenhuma.
   */
  leituras?: { lista: Leitura[]; aprovacao: { por: string; em: string; justificativa?: string } | null };
};

export type BaseMemoriaVento = Pick<
  MemoriaDoc,
  "ferramenta" | "titulo" | "geradoEm" | "autor" | "projeto" | "identificacao"
>;

const NORMA = "ABNT NBR 6123:2023";
const DIGITADO = "Digitado";
const EXCENTRICIDADE = 0.075;
const EXCENTRICIDADE_VIZINHANCA = 0.15;
const LIMITE_VORTICES = 6;

const ROTULO_TURBULENCIA: Record<Turbulencia, string> = { baixa: "Baixa turbulência", alta: "Alta turbulência" };

/** Número com casas fixas e vírgula; não finito vira "—". */
const fx = (n: number, casas: number) => (Number.isFinite(n) ? fmtFixo(n, casas) : "—");

/** Data e hora de São Paulo de um ISO (a das confirmações e da aprovação das leituras); ilegível volta como veio. */
export const dataHoraBR = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
};

/** Seções numeradas na ordem em que entram. */
function numerar(secoes: MemoriaSecao[]): MemoriaSecao[] {
  return secoes.map((s, i) => ({ ...s, titulo: `${i + 1}. ${s.titulo}` }));
}

const nomeDaFaixaDoPavimento = (e: EntradaEdificio, pavimento: number) =>
  e.faixas[faixaDoPavimento(pavimento, e.faixas, e.pavimentos.map((p) => p.cota), e.cotaTerreno, e.topo)]?.nome ?? "—";

/** Linhas do motor de cima para baixo. */
const deCimaParaBaixo = (linhas: LinhaPavimento[]) => [...linhas].sort((a, b) => b.cota - a.cota);

// ---------------------------------------------------------------------------------------------------------------
// S1

function descricaoFeicao(p: ParametrosS1Feicao): string {
  return (
    `${p.tipo === "talude" ? "talude" : "morro"}: dt = ${fmtNum(p.dt, 2)} m, θ = ${fmtNum(p.thetaGraus, 1)}°, ` +
    `A–B = ${fmtNum(p.distanciaAB, 2)} m, prédio a ${fmtNum(p.distanciaDeB, 2)} m de B ` +
    `(${p.distanciaDeB < 0 ? "barlavento" : p.distanciaDeB > 0 ? "sotavento" : "no topo"})`
  );
}

export function descricaoS1(p: ParametrosS1): string {
  switch (p.tipo) {
    case "plano":
      return "terreno plano ou fracamente acidentado";
    case "vale":
      return "vale profundo protegido";
    case "direto":
      return "valor informado";
    case "talude":
    case "morro":
      return descricaoFeicao(p);
    case "envoltoria":
      return (
        `terreno em degraus, envoltória de ${p.feicoes.length} elevações (${FRASE_ENVOLTORIA}): ` +
        p.feicoes.map((f, i) => `${i + 1}) ${descricaoFeicao(f)}`).join("; ")
      );
  }
}

/**
 * Fórmula e substituição do S1 em B, no topo do prédio (z = h). `elevacao`: o número da elevação na envoltória, para
 * o rótulo.
 */
function valoresS1EmB(p: ParametrosS1Feicao, h: number, d: Direcao, elevacao?: number): MemoriaValor[] {
  const vento = elevacao === undefined ? `Vento a ${d}°` : `Vento a ${d}°, elevação ${elevacao}`;
  const emB = (theta: number) => s1NoPonto({ ...p, thetaGraus: theta, distanciaDeB: 0 }, h);
  const termo = `(2,5 − ${fmtNum(h, 2)}/${fmtNum(p.dt, 2)})`;
  const th = p.thetaGraus;
  const sB = emB(th);
  let formula: string;
  let substituicao: string;
  if (th <= 3) {
    formula = "S1,B = 1,0 (θ ≤ 3°)";
    substituicao = "1,0";
  } else if (th >= 6 && th <= 17) {
    formula = "S1,B = 1 + (2,5 − z/dt)·tg(θ − 3°) ≥ 1";
    substituicao = `1 + ${termo}·tg(${fmtNum(th, 1)}° − 3°)`;
  } else if (th >= 45) {
    formula = "S1,B = 1 + (2,5 − z/dt)·0,31 ≥ 1";
    substituicao = `1 + ${termo}·0,31`;
  } else if (th < 6) {
    formula = "S1,B interpolado em θ entre 1,0 (3°) e S1(6°)";
    substituicao = `1,0 + (${fmtNum(th, 1)} − 3)/3·(${fx(emB(6), 3)} − 1,0)`;
  } else {
    formula = "S1,B interpolado em θ entre S1(17°) e S1(45°)";
    substituicao = `${fx(emB(17), 3)} + (${fmtNum(th, 1)} − 17)/28·(${fx(emB(45), 3)} − ${fx(emB(17), 3)})`;
  }
  const valores: MemoriaValor[] = [
    {
      simbolo: "S1,B",
      descricao: `${vento}: S1 no topo do ${p.tipo} (ponto B), em z = h`,
      valor: fx(sB, 3),
      formula,
      substituicao,
    },
  ];
  const x = p.distanciaDeB;
  const noPredio = s1NoPonto(p, h);
  if (x < 0) {
    valores.push({
      simbolo: "S1",
      descricao: `${vento}: S1 no prédio (entre A e B), em z = h`,
      valor: fx(noPredio, 3),
      formula: "S1 = 1 + (S1,B − 1)·(1 + x/AB), interpolação linear entre A (1,0) e B",
      substituicao: `1 + (${fx(sB, 3)} − 1)·(1 + (${fmtNum(x, 2)})/${fmtNum(p.distanciaAB, 2)})`,
    });
  } else if (x > 0 && p.tipo === "talude") {
    valores.push({
      simbolo: "S1",
      descricao: `${vento}: S1 no prédio (entre B e C, C a 4·dt de B), em z = h`,
      valor: fx(noPredio, 3),
      formula: "S1 = S1,B − (S1,B − 1)·x/(4·dt), interpolação linear entre B e C (1,0)",
      substituicao: `${fx(sB, 3)} − (${fx(sB, 3)} − 1)·${fmtNum(x, 2)}/(4·${fmtNum(p.dt, 2)})`,
    });
  } else if (x > 0) {
    valores.push({
      simbolo: "S1",
      descricao: `${vento}: S1 no prédio, a sotavento do morro`,
      valor: fx(noPredio, 3),
      formula: "S1 = S1,B (a sotavento do morro usa-se o valor de B)",
      substituicao: fx(sB, 3),
    });
  }
  return valores;
}

function secaoS1(e: EntradaEdificio, r: ResultadoEdificio, ctx: ContextoMemoriaVento): MemoriaSecao {
  const zs = e.pavimentos
    .map((p, i) => ({ nome: p.nome, i, z: p.cota - e.cotaTerreno }))
    .filter((p) => p.z >= 0)
    .sort((a, b) => b.z - a.z);
  const paragrafos: string[] = [];
  const valores: MemoriaValor[] = [];
  const notas: string[] = [];
  const imagens: MemoriaImagem[] = [];
  const azimutes = azimutesDaPlanta(ctx);

  for (const d of DIRECOES) {
    const p = e.s1[d];
    const vem = azimutes ? ` — vem do azimute ${fmtNum(azimutes[d], 1)}°` : "";
    paragrafos.push(`Vento a ${d}°${vem}: ${descricaoS1(p)}.`);
    if (p.tipo === "plano" || p.tipo === "vale" || p.tipo === "direto") {
      valores.push({
        simbolo: "S1",
        descricao: `Vento a ${d}°`,
        valor: fx(s1NoPonto(p, 0), 2),
        formula: p.tipo === "plano" ? "S1 = 1,0 (terreno plano)" : p.tipo === "vale" ? "S1 = 0,9 (vale profundo)" : "S1 informado",
        substituicao: fx(s1NoPonto(p, 0), 2),
      });
    } else if (p.tipo === "envoltoria") {
      p.feicoes.forEach((f, i) => valores.push(...valoresS1EmB(f, r.h, d, i + 1)));
      const cada = p.feicoes.map((f) => fx(s1NoPonto(f, r.h), 3));
      valores.push({
        simbolo: "S1",
        descricao: `Vento a ${d}°: S1 no prédio pela envoltória das elevações, em z = h`,
        valor: fx(s1NoPonto(p, r.h), 3),
        formula: `${FRASE_ENVOLTORIA} (nunca abaixo de 1,0)`,
        substituicao: `máx(1,0; ${cada.join("; ")})`,
      });
    } else {
      valores.push(...valoresS1EmB(p, r.h, d));
    }
  }

  if (azimutes) {
    notas.push(
      "Azimute medido a partir do norte verdadeiro, no sentido horário, do lado de onde o vento vem (o rumo do perfil " +
        "do terreno a barlavento).",
    );
  }

  if (ctx.perfis) notas.push(NOTA_TERRENO_GRADE);
  for (const d of DIRECOES) {
    const aviso = ctx.avisosTerreno?.[d];
    if (aviso) notas.push(`Vento a ${d}°: ${aviso}. Confira o S1 dessa direção.`);
  }

  const aproximadas = DIRECOES.filter((d) => feicoesDoS1(e.s1[d]).length > 0);
  if (aproximadas.length > 0) {
    notas.push(
      `S1 de talude ou morro (vento a ${aproximadas.map((d) => `${d}°`).join(", ")}) é uma primeira aproximação: ` +
        "confira o terreno real e a posição do edifício.",
    );
  }
  if (DIRECOES.some((d) => feicoesDoS1(e.s1[d]).some((f) => f.tipo === "morro"))) {
    notas.push(
      "Morro: a sotavento do topo usa-se o valor de B, sem reduzir até C (a favor da segurança).",
    );
  }
  const variaComZ = DIRECOES.some((d) => {
    const valoresZ = zs.map((p) => s1NoPonto(e.s1[d], p.z));
    return valoresZ.length > 0 && Math.max(...valoresZ) - Math.min(...valoresZ) > 1e-9;
  });

  const tabelas: MemoriaTabela[] = variaComZ
    ? [
        {
          titulo: "S1(z) por pavimento",
          colunas: ["Pavimento", "z (m)", ...DIRECOES.map((d) => `S1 ${d}°`)],
          linhas: zs.map((p) => [p.nome, fx(p.z, 2), ...DIRECOES.map((d) => fx(s1NoPonto(e.s1[d], p.z), 3))]),
        },
      ]
    : [];

  if (ctx.perfis) {
    for (const d of DIRECOES) {
      const perfil = ctx.perfis[d];
      if (!perfil || perfil.length === 0) continue;
      const vem = azimutes ? ` — vem do azimute ${fmtNum(azimutes[d], 1)}°` : "";
      const titulo = `Perfil do terreno — vento a ${d}°${vem}`;
      imagens.push({ titulo, svg: svgPerfil(perfil, e.s1[d], { titulo, alturaPredio: r.h }) });
    }
  }

  return {
    titulo: "Fator topográfico S1 (5.2)",
    paragrafos,
    valores,
    tabelas,
    imagens,
    notas,
  };
}

function azimutesDaPlanta(ctx: ContextoMemoriaVento): Record<Direcao, number> | null {
  if (!ctx.planta || !Number.isFinite(ctx.planta.norteGraus)) return null;
  const az = {} as Record<Direcao, number>;
  for (const d of DIRECOES) az[d] = azimuteDaDirecao(d, ctx.planta.anguloGraus, ctx.planta.norteGraus);
  return az;
}

// ---------------------------------------------------------------------------------------------------------------
// Identificação e V0

function secaoIdentificacao(e: EntradaEdificio, r: ResultadoEdificio, ctx: ContextoMemoriaVento): MemoriaSecao {
  const origem = (chave: string) => ctx.origem[chave] ?? DIGITADO;
  const pavsAcima = e.pavimentos.filter((p) => p.cota >= e.cotaTerreno);
  const cotasAcima = pavsAcima.map((p) => p.cota);
  const linhas: (string | number)[][] = [
    ["Velocidade básica V0", `${fmtNum(e.v0, 2)} m/s`, origem("v0")],
    ["Categoria de rugosidade", e.categoria, origem("categoria")],
    ["Grupo do fator S3", e.grupoS3, origem("grupoS3")],
    ["Turbulência", ROTULO_TURBULENCIA[e.turbulencia], origem("turbulencia")],
    ["Efeitos de vizinhança", e.vizinhanca ? "Sim" : "Não", origem("vizinhanca")],
    ["Fator de vizinhança FV", fmtNum(e.fv, 2), origem("fv")],
    ["Coeficiente de atrito Ct (6.1.5)", ROTULO_CT[String(e.ct) as keyof typeof ROTULO_CT], origem("ct")],
    ["Sistema estrutural (T1)", ROTULO_SISTEMA[e.sistema], origem("sistema")],
    ["Cota do terreno (z = 0)", `${fx(e.cotaTerreno, 2)} m`, origem("cotaTerreno")],
    ["Cota do topo", `${fx(e.topo, 2)} m`, origem("topo")],
    [
      "Pavimentos",
      cotasAcima.length > 0
        ? `${e.pavimentos.length} (cotas ${fx(Math.min(...cotasAcima), 2)} m a ${fx(Math.max(...cotasAcima), 2)} m` +
          `${e.pavimentos.length > pavsAcima.length ? `; ${e.pavimentos.length - pavsAcima.length} abaixo do terreno` : ""})`
        : `${e.pavimentos.length}`,
      origem("pavimentos"),
    ],
    ["Faixas", e.faixas.map((f) => f.nome).join(", "), origem("faixas")],
    ["Terreno a barlavento (S1)", DIRECOES.map((d) => `${d}°: ${e.s1[d].tipo}`).join("; "), origem("s1")],
  ];
  const alturas = alturasDasFaixas(e);
  const faixas: MemoriaTabela = {
    titulo: "Faixas do edifício (eixos U/V)",
    colunas: ["Faixa", "Pavimentos", "Largura U (m)", "Largura V (m)", "Topo acima do terreno (m)"],
    linhas: e.faixas.map((f, k) => [
      f.nome,
      `${e.pavimentos[f.primeiro]?.nome ?? f.primeiro} a ${e.pavimentos[f.ultimo]?.nome ?? f.ultimo}`,
      fx(f.larguraU, 2),
      fx(f.larguraV, 2),
      alturas[k].recebeForca ? fx(alturas[k].altura, 2) : "no nível do terreno: não recebe força própria",
    ]),
  };
  const modelos: MemoriaTabela[] =
    ctx.modelos && ctx.modelos.length > 0
      ? [
          {
            titulo: "Modelos IFC lidos",
            colunas: ["Papel", "Arquivo", "Versão", "Lido em"],
            linhas: ctx.modelos.map((m) => [
              m.papel,
              m.arquivo,
              m.versao === null ? "—" : `v${m.versao}`,
              m.lidoEm === null ? "—" : dataHoraBR(m.lidoEm),
            ]),
          },
        ]
      : [];

  const valores: MemoriaValor[] = [
    { simbolo: "h", descricao: "Altura do edifício acima do terreno", valor: `${fx(r.h, 2)} m`, formula: "h = cota do topo − cota do terreno", substituicao: `${fx(e.topo, 2)} − ${fx(e.cotaTerreno, 2)}` },
  ];

  const paragrafos = [
    "Direções do vento: 0° = vento no sentido +U, 90° = +V, 180° = −U, 270° = −V (convenção do TQS). Para 0° e 180° a " +
      "face exposta tem a largura V (ℓ1 = largura V, ℓ2 = largura U); para 90° e 270°, a largura U.",
  ];
  const notas: string[] = (ctx.avisosModelos ?? []).map((a) => `Leitura dos modelos: ${a}`);
  const imagens: MemoriaImagem[] = [];
  if (ctx.planta) {
    const { contorno, anguloGraus, norteGraus } = ctx.planta;
    imagens.push({ titulo: "Planta — eixos U/V, direções e norte", svg: svgPlanta(contorno, anguloGraus, norteGraus) });
    if (Math.abs(anguloGraus) > 1e-9) {
      paragrafos.push(`Os eixos U/V estão girados ${fmtNum(anguloGraus, 1)}° em relação ao X/Y do modelo.`);
    }
    if (contorno.length >= 3) {
      const aproveitamento = aproveitamentoDoRetangulo(contorno, retanguloMinimo(contorno));
      if (aproveitamento < APROVEITAMENTO_MINIMO) {
        notas.push(
          `Planta não retangular (ocupa ${fmtNum(aproveitamento * 100, 0)}% do retângulo envolvente): as larguras ` +
            "usadas são as do retângulo envolvente nos eixos U/V, a favor da segurança.",
        );
      }
    }
  }
  return {
    titulo: "Identificação e dados de entrada",
    paragrafos,
    valores,
    tabelas: [{ titulo: "Dados de entrada e origem", colunas: ["Dado", "Valor", "Origem"], linhas }, ...modelos, faixas],
    imagens,
    notas,
  };
}

function secaoV0(e: EntradaEdificio, ctx: ContextoMemoriaVento): MemoriaSecao {
  const valores: MemoriaValor[] = [
    { simbolo: "V0", descricao: `Velocidade básica (${ctx.origem.v0 ?? DIGITADO})`, valor: `${fmtNum(e.v0, 2)} m/s` },
  ];
  const imagens: MemoriaImagem[] = [];
  const notas: string[] = [];
  if (ctx.local && Number.isFinite(ctx.local.lat) && Number.isFinite(ctx.local.lon)) {
    const { lat, lon } = ctx.local;
    const sugestao = v0NoPonto(lat, lon);
    if (!sugestao.foraDoBrasil) {
      valores.push({
        descricao:
          `Sugestão das isopletas no local (${fmtNum(lat, 4)}°, ${fmtNum(lon, 4)}°), interpolada entre as curvas: ` +
          `${fmtNum(sugestao.v0, 2)} m/s`,
        valor: `${fmtNum(sugestao.arredondado, 0)} m/s`,
      });
    }
    imagens.push({ titulo: "Local da obra nas isopletas (Figura 1)", svg: svgMapa(ctx.local, azimutesDaPlanta(ctx)) });
  }
  notas.push("V0: rajada de 3 s, período de recorrência de 50 anos, a 10 m de altura em campo aberto e plano.");
  return { titulo: "Velocidade básica V0 (5.1)", valores, imagens, notas };
}

// ---------------------------------------------------------------------------------------------------------------
// S2 e S3

function secaoS2(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao {
  const classes = [...new Set(r.classes.map((c) => c.classe))].sort() as Classe[];
  const valores: MemoriaValor[] = [];
  for (const c of r.classes) {
    valores.push({
      descricao:
        `Classe — faixa "${e.faixas[c.faixa]?.nome || `Faixa ${c.faixa + 1}`}", vento a ${c.direcao}° e ` +
        `${c.direcao + 180}° (maior entre a largura frontal e a altura da faixa)`,
      valor: c.classe,
      formula: "A ≤ 20 m; B ≤ 50 m; C > 50 m",
      substituicao: `max(${fx(c.l1, 2)}; ${fx(c.altura, 2)}) = ${fx(Math.max(c.l1, c.altura), 2)} m`,
    });
  }
  const cat = e.categoria;
  for (const classe of classes) {
    const { bm, p } = PARAMS_S2[cat][classe];
    // Topo da faixa mais alta com esta classe (a classe da torre vai até h; a do embasamento, até o topo dele).
    const zClasse = Math.max(...r.classes.filter((c) => c.classe === classe).map((c) => c.altura));
    const zTopo = Math.min(Math.max(zClasse, cat === "V" ? 10 : 5), ZG[cat]);
    const valor = s2(zClasse, cat, classe);
    valores.push({
      simbolo: "S2",
      descricao: `S2 no topo das faixas de classe ${classe} (z = ${fx(zClasse, 2)} m), categoria ${cat}`,
      valor: fx(valor, 3),
      formula: "S2 = bm·Fr·(z/10)^p",
      substituicao: `${fmtNum(bm, 3)}·${fmtNum(FR[classe], 2)}·(${fmtNum(zTopo, 2)}/10)^${fmtNum(p, 3)}`,
    });
  }
  const zs = e.pavimentos
    .map((p) => ({ nome: p.nome, z: p.cota - e.cotaTerreno }))
    .filter((p) => p.z >= 0)
    .sort((a, b) => b.z - a.z);
  const s2De = (z: number, classe: Classe) => s2(z, cat, classe);
  return {
    titulo: "Rugosidade do terreno, classe e S2 (5.3)",
    paragrafos: [ROTULO_CATEGORIA[cat as Categoria]],
    valores,
    tabelas: [
      {
        titulo: "S2 por pavimento",
        colunas: ["Pavimento", "z (m)", ...classes.map((k) => `S2 classe ${k}`)],
        linhas: zs.map((p) => [p.nome, fx(p.z, 2), ...classes.map((k) => fx(s2De(p.z, k), 3))]),
      },
    ],
    notas: [
      "Cada faixa tem a sua classe, como parte da edificação (5.3.2): a maior dimensão da superfície frontal dela, entre " +
        "a largura frontal e a altura desde o terreno (a mesma altura do Ca). No pavimento onde duas faixas se encontram, " +
        "vale a menor das duas classes (a de S2 maior), a favor da segurança. A classe de cada pavimento está na tabela de forças.",
      `Abaixo de ${cat === "V" ? 10 : 5} m vale o S2 de ${cat === "V" ? 10 : 5} m; acima de zg = ${ZG[cat]} m, o de zg.`,
    ],
  };
}

function secaoS3(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao {
  return {
    titulo: "Fator estatístico S3 (5.4, Tabela 4)",
    paragrafos: [ROTULO_GRUPO_S3[e.grupoS3]],
    valores: [{ simbolo: "S3", descricao: `Grupo ${e.grupoS3}`, valor: fx(r.s3, 2) }],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Ca

function rotuloCa(e: EntradaEdificio, c: CaDaFaixa) {
  return `${e.faixas[c.faixa]?.nome ?? `Faixa ${c.faixa + 1}`}, ${c.direcao}°/${c.direcao + 180}°`;
}

function secaoCa(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao {
  const figura = e.turbulencia === "alta" ? 5 : 4;
  const linhas = r.ca.map((c) => [
    e.faixas[c.faixa]?.nome ?? `Faixa ${c.faixa + 1}`,
    `${c.direcao}° e ${c.direcao + 180}°`,
    fx(c.l1, 2),
    fx(c.l2, 2),
    fx(c.h, 2),
    fx(c.hSobreL1, 2),
    fx(c.l1SobreL2, 2),
    c.abaco === null ? "fora do ábaco" : fx(c.abaco, 2),
    c.ca === null ? "—" : fx(c.ca, 2),
    c.manual ? `Manual: ${c.manual.justificativa}` : c.abaco === null ? "—" : "Ábaco",
  ]);
  const valores: MemoriaValor[] = r.ca.map((c) => ({
    simbolo: "Ca",
    descricao: rotuloCa(e, c),
    valor: c.ca === null ? "—" : fx(c.ca, 2),
    formula: `Ca da Figura ${figura} por h/ℓ1 e ℓ1/ℓ2`,
    substituicao:
      `h/ℓ1 = ${fx(c.h, 2)}/${fx(c.l1, 2)} = ${fx(c.hSobreL1, 2)}; ℓ1/ℓ2 = ${fx(c.l1, 2)}/${fx(c.l2, 2)} = ` +
      `${fx(c.l1SobreL2, 2)}` +
      (c.manual
        ? `; ábaco ${c.abaco === null ? "fora do domínio" : fx(c.abaco, 2)}, usado o manual ${fx(c.manual.valor, 2)} (${c.manual.justificativa})`
        : ""),
  }));
  const pontos: PontoAbaco[] = r.ca.map((c) => ({
    hSobreL1: c.hSobreL1,
    l1SobreL2: c.l1SobreL2,
    rotulo: rotuloCa(e, c),
    ca: c.ca,
  }));
  const notas = r.pendencias.filter((p) => p.codigo === "ca_fora_do_abaco" || p.codigo === "alta_turbulencia_invalida").map((p) => p.mensagem);
  if (r.ca.some((c) => c.manual)) {
    notas.push("O Ca manual substitui o do ábaco; o valor do ábaco fica ao lado, para conferência.");
  }
  return {
    titulo: "Coeficiente de arrasto Ca (6.1.2)",
    paragrafos: [
      `${ROTULO_TURBULENCIA[e.turbulencia]} (Figura ${figura}). O Ca vale para as duas direções opostas de cada eixo; ` +
        "ℓ1 é a largura exposta ao vento, ℓ2 a dimensão na direção do vento e h a altura da faixa acima do terreno.",
    ],
    valores,
    tabelas: [
      {
        titulo: "Ca por faixa e eixo",
        colunas: ["Faixa", "Vento", "ℓ1 (m)", "ℓ2 (m)", "h (m)", "h/ℓ1", "ℓ1/ℓ2", "Ca do ábaco", "Ca usado", "Origem"],
        linhas,
      },
    ],
    imagens: [{ titulo: `Ábaco do Ca (Figura ${figura}) com os pontos das faixas`, svg: svgAbaco(e.turbulencia, pontos) }],
    notas,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Forças

function secaoForcas(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao {
  const fracao = e.vizinhanca ? EXCENTRICIDADE_VIZINHANCA : EXCENTRICIDADE;
  const valores: MemoriaValor[] = [];
  const paragrafos: string[] = [
    "Área de exposição de cada pavimento: largura exposta ℓ1 × altura de influência (metade do vão abaixo e metade do " +
      "vão acima; o último pavimento vai até o topo). Cada vão pertence à faixa do pavimento de cima.",
  ];
  const tabelas: MemoriaTabela[] = [];
  const imagens: MemoriaImagem[] = [];
  const notas: string[] = [];

  // Exemplo com fórmula e substituição: o pavimento mais alto da primeira direção com tabela.
  const dExemplo = DIRECOES.find((d) => (r.porDirecao[d]?.length ?? 0) > 0);
  if (dExemplo !== undefined) {
    const topo = deCimaParaBaixo(r.porDirecao[dExemplo]!)[0];
    const eixo = eixoDaDirecao(dExemplo);
    const faixaTopo = e.faixas.findIndex((f) => topo.pavimento >= f.primeiro && topo.pavimento <= f.ultimo);
    const caTopo = r.ca.find((c) => c.faixa === faixaTopo && c.direcao === eixo)?.ca ?? null;
    valores.push(
      {
        simbolo: "Vk",
        descricao: `Velocidade característica — ${topo.nome}, vento a ${dExemplo}°`,
        valor: `${fx(topo.vk, 2)} m/s`,
        formula: "Vk = V0·S1·S2·S3",
        substituicao: `${fmtNum(e.v0, 2)}·${fx(topo.s1, 3)}·${fx(topo.s2, 3)}·${fx(r.s3, 2)}`,
      },
      {
        simbolo: "q",
        descricao: `Pressão dinâmica — ${topo.nome}, vento a ${dExemplo}°`,
        valor: `${fx(topo.q, 1)} N/m²`,
        formula: "q = 0,613·Vk²",
        substituicao: `0,613 · ${fx(topo.vk, 2)}²`,
      },
      {
        simbolo: "F",
        descricao: `Força de arrasto — ${topo.nome}, vento a ${dExemplo}°`,
        valor: `${fx(topo.forca, 2)} kN`,
        formula: "F = q·Ca·Ae·FV",
        substituicao:
          caTopo !== null
            ? `${fx(topo.q, 1)}·${fx(caTopo, 2)}·${fx(topo.area, 2)}·${fmtNum(e.fv, 2)}/1000`
            : `${fx(topo.q, 1)}·Ca·${fx(topo.area, 2)}·${fmtNum(e.fv, 2)}/1000`,
      },
      {
        simbolo: "e",
        descricao: `Excentricidade — ${topo.nome}, vento a ${dExemplo}°`,
        valor: `${fx(topo.excentricidade, 3)} m`,
        formula: `e = ${fmtNum(fracao, 3)}·ℓ1`,
        substituicao: `${fmtNum(fracao, 3)}·${fx(ladosDaDirecao(dExemplo, e.faixas[Math.max(0, faixaTopo)] ?? { larguraU: 0, larguraV: 0 }).l1, 2)}`,
      },
      {
        simbolo: "Mt",
        descricao: `Momento torsor — ${topo.nome}, vento a ${dExemplo}°`,
        valor: `±${fx(topo.momento, 2)} kN·m`,
        formula: "Mt = ±F·e",
        substituicao: `±${fx(topo.forca, 2)}·${fx(topo.excentricidade, 3)}`,
      },
    );
  }

  if (e.vizinhanca) {
    notas.push(
      "Com efeitos de vizinhança a excentricidade é 0,15·ℓ1. A norma a limita à altura das edificações vizinhas; aqui " +
        "ela é aplicada em todos os pavimentos, a favor da segurança.",
    );
  } else {
    notas.push("Excentricidade de 0,075·ℓ1 (sem efeitos de vizinhança), com os dois sinais.");
  }

  for (const d of DIRECOES) {
    const linhas = r.porDirecao[d];
    const eixo = eixoDaDirecao(d);
    imagens.push({ titulo: `Elevação — vento a ${d}°`, svg: svgElevacao(e, r, d) });
    if (!linhas) {
      const motivos = r.pendencias
        .filter((p) => p.codigo === "ca_fora_do_abaco" && p.alvo?.endsWith(`:${eixo}`))
        .map((p) => p.mensagem);
      paragrafos.push(
        `Vento a ${d}°: sem a tabela de forças — ${motivos.length > 0 ? motivos.join(" ") : "falta o Ca de alguma faixa."}`,
      );
      const atritoSemTabela = notaDoAtritoNaDirecao(e, r, d);
      if (atritoSemTabela) paragrafos.push(`Vento a ${d}°: ${atritoSemTabela}`);
      continue;
    }
    const esforcos = esforcosAcumulados(linhas);
    const porPavimento = new Map(esforcos.filter((x) => x.pavimento !== null).map((x) => [x.pavimento, x]));
    tabelas.push({
      titulo: `Forças por pavimento — vento a ${d}°`,
      colunas: [
        "Pavimento",
        "Cota (m)",
        "z (m)",
        "Faixa",
        "Classe",
        "S1",
        "S2",
        "Vk (m/s)",
        "q (N/m²)",
        "Ae (m²)",
        "F (kN)",
        "e (m)",
        "Mt +e (kN·m)",
        "Mt −e (kN·m)",
        "Cortante (kN)",
        "Momento (kN·m)",
      ],
      linhas: deCimaParaBaixo(linhas).map((l) => {
        const acc = porPavimento.get(l.pavimento);
        return [
          l.nome,
          fx(l.cota, 2),
          fx(l.z, 2),
          nomeDaFaixaDoPavimento(e, l.pavimento),
          l.classe,
          fx(l.s1, 3),
          fx(l.s2, 3),
          fx(l.vk, 2),
          fx(l.q, 1),
          fx(l.area, 2),
          fx(l.forca, 2),
          fx(l.excentricidade, 3),
          fx(l.momento, 2),
          fx(-l.momento, 2),
          acc ? fx(acc.cortante, 2) : "—",
          acc ? fx(acc.momento, 2) : "—",
        ];
      }),
    });
    const base = esforcos[esforcos.length - 1];
    paragrafos.push(
      `Vento a ${d}°: na base (cota do terreno), cortante ${fx(base.cortante, 2)} kN e momento ${fx(base.momento, 2)} kN·m ` +
        "(só o arrasto; o atrito, quando há, está na sua seção).",
    );
    const atrito = notaDoAtritoNaDirecao(e, r, d);
    if (atrito) paragrafos.push(`Vento a ${d}°: ${atrito}`);
  }

  return {
    titulo: "Forças por pavimento e excentricidade (6.1.4)",
    paragrafos,
    valores,
    tabelas,
    imagens,
    notas,
  };
}

function secaoTqs(e: EntradaEdificio, r: ResultadoEdificio, ctx: ContextoMemoriaVento): MemoriaSecao {
  const b = blocoTqs(e, r, ctx.planta?.anguloGraus ?? 0);
  return {
    titulo: "Lançar no TQS",
    paragrafos: ["Valores na ordem da tela Dados do edifício › Cargas › Vento do TQS."],
    valores: [
      { descricao: "V0", valor: `${fmtNum(b.v0, 2)} m/s` },
      { descricao: "S1", valor: fx(b.s1, 3) },
      { descricao: "Categoria", valor: b.categoria },
      { descricao: "Classe", valor: b.classe },
      { descricao: "S3", valor: fx(b.s3, 2) },
      { descricao: "FV", valor: fmtNum(b.fv, 2) },
      { descricao: "Excentricidade", valor: `${fmtNum(b.excentricidadePercent, 1)}%` },
      { descricao: "Turbulência", valor: ROTULO_TURBULENCIA[b.turbulencia] },
      { descricao: "Cálculo automático de CA", valor: "Desmarcado" },
    ],
    tabelas: [
      {
        titulo: "Coeficientes de arrasto por ângulo",
        colunas: ["Ângulo", "C.A.", "Def Cot", "Cot ini"],
        linhas: b.linhas.map((l) => [String(l.angulo), l.ca === null ? "—" : fx(l.ca, 2), l.defCot ? "Sim" : "Não", fmtNum(l.cotIni, 2)]),
      },
    ],
    notas: [
      ...b.avisos,
      NOTA_COT_INI_TQS,
    ],
  };
}

function secaoAtrito(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao | null {
  if (r.atrito.length === 0) return null;
  const cotas = e.pavimentos.map((p) => p.cota);
  const valores: MemoriaValor[] = r.atrito.map((a) => {
    const faixa = e.faixas[a.faixa];
    const { l1, l2 } = ladosDaDirecao(a.direcao, faixa);
    const h = alturaDaFaixa(a.faixa, e.faixas, cotas, e.cotaTerreno, e.topo);
    const ref = Math.min(h, l1);
    const classe = classeDaFaixa(r, a.faixa, eixoDaDirecao(a.direcao))!; // atrito só existe em faixa com força
    const q = pressaoDinamica(vk(e.v0, s1NoPonto(e.s1[a.direcao], h), s2(h, e.categoria, classe), r.s3));
    return {
      simbolo: "F'",
      descricao: `Atrito — ${faixa.nome}, vento a ${a.direcao}° (aplicado na cota ${fx(a.cota, 2)} m)`,
      valor: `${fx(a.forca, 2)} kN`,
      formula: h <= l1 ? "F' = Ct·q·(ℓ1 + 2h)·(ℓ2 − 4h)" : "F' = Ct·q·(ℓ1 + 2h)·(ℓ2 − 4ℓ1)",
      substituicao:
        `${fmtNum(e.ct, 2)}·${fx(q, 1)}·(${fx(l1, 2)} + 2·${fx(h, 2)})·(${fx(l2, 2)} − 4·${fx(ref, 2)})/1000`,
    };
  });
  return {
    titulo: "Atrito (6.1.5)",
    paragrafos: [
      "Faixas com ℓ2/h > 4 ou ℓ2/ℓ1 > 4. q no topo da faixa; a força age na direção do vento e NÃO está incluída nas " +
        "forças da tabela nem no bloco do TQS: aplique-a à parte, além das forças por pavimento.",
    ],
    valores,
    notas: ["A fórmula de 6.1.5 não leva o fator de vizinhança FV."],
  };
}

function secaoVerificacoes(e: EntradaEdificio, r: ResultadoEdificio): MemoriaSecao {
  const h = r.h;
  const t1 = periodoFundamental(e.sistema, h);
  const formulaT1: Record<typeof e.sistema, { f: string; s: string }> = {
    concreto_sem_cortinas: { f: "T1 = 0,05 + 0,015·h", s: `0,05 + 0,015·${fx(h, 2)}` },
    concreto_com_cortinas: { f: "T1 = 0,05 + 0,012·h", s: `0,05 + 0,012·${fx(h, 2)}` },
    aco_soldada: { f: "T1 = 0,29·√h − 0,4", s: `0,29·√${fx(h, 2)} − 0,4` },
  };
  const valores: MemoriaValor[] = [
    {
      simbolo: "T1",
      descricao: `Período fundamental (Tabela 31, ${ROTULO_SISTEMA[e.sistema].toLowerCase()}) — limite ${fmtNum(LIMITE_T1, 0)} s: ${t1 > LIMITE_T1 ? "NÃO atende" : "atende"}`,
      valor: `${fx(t1, 2)} s`,
      formula: formulaT1[e.sistema].f,
      substituicao: formulaT1[e.sistema].s,
    },
    {
      simbolo: "h",
      descricao: `Altura — limite desta calculadora ${fmtNum(LIMITE_ALTURA, 0)} m: ${h > LIMITE_ALTURA ? "NÃO atende" : "atende"}`,
      valor: `${fx(h, 2)} m`,
    },
  ];
  const torre = e.faixas[e.faixas.length - 1];
  if (torre) {
    for (const eixo of [0, 90] as const) {
      const { l1 } = ladosDaDirecao(eixo, torre);
      if (!(l1 > 0)) continue;
      const razao = h / l1;
      valores.push({
        simbolo: "h/d0",
        descricao:
          `Desprendimento de vórtices (10.2), vento a ${eixo}°/${eixo + 180}°: ` +
          (razao >= LIMITE_VORTICES ? `≥ ${LIMITE_VORTICES}, investigar` : `< ${LIMITE_VORTICES}, dispensado`),
        valor: fx(razao, 2),
        formula: "h/d0, d0 = largura exposta da torre",
        substituicao: `${fx(h, 2)}/${fx(l1, 2)}`,
      });
    }
  }
  const notas = [...r.pendencias.map((p) => `Pendência: ${p.mensagem}`), ...r.avisos];
  return {
    titulo: "Verificações",
    paragrafos: [
      "Cálculo estático: vale com T1 ≤ 1 s (Tabela 31) e altura até 80 m. Acima disso, análise dinâmica ou estudo " +
        "específico, fora desta calculadora.",
    ],
    valores,
    notas,
  };
}

/** Itens confirmados; `rotulos` é a lista do estudo (o galpão tem a própria, `ROTULO_ITEM_CONFIRMAVEL_GALPAO`). */
export function secaoConfirmados(
  ctx: ContextoMemoriaVento,
  rotulos: Record<ItemConfirmavel, string> = ROTULO_ITEM_CONFIRMAVEL,
): MemoriaSecao {
  const rotulo = (item: string) => rotulos[item as ItemConfirmavel] ?? item;
  if (ctx.confirmacoes.length === 0) {
    return { titulo: "Itens confirmados pelo engenheiro", paragrafos: ["Nenhum item confirmado."] };
  }
  return {
    titulo: "Itens confirmados pelo engenheiro",
    paragrafos: ["Valores lidos automaticamente (mapa, terreno, IFC) e escolhas que o engenheiro conferiu e confirmou."],
    tabelas: [
      {
        colunas: ["Item", "Confirmado por", "Em"],
        linhas: ctx.confirmacoes.map((c) => [rotulo(c.item), c.por, dataHoraBR(c.em)]),
      },
    ],
  };
}

/** Memória do estudo de vento do edifício. */
export function memoriaEdificio(
  e: EntradaEdificio,
  r: ResultadoEdificio,
  ctx: ContextoMemoriaVento,
  base: BaseMemoriaVento,
): MemoriaDoc {
  const atrito = secaoAtrito(e, r);
  const secoes: MemoriaSecao[] = [
    secaoIdentificacao(e, r, ctx),
    secaoV0(e, ctx),
    secaoS1(e, r, ctx),
    secaoS2(e, r),
    secaoS3(e, r),
    secaoCa(e, r),
    secaoForcas(e, r),
    secaoTqs(e, r, ctx),
    ...(atrito ? [atrito] : []),
    secaoVerificacoes(e, r),
    secaoConfirmados(ctx),
  ];
  return montarMemoriaBase({
    ...base,
    subtitulo: "Forças devidas ao vento no edifício",
    norma: NORMA,
    secoes: numerar(secoes),
  });
}

/** Memória da calculadora de pressão avulsa (uma altura, e a força numa face se pedida). */
export function memoriaPressao(e: EntradaPressao, base: BaseMemoriaVento): MemoriaDoc {
  const r = calcularPressao(e);
  const { bm, p } = PARAMS_S2[e.categoria][e.classe];
  const zEf = Math.min(Math.max(e.z, e.categoria === "V" ? 10 : 5), ZG[e.categoria]);
  const s1Valor: MemoriaValor =
    feicoesDoS1(e.s1).length > 0
      ? {
          simbolo: "S1",
          descricao: `Fator topográfico — ${descricaoS1(e.s1)}`,
          valor: fx(r.s1, 3),
          formula:
            e.s1.tipo === "envoltoria"
              ? `${FRASE_ENVOLTORIA}; cada uma, S1(z) no ponto interpolado entre A, B e C`
              : "S1(z) no ponto, interpolado entre A, B e C",
          substituicao: `z = ${fx(e.z, 2)} m`,
        }
      : { simbolo: "S1", descricao: `Fator topográfico — ${descricaoS1(e.s1)}`, valor: fx(r.s1, 2) };
  const secoes: MemoriaSecao[] = [
    {
      titulo: "Dados de entrada",
      tabelas: [
        {
          colunas: ["Dado", "Valor"],
          linhas: [
            ["Velocidade básica V0", `${fmtNum(e.v0, 2)} m/s`],
            ["Categoria", e.categoria],
            ["Classe", e.classe],
            ["Grupo do S3", e.grupoS3],
            ["Altura z acima do terreno", `${fx(e.z, 2)} m`],
          ],
        },
      ],
    },
    {
      titulo: "Fatores e pressão dinâmica (5.2 a 5.4)",
      valores: [
        s1Valor,
        {
          simbolo: "S2",
          descricao: `Categoria ${e.categoria}, classe ${e.classe}`,
          valor: fx(r.s2, 3),
          formula: "S2 = bm·Fr·(z/10)^p",
          substituicao: `${fmtNum(bm, 3)}·${fmtNum(FR[e.classe], 2)}·(${fmtNum(zEf, 2)}/10)^${fmtNum(p, 3)}`,
        },
        { simbolo: "S3", descricao: `Grupo ${e.grupoS3}`, valor: fx(r.s3, 2) },
        {
          simbolo: "Vk",
          descricao: "Velocidade característica",
          valor: `${fx(r.vk, 2)} m/s`,
          formula: "Vk = V0·S1·S2·S3",
          substituicao: `${fmtNum(e.v0, 2)}·${fx(r.s1, 3)}·${fx(r.s2, 3)}·${fx(r.s3, 2)}`,
        },
        {
          simbolo: "q",
          descricao: "Pressão dinâmica",
          valor: `${fx(r.q, 1)} N/m²`,
          formula: "q = 0,613·Vk²",
          substituicao: `0,613 · ${fx(r.vk, 2)}²`,
        },
      ],
    },
  ];
  if (e.forca) {
    const { l1, l2, h, turbulencia } = e.forca;
    const figura = turbulencia === "alta" ? 5 : 4;
    const ca = r.forca?.ca;
    const hSobreL1 = l1 > 0 ? h / l1 : NaN;
    const l1SobreL2 = l2 > 0 ? l1 / l2 : NaN;
    const valores: MemoriaValor[] = [
      {
        simbolo: "Ca",
        descricao: `Coeficiente de arrasto (${ROTULO_TURBULENCIA[turbulencia].toLowerCase()}, Figura ${figura})`,
        valor: ca?.ca == null ? "—" : fmtNum(ca.ca, 2),
        formula: "h/ℓ1 e ℓ1/ℓ2 no ábaco",
        substituicao:
          `h/ℓ1 = ${fx(h, 2)}/${fx(l1, 2)} = ${fx(hSobreL1, 2)}; ℓ1/ℓ2 = ${fx(l1, 2)}/${fx(l2, 2)} = ${fx(l1SobreL2, 2)}` +
          (ca?.manual
            ? `; ábaco ${ca.abaco === null ? "fora do domínio" : fmtNum(ca.abaco, 2)}, usado o manual (${ca.manual.justificativa})`
            : ""),
      },
    ];
    if (r.forca) {
      valores.push({
        simbolo: "F",
        descricao: "Força de arrasto na face",
        valor: `${fx(r.forca.f, 2)} kN`,
        formula: "F = Ca·q·ℓ1·h",
        substituicao: `${fmtNum(r.forca.ca.ca ?? 0, 2)}·${fx(r.q, 1)}·${fx(l1, 2)}·${fx(h, 2)}/1000`,
      });
    }
    const imagens: MemoriaImagem[] =
      Number.isFinite(hSobreL1) && Number.isFinite(l1SobreL2)
        ? [{ titulo: `Ábaco do Ca (Figura ${figura})`, svg: svgAbaco(turbulencia, [{ hSobreL1, l1SobreL2, rotulo: "Face", ca: ca?.ca ?? null }]) }]
        : [];
    secoes.push({
      titulo: "Força numa face (6.1.2)",
      paragrafos: [`Face de ℓ1 = ${fx(l1, 2)} m por h = ${fx(h, 2)} m; ℓ2 = ${fx(l2, 2)} m na direção do vento.`],
      valores,
      imagens,
    });
  }
  if (r.pendencias.length > 0) {
    secoes.push({ titulo: "Verificações", notas: r.pendencias.map((p) => `Pendência: ${p.mensagem}`) });
  }
  return montarMemoriaBase({
    ...base,
    subtitulo: "Pressão dinâmica do vento",
    norma: NORMA,
    secoes: numerar(secoes),
  });
}
