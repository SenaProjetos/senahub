/**
 * Fator topográfico S1(z) (NBR 6123:2023, 5.2).
 * Puro. Alturas e distâncias em m, ângulo em graus.
 */

/** Uma elevação do terreno (5.2): talude ou morro. */
export type ParametrosS1Feicao = {
  tipo: "talude" | "morro";
  /** Altura do talude ou morro (m). */
  dt: number;
  /** Inclinação média da encosta (graus). */
  thetaGraus: number;
  /** Distância horizontal de A (pé a barlavento) até B (topo), em m. */
  distanciaAB: number;
  /** Posição do ponto em relação a B: negativa a barlavento (entre A e B), positiva a sotavento. */
  distanciaDeB: number;
};

export type ParametrosS1 =
  | { tipo: "plano" }
  | { tipo: "vale" }
  | { tipo: "direto"; valor: number }
  | ParametrosS1Feicao
  /**
   * Terreno em degraus (vem do estudo, pelo perfil do terreno): duas ou mais elevações alcançam o prédio. Em cada altura
   * vale a que dá o maior S1 — o degrau junto ao prédio governa os andares baixos e a elevação maior, os altos.
   */
  | { tipo: "envoltoria"; feicoes: ParametrosS1Feicao[] };

/** Regra da envoltória, na descrição da sugestão, na memória e no desenho do perfil. */
export const FRASE_ENVOLTORIA = "S1 de cada altura = o maior entre as elevações";

/**
 * Limite do terreno lido (ANADEM, grade de 30 m), ao lado de toda sugestão de S1 do estudo (também a de plano) e na
 * memória: degrau ou corte pequeno junto ao prédio pode não aparecer.
 */
export const NOTA_TERRENO_GRADE =
  "O terreno é lido numa grade de 30 m: taludes, cortes e degraus pequenos junto ao prédio podem não aparecer. " +
  "Confira o S1 com o levantamento topográfico da obra.";

const S1_VALE = 0.9;
/** Acima de 45° o coeficiente do termo de θ é constante. */
const COEF_45 = 0.31;
/** Em talude, o ponto C fica a 4·dt a sotavento de B. */
const FATOR_DISTANCIA_C = 4;

const rad = (graus: number) => (graus * Math.PI) / 180;

/** S1 no topo (ponto B) para θ dentro de 6°–17° ou ≥ 45°, nunca abaixo de 1,0. */
function s1TopoExtremo(thetaGraus: number, z: number, dt: number): number {
  const termo = 2.5 - z / dt;
  const coef = thetaGraus >= 45 ? COEF_45 : Math.tan(rad(thetaGraus - 3));
  return Math.max(1, 1 + termo * coef);
}

/** S1 em B, com interpolação linear em θ entre 3°–6° e 17°–45°. */
function s1EmB(thetaGraus: number, z: number, dt: number): number {
  if (thetaGraus <= 3) return 1;
  if (thetaGraus >= 45) return s1TopoExtremo(45, z, dt);
  if (thetaGraus < 6) {
    const fim = s1TopoExtremo(6, z, dt);
    return 1 + ((thetaGraus - 3) / 3) * (fim - 1);
  }
  if (thetaGraus <= 17) return s1TopoExtremo(thetaGraus, z, dt);
  const ini = s1TopoExtremo(17, z, dt);
  const fim = s1TopoExtremo(45, z, dt);
  return ini + ((thetaGraus - 17) / 28) * (fim - ini);
}

/** S1 de uma elevação no ponto, na cota z. */
function s1DaFeicao(p: ParametrosS1Feicao, z: number): number {
  const b = s1EmB(p.thetaGraus, z, p.dt);
  const x = p.distanciaDeB;
  if (x === 0) return b;
  if (x < 0) {
    // A barlavento: de A (1,0) até B, linear.
    if (p.distanciaAB <= 0 || x <= -p.distanciaAB) return 1;
    return 1 + (b - 1) * (1 + x / p.distanciaAB);
  }
  // A sotavento do morro vale o de B (a favor da segurança).
  if (p.tipo === "morro") return b;
  const distanciaBC = FATOR_DISTANCIA_C * p.dt;
  if (distanciaBC <= 0 || x >= distanciaBC) return 1;
  return b - (b - 1) * (x / distanciaBC);
}

/** As elevações do terreno descrito: as da envoltória, a do talude ou morro, ou nenhuma (plano, vale, valor direto). */
export function feicoesDoS1(p: ParametrosS1): ParametrosS1Feicao[] {
  if (p.tipo === "envoltoria") return p.feicoes;
  if (p.tipo === "talude" || p.tipo === "morro") return [p];
  return [];
}

/** S1 na cota z (m acima do terreno no ponto) para o terreno descrito. */
export function s1NoPonto(p: ParametrosS1, z: number): number {
  switch (p.tipo) {
    case "plano":
      return 1;
    case "vale":
      return S1_VALE;
    case "direto":
      return p.valor;
    case "talude":
    case "morro":
      return s1DaFeicao(p, z);
    case "envoltoria":
      // O maior entre as elevações, nunca abaixo de 1,0 (o terreno em degraus não protege).
      return p.feicoes.reduce((m, f) => Math.max(m, s1DaFeicao(f, z)), 1);
  }
}
