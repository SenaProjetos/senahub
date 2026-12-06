/**
 * Coordenação BIM — monta o HTML do relatório de clashes (um item por conflito:
 * imagem do snapshot + elementos + profundidade). Puro (só template string, sem
 * DOM/canvas) — a captura de câmera/realce/snapshot roda no client (conflitos/painel-conflitos.tsx),
 * que injeta as imagens já como data URI. Baixado como .html; "Salvar como PDF" fica
 * a cargo do print-to-PDF nativo do navegador — sem puppeteer/dependência nova.
 */
export type ItemRelatorioClash = {
  numero: number;
  disciplinaA: string;
  disciplinaB: string;
  /** Elemento de cada lado (nome do IFC ou categoria), quando conhecido. */
  elementoA?: string;
  elementoB?: string;
  profundidade: string; // já formatado (formatarMetros)
  /** A malha não pôde ser conferida: pode ser falso conflito (as caixas se tocam, os elementos talvez não). */
  soPelaCaixa?: boolean;
  /** Pavimento(s) do IFC dos dois elementos ("Térreo", ou "Térreo / 1º Pav." se diferem). */
  pavimento?: string;
  imagemDataUrl: string;
  /** Planta de locação do pavimento, com a marca no ponto do conflito. */
  plantaDataUrl?: string;
  /** Teste salvo: a situação do conflito ("Novo", "Ativo"…). */
  situacao?: string;
  /** Teste salvo: a seção (nome do grupo, ou "Sem grupo") — o relatório abre um título a cada seção nova. */
  secao?: string;
  /** Comentário da coordenação no conflito (teste salvo). */
  comentario?: string;
};

export type MetaRelatorioClash = {
  projetoCodigo: string;
  projetoNome: string;
  geradoEm: string; // já formatado (ex.: formatarDataHora)
  /** Teste salvo: o nome do teste (vira o título). */
  teste?: string;
  /** Um arquivo por responsável: a disciplina responsável deste arquivo. */
  responsavel?: string;
  /** Situações que entraram ("Novos, Ativos e Revisados"). */
  situacoes?: string;
};

function escaparHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Monta o documento HTML completo do relatório (auto-contido, sem CSS/JS externo). */
export function montarRelatorioClashHtml(itens: readonly ItemRelatorioClash[], meta: MetaRelatorioClash): string {
  let secaoAtual: string | undefined;
  const linhas = itens
    .map((it) => {
      const titulo =
        it.secao !== undefined && it.secao !== secaoAtual ? `\n    <h2 class="secao">${escaparHtml(it.secao)}</h2>` : "";
      secaoAtual = it.secao;
      return `${titulo}
    <section class="item">
      <h2>Conflito #${it.numero}${it.situacao ? ` <span class="situacao">${escaparHtml(it.situacao)}</span>` : ""}</h2>
      <p class="meta">${it.pavimento ? `Pavimento: <strong>${escaparHtml(it.pavimento)}</strong> · ` : ""}penetração ${escaparHtml(it.profundidade)}${it.soPelaCaixa ? ' · <span class="aviso">só pela caixa — confira se o conflito existe</span>' : ""}</p>
      <p class="lado"><span class="cor a"></span><span><strong>${escaparHtml(it.disciplinaA)}</strong>${it.elementoA ? ` — ${escaparHtml(it.elementoA)}` : ""}</span></p>
      <p class="lado"><span class="cor b"></span><span><strong>${escaparHtml(it.disciplinaB)}</strong>${it.elementoB ? ` — ${escaparHtml(it.elementoB)}` : ""}</span></p>
      <div class="imagens${it.plantaDataUrl ? " com-planta" : ""}">
        <img src="${it.imagemDataUrl}" alt="Conflito ${it.numero}" />${
          it.plantaDataUrl
            ? `
        <figure><img src="${it.plantaDataUrl}" alt="Locação do conflito ${it.numero} em planta" /><figcaption>Locação em planta</figcaption></figure>`
            : ""
        }
      </div>${it.comentario ? `\n      <p class="comentario"><strong>Comentário:</strong> ${escaparHtml(it.comentario)}</p>` : ""}
    </section>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório de conflitos — ${escaparHtml(meta.projetoCodigo)}${meta.teste ? ` — ${escaparHtml(meta.teste)}` : ""}</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 2rem; color: #1a1a1a; }
  header { border-bottom: 2px solid #dc2626; padding-bottom: 1rem; margin-bottom: 1.5rem; }
  header h1 { margin: 0 0 0.25rem; font-size: 1.4rem; }
  header p { margin: 0; color: #555; font-size: 0.9rem; }
  .item { break-inside: avoid; page-break-inside: avoid; margin-bottom: 2rem; border: 1px solid #ddd; border-radius: 8px; padding: 1rem; }
  .item h2 { margin: 0 0 0.25rem; font-size: 1.1rem; color: #dc2626; }
  .item .meta { margin: 0 0 0.75rem; color: #444; font-size: 0.9rem; }
  .item img { max-width: 100%; border-radius: 4px; border: 1px solid #eee; display: block; }
  .imagens.com-planta { display: grid; grid-template-columns: 2fr 1fr; gap: 0.75rem; align-items: start; }
  .imagens figure { margin: 0; }
  .imagens figcaption { font-size: 0.8rem; color: #555; margin-top: 0.25rem; text-align: center; }
  .item .lado { display: flex; gap: 0.5rem; align-items: baseline; margin: 0 0 0.35rem; font-size: 0.9rem; }
  .cor { flex: none; display: inline-block; width: 0.8rem; height: 0.8rem; border-radius: 2px; }
  .cor.a { background: #dc2626; }
  .cor.b { background: #2563eb; }
  .aviso { color: #b45309; }
  .legenda { margin-top: 0.5rem; font-size: 0.85rem; color: #555; }
  h2.secao { font-size: 1.15rem; margin: 2rem 0 1rem; padding-bottom: 0.25rem; border-bottom: 1px solid #ccc; break-after: avoid; }
  .situacao { font-size: 0.75rem; font-weight: 600; color: #444; background: #eee; border-radius: 999px; padding: 0.1rem 0.5rem; vertical-align: middle; }
  .comentario { margin: 0.75rem 0 0; font-size: 0.9rem; }
  @media print { body { margin: 0.5cm; } .item { border: none; } }
</style>
</head>
<body>
<header>
  <h1>${meta.teste ? `Relatório de conflitos — ${escaparHtml(meta.teste)}` : "Relatório de conflitos de coordenação"}</h1>
  <p>${escaparHtml(meta.projetoCodigo)} — ${escaparHtml(meta.projetoNome)} · gerado em ${escaparHtml(meta.geradoEm)} · ${itens.length} conflito(s)</p>${
    meta.responsavel ? `\n  <p>Responsável: <strong>${escaparHtml(meta.responsavel)}</strong></p>` : ""
  }${meta.situacoes ? `\n  <p>Situações: ${escaparHtml(meta.situacoes)}</p>` : ""}
  <p class="legenda">Em cada imagem o resto do modelo fica translúcido: <span class="cor a"></span> o elemento da 1ª disciplina, <span class="cor b"></span> o da 2ª.</p>
</header>
${linhas || "<p>Nenhum conflito selecionado.</p>"}
</body>
</html>`;
}
