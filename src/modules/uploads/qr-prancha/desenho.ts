import qrcodeGen from "qrcode-generator";

/**
 * Geometria do QR no PDF (spec §6.4). PURO. Tudo no espaço de usuário do PDF (pontos, y para cima). O QR é
 * desenhado alinhado aos eixos desse espaço: a leitura não depende da orientação, então `/Rotate` não importa.
 */
export const MM_EM_PT = 72 / 25.4;
/** Zona branca, em módulos, dentro do quadrado reservado no carimbo. */
export const ZONA_BRANCA_MODULOS = 2;

export type Quadrado = { x: number; y: number; lado: number };

/** Canto inferior esquerdo + lado (pontos) do quadrado do QR, centrado no marcador. */
export function quadradoDoQr(centro: { x: number; y: number }, tamanhoMm: number): Quadrado {
  const lado = tamanhoMm * MM_EM_PT;
  return { x: centro.x - lado / 2, y: centro.y - lado / 2, lado };
}

/** Matriz de módulos (true = escuro), linha 0 no topo. Correção de erro M, versão automática. */
export function modulosDoQr(url: string): boolean[][] {
  const qr = qrcodeGen(0, "M");
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, l) => Array.from({ length: n }, (_, c) => qr.isDark(l, c)));
}

/**
 * Contorno do QR como UM caminho SVG (y para baixo, origem no canto superior esquerdo do quadrado): um subcaminho
 * por trecho escuro de cada linha. Preenchido de uma vez, não sobra fresta clara entre módulos vizinhos — retângulos
 * separados deixam linhas finas no antisserrilhado do leitor de PDF, que atrapalham a leitura do QR.
 */
export function caminhoDoQr(modulos: readonly (readonly boolean[])[], lado: number): string {
  const n = modulos.length;
  const m = lado / (n + 2 * ZONA_BRANCA_MODULOS);
  const num = (v: number) => String(Number(v.toFixed(4)));
  const partes: string[] = [];
  for (let l = 0; l < n; l++) {
    let c = 0;
    while (c < n) {
      if (!modulos[l][c]) {
        c++;
        continue;
      }
      const inicio = c;
      while (c < n && modulos[l][c]) c++;
      const w = (c - inicio) * m;
      partes.push(`M${num((ZONA_BRANCA_MODULOS + inicio) * m)} ${num((ZONA_BRANCA_MODULOS + l) * m)}h${num(w)}v${num(m)}h${num(-w)}Z`);
    }
  }
  return partes.join(" ");
}
