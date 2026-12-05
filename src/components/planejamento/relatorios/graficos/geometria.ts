/**
 * Contas dos gráficos SVG dos relatórios: escalas, marcas do eixo, arcos da rosca e top N. PURO (roda no navegador e
 * nos testes).
 */

export function escalaLinear(dominio: [number, number], faixa: [number, number]): (v: number) => number {
  const [d0, d1] = dominio;
  const [f0, f1] = faixa;
  const larg = d1 - d0;
  return (v) => (larg === 0 ? f0 : f0 + ((v - d0) / larg) * (f1 - f0));
}

/** Marcas "redondas" do zero até cobrir `max` (passo 1, 2 ou 5 × 10ⁿ), com no máximo `alvo + 1` intervalos. */
export function ticksBonitos(max: number, alvo = 5): number[] {
  if (!(max > 0) || !Number.isFinite(max)) return [0, 1];
  const bruto = max / alvo;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 5, 10, 20].map((m) => m * potencia).find((p) => Math.ceil(max / p - 1e-9) <= alvo + 1) ?? 20 * potencia;
  const n = Math.ceil(max / passo - 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => Math.round(i * passo * 1e6) / 1e6);
}

/** Marcas redondas na unidade que o eixo MOSTRA (`unidade` = quanto do dado vale 1 na tela, ex.: 60 min = 1 h). */
export function ticksNaUnidade(max: number, alvo: number, unidade: number): number[] {
  return ticksBonitos(max / unidade, alvo).map((t) => Math.round(t * unidade * 1e6) / 1e6);
}

const ponto = (r: number, ang: number) => `${(r * Math.sin(ang)).toFixed(3)} ${(-r * Math.cos(ang)).toFixed(3)}`;

function setor(raio: number, interno: number, a0: number, a1: number): string {
  const grande = a1 - a0 > Math.PI ? 1 : 0;
  return [
    `M ${ponto(raio, a0)}`,
    `A ${raio} ${raio} 0 ${grande} 1 ${ponto(raio, a1)}`,
    `L ${ponto(interno, a1)}`,
    `A ${interno} ${interno} 0 ${grande} 0 ${ponto(interno, a0)}`,
    "Z",
  ].join(" ");
}

/**
 * Arcos da rosca centrada na origem, do topo no sentido horário. Ângulos em radianos. Valor ≤ 0 não desenha fatia;
 * soma zero devolve nada. Uma fatia de 360° vira duas metades (o arco SVG com início = fim some).
 */
export function arcosDaRosca(valores: number[], raio: number, espessura: number): { d: string; inicio: number; fim: number; indice: number }[] {
  const total = valores.reduce((s, v) => s + (v > 0 ? v : 0), 0);
  if (!(total > 0)) return [];
  const interno = Math.max(0, raio - espessura);
  const r: { d: string; inicio: number; fim: number; indice: number }[] = [];
  let a = 0;
  valores.forEach((v, indice) => {
    if (!(v > 0)) return;
    const fim = a + (v / total) * 2 * Math.PI;
    const d = fim - a >= 2 * Math.PI - 1e-9 ? `${setor(raio, interno, 0, Math.PI)} ${setor(raio, interno, Math.PI, 2 * Math.PI)}` : setor(raio, interno, a, fim);
    r.push({ d, inicio: a, fim, indice });
    a = fim;
  });
  return r;
}

/** Os `n` maiores por `valor` e a soma do resto ("Outros"). */
export function cortarTop<T>(itens: T[], n: number, valor: (t: T) => number): { itens: T[]; outros: number } {
  const ordenados = [...itens].sort((a, b) => valor(b) - valor(a));
  return { itens: ordenados.slice(0, n), outros: ordenados.slice(n).reduce((s, t) => s + valor(t), 0) };
}

/**
 * Faixa em x onde as barras horizontais crescem: do fim dos rótulos até antes do espaço do número. Com valor negativo, o
 * número da barra fica à esquerda dela — o mesmo espaço é reservado também desse lado, para não cobrir o rótulo.
 */
export function faixaHorizontal(min: number, medidas: { largura: number; rotulo: number; valor: number }): [number, number] {
  return [medidas.rotulo + (min < 0 ? medidas.valor : 0), medidas.largura - medidas.valor];
}

/** Largura aproximada de um texto (px) na fonte da tela, sem medir o DOM: maiúscula larga, minúscula média, i/l/espaço estreitos. */
export function larguraEstimada(texto: string, fonte = 12): number {
  let em = 0;
  for (const c of texto) {
    if (/[MWÇ@%]/.test(c)) em += 0.9;
    else if (/[ilIjtf.,:;'|!() ]/.test(c)) em += 0.32;
    else if (c === c.toUpperCase() && c !== c.toLowerCase()) em += 0.72;
    else if (/\d/.test(c)) em += 0.6;
    else em += 0.56;
  }
  return em * fonte;
}

/** O rótulo cortado com reticências até caber em `largura` px (nomes do dicionário vêm em maiúsculas e são largos). */
export function rotuloQueCabe(texto: string, largura: number, fonte = 12): string {
  if (larguraEstimada(texto, fonte) <= largura) return texto;
  let corte = texto.length;
  while (corte > 1 && larguraEstimada(`${texto.slice(0, corte).trimEnd()}…`, fonte) > largura) corte--;
  return `${texto.slice(0, corte).trimEnd()}…`;
}
