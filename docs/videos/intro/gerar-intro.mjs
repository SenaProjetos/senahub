#!/usr/bin/env node
/**
 * Vinheta de abertura dos vídeos do SenaHub (YouTube).
 *
 * Monta `intro.html` a partir das MESMAS fontes da marca usadas no sistema:
 *   - quadros da animação Sena → SenaHub do LogoLoader (src/components/ui/logo-loader.tsx);
 *   - logos completas em public/MARCA (logo_sena_completa_light.svg e logo_completa_light.svg);
 *   - mosaico de fundo (background_L2.svg / background_M2.svg).
 * Com --video, abre a página no Chrome (puppeteer-core), desenha quadro a quadro e entrega ao ffmpeg.
 *
 * Uso (na raiz do repositório):
 *   node docs/videos/intro/gerar-intro.mjs                         # só gera intro.html (abrir no navegador)
 *   node docs/videos/intro/gerar-intro.mjs --video                 # MP4 1920×1080, tema claro
 *   node docs/videos/intro/gerar-intro.mjs --video --tema escuro --titulo "Planejamento" --subtitulo "Episódio 3"
 *
 *   node docs/videos/intro/gerar-intro.mjs --video --encerramento  # encerramento: SenaHub → Sena, sem título
 *
 * Opções: --tema claro|escuro · --titulo "…" · --subtitulo "…" · --fps 60 · --saida caminho.mp4 · --encerramento
 *         --sem-saida (não esmaece no fim; útil se a edição fizer a transição)
 * Ambiente: CHROME_PATH (padrão: Chrome em Program Files) · FFMPEG_PATH (padrão: ffmpeg no PATH)
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, "../../..");
const MARCA = join(RAIZ, "public/MARCA");

// ---------- argumentos ----------
function lerArgs(argv) {
  const a = { tema: "claro", titulo: "", subtitulo: "", fps: 60, video: false, saida: "", semSaida: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const v = () => argv[++i] ?? "";
    if (k === "--video") a.video = true;
    else if (k === "--tema") a.tema = v();
    else if (k === "--titulo") a.titulo = v();
    else if (k === "--subtitulo") a.subtitulo = v();
    else if (k === "--fps") a.fps = Number(v());
    else if (k === "--saida") a.saida = v();
    else if (k === "--sem-saida") a.semSaida = true;
    else if (k === "--encerramento") a.encerramento = true;
    else throw new Error(`Opção desconhecida: ${k}`);
  }
  if (a.encerramento && (a.titulo || a.subtitulo)) throw new Error("O encerramento não tem título nem subtítulo");
  if (!["claro", "escuro"].includes(a.tema)) throw new Error("--tema deve ser claro ou escuro");
  if (!(a.fps >= 24 && a.fps <= 120)) throw new Error("--fps entre 24 e 120");
  return a;
}

// ---------- fontes da marca ----------
function quadrosDoLoader() {
  const src = readFileSync(join(RAIZ, "src/components/ui/logo-loader.tsx"), "utf8");
  const re = /const (\w+): Frame = \{\s*keyTimes: \[([^\]]+)\],\s*values: \[([\s\S]*?)\],\s*\};/g;
  const out = {};
  for (const m of src.matchAll(re)) {
    out[m[1]] = {
      keyTimes: m[2].split(",").map(Number),
      values: [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1].trim().split(/[\s,]+/).map(Number)),
    };
  }
  for (const k of ["SLATE_MAIN", "NAVY_MAIN", "SLATE_ACCENT", "NAVY_ACCENT"]) {
    if (!out[k]) throw new Error(`Quadro ${k} não encontrado em logo-loader.tsx`);
  }
  return out;
}

const COR = { "#072959": "navy", "#64818A": "slate", "#4E6982": "steel" };

/** Elementos <path>/<polygon> do SVG do CorelDRAW, com a cor da marca trocada por classe. */
function elementosDoSvg(arquivo) {
  const svg = readFileSync(join(MARCA, arquivo), "utf8");
  const els = [];
  for (const m of svg.matchAll(/<(path|polygon)\b([^>]*?)\/>/g)) {
    const attrs = m[2];
    const fill = /fill="([^"]+)"/.exec(attrs)?.[1]?.toUpperCase();
    const cor = COR[fill];
    if (!cor) throw new Error(`${arquivo}: cor fora da marca ${fill}`);
    const geo = m[1] === "path" ? /\sd="([^"]+)"/.exec(attrs)[1] : /points="([^"]+)"/.exec(attrs)[1];
    const primeiroX = Number(/-?[\d.]+/.exec(geo.replace(/^M/, ""))[0]);
    els.push({ tag: m[1], geo, cor, primeiroX });
  }
  return els;
}

function pontos(s) {
  return s.trim().split(/[\s,]+/).map(Number);
}

function marcas() {
  // Sena: o símbolo são os dois polígonos à esquerda (x < 3000); o resto é "sena" + "PROJETOS DE ENGENHARIA".
  const sena = elementosDoSvg("logo_sena_completa_light.svg");
  const senaSimbolo = sena.filter((e) => e.tag === "polygon" && e.primeiroX < 3000);
  const senaTexto = sena.filter((e) => !senaSimbolo.includes(e));
  if (senaSimbolo.length !== 2) throw new Error("Símbolo da Sena: esperava 2 polígonos");
  // SenaHub horizontal: polígonos = símbolo, paths = "sena" (navy) + "hub" (steel).
  const hub = elementosDoSvg("logo_completa_light.svg");
  const hubSimbolo = hub.filter((e) => e.tag === "polygon");
  const hubTexto = hub.filter((e) => e.tag === "path");
  if (hubSimbolo.length !== 4) throw new Error("Símbolo do SenaHub: esperava 4 polígonos");
  const sem = (lista) => lista.map(({ tag, geo, cor }) => ({ tag, geo, cor }));
  return {
    sena: {
      simbolo: senaSimbolo.map((e) => pontos(e.geo)),
      nome: sem(senaTexto.filter((e) => e.cor === "navy")),
      complemento: sem(senaTexto.filter((e) => e.cor !== "navy")),
    },
    hub: {
      simbolo: hubSimbolo.map((e) => pontos(e.geo)),
      nome: sem(hubTexto.filter((e) => e.cor === "navy")),
      complemento: sem(hubTexto.filter((e) => e.cor !== "navy")),
    },
  };
}

function base64(caminho) {
  return readFileSync(caminho).toString("base64");
}

// ---------- página ----------
function montarHtml() {
  const dados = {
    quadros: quadrosDoLoader(),
    marcas: marcas(),
    fundo: {
      claro: "data:image/svg+xml;base64," + base64(join(MARCA, "background_L2.svg")),
      escuro: "data:image/svg+xml;base64," + base64(join(MARCA, "background_M2.svg")),
    },
  };
  const fonte = base64(join(AQUI, "schibsted-grotesk.woff2"));
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SenaHub — vinheta de abertura</title>
<style>
@font-face { font-family: "Schibsted Grotesk"; src: url(data:font/woff2;base64,${fonte}) format("woff2"); font-weight: 400 900; }
:root { --bg:#eff1f3; --navy:#072959; --slate:#64818A; --steel:#4E6982; --mosaico-op:.55; }
.escuro { --bg:#0d1428; --navy:#eef1f5; --slate:#6e8c96; --steel:#9db0c4; --mosaico-op:.6; }
html, body { margin:0; height:100%; background:#000; overflow:hidden; }
#palco { position:absolute; left:50%; top:50%; width:1920px; height:1080px; transform-origin:0 0;
  background:var(--bg); overflow:hidden; font-family:"Schibsted Grotesk", system-ui, sans-serif; cursor:pointer; }
#mosaico { position:absolute; inset:-240px; background-repeat:repeat; opacity:var(--mosaico-op); will-change:transform; }
#vinheta { position:absolute; inset:0; pointer-events:none; }
svg#cena { position:absolute; inset:0; width:1920px; height:1080px; }
.navy { fill:var(--navy); } .slate { fill:var(--slate); } .steel { fill:var(--steel); }
#titulo, #subtitulo { position:absolute; left:0; right:0; text-align:center; margin:0; white-space:nowrap; }
#titulo { font-weight:650; font-size:64px; letter-spacing:-.01em; color:var(--navy); }
#subtitulo { font-weight:450; font-size:30px; letter-spacing:.22em; text-transform:uppercase; color:var(--slate); }
#dica { position:fixed; bottom:10px; left:0; right:0; text-align:center; color:#888; font:13px system-ui; }
.captura #dica { display:none; }
</style>
</head>
<body>
<div id="palco">
  <div id="mosaico"></div>
  <div id="vinheta"></div>
  <svg id="cena" viewBox="0 0 1920 1080" aria-hidden="true">
    <defs>
      <clipPath id="clip-sena-nome" clipPathUnits="userSpaceOnUse"><rect /></clipPath>
      <clipPath id="clip-sena-comp" clipPathUnits="userSpaceOnUse"><rect /></clipPath>
      <clipPath id="clip-hub-nome" clipPathUnits="userSpaceOnUse"><rect /></clipPath>
      <clipPath id="clip-hub-comp" clipPathUnits="userSpaceOnUse"><rect /></clipPath>
    </defs>
    <g id="conteudo">
      <g id="marca"><!-- coordenadas do LogoLoader -->
        <g clip-path="url(#clip-sena-nome)"><g id="sena-nome"></g></g>
        <g clip-path="url(#clip-sena-comp)"><g id="sena-comp"></g></g>
        <g clip-path="url(#clip-hub-nome)"><g id="hub-nome"></g></g>
        <g clip-path="url(#clip-hub-comp)"><g id="hub-comp"></g></g>
        <polygon id="p0" class="slate" /><polygon id="p1" class="navy" />
        <polygon id="p2" class="slate" /><polygon id="p3" class="navy" />
      </g>
      <rect id="linha" class="slate" height="3" />
    </g>
  </svg>
  <p id="titulo"></p>
  <p id="subtitulo"></p>
</div>
<div id="dica">Clique ou aperte espaço para repetir · ?tema=escuro&amp;titulo=…&amp;subtitulo=… · ?modo=fim (encerramento)</div>
<script>
const DADOS = ${JSON.stringify(dados)};
const NS = "http://www.w3.org/2000/svg";
const q = new URLSearchParams(location.search);
const OPC = {
  tema: q.get("tema") === "escuro" ? "escuro" : "claro",
  titulo: q.get("titulo") || "",
  subtitulo: q.get("subtitulo") || "",
  captura: q.get("captura") === "1",
  semSaida: q.get("semSaida") === "1",
};
document.body.classList.toggle("captura", OPC.captura);
const palco = document.getElementById("palco");
palco.classList.toggle("escuro", OPC.tema === "escuro");
document.getElementById("mosaico").style.backgroundImage = "url(" + DADOS.fundo[OPC.tema] + ")";
document.getElementById("vinheta").style.background = OPC.tema === "escuro"
  ? "radial-gradient(ellipse at center, rgba(13,20,40,0) 45%, rgba(4,8,18,.75) 100%)"
  : "radial-gradient(ellipse at center, rgba(239,241,243,.92) 30%, rgba(239,241,243,0) 75%)";
const $ = (id) => document.getElementById(id);
$("titulo").textContent = OPC.titulo;
$("subtitulo").textContent = OPC.subtitulo;
// modo=fim: encerramento, o caminho de volta (SenaHub → Sena), sem título.
const FIM = q.get("modo") === "fim";
const temTexto = !FIM && !!(OPC.titulo || OPC.subtitulo);

// ---------- linha do tempo (segundos) ----------
const T = FIM
  ? {
      entra: [0, 0.9],            // fundo + símbolo do SenaHub
      hubNome: [0.35, 1.15],      // "sena" abre
      hubComp: [0.6, 1.4],        // "hub" abre
      recolhe: [2.3, 2.95],       // textos do SenaHub recolhem para dentro do símbolo
      centra: [2.55, 3.25],       // símbolo vai ao centro e cresce
      morfo: [3.2, 4.55],         // SenaHub → Sena (quadros do LogoLoader de trás para frente)
      abre: [4.45, 5.15],         // símbolo volta ao tamanho do logo completo
      senaNome: [4.75, 5.65],
      senaComp: [5.05, 5.95],
      linha: [99, 100], titulo: [99, 100], subtitulo: [99, 100],
      sai: [7.5, 8.2],
    }
  : {
      entra: [0, 0.9],            // fundo + símbolo da Sena
      senaNome: [0.35, 1.25],     // "sena" abre
      senaComp: [0.65, 1.55],     // "PROJETOS DE ENGENHARIA" abre
      recolhe: [2.3, 2.95],       // textos da Sena recolhem para dentro do símbolo
      centra: [2.55, 3.25],       // símbolo vai ao centro e cresce
      morfo: [3.2, 4.55],         // Sena → SenaHub (quadros do LogoLoader)
      abre: [4.45, 5.15],         // símbolo volta ao tamanho do logo completo
      hubNome: [4.75, 5.55],
      hubComp: [5.0, 5.8],
      linha: [5.45, 6.15],
      titulo: [5.7, 6.4],
      subtitulo: [5.9, 6.6],
      sai: [7.9, 8.6],
    };
const DURACAO = T.sai[1] + (OPC.semSaida ? -0.4 : 0.2);

const clamp = (x) => Math.max(0, Math.min(1, x));
const fase = (t, [a, b]) => clamp((t - a) / (b - a));
const eOut = (x) => 1 - Math.pow(1 - x, 3);
const eInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, x) => a + (b - a) * x;

// ---------- geometria ----------
function bbox(listas) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of listas) for (let i = 0; i < l.length; i += 2) {
    x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]);
  }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
/** Transformação que leva a caixa "de" sobre a caixa "para" (mesma escala, pela largura). */
function encaixe(de, para) {
  const k = para.w / de.w;
  return { k, tx: para.x0 - de.x0 * k, ty: para.y0 + (para.h - de.h * k) / 2 - de.y0 * k };
}
const Q = DADOS.quadros;
const ultimo = (f) => f.values[f.values.length - 1];
const caixaInicio = bbox([Q.SLATE_MAIN.values[0], Q.NAVY_MAIN.values[0]]);
const caixaFim = bbox([ultimo(Q.SLATE_MAIN), ultimo(Q.NAVY_MAIN), ultimo(Q.SLATE_ACCENT), ultimo(Q.NAVY_ACCENT)]);
const mSena = encaixe(bbox(DADOS.marcas.sena.simbolo), caixaInicio);
const mHub = encaixe(bbox(DADOS.marcas.hub.simbolo), caixaFim);

function preencher(g, els, m) {
  g.setAttribute("transform", "translate(" + m.tx + " " + m.ty + ") scale(" + m.k + ")");
  for (const e of els) {
    const n = document.createElementNS(NS, e.tag);
    n.setAttribute(e.tag === "path" ? "d" : "points", e.geo);
    n.setAttribute("class", e.cor);
    g.appendChild(n);
  }
}
preencher($("sena-nome"), DADOS.marcas.sena.nome, mSena);
preencher($("sena-comp"), DADOS.marcas.sena.complemento, mSena);
preencher($("hub-nome"), DADOS.marcas.hub.nome, mHub);
preencher($("hub-comp"), DADOS.marcas.hub.complemento, mHub);

/** Caixa de um grupo já nas coordenadas do LogoLoader. */
function caixaNoLoader(g, m) {
  const b = g.getBBox();
  return { x0: m.tx + b.x * m.k, y0: m.ty + b.y * m.k, w: b.width * m.k, h: b.height * m.k,
    get x1() { return this.x0 + this.w; }, get y1() { return this.y0 + this.h; } };
}
const cx = {
  senaNome: caixaNoLoader($("sena-nome"), mSena),
  senaComp: caixaNoLoader($("sena-comp"), mSena),
  hubNome: caixaNoLoader($("hub-nome"), mHub),
  hubComp: caixaNoLoader($("hub-comp"), mHub),
};
const uniao = (...c) => {
  const x0 = Math.min(...c.map((b) => b.x0)), y0 = Math.min(...c.map((b) => b.y0));
  const x1 = Math.max(...c.map((b) => b.x1)), y1 = Math.max(...c.map((b) => b.y1));
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
};
const compSena = uniao(caixaInicio, cx.senaNome, cx.senaComp);
const compHub = uniao(caixaFim, cx.hubNome, cx.hubComp);

// Escala do palco: altura do símbolo em px em cada momento.
const ALTURA_REF = caixaFim.h;
const CENTRO_Y = temTexto ? 455 : 540;
function estado(comp, alturaPx, centroY) {
  const k = alturaPx / ALTURA_REF;
  return { k, tx: 960 - k * (comp.x0 + comp.w / 2), ty: centroY - k * (comp.y0 + comp.h / 2) };
}
const E_SENA = estado(compSena, 300, 540);
const E_SOLO = estado(caixaFim, 470, 540);
const E_HUB = estado(compHub, temTexto ? 330 : 360, CENTRO_Y);
const misturar = (a, b, x) => ({ k: lerp(a.k, b.k, x), tx: lerp(a.tx, b.tx, x), ty: lerp(a.ty, b.ty, x) });

// Quadros do LogoLoader: o trecho da transformação vai de 0,15 a 0,6834 do ciclo de 2 s.
function pontosEm(frame, u) {
  const kt = frame.keyTimes;
  let i = 0;
  while (i < kt.length - 2 && u > kt[i + 1]) i++;
  const x = clamp((u - kt[i]) / (kt[i + 1] - kt[i] || 1));
  const a = frame.values[i], b = frame.values[i + 1];
  let s = "";
  for (let j = 0; j < a.length; j += 2) s += lerp(a[j], b[j], x).toFixed(2) + "," + lerp(a[j + 1], b[j + 1], x).toFixed(2) + " ";
  return s;
}
const POLIS = [["p0", Q.SLATE_MAIN], ["p1", Q.NAVY_MAIN], ["p2", Q.SLATE_ACCENT], ["p3", Q.NAVY_ACCENT]];

function recorte(id, caixa, aberto, folga) {
  const r = document.querySelector("#" + id + " rect");
  const f = folga * caixa.h;
  r.setAttribute("x", caixa.x0 - f);
  r.setAttribute("y", caixa.y0 - f);
  r.setAttribute("height", caixa.h + 2 * f);
  r.setAttribute("width", Math.max(0, (caixa.w + 2 * f) * aberto));
}

// ---------- quadro ----------
function desenhar(t) {
  // fundo
  const entra = eOut(fase(t, T.entra));
  $("mosaico").style.transform = "translate(" + (-t * 9).toFixed(2) + "px," + (-t * 5).toFixed(2) + "px)";
  $("mosaico").style.opacity = "calc(var(--mosaico-op) * " + clamp(t / 0.6) + ")";

  // posição/escala da marca: logo de partida → símbolo sozinho no centro → logo de chegada
  const [DE, PARA] = FIM ? [E_HUB, E_SENA] : [E_SENA, E_HUB];
  const e = t < T.abre[0]
    ? misturar(DE, E_SOLO, eInOut(fase(t, T.centra)))
    : misturar(E_SOLO, PARA, eInOut(fase(t, T.abre)));
  const pulso = lerp(0.9, 1, entra); // leve crescimento na entrada
  const k = e.k * pulso;
  const ccx = 960, ccy = 540;
  const tx = ccx + (e.tx - ccx) * pulso, ty = ccy + (e.ty - ccy) * pulso;
  $("marca").setAttribute("transform", "translate(" + tx + " " + ty + ") scale(" + k + ")");

  // símbolo
  const m = fase(t, T.morfo);
  const u = FIM ? lerp(0.6834, 0.15, m) : lerp(0.15, 0.6834, m);
  for (const [id, f] of POLIS) $(id).setAttribute("points", pontosEm(f, u));
  for (const id of ["p0", "p1", "p2", "p3"]) $(id).style.opacity = entra;

  // textos: abrem da esquerda para a direita; os do logo de partida recolhem de volta ao símbolo
  // (a opacidade acompanha o recorte para a palavra pela metade não "ler" outra coisa)
  const recolhe = 1 - eInOut(fase(t, T.recolhe));
  const [rSena, rHub] = FIM ? [1, recolhe] : [recolhe, 1];
  const texto = (id, caixa, abre, folga) => {
    recorte("clip-" + id, caixa, abre, folga);
    $(id).style.opacity = clamp(abre * 1.6);
  };
  texto("sena-nome", cx.senaNome, eOut(fase(t, T.senaNome)) * rSena, 0.15);
  texto("sena-comp", cx.senaComp, eOut(fase(t, T.senaComp)) * rSena, 0.3);
  texto("hub-nome", cx.hubNome, eOut(fase(t, T.hubNome)) * rHub, 0.15);
  texto("hub-comp", cx.hubComp, eOut(fase(t, T.hubComp)) * rHub, 0.15);

  // título
  const yBase = E_HUB.ty + E_HUB.k * compHub.y1;
  const linha = eInOut(fase(t, T.linha));
  const larguraLinha = temTexto ? 140 * linha : 0;
  const l = $("linha");
  l.setAttribute("x", 960 - larguraLinha / 2);
  l.setAttribute("y", yBase + 62);
  l.setAttribute("width", larguraLinha);
  const ft = eOut(fase(t, T.titulo)), fs = eOut(fase(t, T.subtitulo));
  $("titulo").style.top = yBase + 92 + (1 - ft) * 24 + "px";
  $("titulo").style.opacity = ft;
  $("subtitulo").style.top = yBase + 92 + (OPC.titulo ? 84 : 0) + (1 - fs) * 24 + "px";
  $("subtitulo").style.opacity = fs;

  // saída
  const sai = OPC.semSaida ? 0 : eInOut(fase(t, T.sai));
  $("conteudo").style.opacity = 1 - sai;
  $("titulo").style.opacity = ft * (1 - sai);
  $("subtitulo").style.opacity = fs * (1 - sai);
}

// ---------- palco responsivo e reprodução ----------
function ajustar() {
  if (OPC.captura) { palco.style.transform = "translate(-50%,-50%)"; return; }
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  palco.style.transform = "scale(" + s + ") translate(-50%,-50%)";
}
addEventListener("resize", ajustar);
ajustar();

let inicio = null, rodando = false;
function tocar() {
  inicio = performance.now();
  if (rodando) return;
  rodando = true;
  requestAnimationFrame(function passo(agora) {
    const t = (agora - inicio) / 1000;
    desenhar(Math.min(t, DURACAO));
    if (t < DURACAO) requestAnimationFrame(passo); else rodando = false;
  });
}
window.__duracao = DURACAO;
window.__desenhar = desenhar;
window.__pronto = document.fonts.ready.then(() => true);
desenhar(0);
if (!OPC.captura) {
  document.fonts.ready.then(() => setTimeout(tocar, 400));
  palco.addEventListener("click", tocar);
  addEventListener("keydown", (ev) => { if (ev.code === "Space") { ev.preventDefault(); tocar(); } });
}
</script>
</body>
</html>
`;
}

// ---------- vídeo ----------
async function gravarVideo(htmlPath, a) {
  const { default: puppeteer } = await import("puppeteer-core");
  const chrome = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
  const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
  const nome = [a.encerramento ? "encerramento" : "intro", a.tema, a.titulo && slug(a.titulo)].filter(Boolean).join("-") + ".mp4";
  const saida = resolve(a.saida || join(AQUI, "saida", nome));
  mkdirSync(dirname(saida), { recursive: true });

  const url = new URL(pathToFileURL(htmlPath));
  url.searchParams.set("captura", "1");
  url.searchParams.set("tema", a.tema);
  if (a.titulo) url.searchParams.set("titulo", a.titulo);
  if (a.subtitulo) url.searchParams.set("subtitulo", a.subtitulo);
  if (a.semSaida) url.searchParams.set("semSaida", "1");
  if (a.encerramento) url.searchParams.set("modo", "fim");

  const navegador = await puppeteer.launch({ executablePath: chrome, headless: true });
  try {
    const pagina = await navegador.newPage();
    await pagina.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    await pagina.goto(url.href, { waitUntil: "load" });
    await pagina.evaluate(() => window.__pronto);
    const duracao = await pagina.evaluate(() => window.__duracao);
    const total = Math.round(duracao * a.fps);

    const ff = spawn(ffmpeg, [
      "-y", "-loglevel", "error",
      "-f", "image2pipe", "-framerate", String(a.fps), "-i", "-",
      "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", saida,
    ], { stdio: ["pipe", "inherit", "inherit"] });
    const fim = new Promise((ok, erro) => {
      ff.on("error", erro);
      ff.on("close", (c) => (c === 0 ? ok() : erro(new Error(`ffmpeg saiu com código ${c}`))));
    });

    for (let i = 0; i < total; i++) {
      await pagina.evaluate((t) => window.__desenhar(t), i / a.fps);
      const png = await pagina.screenshot({ type: "png" });
      if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % a.fps === 0) process.stdout.write(`\r  quadro ${i + 1}/${total}`);
    }
    ff.stdin.end();
    await fim;
    process.stdout.write(`\r  ${total} quadros (${duracao.toFixed(1)}s a ${a.fps} fps)\n`);
    console.log("Vídeo:", saida);
  } finally {
    await navegador.close();
  }
}

function slug(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const args = lerArgs(process.argv.slice(2));
const htmlPath = join(AQUI, "intro.html");
writeFileSync(htmlPath, montarHtml());
console.log("Página:", htmlPath);
if (args.video) await gravarVideo(htmlPath, args);
