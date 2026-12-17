import { describe, expect, it } from "vitest";
import { s1NoPonto } from "@/modules/ferramentas/calc/vento/s1";
import { AVISO_ENCOSTA_CURTA, classificarPerfil, DISTANCIAS_PERFIL, montarPerfil } from "./perfil";

/**
 * Trava contra regressão da sugestão do S1 (Rulings 28 a 30): perfis em quina gerados com sementes fixas, comparados com
 * a interpolação da 5.2 feita AQUI, à parte do motor (`s1.ts`). Critério: S1 sugerido ≥ norma − 0,005 em cada z — numa
 * encosta isolada, contra ela; no terreno em degraus, contra o maior entre as elevações (o S1 sugerido é a envoltória).
 *
 * Fora do critério, por serem exceções conhecidas e anotadas: encostas curtas (AB < 100 m, levam aviso), o morro de
 * sotavento suave (θ2 < 7°, lido talude), o de topo plano estreito (w < 35 m, cerca de uma amostra: o topo é lido como
 * pico entre amostras, ≈ −0,03 típico e −0,057 no pior caso medido, com o prédio a menos de uma amostra de B), e a
 * cuesta e o morro na zona de 3° a 6°.
 */

const tg = (g: number) => Math.tan((g * Math.PI) / 180);
const TOLERANCIA = 0.005;
const ALTURAS = [0, 30, 60, 90];

/** Gerador congruente linear (o mesmo das sondagens da revisão): mesma semente, mesmos perfis. */
function gerador(semente: number) {
  let s = semente;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  return { rnd, U: (a: number, b: number) => a + (b - a) * rnd() };
}

/** S1 em B pela 5.2: 1,0 até 3°, fórmula entre 6° e 17° e a partir de 45°, linear em θ entre 3–6° e 17–45°. */
function s1EmBNorma(theta: number, z: number, dt: number): number {
  const formula = (t: number) => Math.max(1, 1 + (2.5 - z / dt) * (t >= 45 ? 0.31 : tg(t - 3)));
  if (theta <= 3) return 1;
  if (theta < 6) return 1 + ((theta - 3) / 3) * (formula(6) - 1);
  if (theta <= 17) return formula(theta);
  if (theta < 45) return formula(17) + ((theta - 17) / 28) * (formula(45) - formula(17));
  return formula(45);
}

/** S1 no prédio pela 5.2: 1,0 em A e no fim do trecho a sotavento, linear até B. `rel` = prédio − B. */
function s1Norma(theta: number, dt: number, AB: number, sotavento: number, rel: number, z: number): number {
  const fator = rel <= 0 ? Math.max(0, 1 + rel / AB) : Math.max(0, 1 - rel / sotavento);
  return 1 + (s1EmBNorma(theta, z, dt) - 1) * fator;
}

function poligonal(pts: readonly (readonly [number, number])[]) {
  return (x: number): number => {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  };
}

type Caso = {
  categoria: string;
  /** Exceção conhecida: gerada (para não mudar a sequência da semente), mas fora do critério. */
  excecao: boolean;
  f: (x: number) => number;
  norma: (z: number) => number;
  /** Alturas em que o critério vale. */
  alturas: number[];
  /** Frase que a descrição tem de levar (o degrau curto nunca some sem aviso). */
  aviso?: string;
  desc: string;
};

/**
 * Talude (com aproximação suave e platô em leve subida), morro e cuesta, um de cada vez — o gerador das sondagens da
 * revisão (`probe-aleat2.ts`), na mesma ordem de sorteio.
 */
function encostasIsoladas(semente: number, quantos: number): Caso[] {
  const { rnd, U } = gerador(semente);
  const casos: Caso[] = [];
  for (let n = 0; n < quantos; n++) {
    const kind = n % 3;
    const H = U(12, 80);
    const th = rnd() < 0.6 ? U(6, 17) : U(3.8, 40);
    const L = H / tg(th);
    const pos = rnd();
    const curta = L < 100;
    if (kind === 0) {
      const a1 = rnd() < 0.5 ? U(0, 2.5) : 0;
      const a2 = rnd() < 0.5 ? U(0, 2.5) : 0;
      const rel = pos < 0.55 ? -U(0, 0.95) * L : U(0, 1.3) * 4 * H;
      const xB = -rel;
      const xA = xB - L;
      if (xA < -1900) {
        n--;
        continue;
      }
      casos.push({
        categoria: a2 > 0.5 ? "talude com platô" : "talude longo",
        excecao: curta,
        f: poligonal([
          [-3100, -(xA + 3100) * tg(a1)],
          [xA, 0],
          [xB, H],
          [1100, H + (1100 - xB) * tg(a2)],
        ]),
        norma: (z) => s1Norma(th, H, L, 4 * H, rel, z),
        alturas: ALTURAS,
        desc: `H ${H.toFixed(1)} θ ${th.toFixed(1)} a1 ${a1.toFixed(1)} a2 ${a2.toFixed(1)} rel ${rel.toFixed(0)}`,
      });
    } else {
      const th2 = kind === 2 ? U(25, 60) : U(4, 40);
      const L2 = H / tg(th2);
      const w = kind === 1 && rnd() < 0.4 ? U(0, 60) : 0;
      const rel = pos < 0.55 ? -U(0, 0.95) * L : U(0, 0.8) * (w + L2);
      const xB = -rel;
      const xA = xB - L;
      if (xA < -1900 || xB + w + L2 > 960) {
        n--;
        continue;
      }
      casos.push({
        categoria: kind === 2 ? "cuesta longa" : "morro",
        // Morro de sotavento suave ou de topo plano estreito e cuesta/morro de 3° a 6° são exceções conhecidas.
        excecao: curta || (kind === 1 && (th2 < 7 || (w > 0 && w < 35))) || th < 6,
        f: poligonal([
          [-3100, 0],
          [xA, 0],
          [xB, H],
          [xB + w, H],
          [xB + w + L2, 0],
          [1100, 0],
        ]),
        norma: (z) => s1Norma(th, H, L, w + L2, rel, z),
        alturas: ALTURAS,
        desc: `H ${H.toFixed(1)} θ ${th.toFixed(1)} θ2 ${th2.toFixed(1)} w ${w.toFixed(0)} rel ${rel.toFixed(0)}`,
      });
    }
  }
  return casos;
}

/** Alturas (m) em que o terreno em degraus é conferido: de 0 a 90 m, de 5 em 5 m. */
const ALTURAS_DEGRAUS = Array.from({ length: 19 }, (_, i) => 5 * i);

/**
 * Terreno em degraus: talude grande (θ 6–17°) com a zona (C = B + 4·H) alcançando o prédio, terraço de 30–200 m (o de
 * menos de ~100 m a leitura de 90 m atravessa, fundindo o degrau com o talude) e um degrau com o topo a até 25 m antes do
 * prédio. Critério em cada z (S1 pela envoltória, Ruling 30): o S1 sugerido nunca abaixo do MAIOR entre as duas
 * elevações pela 5.2 − 0,005.
 *
 * - `curto`: degrau de 10–14 m a 15–35° (AB < 100 m: a encosta curta é lida com θ baixo, exceção conhecida). Aí o
 *   critério é o talude grande (a elevação longa nunca é perdida) e, com degrau de 11 m ou mais, a descrição tem de levar
 *   o aviso de encosta curta: o degrau junto ao prédio nunca some sem aviso.
 * - longo: degrau de 15–32 m a 7–15° com AB ≥ 110 m, lido sem a limitação de 30 m: critério nas duas elevações.
 */
function degraus(semente: number, quantos: number, curto: boolean): Caso[] {
  const { U } = gerador(semente);
  const casos: Caso[] = [];
  while (casos.length < quantos) {
    const H = curto ? U(30, 80) : U(40, 80);
    const th = U(6, 17);
    const L = H / tg(th);
    const terraco = U(30, 200);
    const h = curto ? U(10, 14) : U(15, 32);
    const th2 = curto ? U(15, 35) : U(7, 15);
    const L2 = h / tg(th2);
    const depois = U(0, 25);
    const xB2 = -depois;
    const pe2 = xB2 - L2;
    const xB = pe2 - terraco;
    const xA = xB - L;
    if (xA < -1900 || -xB > 0.9 * 4 * H) continue;
    if (!curto && (L2 < 110 || h > 0.8 * H)) continue;
    const grande = (z: number) => s1Norma(th, H, L, 4 * H, -xB, z);
    const degrau = (z: number) => s1Norma(th2, h, L2, 4 * h, depois, z);
    casos.push({
      categoria: curto ? "degrau curto" : "degrau longo",
      excecao: false,
      f: poligonal([
        [-3100, 0],
        [xA, 0],
        [xB, H],
        [pe2, H],
        [xB2, H + h],
        [1100, H + h],
      ]),
      norma: curto ? grande : (z) => Math.max(grande(z), degrau(z)),
      alturas: ALTURAS_DEGRAUS,
      aviso: curto && h >= 11 ? AVISO_ENCOSTA_CURTA : undefined,
      desc: `H ${H.toFixed(1)} θ ${th.toFixed(1)} terraço ${terraco.toFixed(0)} degrau ${h.toFixed(1)} θ2 ${th2.toFixed(1)}`,
    });
  }
  return casos;
}

/** Pior S1 sugerido − norma por categoria (só os casos dentro do critério) e os casos abaixo da tolerância. */
function conferir(casos: readonly Caso[]) {
  const pior: Record<string, number> = {};
  const abaixo: string[] = [];
  for (const c of casos) {
    if (c.excecao) continue;
    const r = montarPerfil(DISTANCIAS_PERFIL.map(c.f));
    if (!r.ok) throw new Error("perfil sem dado");
    const { params, descricao } = classificarPerfil(r.perfil);
    if (c.aviso !== undefined && !descricao.includes(c.aviso)) abaixo.push(`${c.categoria} ${c.desc}: sem o aviso — ${descricao}`);
    for (const z of c.alturas) {
      const d = s1NoPonto(params, z) - c.norma(z);
      pior[c.categoria] = Math.min(pior[c.categoria] ?? Infinity, d);
      if (d < -TOLERANCIA) abaixo.push(`${c.categoria} ${c.desc}, z ${z}: ${d.toFixed(4)} — ${descricao}`);
    }
  }
  return { pior, abaixo };
}

describe("S1 sugerido × 5.2 em perfis sorteados (sementes fixas)", () => {
  for (const semente of [12345, 777, 4242]) {
    it(`encostas longas isoladas (semente ${semente}): nunca abaixo da norma − 0,005`, () => {
      const casos = encostasIsoladas(semente, 220);
      const { pior, abaixo } = conferir(casos);
      expect(abaixo).toEqual([]);
      // As três formas do critério foram sorteadas.
      for (const categoria of ["talude longo", "talude com platô", "cuesta longa", "morro"]) {
        expect(pior[categoria], categoria).toBeDefined();
      }
    });
  }

  for (const semente of [2024, 31337]) {
    for (const curto of [true, false]) {
      const nome = curto ? "degrau curto" : "degrau longo";
      it(`terreno em degraus, ${nome}, terraço de 30–200 m (semente ${semente}): em cada z, nunca abaixo da 5.2 − 0,005`, () => {
        const casos = degraus(semente, 60, curto);
        const { pior, abaixo } = conferir(casos);
        expect(abaixo).toEqual([]);
        expect(pior[nome]).toBeDefined();
        // Os terraços que a leitura de 90 m atravessa foram sorteados.
        expect(casos.filter((c) => Number(/terraço (\d+)/.exec(c.desc)?.[1]) < 90).length).toBeGreaterThan(5);
      });
    }
  }
});
