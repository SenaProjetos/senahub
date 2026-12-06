/**
 * O HTML do relatório de conflitos de um teste: folhas A4 deitadas (capa com resumo, índice e uma ficha por conflito ou
 * por grupo), auto-contido (CSS embutido, imagens em data URL, sem JS). Abre no navegador, imprime e vira PDF sem cortar:
 * cada folha tem a altura da página e esconde o que passar, então a numeração das páginas é contada aqui. PURO.
 * Proposta aprovada: docs/SenaHub relatório de conflitos (proposta visual).html.
 * Spec: docs/superpowers/specs/2026-12-06-relatorio-conflitos-melhorias-design.md.
 */
import { montarFichas, type Ficha } from "@/modules/coordenacao/conflitos/relatorio/agrupamento";
import { lerElemento, type ElementoDoRelatorio } from "@/modules/coordenacao/conflitos/relatorio/elemento";
import {
  faixaCm,
  faixaDaGravidade,
  formatarCm,
  GRAVIDADES,
  gravidadeDe,
  piorGravidade,
  ROTULO_GRAVIDADE,
  ROTULO_GRAVIDADE_PLURAL,
  type Gravidade,
} from "@/modules/coordenacao/conflitos/relatorio/gravidade";
import { qrSvg } from "@/modules/coordenacao/conflitos/relatorio/qr";
import { resumoDoRelatorio, SEM_RESPONSAVEL_RESUMO, type Barra } from "@/modules/coordenacao/conflitos/relatorio/resumo";
import type { ConflitoDoRelatorio, MetaRelatorio } from "@/modules/coordenacao/conflitos/relatorio/tipos";
import { ROTULO_SITUACAO, ROTULO_SITUACAO_PLURAL, type Situacao } from "@/modules/coordenacao/conflitos/situacao";

/** Linhas do índice por folha (as de seção contam). */
export const LINHAS_POR_INDICE = 18;
/** Linhas da lista na 1ª folha de uma ficha agrupada e em cada folha de continuação. */
export const LINHAS_NA_FICHA_AGRUPADA = 12;
export const LINHAS_NA_CONTINUACAO = 22;

const numero = new Intl.NumberFormat("pt-BR");

export function escaparHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
const e = escaparHtml;

/** "3, 5, 7, 9" · "11, 13, 15–17"; muito longo vira "18 … 61 (24)". */
export function numerosCompactos(lista: readonly number[]): string {
  const ns = [...new Set(lista)].sort((a, b) => a - b);
  const partes: string[] = [];
  for (let i = 0; i < ns.length; ) {
    let j = i;
    while (j + 1 < ns.length && ns[j + 1] === ns[j] + 1) j++;
    partes.push(j - i >= 2 ? `${ns[i]}–${ns[j]}` : ns.slice(i, j + 1).join(", "));
    i = j + 1;
  }
  const texto = partes.join(", ");
  return texto.length > 24 ? `${ns[0]} … ${ns[ns.length - 1]} (${ns.length})` : texto;
}

// ── Peças ───────────────────────────────────────────────────────

function chipGravidade(g: Gravidade, texto: string, ponto = false): string {
  return `<span class="chip ${g}">${ponto ? "<i></i>" : ""}${e(texto)}</span>`;
}

function chipSituacao(s: Situacao, texto = ROTULO_SITUACAO[s]): string {
  return `<span class="chip s-${s}">${e(texto)}</span>`;
}

/** "12 novos" · "8 novos · 4 ativos". */
function contagemDeSituacoes(conflitos: readonly ConflitoDoRelatorio[]): { texto: string; unica: Situacao | null } {
  const mapa = new Map<Situacao, number>();
  for (const c of conflitos) mapa.set(c.situacao, (mapa.get(c.situacao) ?? 0) + 1);
  const partes = [...mapa].map(([s, n]) => `${n} ${(n === 1 ? ROTULO_SITUACAO[s] : ROTULO_SITUACAO_PLURAL[s]).toLowerCase()}`);
  return { texto: partes.join(" · "), unica: mapa.size === 1 ? [...mapa.keys()][0] : null };
}

function unicoOuVarios(valores: readonly (string | null)[], vazio: string): string {
  const set = new Set(valores.map((v) => v ?? vazio));
  return set.size === 1 ? [...set][0] : "Vários";
}

function pavimentosDe(conflitos: readonly ConflitoDoRelatorio[]): string | null {
  const nomes = [...new Set(conflitos.flatMap((c) => (c.pavimento ? c.pavimento.split(" / ") : [])))];
  if (nomes.length === 0) return null;
  return nomes.length <= 2 ? nomes.join(" / ") : `${nomes[0]} e mais ${nomes.length - 1}`;
}

function htmlPavimento(pavimento: string | null): string {
  if (!pavimento) return "";
  return `<span class="pav">Pavimento: ${pavimento
    .split(" / ")
    .map((p) => `<b>${e(p)}</b>`)
    .join(" / ")}</span>`;
}

function cartaoLado(lado: "a" | "b", el: ElementoDoRelatorio, arquivo: string, guid: string | null): string {
  return `<div class="lado ${lado}">
          <div class="disc"><span class="q ${lado}"></span><span class="sr">Elemento ${lado.toUpperCase()}:</span> ${e(arquivo)}</div>
          <div class="nome">${e(el.nome)}</div>
          <div class="tipo">${el.familia ? `${e(el.familia)} · ` : ""}${e(el.categoria)}</div>${
            el.idRevit ? `\n          <div class="id">ID do Revit <b class="mono">${e(el.idRevit)}</b></div>` : ""
          }${guid ? `\n          <div class="guid mono">GUID ${e(guid)}</div>` : ""}
        </div>`;
}

function blocoPlanta(c: ConflitoDoRelatorio): string {
  if (!c.planta) return "";
  const rotulo = c.planta.pavimento ? `Planta · ${c.planta.pavimento} (corte a 1,20 m do piso)` : "Planta de locação";
  return `<div class="planta">
          <img src="${e(c.planta.imagem)}" alt="Locação do conflito ${c.numero} em planta" />
          <div class="rotulo">${e(rotulo)}</div>${
            c.planta.zoom
              ? `\n          <div class="zoom"><img src="${e(c.planta.zoom)}" alt="Zoom no ponto do conflito ${c.numero}" /><span>8 m</span></div>`
              : ""
          }
        </div>`;
}

function blocoAbrir(c: ConflitoDoRelatorio, meta: MetaRelatorio, dica: string): string {
  if (!meta.opcoes.link || !c.link) return "";
  const visivel = c.link.replace(/^https?:\/\//, "");
  return `<div class="abrir">${qrSvg(c.link, `QR para abrir o conflito ${c.numero} no SenaHub`)}<div><b>Abrir no SenaHub</b><a href="${e(c.link)}">${e(visivel)}</a><small>${e(dica)}</small></div></div>`;
}

function blocoReuniao(meta: MetaRelatorio): string {
  if (!meta.opcoes.reuniao) return "";
  return `<div class="reuniao"><div>Ação combinada</div><div>Responsável</div><div>Prazo</div><div>Resolvido em</div></div>`;
}

function blocoFoto(c: ConflitoDoRelatorio, rotuloA: string, rotuloB: string): string {
  return `<div class="foto">${
    c.foto ? `<img src="${e(c.foto)}" alt="Conflito ${c.numero}: ${e(rotuloA)} em vermelho e ${e(rotuloB)} em azul, com o resto do modelo translúcido" />` : `<p class="sem-foto">Sem foto: o modelo não estava ligado.</p>`
  }<div class="selo"><span><span class="q a"></span> ${e(rotuloA)}</span><span><span class="q b"></span> ${e(rotuloB)}</span></div></div>`;
}

function blocoComentario(texto: string | null, rotulo = "Comentário da coordenação"): string {
  return texto ? `<div class="comentario"><b>${e(rotulo)}:</b> ${e(texto)}</div>` : "";
}

// ── Fichas ──────────────────────────────────────────────────────

type FichaNumerada = { ficha: Ficha<ConflitoDoRelatorio>; secao: string | null; indice: number; pagina: number; paginas: number };

function paginasDaFicha(f: Ficha<ConflitoDoRelatorio>): number {
  if (f.lado === null) return 1;
  const resto = f.conflitos.length - LINHAS_NA_FICHA_AGRUPADA;
  return 1 + (resto > 0 ? Math.ceil(resto / LINHAS_NA_CONTINUACAO) : 0);
}

function fichaUnica(f: FichaNumerada, meta: MetaRelatorio): string {
  const c = f.ficha.conflitos[0];
  const a = lerElemento(c.nomeA, c.classeA);
  const b = lerElemento(c.nomeB, c.classeB);
  const g = gravidadeDe(c.profundidade, meta.ajustes);
  return `<div class="ficha-topo">
        <h2 id="c${c.numero}">Conflito #${c.numero}</h2>
        ${chipGravidade(g, `${ROTULO_GRAVIDADE[g]} · ${formatarCm(c.profundidade)}`, true)}
        ${chipSituacao(c.situacao)}${c.soPelaCaixa ? `\n        <span class="chip aviso">Só pela caixa — confira se o conflito existe</span>` : ""}
        ${htmlPavimento(c.pavimento)}
        <span class="pav dir">${f.secao ? `Grupo: <b>${e(f.secao)}</b> · ` : ""}Responsável: <b>${e(c.responsavel ?? SEM_RESPONSAVEL_RESUMO)}</b></span>
      </div>
      <div class="ficha-grade">
        <div class="col">
          ${blocoFoto(c, a.nome, b.nome)}
          ${blocoReuniao(meta)}
          ${blocoComentario(c.comentario)}
        </div>
        <div class="col">
          ${cartaoLado("a", a, c.arquivoA, c.guidA)}
          ${cartaoLado("b", b, c.arquivoB, c.guidB)}
          ${blocoPlanta(c)}
          ${blocoAbrir(c, meta, "Abre o 3D com a câmera e o realce deste conflito.")}
        </div>
      </div>`;
}

/** O lado que se repete e o outro, como elementos. */
function ladosDoGrupo(f: Ficha<ConflitoDoRelatorio>) {
  const c = f.conflitos[0];
  const comumA = f.lado === "a";
  return {
    comum: lerElemento(comumA ? c.nomeA : c.nomeB, comumA ? c.classeA : c.classeB),
    arquivoComum: comumA ? c.arquivoA : c.arquivoB,
    guidComum: comumA ? c.guidA : c.guidB,
    ladoComum: (comumA ? "a" : "b") as "a" | "b",
    ladoOutro: (comumA ? "b" : "a") as "a" | "b",
    outro: (x: ConflitoDoRelatorio) => (comumA ? lerElemento(x.nomeB, x.classeB) : lerElemento(x.nomeA, x.classeA)),
  };
}

/** Os elementos do outro lado de um grupo: a família, quando é a mesma em todos ("Cobogó Triângulos"); senão o tipo. */
function rotuloDosOutros(f: Ficha<ConflitoDoRelatorio>): { texto: string; ehFamilia: boolean } {
  const l = ladosDoGrupo(f);
  const familias = new Set(f.conflitos.map((c) => l.outro(c).familia));
  const familia = familias.size === 1 ? [...familias][0] : null;
  return familia ? { texto: familia, ehFamilia: true } : { texto: l.outro(f.conflitos[0]).categoria, ehFamilia: false };
}

function tituloDoGrupo(f: Ficha<ConflitoDoRelatorio>): string {
  const l = ladosDoGrupo(f);
  const outros = rotuloDosOutros(f);
  const n = numero.format(f.conflitos.length);
  return outros.ehFamilia ? `${l.comum.nome} bate em ${n} × ${outros.texto}` : `${l.comum.nome} bate em ${n} elementos do tipo ${outros.texto}`;
}

function tabelaDoGrupo(f: Ficha<ConflitoDoRelatorio>, linhas: readonly ConflitoDoRelatorio[], meta: MetaRelatorio): string {
  const l = ladosDoGrupo(f);
  const comComentario = f.conflitos.some((c) => c.comentario);
  const linhasHtml = linhas
    .map((c) => {
      const o = l.outro(c);
      const g = gravidadeDe(c.profundidade, meta.ajustes);
      const n = meta.opcoes.link && c.link ? `<a href="${e(c.link)}">${c.numero}</a>` : String(c.numero);
      return `<tr id="c${c.numero}"><td class="n">${n}</td><td><span class="el">${e(o.nome)}${o.idRevit ? ` <small>· ID <span class="mono">${e(o.idRevit)}</span></small>` : ""}</span></td><td>${chipGravidade(g, formatarCm(c.profundidade))}</td><td>${e(ROTULO_SITUACAO[c.situacao])}</td>${
        comComentario ? `<td class="coment">${e(c.comentario ?? "")}</td>` : ""
      }</tr>`;
    })
    .join("\n              ");
  const larguras = comComentario ? [9, 37, 15, 13, 26] : [10, 52, 17, 21];
  return `<table class="lista">
            <colgroup>${larguras.map((w) => `<col style="width:${w}%" />`).join("")}</colgroup>
            <thead><tr><th scope="col">Nº</th><th scope="col"><span class="q ${l.ladoOutro}"></span> ${e(rotuloDosOutros(f).texto)}</th><th scope="col">Penetração</th><th scope="col">Situação</th>${comComentario ? '<th scope="col">Comentário</th>' : ""}</tr></thead>
            <tbody>
              ${linhasHtml}
            </tbody>
          </table>`;
}

function fichaAgrupada(f: FichaNumerada, meta: MetaRelatorio): string {
  const conflitos = f.ficha.conflitos;
  const l = ladosDoGrupo(f.ficha);
  const primeiro = conflitos[0];
  const gs = conflitos.map((c) => gravidadeDe(c.profundidade, meta.ajustes));
  const pior = piorGravidade(gs);
  const sit = contagemDeSituacoes(conflitos);
  const faixa = faixaCm(conflitos.map((c) => c.profundidade));
  const outroPrimeiro = l.outro(primeiro);
  const fotoA = l.ladoComum === "a" ? l.comum.nome : `${outroPrimeiro.nome} (#${primeiro.numero})`;
  const fotoB = l.ladoComum === "b" ? l.comum.nome : `${outroPrimeiro.nome} (#${primeiro.numero})`;
  const continua = conflitos.length > LINHAS_NA_FICHA_AGRUPADA;
  return `<div class="ficha-topo">
        <h2>${e(tituloDoGrupo(f.ficha))}</h2>
        ${chipGravidade(pior, `${ROTULO_GRAVIDADE[pior]} · ${faixa}`, true)}
        ${sit.unica ? chipSituacao(sit.unica, sit.texto) : `<span class="chip neutro">${e(sit.texto)}</span>`}
        ${htmlPavimento(pavimentosDe(conflitos))}
        <span class="pav dir">${f.secao ? `Grupo: <b>${e(f.secao)}</b> · ` : ""}Responsável: <b>${e(unicoOuVarios(conflitos.map((c) => c.responsavel), SEM_RESPONSAVEL_RESUMO))}</b></span>
      </div>
      <div class="agrupada-grade">
        <div class="col">
          ${blocoFoto(primeiro, fotoA, fotoB)}
          ${cartaoLado(l.ladoComum, l.comum, l.arquivoComum, l.guidComum)}
          ${blocoReuniao(meta)}
        </div>
        <div class="col">
          ${tabelaDoGrupo(f.ficha, conflitos.slice(0, LINHAS_NA_FICHA_AGRUPADA), meta)}${
            continua ? `\n          <p class="nota">Continua na próxima folha (${numero.format(conflitos.length - LINHAS_NA_FICHA_AGRUPADA)} conflitos).</p>` : ""
          }
          ${blocoAbrir(primeiro, meta, "Cada número da lista também abre o próprio conflito.")}
        </div>
      </div>`;
}

function continuacaoAgrupada(f: FichaNumerada, parte: number, meta: MetaRelatorio): string {
  const inicio = LINHAS_NA_FICHA_AGRUPADA + (parte - 1) * LINHAS_NA_CONTINUACAO;
  const linhas = f.ficha.conflitos.slice(inicio, inicio + LINHAS_NA_CONTINUACAO);
  return `<div class="ficha-topo"><h2>${e(tituloDoGrupo(f.ficha))}</h2><span class="pav">continuação</span></div>
      ${tabelaDoGrupo(f.ficha, linhas, meta)}`;
}

// ── Capa e índice ───────────────────────────────────────────────

function blocoBarras(titulo: string, lista: readonly Barra[]): string {
  if (lista.length === 0) return "";
  const max = Math.max(...lista.map((b) => b.total), 1);
  const linhas = lista
    .map((b) => {
      const rot = b.primeiro !== null ? `<a href="#c${b.primeiro}">${e(b.rotulo)}</a>` : e(b.rotulo);
      return `<div class="barra"><span class="rot">${rot}</span><span class="trilho"><i style="width:${Math.max(2, Math.round((b.total / max) * 100))}%"></i></span><span class="val">${numero.format(b.total)}</span></div>`;
    })
    .join("\n            ");
  return `<div class="resumo">
            <h3>${e(titulo)}</h3>
            ${linhas}
          </div>`;
}

function capa(conflitos: readonly ConflitoDoRelatorio[], fichas: number, meta: MetaRelatorio): string {
  const r = resumoDoRelatorio(conflitos, meta.ajustes);
  const numeros = GRAVIDADES.map(
    (g) =>
      `<div class="numero ${g}"><b>${numero.format(r.porGravidade[g])}</b><span>${e(ROTULO_GRAVIDADE_PLURAL[g].toLowerCase())}<br />${e(faixaDaGravidade(g, meta.ajustes))}</span></div>`,
  ).join("");
  const situacoes = r.porSituacao.map((s) => chipSituacao(s.situacao, `${ROTULO_SITUACAO_PLURAL[s.situacao]} ${numero.format(s.total)}`)).join(" ");
  const agrupadas = meta.opcoes.agrupar && fichas < conflitos.length ? ` <span class="chip neutro">em ${numero.format(fichas)} fichas (agrupadas)</span>` : "";
  const filtro = [meta.situacoes, meta.soMarcados ? "só os marcados na lista" : null].filter(Boolean).join(" · ");
  return `<div class="capa-topo">
        <div>
          <div class="sobre">Teste de conflito</div>
          <h1>${e(meta.teste)}</h1>
          <p class="projeto"><b>${e(meta.projetoCodigo)}</b> · ${e(meta.projetoNome)}</p>
          <dl class="ficha-dados">
            <dt><span class="q a"></span> Seleção A</dt><dd>${e(meta.selecaoA)}</dd>
            <dt><span class="q b"></span> Seleção B</dt><dd>${e(meta.selecaoB)}</dd>
            <dt>Regra</dt><dd>${e(meta.regra)}</dd>
            <dt>Situações</dt><dd>${e(filtro)}</dd>${meta.responsavel ? `\n            <dt>Responsável</dt><dd><b>${e(meta.responsavel)}</b></dd>` : ""}${
              meta.ultimaExecucao ? `\n            <dt>Última execução</dt><dd>${e(meta.ultimaExecucao)}</dd>` : ""
            }
          </dl>
        </div>
        <div>
          <div class="numeros"><div class="numero"><b>${numero.format(r.total)}</b><span>conflitos neste relatório</span></div>${numeros}</div>
          <div class="chips">${situacoes}${agrupadas}</div>
        </div>
      </div>
      <div class="resumos">
          ${blocoBarras("Por pavimento", r.porPavimento)}
          ${blocoBarras("Por tipo de elemento", r.porTipo)}
          ${blocoBarras("Por responsável", r.porResponsavel)}
      </div>
      <div class="legenda-capa">
        <span><span class="q a"></span> elemento da Seleção A (vermelho) · <span class="q b"></span> da Seleção B (azul) · o resto do modelo fica translúcido</span>
        <span>Penetração = quanto um elemento entra no outro. Gravidade: ${GRAVIDADES.map((g) => `${ROTULO_GRAVIDADE[g].toLowerCase()} ${e(faixaDaGravidade(g, meta.ajustes))}`).join(", ")}.</span>
      </div>`;
}

function linhaDoIndice(f: FichaNumerada, meta: MetaRelatorio): string {
  const cs = f.ficha.conflitos;
  const ns = numerosCompactos(cs.map((c) => c.numero));
  const gs = cs.map((c) => gravidadeDe(c.profundidade, meta.ajustes));
  const grav =
    cs.length === 1
      ? chipGravidade(gs[0], formatarCm(cs[0].profundidade))
      : GRAVIDADES.filter((g) => gs.includes(g))
          .map((g) => chipGravidade(g, faixaCm(cs.filter((_, i) => gs[i] === g).map((c) => c.profundidade))))
          .join(" ");
  const sit = contagemDeSituacoes(cs);
  const sitHtml = cs.length === 1 ? chipSituacao(cs[0].situacao) : sit.unica ? chipSituacao(sit.unica, sit.texto) : e(sit.texto);
  const el = (x: ElementoDoRelatorio) => `<span class="el">${e(x.nome)}${x.idRevit ? ` <small>· ID ${e(x.idRevit)}</small>` : ""}</span>`;
  let colA: string;
  let colB: string;
  if (f.ficha.lado === null) {
    colA = el(lerElemento(cs[0].nomeA, cs[0].classeA));
    colB = el(lerElemento(cs[0].nomeB, cs[0].classeB));
  } else {
    const l = ladosDoGrupo(f.ficha);
    const varios = `<span class="el">${numero.format(cs.length)} × ${e(rotuloDosOutros(f.ficha).texto)}</span>`;
    colA = l.ladoComum === "a" ? el(l.comum) : varios;
    colB = l.ladoComum === "b" ? el(l.comum) : varios;
  }
  return `<tr><td class="n"><a href="#f${f.indice}">${e(ns)}</a></td><td>${grav}</td><td>${sitHtml}</td><td>${e(pavimentosDe(cs) ?? "—")}</td><td>${colA}</td><td>${colB}</td><td>${e(unicoOuVarios(cs.map((c) => c.responsavel), SEM_RESPONSAVEL_RESUMO))}</td><td class="pg">${f.pagina}</td></tr>`;
}

function folhaDoIndice(linhas: readonly string[]): string {
  return `<table class="lista indice">
        <thead><tr><th scope="col">Nº</th><th scope="col">Gravidade</th><th scope="col">Situação</th><th scope="col">Pavimento</th><th scope="col"><span class="q a"></span> Elemento A</th><th scope="col"><span class="q b"></span> Elemento B</th><th scope="col">Responsável</th><th scope="col" class="pg">Pág.</th></tr></thead>
        <tbody>
          ${linhas.join("\n          ")}
        </tbody>
      </table>`;
}

// ── Documento ───────────────────────────────────────────────────

type Folha = { id?: string; contexto: string; direita: string; corpo: string };

function faixaLogo(meta: MetaRelatorio): string {
  return meta.logo
    ? `<img class="logo-img" src="${e(meta.logo.dataUrl)}" alt="${e(meta.logo.alt)}" />`
    : `<span class="logo">Sena<span>Hub</span></span>`;
}

/** Agrupa a lista por seção (grupo do teste), na ordem em que as seções aparecem. */
function porSecao(conflitos: readonly ConflitoDoRelatorio[]): { secao: string | null; conflitos: ConflitoDoRelatorio[] }[] {
  const ordem: { secao: string | null; conflitos: ConflitoDoRelatorio[] }[] = [];
  for (const c of conflitos) {
    const atual = ordem.find((s) => s.secao === c.secao);
    if (atual) atual.conflitos.push(c);
    else ordem.push({ secao: c.secao, conflitos: [c] });
  }
  return ordem;
}

/** Monta o documento HTML completo do relatório. `conflitos` em ordem de seção e número (como `arquivosDoRelatorio` dá). */
export function montarRelatorioHtml(conflitos: readonly ConflitoDoRelatorio[], meta: MetaRelatorio): string {
  const secoes = porSecao(conflitos).map((s) => ({ secao: s.secao, fichas: montarFichas(s.conflitos, meta.opcoes.agrupar) }));
  const totalFichas = secoes.reduce((s, x) => s + x.fichas.length, 0);
  const comCapa = meta.opcoes.capa && conflitos.length > 0;
  const linhasIndice = totalFichas + (secoes.some((s) => s.secao !== null) ? secoes.length : 0);
  const folhasIndice = comCapa ? Math.max(1, Math.ceil(linhasIndice / LINHAS_POR_INDICE)) : 0;

  // Numera as fichas (página de cada uma) antes de montar o índice, que aponta para elas.
  const numeradas: FichaNumerada[] = [];
  let pagina = (comCapa ? 1 : 0) + folhasIndice + 1;
  let indice = 0;
  for (const s of secoes) {
    for (const ficha of s.fichas) {
      const paginas = paginasDaFicha(ficha);
      numeradas.push({ ficha, secao: s.secao, indice: ++indice, pagina, paginas });
      pagina += paginas;
    }
  }

  const contextoTeste = `${meta.projetoCodigo} · Teste ${meta.teste}${meta.responsavel ? ` · ${meta.responsavel}` : ""}`;
  const folhas: Folha[] = [];
  if (comCapa) {
    folhas.push({
      contexto: "Compatibilização · Relatório de conflitos",
      direita: `Gerado em ${meta.geradoEm}${meta.autor ? ` por ${meta.autor}` : ""}`,
      corpo: capa(conflitos, totalFichas, meta),
    });
    const linhas: string[] = [];
    for (const s of secoes) {
      if (s.secao !== null) linhas.push(`<tr class="secao"><td colspan="8">${e(s.secao)}</td></tr>`);
      for (const f of numeradas.filter((n) => n.secao === s.secao && s.fichas.includes(n.ficha))) linhas.push(linhaDoIndice(f, meta));
    }
    for (let i = 0; i < folhasIndice; i++) {
      folhas.push({
        contexto: contextoTeste,
        direita: folhasIndice > 1 ? `Índice ${i + 1} de ${folhasIndice}` : "Índice",
        corpo: folhaDoIndice(linhas.slice(i * LINHAS_POR_INDICE, (i + 1) * LINHAS_POR_INDICE)),
      });
    }
  }
  for (const f of numeradas) {
    const cs = f.ficha.conflitos;
    const direita = `Ficha ${f.indice} de ${totalFichas}`;
    if (f.ficha.lado === null) {
      folhas.push({ id: `f${f.indice}`, contexto: contextoTeste, direita, corpo: fichaUnica(f, meta) });
      continue;
    }
    folhas.push({ id: `f${f.indice}`, contexto: contextoTeste, direita: `${direita} · conflitos ${numerosCompactos(cs.map((c) => c.numero))}`, corpo: fichaAgrupada(f, meta) });
    for (let parte = 1; parte < f.paginas; parte++) {
      folhas.push({ contexto: contextoTeste, direita: `${direita} · continuação`, corpo: continuacaoAgrupada(f, parte, meta) });
    }
  }
  if (folhas.length === 0) {
    folhas.push({ contexto: contextoTeste, direita: "", corpo: `<p class="vazio">Nenhum conflito selecionado.</p>` });
  }

  const rodapeEsq = `${meta.projetoCodigo} · ${meta.projetoNome}`;
  const corpo = folhas
    .map(
      (f, i) => `<article class="folha"${f.id ? ` id="${f.id}"` : ""}>
  <div class="faixa">${faixaLogo(meta)}<span class="sep"></span><span class="ctx">${e(f.contexto)}</span><span class="dir">${e(f.direita)}</span></div>
  <div class="corpo">
      ${f.corpo}
  </div>
  <div class="rodape"><span>${e(rodapeEsq)}</span><span>Teste ${e(meta.teste)}</span><span class="dir">página ${i + 1} de ${folhas.length}</span></div>
</article>`,
    )
    .join("\n");

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Relatório de conflitos — ${e(meta.projetoCodigo)} — ${e(meta.teste)}${meta.responsavel ? ` — ${e(meta.responsavel)}` : ""}</title>
<style>${CSS}</style>
</head>
<body>
<p class="so-tela">Para PDF: Ctrl+P → Salvar como PDF (paisagem, margens “Nenhuma”, com gráficos de fundo).</p>
${corpo}
</body>
</html>`;
}

const CSS = `
  :root { --tinta:#0f172a; --texto:#1e293b; --cinza:#64748b; --cinza-claro:#94a3b8; --linha:#e2e8f0; --linha-forte:#cbd5e1;
    --marca:#0b1f3a; --a:#dc2626; --b:#2563eb; --grave:#b91c1c; --grave-bg:#fee2e2; --media:#b45309; --media-bg:#fef3c7;
    --leve:#047857; --leve-bg:#d1fae5; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #d6dbe3; color: var(--texto); font: 13px/1.45 "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .mono { font-family: "Cascadia Mono", Consolas, ui-monospace, monospace; }
  .so-tela { text-align: center; color: #334155; font-size: 12px; margin: 14px 0; }
  .folha { position: relative; width: 297mm; height: 210mm; margin: 0 auto 24px; background: #fff; overflow: hidden;
    box-shadow: 0 2px 4px rgba(15,23,42,.08), 0 12px 32px rgba(15,23,42,.14); display: flex; flex-direction: column; }
  .faixa { flex: none; display: flex; align-items: center; gap: 14px; padding: 10px 32px; background: var(--marca); color: #e2e8f0; font-size: 12px; min-height: 44px; }
  .faixa .logo { font-weight: 800; color: #fff; letter-spacing: .02em; font-size: 14px; }
  .faixa .logo span { color: #7dd3fc; }
  .faixa .logo-img { height: 24px; width: auto; display: block; }
  .faixa .sep { width: 1px; height: 16px; background: #334155; }
  .faixa .ctx { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .faixa .dir { margin-left: auto; color: #94a3b8; white-space: nowrap; }
  .corpo { flex: 1; min-height: 0; padding: 18px 32px 14px; display: flex; flex-direction: column; }
  .rodape { flex: none; display: flex; gap: 12px; padding: 8px 32px; border-top: 1px solid var(--linha); color: var(--cinza); font-size: 11px; }
  .rodape .dir { margin-left: auto; }
  .vazio { color: var(--cinza); font-size: 15px; }
  a { color: inherit; }
  .chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
  .chip i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; display: inline-block; }
  .chip.grave { color: var(--grave); background: var(--grave-bg); }
  .chip.media { color: var(--media); background: var(--media-bg); }
  .chip.leve { color: var(--leve); background: var(--leve-bg); }
  .chip.aviso { color: #92400e; background: #fef3c7; font-weight: 500; }
  .chip.neutro, .chip.s-aprovado, .chip.s-resolvido { color: #334155; background: #f1f5f9; }
  .chip.s-novo { color: #9f1239; background: #ffe4e6; }
  .chip.s-ativo { color: #9a3412; background: #ffedd5; }
  .chip.s-revisado { color: #1e40af; background: #dbeafe; }
  .q { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; }
  .q.a { background: var(--a); } .q.b { background: var(--b); }
  /* Capa */
  .capa-topo { display: grid; grid-template-columns: 1.35fr 1fr; gap: 28px; align-items: start; }
  .sobre { font-size: 12px; color: var(--cinza); text-transform: uppercase; letter-spacing: .06em; }
  h1 { margin: 2px 0 6px; font-size: 26px; line-height: 1.15; color: var(--tinta); letter-spacing: -0.015em; }
  .projeto { font-size: 15px; color: #334155; margin: 0 0 12px; }
  .ficha-dados { display: grid; grid-template-columns: max-content 1fr; gap: 4px 14px; margin: 0; font-size: 12.5px; }
  .ficha-dados dt { color: var(--cinza); } .ficha-dados dd { margin: 0; }
  .numeros { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .numero { border: 1px solid var(--linha); border-radius: 10px; padding: 10px 12px; }
  .numero b { display: block; font-size: 26px; line-height: 1.1; color: var(--tinta); font-variant-numeric: tabular-nums; }
  .numero span { font-size: 12px; color: var(--cinza); }
  .numero.grave b { color: var(--grave); } .numero.media b { color: var(--media); } .numero.leve b { color: var(--leve); }
  .chips { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 12px; }
  .resumos { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 18px; }
  .resumo h3 { margin: 0 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: .06em; color: var(--cinza); }
  .barra { display: grid; grid-template-columns: 1fr 40px; gap: 2px 8px; align-items: center; margin-bottom: 7px; font-size: 12.5px; }
  .barra .rot { grid-column: 1 / -1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .barra .rot a { text-decoration: none; } .barra .rot a:hover { text-decoration: underline; }
  .barra .trilho { height: 8px; border-radius: 4px; background: #f1f5f9; overflow: hidden; }
  .barra .trilho i { display: block; height: 100%; background: var(--tinta); border-radius: 4px; }
  .barra .val { text-align: right; font-variant-numeric: tabular-nums; color: var(--tinta); font-weight: 600; }
  .legenda-capa { margin-top: auto; padding-top: 12px; font-size: 12px; color: var(--cinza); display: flex; gap: 16px; flex-wrap: wrap; }
  /* Listas */
  table.lista { width: 100%; border-collapse: collapse; font-size: 12px; table-layout: fixed; }
  table.lista th { text-align: left; font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; color: var(--cinza); font-weight: 600; padding: 5px 7px; border-bottom: 1px solid var(--linha-forte); }
  table.lista td { padding: 5px 7px; border-bottom: 1px solid var(--linha); vertical-align: top; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  table.lista tr:nth-child(even) td { background: #fbfcfe; }
  table.lista td.n { font-variant-numeric: tabular-nums; color: var(--tinta); font-weight: 700; }
  table.lista a { text-decoration: none; } table.lista a:hover { text-decoration: underline; }
  table.lista .pg { text-align: right; color: var(--cinza); font-variant-numeric: tabular-nums; }
  table.lista tr.secao td { background: #f1f5f9; font-weight: 700; color: var(--tinta); }
  table.lista td.coment { white-space: normal; font-size: 11px; color: #334155; max-height: 2.6em; }
  table.indice th:nth-child(1) { width: 9%; }
  table.indice th:nth-child(2) { width: 13%; } table.indice th:nth-child(3) { width: 11%; } table.indice th:nth-child(4) { width: 14%; }
  table.indice th:nth-child(5), table.indice th:nth-child(6) { width: 19%; } table.indice th:nth-child(7) { width: 10%; } table.indice th:nth-child(8) { width: 5%; }
  .el small { color: var(--cinza); }
  .nota { margin: 6px 0 0; font-size: 11.5px; color: var(--cinza); }
  /* Ficha */
  .ficha-topo { flex: none; display: flex; align-items: center; gap: 8px 10px; flex-wrap: wrap; margin-bottom: 12px; }
  .ficha-topo h2 { margin: 0; font-size: 21px; color: var(--tinta); max-width: 100%; }
  .pav { color: #334155; font-size: 12.5px; }
  .pav.dir { margin-left: auto; }
  .ficha-grade, .agrupada-grade { flex: 1; min-height: 0; display: grid; gap: 18px; }
  .ficha-grade { grid-template-columns: minmax(0, 1fr) 88mm; }
  .agrupada-grade { grid-template-columns: 118mm minmax(0, 1fr); }
  .col { min-height: 0; min-width: 0; display: flex; flex-direction: column; gap: 9px; overflow: hidden; }
  .foto { position: relative; flex: 1 1 auto; min-height: 50mm; border-radius: 8px; overflow: hidden; border: 1px solid var(--linha); background: #e2e8f0; }
  .agrupada-grade .foto { flex: 0 1 92mm; }
  .foto img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block; }
  .foto .sem-foto { position: absolute; inset: 0; display: grid; place-items: center; margin: 0; color: var(--cinza); }
  .foto .selo { position: absolute; left: 10px; bottom: 10px; max-width: calc(100% - 20px); background: rgba(15,23,42,.78); color: #fff; font-size: 11.5px; padding: 4px 8px; border-radius: 6px; display: flex; gap: 10px; }
  .foto .selo > span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lado { flex: none; border: 1px solid var(--linha); border-left: 4px solid var(--a); border-radius: 8px; padding: 7px 10px; }
  .lado.b { border-left-color: var(--b); }
  .lado .disc { font-size: 10.5px; text-transform: uppercase; letter-spacing: .04em; color: var(--cinza); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lado .nome { font-size: 13.5px; font-weight: 650; color: var(--tinta); margin: 1px 0; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .lado .tipo { font-size: 12px; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .lado .id { margin-top: 4px; display: flex; align-items: center; gap: 8px; font-size: 12px; }
  .lado .id b { font-size: 13px; color: var(--tinta); background: #f1f5f9; border-radius: 4px; padding: 1px 6px; }
  .lado .guid { margin-top: 2px; font-size: 10px; color: var(--cinza); word-break: break-all; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .planta { position: relative; flex: 1 1 auto; min-height: 40mm; border: 1px solid var(--linha); border-radius: 8px; overflow: hidden; background: #eef2f7; }
  .planta > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block; }
  .planta .rotulo { position: absolute; top: 6px; left: 6px; right: 6px; background: rgba(255,255,255,.92); border-radius: 5px; padding: 2px 7px; font-size: 10.5px; color: var(--tinta); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .planta .zoom { position: absolute; right: 6px; bottom: 6px; width: 30mm; height: 30mm; border-radius: 6px; border: 2px solid var(--tinta); overflow: hidden; background: #fff; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
  .planta .zoom img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .planta .zoom span { position: absolute; left: 3px; top: 2px; font-size: 9px; font-weight: 700; color: var(--tinta); background: rgba(255,255,255,.85); padding: 0 3px; border-radius: 3px; }
  .abrir { flex: none; display: flex; gap: 10px; align-items: center; border: 1px dashed var(--linha-forte); border-radius: 8px; padding: 6px 9px; }
  .abrir svg { width: 21mm; height: 21mm; flex: none; }
  .abrir div { min-width: 0; }
  .abrir b { display: block; color: var(--tinta); font-size: 13px; }
  .abrir a { display: block; color: var(--b); font-size: 10.5px; word-break: break-all; max-height: 2.9em; overflow: hidden; }
  .abrir small { display: block; font-size: 10.5px; color: var(--cinza); }
  .reuniao { flex: none; display: grid; grid-template-columns: 2.2fr 1fr .8fr .8fr; border: 1px solid var(--linha-forte); border-radius: 8px; overflow: hidden; }
  .reuniao div { padding: 5px 9px 24px; border-right: 1px solid var(--linha); font-size: 10.5px; color: var(--cinza); text-transform: uppercase; letter-spacing: .05em; }
  .reuniao div:last-child { border-right: 0; }
  .comentario { flex: none; max-height: 34mm; overflow: hidden; background: #f8fafc; border-left: 3px solid var(--cinza-claro); padding: 6px 10px; font-size: 12px; border-radius: 0 6px 6px 0; white-space: pre-wrap; }
  @page { size: A4 landscape; margin: 0; }
  @media print {
    body { background: #fff; }
    .so-tela { display: none; }
    .folha { box-shadow: none; margin: 0; break-after: page; page-break-after: always; }
    .folha:last-child { break-after: auto; page-break-after: auto; }
  }
`;
