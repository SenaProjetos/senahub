/**
 * Cálculo do edifício para o vento (NBR 6123:2023): Ca por faixa, força, excentricidade e
 * momento torsor por pavimento e direção, atrito (6.1.5), avisos e pendências.
 * Puro: sem I/O. Forças em kN, momentos em kN·m, q em N/m², comprimentos em m.
 * A entrada deve ter passado por `entrada.ts`; aqui as contas são totais (não lançam).
 */

import { caDoAbaco, type Turbulencia } from "./abaco-ca";
import { classePelaDimensao, periodoFundamental, pressaoDinamica, s2, s3, vk } from "./fatores";
import { fmtFixo } from "../../memoria";
import { alturaDaFaixa, faixaRecebeVento, influencias, type Faixa } from "./geometria";
import {
  LIMITE_ALTURA,
  LIMITE_T1,
  pendenciaAltaTurbulencia,
  pendenciaAltura,
  pendenciaCaForaDoAbaco,
  pendenciaT1,
  type Pendencia,
} from "./pendencias";
import { feicoesDoS1, s1NoPonto, type ParametrosS1 } from "./s1";
import { DIRECOES, type Categoria, type Classe, type Direcao, type GrupoS3, type SistemaEstrutural } from "./tipos";

export type CaManual = { valor: number; justificativa: string };

export type EntradaEdificio = {
  v0: number;
  categoria: Categoria;
  grupoS3: GrupoS3;
  turbulencia: Turbulencia;
  vizinhanca: boolean;
  fv: number;
  ct: 0.01 | 0.02 | 0.04;
  sistema: SistemaEstrutural;
  cotaTerreno: number;
  topo: number;
  pavimentos: { nome: string; cota: number }[];
  faixas: Faixa[];
  s1: Record<Direcao, ParametrosS1>;
  /** Chave `${faixaIndex}:${0 | 90}`. */
  caManual: Record<string, CaManual>;
};

export type CaDaFaixa = {
  faixa: number;
  direcao: 0 | 90;
  l1: number;
  l2: number;
  h: number;
  hSobreL1: number;
  l1SobreL2: number;
  /** Lido no ábaco (nulo fora dele). */
  abaco: number | null;
  /** O valor usado: o manual, se houver, senão o do ábaco. */
  ca: number | null;
  manual: CaManual | null;
};

export type LinhaPavimento = {
  /** Índice no array de pavimentos da entrada. */
  pavimento: number;
  nome: string;
  cota: number;
  /** Cota relativa ao terreno. */
  z: number;
  /** Classe do S2 na linha: a da faixa; no pavimento onde duas faixas se encontram, a menor das duas (S2 maior). */
  classe: Classe;
  s1: number;
  s2: number;
  vk: number;
  q: number;
  /** Área de exposição (m²): largura frontal × altura de influência, somando as duas partes. */
  area: number;
  /** kN. */
  forca: number;
  /** Excentricidade efetiva (m): momento ÷ força, ponderada pelas partes (1 faixa = e·ℓ1). */
  excentricidade: number;
  /** kN·m, força × excentricidade; a tela mostra +e e −e. */
  momento: number;
};

/**
 * Classe do S2 de uma faixa num eixo (5.3.2, "parte de edificação"): a maior entre a largura frontal dela (ℓ1) e a altura
 * dela desde o terreno (a mesma do Ca). Igual nas duas direções opostas, como o Ca: 0/180 usam o eixo 0 e 90/270 o 90.
 */
export type ClasseDaFaixa = { faixa: number; direcao: 0 | 90; l1: number; altura: number; classe: Classe };

/** Atrito da faixa (6.1.5), aplicado na cota absoluta do topo dela. */
export type AtritoDaFaixa = { faixa: number; direcao: Direcao; forca: number; cota: number };

export type ResultadoEdificio = {
  h: number;
  t1: number;
  /** Uma por faixa que recebe força e eixo (Ruling 44: classe por faixa, decisão do dono em 2026-12-18). */
  classes: ClasseDaFaixa[];
  s3: number;
  ca: CaDaFaixa[];
  /** Nulo quando algum Ca necessário falta (pendência `ca_fora_do_abaco`). */
  porDirecao: Record<Direcao, LinhaPavimento[] | null>;
  atrito: AtritoDaFaixa[];
  avisos: string[];
  pendencias: Pendencia[];
};

const EXCENTRICIDADE = 0.075;
const EXCENTRICIDADE_VIZINHANCA = 0.15;
/** Acima de h/d0 = 6 a norma manda investigar o desprendimento de vórtices (10.2). */
export const LIMITE_VORTICES = 6;

/**
 * ÚNICO ponto da convenção de direção (a do TQS, confirmada pelo dono em 2026-12-16): 0° = vento no sentido +U
 * (≈ +X do modelo), 90° = +V, 180° = −U, 270° = −V. A face exposta a 0°/180° tem a largura de V
 * (ℓ1 = larguraV, ℓ2 = larguraU); a 90°/270°, a de U. Trocar a convenção é trocar só esta função.
 */
export function ladosDaDirecao(
  direcao: Direcao,
  faixa: { larguraU: number; larguraV: number },
): { l1: number; l2: number } {
  return direcao === 0 || direcao === 180
    ? { l1: faixa.larguraV, l2: faixa.larguraU }
    : { l1: faixa.larguraU, l2: faixa.larguraV };
}

/** O Ca é o mesmo nas duas direções opostas: 0/180 usam a chave 0 e 90/270 a chave 90. */
export const eixoDaDirecao = (d: Direcao): 0 | 90 => (d === 0 || d === 180 ? 0 : 90);

/**
 * Altura de cada faixa acima do terreno, com a marca das que recebem força (`faixaRecebeVento`). Uma faixa só com a laje
 * no nível do terreno não precisa de Ca e não entra na classe do S2 nem no bloco do TQS; o trecho de fachada abaixo dela
 * (até 0,05 m) é da faixa de cima (`faixaDoPavimento`).
 */
export function alturasDasFaixas(
  e: Pick<EntradaEdificio, "faixas" | "pavimentos" | "cotaTerreno" | "topo">,
): { altura: number; recebeForca: boolean }[] {
  const cotas = e.pavimentos.map((p) => p.cota);
  return e.faixas.map((_, i) => {
    const altura = alturaDaFaixa(i, e.faixas, cotas, e.cotaTerreno, e.topo);
    return { altura, recebeForca: faixaRecebeVento(i, e.faixas, cotas, e.cotaTerreno, e.topo) };
  });
}

/** Ca de uma face (manual vence o ábaco), com o motivo quando o ábaco não cobre e não há manual. */
export function lerCa(
  faixa: number,
  direcao: 0 | 90,
  l1: number,
  l2: number,
  h: number,
  turbulencia: Turbulencia,
  manual: CaManual | null,
): { ca: CaDaFaixa; motivo: string | null } {
  const hSobreL1 = l1 > 0 ? h / l1 : Infinity;
  const l1SobreL2 = l2 > 0 ? l1 / l2 : Infinity;
  const lido = caDoAbaco(turbulencia, hSobreL1, l1SobreL2);
  const abaco = lido.ok ? lido.ca : null;
  return {
    ca: { faixa, direcao, l1, l2, h, hSobreL1, l1SobreL2, abaco, ca: manual?.valor ?? abaco, manual },
    motivo: !lido.ok && !manual ? lido.motivo : null,
  };
}

export const ORDEM_CLASSE: Record<Classe, number> = { A: 0, B: 1, C: 2 };

/** A menor classe da lista (a de S2 maior, a favor da segurança). */
export const menorClasse = (lista: Classe[]): Classe =>
  lista.reduce((a, b) => (ORDEM_CLASSE[b] < ORDEM_CLASSE[a] ? b : a));

/** Classe de uma faixa num eixo (nula para faixa que não recebe força). */
export const classeDaFaixa = (r: Pick<ResultadoEdificio, "classes">, faixa: number, eixo: 0 | 90): Classe | null =>
  r.classes.find((c) => c.faixa === faixa && c.direcao === eixo)?.classe ?? null;

export function calcularEdificio(e: EntradaEdificio): ResultadoEdificio {
  const h = e.topo - e.cotaTerreno;
  const t1 = periodoFundamental(e.sistema, h);
  const grupo3 = s3(e.grupoS3);
  const pendencias: Pendencia[] = [];
  const avisos: string[] = [];

  if (t1 > LIMITE_T1) pendencias.push(pendenciaT1(t1));
  if (h > LIMITE_ALTURA) pendencias.push(pendenciaAltura(h));

  const cotas = e.pavimentos.map((p) => p.cota);
  const alturas = alturasDasFaixas(e);

  // Ca por faixa e eixo (0 = vento ao longo de U, 90 = ao longo de V).
  const ca: CaDaFaixa[] = [];
  e.faixas.forEach((faixa, i) => {
    if (!alturas[i].recebeForca) return;
    for (const eixo of [0, 90] as const) {
      const { l1, l2 } = ladosDaDirecao(eixo, faixa);
      const { ca: caFaixa, motivo } = lerCa(
        i, eixo, l1, l2, alturas[i].altura, e.turbulencia, e.caManual[`${i}:${eixo}`] ?? null,
      );
      ca.push(caFaixa);
      if (motivo) pendencias.push(pendenciaCaForaDoAbaco(i, faixa.nome, eixo, motivo));
      if (e.turbulencia === "alta" && l2 <= l1 / 3 + 1e-9) {
        pendencias.push(pendenciaAltaTurbulencia(i, faixa.nome, eixo, l1 > 0 ? l2 / l1 : 0));
      }
    }
  });
  const caDe = (faixa: number, eixo: 0 | 90) => ca.find((c) => c.faixa === faixa && c.direcao === eixo)?.ca ?? null;

  // Classe por faixa (Ruling 44): a maior entre a largura frontal e a altura da faixa desde o terreno.
  const classes: ClasseDaFaixa[] = [];
  e.faixas.forEach((faixa, i) => {
    if (!alturas[i].recebeForca) return;
    for (const eixo of [0, 90] as const) {
      const { l1 } = ladosDaDirecao(eixo, faixa);
      const altura = alturas[i].altura;
      classes.push({ faixa: i, direcao: eixo, l1, altura, classe: classePelaDimensao(Math.max(l1, altura)) });
    }
  });
  const classeDe = (faixa: number, eixo: 0 | 90): Classe =>
    classeDaFaixa({ classes }, faixa, eixo) ?? classePelaDimensao(h);

  const fracaoEcc = e.vizinhanca ? EXCENTRICIDADE_VIZINHANCA : EXCENTRICIDADE;
  const infl = influencias(cotas, e.cotaTerreno, e.topo, e.faixas);

  const porDirecao = {} as Record<Direcao, LinhaPavimento[] | null>;
  for (const d of DIRECOES) {
    const eixo = eixoDaDirecao(d);
    const faltaCa = infl.some((i) =>
      [i.abaixo, i.acima].some((p) => p !== null && caDe(p.faixa, eixo) === null),
    );
    if (faltaCa) {
      porDirecao[d] = null;
      continue;
    }
    porDirecao[d] = infl.map((i) => {
      const cota = cotas[i.pavimento];
      const s1z = s1NoPonto(e.s1[d], i.z);
      const partes = [i.abaixo, i.acima].filter((p) => p !== null);
      const classe =
        partes.length > 0
          ? menorClasse(partes.map((p) => classeDe(p.faixa, eixo)))
          : menorClasse(classes.filter((c) => c.direcao === eixo).map((c) => c.classe).concat(classePelaDimensao(h)));
      const s2z = s2(i.z, e.categoria, classe);
      const vkz = vk(e.v0, s1z, s2z, grupo3);
      const q = pressaoDinamica(vkz);
      let area = 0;
      let forca = 0;
      let momento = 0;
      for (const parte of [i.abaixo, i.acima]) {
        if (!parte) continue;
        const l1 = ladosDaDirecao(d, e.faixas[parte.faixa]).l1;
        const areaParte = l1 * parte.altura;
        const forcaParte = (q * e.fv * (caDe(parte.faixa, eixo) ?? 0) * areaParte) / 1000;
        area += areaParte;
        forca += forcaParte;
        momento += forcaParte * fracaoEcc * l1;
      }
      const propria = i.abaixo ?? i.acima;
      const excentricidade =
        forca > 0 ? momento / forca : propria ? fracaoEcc * ladosDaDirecao(d, e.faixas[propria.faixa]).l1 : 0;
      return {
        pavimento: i.pavimento,
        nome: e.pavimentos[i.pavimento].nome,
        cota,
        z: i.z,
        classe,
        s1: s1z,
        s2: s2z,
        vk: vkz,
        q,
        area,
        forca,
        excentricidade,
        momento,
      };
    });
  }

  // Atrito (6.1.5): ℓ2/h > 4 ou ℓ2/ℓ1 > 4, com q no topo da faixa. Não leva fv (fórmula da norma).
  const atrito: AtritoDaFaixa[] = [];
  e.faixas.forEach((faixa, i) => {
    if (!alturas[i].recebeForca) return;
    const hFaixa = alturas[i].altura;
    for (const d of DIRECOES) {
      const { l1, l2 } = ladosDaDirecao(d, faixa);
      if (!(l2 / hFaixa > 4 || l2 / l1 > 4)) continue;
      const q = pressaoDinamica(
        vk(e.v0, s1NoPonto(e.s1[d], hFaixa), s2(hFaixa, e.categoria, classeDe(i, eixoDaDirecao(d))), grupo3),
      );
      const referencia = Math.min(hFaixa, l1);
      const forca = (e.ct * q * (l1 + 2 * hFaixa) * (l2 - 4 * referencia)) / 1000;
      atrito.push({ faixa: i, direcao: d, forca, cota: e.cotaTerreno + hFaixa });
    }
  });

  // Avisos (não bloqueiam).
  const torre = e.faixas[e.faixas.length - 1];
  if (torre) {
    for (const eixo of [0, 90] as const) {
      const { l1 } = ladosDaDirecao(eixo, torre);
      if (l1 > 0 && h / l1 >= LIMITE_VORTICES) {
        avisos.push(
          `Vento a ${eixo}°: h/d0 = ${fmtFixo(h / l1, 2)} (≥ 6). Investigar o desprendimento de vórtices (10.2).`,
        );
      }
    }
  }
  const direcoesAproximadas = DIRECOES.filter((d) => feicoesDoS1(e.s1[d]).length > 0);
  if (direcoesAproximadas.length > 0) {
    avisos.push(
      `S1 de talude ou morro (vento a ${direcoesAproximadas.map((d) => `${d}°`).join(", ")}) é uma primeira ` +
        "aproximação: confira o terreno e a posição do edifício.",
    );
  }

  return { h, t1, classes, s3: grupo3, ca, porDirecao, atrito, avisos, pendencias };
}
