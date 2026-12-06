/**
 * QR do link de um conflito, como SVG em texto (um caminho só, sem canvas): entra direto no HTML do relatório e imprime
 * nítido em qualquer tamanho. PURO (`qrcode-generator` é JS síncrono, sem DOM).
 */
import qrcodeGen from "qrcode-generator";

export function qrSvg(texto: string, rotulo: string): string {
  const qr = qrcodeGen(0, "M");
  qr.addData(texto);
  qr.make();
  const n = qr.getModuleCount();
  let caminho = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) if (qr.isDark(y, x)) caminho += `M${x} ${y}h1v1h-1z`;
  }
  const rot = rotulo.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  return (
    `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="${rot}" shape-rendering="crispEdges">` +
    `<rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${caminho}" fill="#0f172a"/></svg>`
  );
}
