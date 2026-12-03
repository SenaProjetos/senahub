/**
 * Catálogo do SenaHub para conversas com o Claude (claude.ai), sem o código-fonte.
 *
 * O código inteiro não cabe no conhecimento de um Projeto do claude.ai; este catálogo resume o que
 * EXISTE (menu, telas, ações, rotas, rotinas, permissões e modelos de dados) lendo o próprio código,
 * para que a resposta "o sistema faz X?" saia do que está no repositório e não de memória.
 *
 * Funções puras sobre o TEXTO dos arquivos (o I/O é do `scripts/gerar-catalogo-claude.ts`). Usa o
 * parser do TypeScript em vez de regex onde o formato varia (config da `defineAction` com spread de
 * uma `base`, gates citados em comentário, que não podem contar).
 */
import ts from "typescript";

// ── Utilidades ───────────────────────────────────────────────────────────────

/** Rota do Next a partir do caminho do arquivo (`src/app/(dashboard)/x/[id]/page.tsx` → `/x/[id]`). */
export function rotaDoArquivo(caminho: string): string {
  const partes = caminho.replace(/\\/g, "/").split("/");
  const i = partes.indexOf("app");
  const segmentos = partes
    .slice(i + 1, -1)
    .filter((s) => !(s.startsWith("(") && s.endsWith(")")) && !s.startsWith("@"));
  return "/" + segmentos.join("/");
}

/** Texto limpo do bloco de comentário logo acima de um nó (JSDoc, bloco ou linhas `//`). */
function comentarioAntes(sf: ts.SourceFile, node: ts.Node): string | null {
  const todas = ts.getLeadingCommentRanges(sf.text, node.pos) ?? [];
  if (todas.length === 0) return null;
  // Só o bloco colado no nó: um comentário separado por linha em branco é divisória de seção
  // ("── Tags e anexos ──"), não descrição desta declaração.
  let inicio = todas.length - 1;
  while (inicio > 0 && !/\n[ \t]*\r?\n/.test(sf.text.slice(todas[inicio - 1].end, todas[inicio].pos))) inicio--;
  const faixas = todas.slice(inicio);
  const linhas: string[] = [];
  for (const f of faixas) {
    const bruto = sf.text.slice(f.pos, f.end);
    if (f.kind === ts.SyntaxKind.SingleLineCommentTrivia) {
      linhas.push(bruto.replace(/^\/\/\s?/, ""));
    } else {
      for (const l of bruto.replace(/^\/\*+/, "").replace(/\*+\/$/, "").split("\n")) {
        linhas.push(l.replace(/^\s*\*\s?/, ""));
      }
    }
  }
  const texto = linhas.join(" ").replace(/─+/g, " ").replace(/\s+/g, " ").trim();
  return texto || null;
}

/** Primeira frase do comentário, cortada em `max` caracteres. */
export function resumoDoComentario(texto: string | null, max = 160): string | null {
  if (!texto) return null;
  // Rótulos de rastreio no começo ("F5.7 —", "M9 —") não dizem nada a quem usa a tela.
  const limpo = texto.replace(/^[A-Z]{1,3}-?\d+(\.\d+)?[a-z]?\s*[—:-]\s*/, "").trim();
  const fim = limpo.search(/[.!?](\s|$)/);
  let frase = fim >= 20 ? limpo.slice(0, fim + 1) : limpo;
  if (frase.length > max) frase = frase.slice(0, max - 1).trimEnd() + "…";
  return frase;
}

function desembrulhar(e: ts.Expression): ts.Expression {
  let x = e;
  while (ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression;
  return x;
}

function textoLiteral(e: ts.Expression | undefined): string | null {
  if (!e) return null;
  const x = desembrulhar(e);
  if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) return x.text;
  return null;
}

function nomeDaPropriedade(p: ts.ObjectLiteralElementLike): string | null {
  if (!p.name) return null;
  if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) return p.name.text;
  return null;
}

function parse(texto: string, nome = "x.tsx"): ts.SourceFile {
  return ts.createSourceFile(nome, texto, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function temDiretiva(sf: ts.SourceFile, diretiva: string): boolean {
  const primeira = sf.statements[0];
  return !!primeira && ts.isExpressionStatement(primeira) && textoLiteral(primeira.expression) === diretiva;
}

function exportado(node: ts.Node): boolean {
  return (ts.getCombinedModifierFlags(node as ts.Declaration) & ts.ModifierFlags.Export) !== 0;
}

// ── Telas (page.tsx / layout.tsx) ───────────────────────────────────────────

const GATES_SIMPLES: Record<string, string> = {
  requireUser: "logado",
  requireInterno: "interno",
  requireGestorRh: "gestor de RH",
  requireSuperUsuario: "superusuário",
};

/** Gates chamados no arquivo (`requirePermission("a","b")` → `a:b`). Comentários não contam. */
export function gatesDoArquivo(texto: string): string[] {
  const sf = parse(texto);
  const gates: string[] = [];
  const visitar = (n: ts.Node) => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
      const nome = n.expression.text;
      if (nome === "requirePermission") {
        const r = textoLiteral(n.arguments[0]);
        const a = textoLiteral(n.arguments[1]);
        if (r && a) gates.push(`${r}:${a}`);
      } else if (nome === "requireRole") {
        gates.push(`papel ${textoLiteral(n.arguments[0]) ?? "?"}`);
      } else if (GATES_SIMPLES[nome]) {
        gates.push(GATES_SIMPLES[nome]);
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return [...new Set(gates)];
}

/** Título da tela pelo `export const metadata = { title }`; `generateMetadata` = título dinâmico. */
export function tituloDaPagina(texto: string): string | null {
  const sf = parse(texto);
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || d.name.text !== "metadata" || !d.initializer) continue;
      const obj = desembrulhar(d.initializer);
      if (!ts.isObjectLiteralExpression(obj)) continue;
      for (const p of obj.properties) {
        if (ts.isPropertyAssignment(p) && nomeDaPropriedade(p) === "title") return textoLiteral(p.initializer);
      }
    }
  }
  return null;
}

// ── Ações (Server Actions) ──────────────────────────────────────────────────

export type AcaoExtraida = {
  nome: string;
  /** `recurso:permissao` e demais gates da config (`interno`, `gestor de RH`, …). */
  gates: string[];
  doc: string | null;
  /** Função exportada de arquivo "use server" que não passa pela `defineAction`. */
  semDefineAction?: boolean;
};

function propsDaConfig(
  obj: ts.ObjectLiteralExpression,
  constantes: Map<string, ts.ObjectLiteralExpression>,
  visitados = new Set<string>(),
): Map<string, ts.Expression> {
  const props = new Map<string, ts.Expression>();
  for (const p of obj.properties) {
    if (ts.isSpreadAssignment(p)) {
      const alvo = desembrulhar(p.expression);
      if (ts.isIdentifier(alvo) && constantes.has(alvo.text) && !visitados.has(alvo.text)) {
        visitados.add(alvo.text);
        for (const [k, v] of propsDaConfig(constantes.get(alvo.text)!, constantes, visitados)) props.set(k, v);
      } else if (ts.isObjectLiteralExpression(alvo)) {
        for (const [k, v] of propsDaConfig(alvo, constantes, visitados)) props.set(k, v);
      }
    } else if (ts.isPropertyAssignment(p)) {
      const nome = nomeDaPropriedade(p);
      if (nome) props.set(nome, p.initializer);
    } else if (ts.isShorthandPropertyAssignment(p)) {
      props.set(p.name.text, p.name);
    }
  }
  return props;
}

function gatesDaConfig(props: Map<string, ts.Expression>): string[] {
  const gates: string[] = [];
  // Mesma regra da `defineAction`: sem `permissao`, a permissão conferida é a `acao`; sem `recurso`,
  // não há permissão fina (só a sessão e os gates de perfil).
  const recurso = textoLiteral(props.get("recurso"));
  const permissao = textoLiteral(props.get("permissao")) ?? textoLiteral(props.get("acao"));
  if (recurso) gates.push(`${recurso}:${permissao ?? "?"}`);
  const verdadeiro = (k: string) => props.get(k)?.kind === ts.SyntaxKind.TrueKeyword;
  if (verdadeiro("interno")) gates.push("interno");
  if (verdadeiro("gereRh")) gates.push("gestor de RH");
  if (verdadeiro("superUsuario")) gates.push("superusuário");
  const contratacoes = props.get("contratacoes");
  if (contratacoes) {
    const arr = desembrulhar(contratacoes);
    if (ts.isArrayLiteralExpression(arr)) {
      const valores = arr.elements.map((e) => textoLiteral(e)).filter(Boolean);
      if (valores.length) gates.push(`contratação ${valores.join("/")}`);
    }
  }
  // A `defineAction` sempre exige sessão: sem nenhum outro gate, basta estar logado.
  return gates.length ? gates : ["logado"];
}

/** Server Actions exportadas de um arquivo, com gates e a primeira frase do comentário. */
export function acoesDoArquivo(texto: string): AcaoExtraida[] {
  const sf = parse(texto, "x.ts");
  const usaServer = temDiretiva(sf, "use server");
  const constantes = new Map<string, ts.ObjectLiteralExpression>();
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.initializer) {
        const ini = desembrulhar(d.initializer);
        if (ts.isObjectLiteralExpression(ini)) constantes.set(d.name.text, ini);
      }
    }
  }

  const acoes: AcaoExtraida[] = [];
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st) && exportado(st)) {
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name) || !d.initializer) continue;
        const ini = desembrulhar(d.initializer);
        if (!ts.isCallExpression(ini) || !ts.isIdentifier(ini.expression) || ini.expression.text !== "defineAction") continue;
        const cfg = ini.arguments[0] && desembrulhar(ini.arguments[0]);
        let gates: string[] = [];
        if (cfg && ts.isObjectLiteralExpression(cfg)) gates = gatesDaConfig(propsDaConfig(cfg, constantes));
        else if (cfg && ts.isIdentifier(cfg) && constantes.has(cfg.text)) {
          gates = gatesDaConfig(propsDaConfig(constantes.get(cfg.text)!, constantes));
        }
        acoes.push({ nome: d.name.text, gates, doc: resumoDoComentario(comentarioAntes(sf, st)) });
      }
    } else if (usaServer && ts.isFunctionDeclaration(st) && st.name && exportado(st)) {
      acoes.push({
        nome: st.name.text,
        gates: [],
        doc: resumoDoComentario(comentarioAntes(sf, st)),
        semDefineAction: true,
      });
    }
  }
  return acoes;
}

// ── Rotas de API (route.ts) ─────────────────────────────────────────────────

const METODOS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]);

/** Métodos HTTP exportados e o comentário do primeiro handler (ou do topo do arquivo). */
export function lerRota(texto: string): { metodos: string[]; doc: string | null } {
  const sf = parse(texto, "x.ts");
  const metodos: string[] = [];
  let doc: string | null = null;
  for (const st of sf.statements) {
    let nome: string | null = null;
    if (ts.isFunctionDeclaration(st) && st.name && exportado(st)) nome = st.name.text;
    else if (ts.isVariableStatement(st) && exportado(st)) {
      const d = st.declarationList.declarations[0];
      if (d && ts.isIdentifier(d.name)) nome = d.name.text;
    }
    if (nome && METODOS.has(nome)) {
      metodos.push(nome);
      doc ??= comentarioAntes(sf, st);
    }
  }
  // Comentário do topo do arquivo (antes do primeiro import), quando o handler não tem o seu.
  if (!doc && sf.statements[0]) doc = comentarioAntes(sf, sf.statements[0]);
  return { metodos, doc: resumoDoComentario(doc) };
}

// ── Rotinas automáticas (lib/jobs.ts) ───────────────────────────────────────

export type JobExtraido = { fila: string; cron: string; nota: string | null };

/** Entradas `{ fila, cron }` e chamadas `boss.schedule(FILA, "cron")` do arquivo de jobs. */
export function jobsDoArquivo(texto: string): JobExtraido[] {
  const jobs: JobExtraido[] = [];
  // Fila declarada como constante no próprio arquivo (`const FILA_BACKUP = "backup"`) sai pelo nome real.
  const constantes = new Map([...texto.matchAll(/const\s+(\w+)\s*=\s*"([^"]+)"/g)].map((m) => [m[1], m[2]]));
  const nomeDaFila = (literal: string | undefined, ident: string) => literal ?? constantes.get(ident) ?? ident;
  const reEntrada = /fila:\s*(?:"([^"]+)"|([\w.]+)),\s*cron:\s*"([^"]+)",?[ \t]*(?:\/\/[ \t]*([^\n]*))?/g;
  for (const m of texto.matchAll(reEntrada)) {
    jobs.push({ fila: nomeDaFila(m[1], m[2]), cron: m[3], nota: m[4]?.trim() || null });
  }
  const reSchedule = /boss\.schedule\(\s*(?:"([^"]+)"|([\w.]+)),\s*"([^"]+)"[^\n]*\n?[ \t]*(?:\/\/[ \t]*([^\n]*))?/g;
  for (const m of texto.matchAll(reSchedule)) {
    const fila = nomeDaFila(m[1], m[2]);
    if (!jobs.some((j) => j.fila === fila)) jobs.push({ fila, cron: m[3], nota: m[4]?.trim() || null });
  }
  return jobs;
}

// ── Modelos de dados (schema.prisma) ────────────────────────────────────────

export type ModeloPrisma = { nome: string; doc: string | null; campos: string[] };
export type EnumPrisma = { nome: string; valores: string[] };

const CAMPOS_OMITIDOS = new Set(["id", "createdAt", "updatedAt"]);

/**
 * Models e enums do schema, compactos: campo escalar pelo nome, relação singular como
 * `campo→Model`. Ficam de fora id/createdAt/updatedAt, a chave estrangeira que já aparece como
 * relação (`clienteId` com `cliente→Cliente`) e as listas do outro lado da relação.
 */
export function lerSchemaPrisma(texto: string): { modelos: ModeloPrisma[]; enums: EnumPrisma[] } {
  const linhas = texto.split(/\r?\n/);
  const nomesModelos = new Set<string>();
  for (const l of linhas) {
    const m = /^model\s+(\w+)\s*\{/.exec(l);
    if (m) nomesModelos.add(m[1]);
  }

  const modelos: ModeloPrisma[] = [];
  const enums: EnumPrisma[] = [];
  let doc: string[] = [];
  let atual: { tipo: "model" | "enum"; nome: string; doc: string | null; itens: string[]; fks: Set<string> } | null = null;

  for (const bruta of linhas) {
    const l = bruta.trim();
    if (!atual) {
      if (l.startsWith("///")) {
        doc.push(l.replace(/^\/\/\/\s?/, ""));
        continue;
      }
      const m = /^(model|enum)\s+(\w+)\s*\{/.exec(l);
      if (m) {
        atual = {
          tipo: m[1] as "model" | "enum",
          nome: m[2],
          doc: resumoDoComentario(doc.join(" ") || null),
          itens: [],
          fks: new Set(),
        };
      }
      if (!l.startsWith("//")) doc = [];
      continue;
    }
    if (l === "}") {
      if (atual.tipo === "enum") enums.push({ nome: atual.nome, valores: atual.itens });
      else {
        const campos = atual.itens.filter((c) => !atual!.fks.has(c));
        modelos.push({ nome: atual.nome, doc: atual.doc, campos });
      }
      atual = null;
      doc = [];
      continue;
    }
    if (!l || l.startsWith("//") || l.startsWith("@@")) continue;
    if (atual.tipo === "enum") {
      const m = /^(\w+)/.exec(l);
      if (m) atual.itens.push(m[1]);
      continue;
    }
    const m = /^(\w+)\s+(\w+)(\[\])?(\?)?/.exec(l);
    if (!m) continue;
    const [, campo, tipo, lista] = m;
    if (CAMPOS_OMITIDOS.has(campo)) continue;
    if (nomesModelos.has(tipo)) {
      if (lista) continue;
      atual.itens.push(`${campo}→${tipo}`);
      const fields = /fields:\s*\[([^\]]+)\]/.exec(l);
      for (const fk of fields?.[1].split(",").map((s) => s.trim()) ?? []) atual.fks.add(fk);
    } else {
      atual.itens.push(campo);
    }
  }
  return { modelos, enums };
}

// ── Montagem do Markdown ────────────────────────────────────────────────────

export type ItemMenu = {
  grupo: string;
  titulo: string;
  href: string;
  permissao?: string | string[];
  tipo?: "interno" | "externo";
  foraDoMenu?: boolean;
};
export type Tela = { rota: string; titulo: string | null; gates: string[] };
export type ArquivoDeAcoes = { arquivo: string; acoes: AcaoExtraida[] };
export type Rota = { rota: string; metodos: string[]; doc: string | null };
export type RecursoPermissao = {
  recurso: string;
  label: string;
  acoes: { acao: string; label: string; leitura?: boolean; abre?: string; dados?: boolean }[];
};

export type DadosCatalogo = {
  geradoEm: string;
  commit: string | null;
  branch: string | null;
  menu: ItemMenu[];
  telas: Tela[];
  acoes: ArquivoDeAcoes[];
  rotas: Rota[];
  jobs: JobExtraido[];
  permissoes: RecursoPermissao[];
  modelos: ModeloPrisma[];
  enums: EnumPrisma[];
};

const acesso = (gates: string[]) => (gates.length ? gates.join(" · ") : "sem gate próprio");

function acessoDoMenu(i: ItemMenu): string {
  const partes: string[] = [];
  if (i.permissao) partes.push([i.permissao].flat().join(" ou "));
  if (i.tipo) partes.push(i.tipo);
  return partes.length ? partes.join(" · ") : "todos";
}

/** O catálogo inteiro em Markdown. Ordem estável (por rota, módulo e nome) para o diff ser legível. */
export function montarCatalogo(d: DadosCatalogo): string {
  const out: string[] = [];
  const totalAcoes = d.acoes.reduce((s, a) => s + a.acoes.length, 0);
  out.push(
    "# Catálogo do SenaHub",
    "",
    `> Gerado por \`npm run catalogo:claude\` em ${d.geradoEm}` +
      (d.commit ? `, commit \`${d.commit}\`` : "") +
      (d.branch ? ` (branch \`${d.branch}\`)` : "") +
      ". Não edite à mão: rode o script de novo.",
    "",
    "Resumo do que existe no código do SenaHub, para conversas com o Claude sem o código-fonte. Diz O QUE existe e QUEM",
    "alcança; o COMO (regras de negócio) está no `CLAUDE.md`, no `CONTEXT.md` e no manual (`docs/manual/`).",
    "",
    "**Como ler o acesso:** `recurso:acao` é uma permissão do perfil de acesso (lista na seção 6). `interno` = gente da",
    "empresa; `externo` = cliente do portal. `logado` = qualquer pessoa com login. `gestor de RH` e `superusuário` são",
    "concedidos pessoa a pessoa. Superusuário passa por tudo. Além disso, muitas telas e ações filtram os DADOS pelo que",
    "a pessoa enxerga (projetos da equipe, disciplinas sob responsabilidade); isso não aparece aqui.",
    "",
    "## Índice",
    "",
    `1. Menu (${d.menu.length} itens)`,
    `2. Telas (${d.telas.length})`,
    `3. Ações do sistema (${totalAcoes})`,
    `4. Rotas de API (${d.rotas.length})`,
    `5. Rotinas automáticas (${d.jobs.length})`,
    `6. Permissões (${d.permissoes.length} recursos)`,
    `7. Modelos de dados (${d.modelos.length} models, ${d.enums.length} enums)`,
    "",
  );

  out.push("## 1. Menu", "", "Itens do menu lateral, por grupo. \"(fora do menu)\" = no ? da barra do topo ou no menu da conta.", "");
  let grupo: string | null = null;
  for (const i of d.menu) {
    if (i.grupo !== grupo) {
      if (grupo !== null) out.push("");
      grupo = i.grupo;
      out.push(`### ${grupo}`, "");
    }
    out.push(`- ${i.titulo} — \`${i.href}\` — ${acessoDoMenu(i)}${i.foraDoMenu ? " (fora do menu)" : ""}`);
  }
  out.push("");

  out.push("## 2. Telas", "", "Toda página do sistema: rota, título e o que ela exige (somando o que os layouts acima dela exigem).", "");
  const porSecao = new Map<string, Tela[]>();
  for (const t of [...d.telas].sort((a, b) => a.rota.localeCompare(b.rota))) {
    const secao = "/" + (t.rota.split("/")[1] ?? "");
    porSecao.set(secao, [...(porSecao.get(secao) ?? []), t]);
  }
  for (const [secao, telas] of porSecao) {
    out.push(`### ${secao}`, "");
    for (const t of telas) out.push(`- \`${t.rota}\` — ${t.titulo ?? "(título dinâmico)"} — ${acesso(t.gates)}`);
    out.push("");
  }

  out.push(
    "## 3. Ações do sistema",
    "",
    "Tudo o que grava ou executa algo (Server Actions), por módulo e arquivo, com a permissão exigida e a primeira frase",
    "do comentário do código. O nome da ação costuma dizer o que ela faz (`criarCliente`, `fecharMes`).",
    "",
  );
  let modulo: string | null = null;
  for (const arq of [...d.acoes].sort((a, b) => a.arquivo.localeCompare(b.arquivo))) {
    const mod = arq.arquivo.split("/")[0];
    if (mod !== modulo) {
      modulo = mod;
      out.push(`### ${mod}`, "");
    }
    out.push(`#### \`${arq.arquivo}\``, "");
    for (const a of arq.acoes) {
      const acc = a.semDefineAction ? "acesso conferido no corpo da função" : acesso(a.gates);
      out.push(`- \`${a.nome}\` — ${acc}${a.doc ? ` — ${a.doc}` : ""}`);
    }
    out.push("");
  }

  out.push(
    "## 4. Rotas de API",
    "",
    "Só upload (multipart), link público por token, download/streaming e saúde; o resto é Server Action.",
    "",
  );
  for (const r of [...d.rotas].sort((a, b) => a.rota.localeCompare(b.rota))) {
    out.push(`- \`${r.metodos.join(" ") || "?"} ${r.rota}\`${r.doc ? ` — ${r.doc}` : ""}`);
  }
  out.push("");

  out.push(
    "## 5. Rotinas automáticas",
    "",
    "Jobs agendados (pg-boss, horário de São Paulo, formato cron: minuto hora dia mês dia-da-semana).",
    "",
  );
  for (const j of d.jobs) out.push(`- \`${j.fila}\` — \`${j.cron}\`${j.nota ? ` — ${j.nota}` : ""}`);
  out.push("");

  out.push(
    "## 6. Permissões",
    "",
    "Catálogo de `recurso:acao` do perfil de acesso (Configurações → Permissões). \"abre\" = tela que a permissão libera;",
    "\"leitura\" = não muda nada; \"dados\" = amplia os registros visíveis.",
    "",
  );
  for (const r of d.permissoes) {
    out.push(`### ${r.label} (\`${r.recurso}\`)`, "");
    for (const a of r.acoes) {
      const marcas = [a.leitura ? "leitura" : null, a.dados ? "dados" : null, a.abre ? `abre: ${a.abre}` : null].filter(Boolean);
      out.push(`- \`${r.recurso}:${a.acao}\` — ${a.label}${marcas.length ? ` (${marcas.join(" · ")})` : ""}`);
    }
    out.push("");
  }

  out.push(
    "## 7. Modelos de dados",
    "",
    "Tabelas do banco (Prisma). Campos pelo nome; `campo→Model` = ligação com outra tabela.",
    "",
    "### Models",
    "",
  );
  for (const m of [...d.modelos].sort((a, b) => a.nome.localeCompare(b.nome))) {
    const doc = m.doc?.replace(/\.$/, "");
    out.push(`- **${m.nome}**${doc ? ` — ${doc}.` : ""} Campos: ${m.campos.join(", ")}`);
  }
  out.push("", "### Enums", "");
  for (const e of [...d.enums].sort((a, b) => a.nome.localeCompare(b.nome))) {
    out.push(`- **${e.nome}**: ${e.valores.join(", ")}`);
  }
  out.push("");
  return out.join("\n");
}
