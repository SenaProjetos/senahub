import qrcodeGen from "qrcode-generator";

/**
 * Geometria do QR no PDF (spec §6.4). PURO. Tudo no espaço de usuário do PDF (pontos, y para cima). O QR é
 * desenhado alinhado aos eixos desse espaço: a leitura não depende da orientação, então `/Rotate` não importa.
 */
export const MM_EM_PT = 72 / 25.4;
/** Zona branca, em módulos, dentro do quadrado reservado no carimbo. */
export const ZONA_BRANCA_MODULOS = 2;

export type Quadrado = { x: number; y: number; lado: number };
export type Retangulo = { x: number; y: number; w: number; h: number };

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

/** Um retângulo por módulo escuro, na ordem linha a linha; a zona branca fica dentro do quadrado. */
export function retangulosDoQr(modulos: readonly (readonly boolean[])[], quadrado: Quadrado): Retangulo[] {
  const n = modulos.length;
  const modulo = quadrado.lado / (n + 2 * ZONA_BRANCA_MODULOS);
  const topo = quadrado.y + quadrado.lado;
  const r: Retangulo[] = [];
  for (let l = 0; l < n; l++) {
    for (let c = 0; c < n; c++) {
      if (!modulos[l][c]) continue;
      r.push({
        x: quadrado.x + (ZONA_BRANCA_MODULOS + c) * modulo,
        y: topo - (ZONA_BRANCA_MODULOS + l + 1) * modulo,
        w: modulo,
        h: modulo,
      });
    }
  }
  return r;
}
