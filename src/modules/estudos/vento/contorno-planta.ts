/**
 * Contorno da planta de um pavimento a partir dos triângulos das malhas dos seus elementos (projeção em XY).
 * Puro: nada de Prisma, `server-only`, Next nem `node:`.
 *
 * Por que não o fecho convexo: o aproveitamento do retângulo envolvente usa a ÁREA do contorno
 * (`aproveitamentoDoRetangulo`), e o fecho de uma planta em L dá 0,875 e esconde que ela não é retangular. A caixa
 * de cada elemento também não serve (a de uma laje em L é um retângulo).
 *
 * Algoritmo: rasteriza os triângulos numa grade (0,10 m), fecha as frestas estreitas (fechamento morfológico de
 * 0,30 m: junta de dilatação entre lajes, vigas que não se encostam no arquivo), fica com o maior componente
 * (4-vizinhança), preenche os furos, traça a borda externa pelas arestas das células e simplifica (Douglas-Peucker).
 * O resultado é um polígono simples, anti-horário, sem o primeiro ponto repetido no fim. Se o traçado falhar, a
 * reserva é o fecho convexo de todos os vértices, com o aviso `AVISO_FECHO_CONVEXO`.
 */
import { fechoConvexo, type Ponto2 } from "@/modules/ferramentas/calc/vento/geometria";

export const PASSO_PADRAO = 0.1;
/** Teto de células da grade (custo de memória e tempo); acima disso o passo aumenta. */
export const MAX_CELULAS = 4_000_000;
export const AVISO_FECHO_CONVEXO = "contorno aproximado pelo fecho convexo";
/** Fração da área mantida a partir da qual as partes descartadas viram aviso. */
const LIMITE_PARTES_SEPARADAS = 0.05;

export type ContornoDaPlanta = {
  contorno: Ponto2[];
  /** Passo da grade usado, em m (maior que o padrão quando a planta não cabe em `MAX_CELULAS`). */
  passo: number;
  avisos: string[];
};

export type OpcoesContorno = {
  passo?: number;
  /** Tolerância do Douglas-Peucker, em m. Padrão: 1,5 × passo (0,15 m na grade de 0,10 m). */
  tolerancia?: number;
  /** Raio do fechamento morfológico, em m: frestas de até 2 × raio entre partes da planta somem. 0 desliga. */
  fechamento?: number;
  maxCelulas?: number;
};

export const FECHAMENTO_PADRAO = 0.3;

/** Grade com `folga` células vazias em volta (o fechamento e a borda do exterior precisam delas). */
function dimensoes(largura: number, altura: number, passo: number, fechamento: number) {
  const raio = Math.ceil(fechamento / passo - 1e-9);
  const folga = raio + 2;
  return {
    raio,
    folga,
    nx: Math.ceil(largura / passo) + 2 * folga + 1,
    ny: Math.ceil(altura / passo) + 2 * folga + 1,
  };
}

const virgula = (n: number, casas: number) => n.toFixed(casas).replace(".", ",");

/**
 * `triangulos`: plano, seis números por triângulo (`ax, ay, bx, by, cx, cy`), em m. Triângulos sem área em planta
 * (faces verticais) não contam; os finos demais para cobrir o centro de uma célula marcam as células por onde passam.
 */
export function contornoDaPlanta(triangulos: ArrayLike<number>, opcoes: OpcoesContorno = {}): ContornoDaPlanta {
  const passoPedido = opcoes.passo ?? PASSO_PADRAO;
  const maxCelulas = opcoes.maxCelulas ?? MAX_CELULAS;
  const nTri = Math.floor(triangulos.length / 6);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < nTri * 6; i += 2) {
    const x = triangulos[i];
    const y = triangulos[i + 1];
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  if (!(minX <= maxX)) return { contorno: [], passo: passoPedido, avisos: [] };

  // Coordenadas locais (a partir do canto mínimo): em UTM, x ≈ 10⁵ e y ≈ 10⁶ comem a precisão das contas de área.
  const largura = maxX - minX;
  const altura = maxY - minY;
  const fechamento = Math.max(0, opcoes.fechamento ?? FECHAMENTO_PADRAO);
  const celulas = (p: number) => {
    const d = dimensoes(largura, altura, p, fechamento);
    return d.nx * d.ny;
  };
  let passo = passoPedido;
  if (celulas(passo) > maxCelulas) {
    passo = Math.max(passo, Math.round(Math.ceil(Math.sqrt((largura * altura) / maxCelulas) / 0.05) * 5) / 100);
    while (celulas(passo) > maxCelulas) passo = Math.round((passo + 0.05) * 100) / 100;
  }
  const avisos: string[] = [];
  if (passo > passoPedido) {
    avisos.push(`grade do contorno aumentada para ${virgula(passo, 2)} m (planta grande)`);
  }

  // A borda de uma fachada girada é uma escada cujos cantos se afastam da reta até ~1,4 célula; abaixo de 1,5 × passo
  // o Douglas-Peucker mantém cada degrau (centenas de vértices por pavimento) sem ganhar precisão.
  const tolerancia = opcoes.tolerancia ?? 1.5 * passo;
  try {
    const r = tracar(triangulos, nTri, minX, minY, dimensoes(largura, altura, passo, fechamento), passo, tolerancia);
    if (r.contorno.length < 3) throw new Error("contorno degenerado");
    return { contorno: r.contorno, passo, avisos: [...avisos, ...r.avisos] };
  } catch {
    const pontos: Ponto2[] = [];
    for (let i = 0; i < nTri * 6; i += 2) {
      if (Number.isFinite(triangulos[i]) && Number.isFinite(triangulos[i + 1])) {
        pontos.push([triangulos[i], triangulos[i + 1]]);
      }
    }
    const fecho = fechoConvexo(pontos);
    return { contorno: fecho.length >= 3 ? fecho : [], passo, avisos: [...avisos, AVISO_FECHO_CONVEXO] };
  }
}

function tracar(
  tri: ArrayLike<number>,
  nTri: number,
  minX: number,
  minY: number,
  { nx, ny, folga, raio }: ReturnType<typeof dimensoes>,
  passo: number,
  tolerancia: number,
): { contorno: Ponto2[]; avisos: string[] } {
  const grade = new Uint8Array(nx * ny);
  // Célula i cobre [(i − folga)·passo, (i − folga + 1)·passo] em coordenada local; centro em (i − folga + 0,5)·passo.
  const marcar = (lx: number, ly: number) => {
    const i = Math.floor(lx / passo) + folga;
    const j = Math.floor(ly / passo) + folga;
    if (i >= 0 && i < nx && j >= 0 && j < ny) grade[j * nx + i] = 1;
  };

  for (let t = 0; t < nTri; t++) {
    const o = t * 6;
    const ax = tri[o] - minX;
    const ay = tri[o + 1] - minY;
    const bx = tri[o + 2] - minX;
    const by = tri[o + 3] - minY;
    const cx = tri[o + 4] - minX;
    const cy = tri[o + 5] - minY;
    const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (!Number.isFinite(area2) || Math.abs(area2) <= 1e-12) continue; // face vertical: sem área em planta
    const s = area2 > 0 ? 1 : -1;
    const eps = 1e-9 * Math.abs(area2);

    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) / passo - 0.5) + folga);
    const i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx) / passo - 0.5) + folga);
    const j0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) / passo - 0.5) + folga);
    const j1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy) / passo - 0.5) + folga);
    let algum = false;
    for (let j = j0; j <= j1; j++) {
      const py = (j - folga + 0.5) * passo;
      for (let i = i0; i <= i1; i++) {
        const px = (i - folga + 0.5) * passo;
        const w0 = s * ((cx - bx) * (py - by) - (cy - by) * (px - bx));
        const w1 = s * ((ax - cx) * (py - cy) - (ay - cy) * (px - cx));
        const w2 = s * ((bx - ax) * (py - ay) - (by - ay) * (px - ax));
        if (w0 >= -eps && w1 >= -eps && w2 >= -eps) {
          grade[j * nx + i] = 1;
          algum = true;
        }
      }
    }
    if (algum) continue;

    // Fino demais para cobrir um centro (vidro, montante): marca as células ao longo das arestas, com os pontos
    // puxados 1% para o baricentro, para ficarem dentro do triângulo e não vazarem para a célula vizinha.
    const gx = (ax + bx + cx) / 3;
    const gy = (ay + by + cy) / 3;
    marcar(gx, gy);
    const arestas: [number, number, number, number][] = [
      [ax, ay, bx, by],
      [bx, by, cx, cy],
      [cx, cy, ax, ay],
    ];
    for (const [x1, y1, x2, y2] of arestas) {
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (passo / 2)));
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const x = x1 + (x2 - x1) * u;
        const y = y1 + (y2 - y1) * u;
        marcar(x + (gx - x) * 0.01, y + (gy - y) * 0.01);
      }
    }
  }

  if (raio > 0) fecharFrestas(grade, nx, ny, raio);

  // Componentes por 4-vizinhança; fica o maior.
  const rotulo = new Int32Array(nx * ny).fill(-1);
  const fila = new Int32Array(nx * ny);
  const tamanhos: number[] = [];
  for (let c = 0; c < nx * ny; c++) {
    if (grade[c] !== 1 || rotulo[c] !== -1) continue;
    const id = tamanhos.length;
    let ini = 0;
    let fim = 0;
    fila[fim++] = c;
    rotulo[c] = id;
    const visitar = (v: number) => {
      if (grade[v] === 1 && rotulo[v] === -1) {
        rotulo[v] = id;
        fila[fim++] = v;
      }
    };
    while (ini < fim) {
      const k = fila[ini++];
      const i = k % nx;
      if (i > 0) visitar(k - 1);
      if (i < nx - 1) visitar(k + 1);
      if (k >= nx) visitar(k - nx);
      if (k < (ny - 1) * nx) visitar(k + nx);
    }
    tamanhos.push(fim);
  }
  if (tamanhos.length === 0) return { contorno: [], avisos: [] };
  let maior = 0;
  for (let k = 1; k < tamanhos.length; k++) if (tamanhos[k] > tamanhos[maior]) maior = k;

  const avisos: string[] = [];
  const fora = tamanhos.reduce((a, n) => a + n, 0) - tamanhos[maior];
  if (fora > LIMITE_PARTES_SEPARADAS * tamanhos[maior]) {
    avisos.push(`partes separadas da planta ficaram de fora do contorno (${virgula(fora * passo * passo, 1)} m²)`);
  }

  // Exterior: vazio alcançável pela borda (4-vizinhança). O resto (o componente e os furos dele) é o interior.
  const exterior = new Uint8Array(nx * ny);
  {
    let ini = 0;
    let fim = 0;
    const semear = (k: number) => {
      if (rotulo[k] !== maior && exterior[k] === 0) {
        exterior[k] = 1;
        fila[fim++] = k;
      }
    };
    for (let i = 0; i < nx; i++) {
      semear(i);
      semear((ny - 1) * nx + i);
    }
    for (let j = 0; j < ny; j++) {
      semear(j * nx);
      semear(j * nx + nx - 1);
    }
    while (ini < fim) {
      const k = fila[ini++];
      const i = k % nx;
      if (i > 0) semear(k - 1);
      if (i < nx - 1) semear(k + 1);
      if (k >= nx) semear(k - nx);
      if (k < (ny - 1) * nx) semear(k + nx);
    }
  }

  // Arestas orientadas com o interior à esquerda (anti-horário). Vértice (i, j) = canto inferior esquerdo da célula.
  const nvx = nx + 1;
  const proximo = new Int32Array(nvx * (ny + 1)).fill(-1);
  let arestas = 0;
  let inicio = -1;
  const ligar = (de: number, para: number) => {
    // Pinça (dois caminhos saindo do mesmo canto) não acontece com furos preenchidos e 4-vizinhança; se acontecer, a
    // reserva (fecho convexo) assume.
    if (proximo[de] !== -1) throw new Error("borda com pinça");
    proximo[de] = para;
    arestas++;
    if (inicio === -1) inicio = de;
  };
  const v = (ii: number, jj: number) => jj * nvx + ii;
  for (let j = 1; j < ny - 1; j++) {
    for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i;
      if (exterior[k] === 1) continue;
      if (exterior[k - nx] === 1) ligar(v(i, j), v(i + 1, j));
      if (exterior[k + 1] === 1) ligar(v(i + 1, j), v(i + 1, j + 1));
      if (exterior[k + nx] === 1) ligar(v(i + 1, j + 1), v(i, j + 1));
      if (exterior[k - 1] === 1) ligar(v(i, j + 1), v(i, j));
    }
  }
  if (inicio === -1) return { contorno: [], avisos };

  const laco: [number, number][] = [];
  let atual = inicio;
  do {
    laco.push([atual % nvx, Math.floor(atual / nvx)]);
    atual = proximo[atual];
    if (atual === -1 || laco.length > arestas) throw new Error("borda aberta");
  } while (atual !== inicio);
  if (laco.length !== arestas) throw new Error("mais de uma borda");

  const cantos = semColineares(laco);
  const simples = douglasPeuckerFechado(cantos, tolerancia / passo);
  // Vértice (i, j) da grade → coordenada local ((i − folga)·passo, (j − folga)·passo) → coordenada do modelo.
  const contorno = simples.map(([i, j]): Ponto2 => [minX + (i - folga) * passo, minY + (j - folga) * passo]);
  return { contorno, avisos };
}

/**
 * Fechamento morfológico (dilata e erode por um quadrado de lado 2·raio + 1 células), separável em linhas e colunas.
 * Some com frestas de até 2·raio células; não mexe em quina reta nem em parede fina (só junta, nunca apaga).
 */
function fecharFrestas(grade: Uint8Array, nx: number, ny: number, raio: number) {
  const linha = new Int32Array(Math.max(nx, ny) + 1);
  /** Em cada linha (ou coluna), célula = 1 se a janela de ±raio tem alguma (dilatar) ou só (erodir) células 1. */
  const passar = (horizontal: boolean, dilatar: boolean) => {
    const n = horizontal ? nx : ny;
    const m = horizontal ? ny : nx;
    const idx = (a: number, k: number) => (horizontal ? a * nx + k : k * nx + a);
    for (let a = 0; a < m; a++) {
      linha[0] = 0;
      for (let k = 0; k < n; k++) linha[k + 1] = linha[k] + grade[idx(a, k)];
      for (let k = 0; k < n; k++) {
        const ini = k - raio;
        const fim = k + raio;
        const soma = linha[Math.min(n, fim + 1)] - linha[Math.max(0, ini)];
        // Fora da grade conta como vazio: a erosão perto da borda apaga (a folga garante que ali não há planta).
        grade[idx(a, k)] = dilatar ? (soma > 0 ? 1 : 0) : soma === 2 * raio + 1 ? 1 : 0;
      }
    }
  };
  passar(true, true);
  passar(false, true);
  passar(true, false);
  passar(false, false);
}

/** Tira os vértices do meio de trechos retos (a borda da grade tem um vértice por célula). */
function semColineares(p: [number, number][]): [number, number][] {
  const n = p.length;
  const fica: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = p[(k - 1 + n) % n];
    const b = p[k];
    const c = p[(k + 1) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) fica.push(b);
  }
  return fica;
}

/** Douglas-Peucker num polígono fechado: corta entre o primeiro vértice e o mais distante dele e simplifica as duas metades. */
function douglasPeuckerFechado(p: [number, number][], tol: number): [number, number][] {
  const n = p.length;
  if (n <= 3) return p;
  let longe = 0;
  let dMax = -1;
  for (let k = 1; k < n; k++) {
    const d = Math.hypot(p[k][0] - p[0][0], p[k][1] - p[0][1]);
    if (d > dMax) {
      dMax = d;
      longe = k;
    }
  }
  const manter = new Uint8Array(n);
  manter[0] = 1;
  manter[longe] = 1;
  const pilha: [number, number][] = [
    [0, longe],
    [longe, n],
  ];
  while (pilha.length) {
    const [a, b] = pilha.pop()!;
    const pa = p[a];
    const pb = p[b % n];
    const dx = pb[0] - pa[0];
    const dy = pb[1] - pa[1];
    const comp = Math.hypot(dx, dy);
    let maiorD = -1;
    let qual = -1;
    for (let k = a + 1; k < b; k++) {
      const d =
        comp === 0
          ? Math.hypot(p[k][0] - pa[0], p[k][1] - pa[1])
          : Math.abs(dx * (p[k][1] - pa[1]) - dy * (p[k][0] - pa[0])) / comp;
      if (d > maiorD) {
        maiorD = d;
        qual = k;
      }
    }
    if (qual !== -1 && maiorD > tol) {
      manter[qual] = 1;
      pilha.push([a, qual], [qual, b]);
    }
  }
  const out = p.filter((_, k) => manter[k] === 1);
  return out.length >= 3 ? out : p;
}
