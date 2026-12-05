/**
 * Perspectiva × vista ortogonal do visualizador 3D. A troca não pode mudar o que se vê: o enquadramento é a ALTURA
 * do que cabe na tela no plano do alvo. Na perspectiva ela vem da distância até o alvo; na ortogonal, do tamanho do
 * frustum ÷ zoom (a distância até o alvo não muda o tamanho). Puro, sem three — o engine aplica.
 */

export type ProjecaoViewer = "perspectiva" | "ortogonal";

function meioAngulo(fovGraus: number): number {
  return Math.tan(((fovGraus / 2) * Math.PI) / 180);
}

/** Meia altura (m) do que a perspectiva mostra no plano que fica a `distancia` da câmera. */
export function meiaAlturaNaDistancia(distancia: number, fovGraus: number): number {
  return Math.max(distancia, 0) * meioAngulo(fovGraus);
}

/** Distância em que a perspectiva mostra essa meia altura — o inverso de `meiaAlturaNaDistancia`. */
export function distanciaParaMeiaAltura(meiaAltura: number, fovGraus: number): number {
  return Math.max(meiaAltura, 0) / meioAngulo(fovGraus);
}

/** Meia altura mínima do frustum ortogonal: alvo colado na câmera não pode virar um frustum de tamanho zero. */
export const MEIA_ALTURA_MINIMA = 0.05;

export type Frustum = { esquerda: number; direita: number; topo: number; base: number };

/** Frustum da câmera ortogonal com a meia altura dada (zoom 1), na proporção da tela. */
export function frustumOrtogonal(meiaAltura: number, aspecto: number): Frustum {
  const topo = Math.max(meiaAltura, MEIA_ALTURA_MINIMA);
  const lado = topo * (aspecto > 0 ? aspecto : 1);
  return { esquerda: -lado, direita: lado, topo, base: -topo };
}

/** Zoom da ortogonal para mostrar a mesma altura que a perspectiva mostraria a `distancia`. */
export function zoomParaDistancia(topoDoFrustum: number, distancia: number, fovGraus: number): number {
  const meia = meiaAlturaNaDistancia(distancia, fovGraus);
  return meia > 0 ? topoDoFrustum / meia : 1;
}

/** Distância da perspectiva que mostra o mesmo que a ortogonal com esse frustum e zoom. */
export function distanciaEquivalente(topoDoFrustum: number, zoom: number, fovGraus: number): number {
  return distanciaParaMeiaAltura(topoDoFrustum / (zoom > 0 ? zoom : 1), fovGraus);
}

/** Metros por pixel da tela no plano do alvo (o indicador de encaixe da medição tem tamanho fixo na tela). */
export function metrosPorPixel(meiaAltura: number, alturaTelaPx: number): number {
  return (2 * meiaAltura) / Math.max(alturaTelaPx, 1);
}

/**
 * Distância da câmera ortogonal até o alvo. Na ortogonal a distância não muda o tamanho, então a câmera recua até
 * ficar fora dos modelos (centro e raio da esfera que os envolve, distância do alvo até o centro): perto, o plano
 * de recorte da frente cortaria o que está entre a câmera e o alvo, e o que ficou atrás dela sumiria ao afastar o zoom.
 */
export function distanciaDaOrtogonal(distancia: number, alvoAoCentro: number, raio: number): number {
  return Math.max(distancia, alvoAoCentro + raio + 1);
}

/**
 * Abertura (graus) de uma perspectiva que, a `distancia` do alvo, mostra a meia altura dada. O fragments só sabe
 * medir o tamanho na tela (detalhe e o que some de tão pequeno) com uma câmera em perspectiva; na ortogonal ele
 * recebe uma com esta abertura, posta onde a ortogonal está.
 */
export function fovEquivalente(meiaAltura: number, distancia: number): number {
  return (2 * Math.atan(Math.max(meiaAltura, 0) / Math.max(distancia, 1e-3)) * 180) / Math.PI;
}
