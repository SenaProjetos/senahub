/**
 * Exporta um gráfico SVG como PNG: copia os estilos já resolvidos (tokens do tema, claro ou escuro) para o clone,
 * desenha num canvas em 2× e baixa. Só navegador.
 */
const PROPRIEDADES = ["fill", "stroke", "stroke-width", "opacity", "font-family", "font-size", "font-weight", "font-variant-numeric"] as const;

function copiarEstilos(origem: Element, destino: Element) {
  const cs = getComputedStyle(origem);
  const estilo = PROPRIEDADES.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";");
  destino.setAttribute("style", estilo);
  for (let i = 0; i < origem.children.length; i++) copiarEstilos(origem.children[i], destino.children[i]);
}

const transparente = (cor: string) => cor === "" || cor === "transparent" || /^rgba\(.*,\s*0\)$/.test(cor) || /\/\s*0\)$/.test(cor);

/**
 * O primeiro fundo pintado subindo a partir do gráfico (cartão, página, `body`, `html`): um cartão sem fundo próprio
 * devolve "transparente", e o PNG sairia preto no tema escuro ou branco com texto claro.
 */
function fundoVisivel(el: Element): string {
  for (let atual: Element | null = el; atual; atual = atual.parentElement) {
    const cor = getComputedStyle(atual).backgroundColor;
    if (!transparente(cor)) return cor;
  }
  return document.documentElement.classList.contains("dark") ? "#0a0a0a" : "#ffffff";
}

export async function exportarPng(svg: SVGSVGElement, nome: string): Promise<void> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  copiarEstilos(svg, clone);
  const { width, height } = svg.viewBox.baseVal;
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");

  const fundo = fundoVisivel(svg);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const img = new Image();
    await new Promise<void>((ok, falha) => {
      img.onload = () => ok();
      img.onerror = () => falha(new Error("Não foi possível gerar a imagem do gráfico."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível gerar a imagem do gráfico.");
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(2, 2);
    ctx.drawImage(img, 0, 0, width, height);
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
    if (!png) throw new Error("Não foi possível gerar a imagem do gráfico.");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(png);
    a.download = `${nome}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
