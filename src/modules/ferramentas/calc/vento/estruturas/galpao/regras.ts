/**
 * Regras da entrada do galpão (NBR 6123:2023), num lugar só: o Zod (`entrada-schema.ts`, servidor e savefile) e a tela
 * chamam estas funções, então a tela recusa exatamente o que o servidor recusa. Puro e sem Zod. Cada problema traz a
 * frase para o engenheiro e o caminho do campo.
 */

import { DIRECOES } from "../../tipos";
import { problemasDoS1, type ProblemaDaEntrada } from "../../regras-entrada";
import type { EntradaGalpao } from "./entrada";
import { thetaDaInclinacao } from "./geometria";

export type { ProblemaDaEntrada };

const positivo = (n: number) => Number.isFinite(n) && n > 0;

/** Folga para o θ derivado de porcento ou altura cair no limite exato de −10° ou −15°. */
const FOLGA_GRAUS = 1e-9;

const CPI_MIN = -1.5;
const CPI_MAX = 1.0;
const JUSTIFICATIVA_MIN = 10;

/** Todos os problemas da entrada do galpão; lista vazia = o motor aceita. */
export function problemasDoGalpao(e: EntradaGalpao): ProblemaDaEntrada[] {
  const saida: ProblemaDaEntrada[] = [];
  const erro = (mensagem: string, caminho: (string | number)[]) => saida.push({ mensagem, caminho });

  if (!positivo(e.v0)) erro("A velocidade básica V0 deve ser maior que zero.", ["v0"]);
  for (const d of DIRECOES) {
    for (const p of problemasDoS1(e.s1[d])) erro(p.mensagem, ["s1", d, ...p.caminho]);
  }
  if (!e.categoria) erro("Escolha a categoria de rugosidade.", ["categoria"]);

  // Geometria em planta.
  if (!positivo(e.a)) erro("O comprimento a deve ser maior que zero.", ["a"]);
  if (!positivo(e.b)) erro("A largura b deve ser maior que zero.", ["b"]);
  if (!positivo(e.h)) erro("O pé-direito h deve ser maior que zero.", ["h"]);
  if (!(Number.isFinite(e.platibanda) && e.platibanda >= 0)) {
    erro("A altura da platibanda deve ser zero ou maior.", ["platibanda"]);
  }
  if (positivo(e.a) && positivo(e.b) && e.a < e.b) erro("a é o comprimento (a ≥ b): troque os valores.", ["a"]);

  if (!positivo(e.espacamentoPorticos)) {
    erro("O espaçamento entre pórticos deve ser maior que zero.", ["espacamentoPorticos"]);
  } else if (positivo(e.a) && e.espacamentoPorticos > e.a) {
    erro("O espaçamento entre pórticos não pode passar do comprimento a.", ["espacamentoPorticos"]);
  }
  if (!positivo(e.tercasCobertura)) erro("O espaçamento das terças de cobertura deve ser maior que zero.", ["tercasCobertura"]);
  if (!positivo(e.tercasFechamento)) erro("O espaçamento das terças de fechamento deve ser maior que zero.", ["tercasFechamento"]);

  // Inclinação.
  const valor = e.inclinacao.valor;
  if (!Number.isFinite(valor)) {
    erro("Informe a inclinação da cobertura.", ["inclinacao", "valor"]);
  } else if (e.cobertura === "calha_central") {
    // Só o modo "altura" depende de b; em graus e porcento o θ vale sem ele.
    const precisaDeB = e.inclinacao.modo === "altura";
    const theta = precisaDeB && !positivo(e.b) ? Number.NaN : thetaDaInclinacao(e);
    if (!(theta <= -10 + FOLGA_GRAUS && theta >= -15 - FOLGA_GRAUS)) {
      erro("A Tabela 9 vale para inclinação de −10° a −15°.", ["inclinacao", "valor"]);
    }
  } else if (valor <= 0) {
    erro("A inclinação da cobertura deve ser maior que zero.", ["inclinacao", "valor"]);
  } else if (e.inclinacao.modo === "graus" && valor >= 90) {
    erro("A inclinação da cobertura deve ser menor que 90°.", ["inclinacao", "valor"]);
  }

  // Faixas de altura: o que passa de h é normalizado depois (`faixasDeAltura`), sem reclamar.
  e.cortes.forEach((z, i) => {
    if (!positivo(z)) erro("Cada altura de corte das faixas deve ser maior que zero.", ["cortes", i]);
  });

  // Pressão interna.
  switch (e.cpi.tipo) {
    case "barlavento":
      if (!(Number.isFinite(e.cpi.proporcao) && e.cpi.proporcao >= 1)) {
        erro(
          "A proporção da abertura dominante a barlavento começa em 1; abaixo disso use a condição de quatro faces.",
          ["cpi", "proporcao"],
        );
      }
      break;
    case "informado":
      if (e.cpi.justificativa.trim().length < JUSTIFICATIVA_MIN) {
        erro(`Justifique o cpi informado com pelo menos ${JUSTIFICATIVA_MIN} caracteres.`, ["cpi", "justificativa"]);
      }
      if (e.cpi.valores.length === 0) erro("Informe ao menos um valor de cpi.", ["cpi", "valores"]);
      e.cpi.valores.forEach((v, i) => {
        if (!(Number.isFinite(v) && v >= CPI_MIN && v <= CPI_MAX)) {
          erro("O cpi informado deve ficar entre −1,5 e +1,0.", ["cpi", "valores", i]);
        }
      });
      break;
    case "duas_faces":
    case "quatro_faces":
    case "estanque":
      break;
  }

  return saida;
}
