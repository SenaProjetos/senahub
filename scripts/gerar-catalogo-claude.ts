/**
 * Gera `docs/claude/catalogo.md`: o resumo do sistema para o conhecimento de um Projeto do claude.ai
 * (o código inteiro não cabe lá). Só LÊ o repositório e grava esse arquivo — não toca no banco.
 *
 *   npm run catalogo:claude
 *
 * Rode de novo depois de cada release e sincronize o Projeto. Regras de extração em
 * `src/lib/catalogo-claude.ts` (puras, testadas).
 */
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { NAV_GROUPS } from "@/lib/nav-config";
import { PERMISSOES_CATALOGO } from "@/lib/permissions-catalog";
import {
  acoesDoArquivo,
  gatesDoArquivo,
  jobsDoArquivo,
  lerRota,
  lerSchemaPrisma,
  montarCatalogo,
  rotaDoArquivo,
  tituloDaPagina,
  type ArquivoDeAcoes,
  type ItemMenu,
  type Rota,
  type Tela,
} from "@/lib/catalogo-claude";

const RAIZ = process.cwd();
const SAIDA = path.join(RAIZ, "docs", "claude", "catalogo.md");

const rel = (p: string) => path.relative(RAIZ, p).replace(/\\/g, "/");
const ler = (p: string) => readFileSync(p, "utf8");

function arquivos(dir: string, filtro: (nome: string) => boolean): string[] {
  return (readdirSync(dir, { recursive: true, withFileTypes: true }) as import("node:fs").Dirent[])
    .filter((e) => e.isFile() && filtro(e.name))
    .map((e) => path.join(e.parentPath, e.name));
}

function git(cmd: string): string | null {
  try {
    return execSync(`git ${cmd}`, { cwd: RAIZ, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

// Menu
const menu: ItemMenu[] = NAV_GROUPS.flatMap((g) =>
  g.items.map((i) => ({
    grupo: g.title ?? "Topo",
    titulo: i.title,
    href: i.href,
    permissao: i.permissao,
    tipo: i.tipo,
    foraDoMenu: i.foraDoMenu,
  })),
);

// Telas: gates da página + os dos layouts que a envolvem (pasta ancestral).
const APP = path.join(RAIZ, "src", "app");
const layouts = arquivos(APP, (n) => n === "layout.tsx").map((p) => ({
  dir: path.dirname(p),
  gates: gatesDoArquivo(ler(p)),
}));
const telas: Tela[] = arquivos(APP, (n) => n === "page.tsx").map((p) => {
  const dir = path.dirname(p);
  const texto = ler(p);
  const dosLayouts = layouts
    .filter((l) => dir === l.dir || dir.startsWith(l.dir + path.sep))
    .sort((a, b) => a.dir.length - b.dir.length)
    .flatMap((l) => l.gates);
  return { rota: rotaDoArquivo(rel(p)), titulo: tituloDaPagina(texto), gates: [...new Set([...dosLayouts, ...gatesDoArquivo(texto)])] };
});

// Rotas de API
const rotas: Rota[] = arquivos(path.join(APP, "api"), (n) => n === "route.ts").map((p) => ({
  rota: rotaDoArquivo(rel(p)),
  ...lerRota(ler(p)),
}));

// Ações: todo arquivo de src/modules com defineAction ou "use server" (testes fora).
const MODULOS = path.join(RAIZ, "src", "modules");
const acoes: ArquivoDeAcoes[] = arquivos(MODULOS, (n) => /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n))
  .map((p) => ({ arquivo: path.relative(MODULOS, p).replace(/\\/g, "/"), texto: ler(p) }))
  .filter((a) => a.texto.includes("defineAction(") || /^\s*["']use server["']/.test(a.texto))
  .map((a) => ({ arquivo: a.arquivo, acoes: acoesDoArquivo(a.texto) }))
  .filter((a) => a.acoes.length > 0);

const jobs = jobsDoArquivo(ler(path.join(RAIZ, "src", "lib", "jobs.ts")));
const { modelos, enums } = lerSchemaPrisma(ler(path.join(RAIZ, "prisma", "schema.prisma")));

const geradoEm = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
}).format(new Date());

const md = montarCatalogo({
  geradoEm,
  commit: git("rev-parse --short HEAD"),
  branch: git("rev-parse --abbrev-ref HEAD"),
  menu,
  telas,
  acoes,
  rotas,
  jobs,
  permissoes: PERMISSOES_CATALOGO,
  modelos,
  enums,
});

mkdirSync(path.dirname(SAIDA), { recursive: true });
writeFileSync(SAIDA, md, "utf8");

const total = acoes.reduce((s, a) => s + a.acoes.length, 0);
// Config que o extrator não conseguiu ler (permissão vinda de variável, config montada fora do arquivo).
const semGate = acoes.flatMap((a) =>
  a.acoes.filter((x) => x.gates.some((g) => g.includes("?"))).map((x) => `${a.arquivo}#${x.nome}`),
);
console.log(`[catalogo] ${rel(SAIDA)} — ${(Buffer.byteLength(md) / 1024).toFixed(0)} KB`);
console.log(
  `[catalogo] menu ${menu.length} · telas ${telas.length} · ações ${total} · rotas ${rotas.length} · jobs ${jobs.length} · ` +
    `models ${modelos.length} · enums ${enums.length}`,
);
if (semGate.length) console.log(`[catalogo] ${semGate.length} ação(ões) sem recurso:permissao lido:`, semGate.slice(0, 20).join(", "));
