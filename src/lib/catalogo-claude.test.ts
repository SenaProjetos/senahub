import { describe, expect, it } from "vitest";
import {
  acoesDoArquivo,
  gatesDoArquivo,
  jobsDoArquivo,
  lerRota,
  lerSchemaPrisma,
  montarCatalogo,
  resumoDoComentario,
  rotaDoArquivo,
  tituloDaPagina,
} from "./catalogo-claude";

describe("rotaDoArquivo", () => {
  it("tira grupos e o nome do arquivo, mantém segmentos dinâmicos", () => {
    expect(rotaDoArquivo("src/app/(dashboard)/projetos/[id]/estudos/page.tsx")).toBe("/projetos/[id]/estudos");
    expect(rotaDoArquivo("src\\app\\(dashboard)\\page.tsx")).toBe("/");
    expect(rotaDoArquivo("src/app/api/uploads/route.ts")).toBe("/api/uploads");
    expect(rotaDoArquivo("src/app/(dashboard)/@modal/x/page.tsx")).toBe("/x");
  });
});

describe("resumoDoComentario", () => {
  it("pega a primeira frase e tira o rótulo de rastreio", () => {
    expect(resumoDoComentario("F5.7 — Fecha o mês do rateio. Depois reabre com motivo.")).toBe("Fecha o mês do rateio.");
    expect(resumoDoComentario("N-43: Aceite digital do cliente. Resto.")).toBe("Aceite digital do cliente.");
  });
  it("corta texto longo e devolve null sem comentário", () => {
    expect(resumoDoComentario("a".repeat(300), 50)).toHaveLength(50);
    expect(resumoDoComentario(null)).toBeNull();
  });
});

describe("telas", () => {
  const pagina = `
import type { Metadata } from "next";
export const metadata: Metadata = { title: "Estudos — projeto" };
export default async function P() {
  // \`requireRole("admin")\` saiu — comentário não conta
  const user = await requireInterno();
  await requirePermission("ferramentas", "usar");
  return null;
}`;
  it("lê os gates chamados, nunca os citados em comentário", () => {
    expect(gatesDoArquivo(pagina)).toEqual(["interno", "ferramentas:usar"]);
  });
  it("lê o título do metadata; generateMetadata fica sem título", () => {
    expect(tituloDaPagina(pagina)).toBe("Estudos — projeto");
    expect(tituloDaPagina("export async function generateMetadata() { return { title: 'x' }; }")).toBeNull();
  });
});

describe("acoesDoArquivo", () => {
  const texto = `"use server";
const base = { modulo: "chat" } as const;
const adminBase = { modulo: "configuracoes", recurso: "usuarios", permissao: "gerir" } as const;

/** Cria um cliente novo. Valida o CPF/CNPJ. */
export const criarCliente = defineAction(
  { modulo: "clientes", recurso: "clientes", permissao: "gerir", schema: s },
  async () => {},
);

// ── Usuários (divisória de seção) ─────────────

// Edita usuário.
export const editarUsuario = defineAction({ ...adminBase, interno: true, schema: z.object({ a: z.string() }) }, async () => {});

export const enviarMensagem = defineAction({ ...base, acao: "enviar" }, async () => {});

export const pelaAcao = defineAction({ recurso: "ponto", acao: "bater" }, async () => {});

export const daRh = defineAction({ gereRh: true, contratacoes: ["clt", "estagio"] }, async () => {});

export async function trocarSenha(fd: FormData) {}

const interna = defineAction({ recurso: "x", permissao: "y" }, async () => {});
`;
  const acoes = acoesDoArquivo(texto);

  it("lê só as exportadas, com o comentário colado (a divisória de seção acima não entra)", () => {
    expect(acoes.map((a) => a.nome)).toEqual(["criarCliente", "editarUsuario", "enviarMensagem", "pelaAcao", "daRh", "trocarSenha"]);
    expect(acoes[0]).toMatchObject({ gates: ["clientes:gerir"], doc: "Cria um cliente novo." });
    expect(acoes[1].doc).toBe("Edita usuário.");
  });
  it("resolve o spread da base e soma os gates de perfil", () => {
    expect(acoes[1].gates).toEqual(["usuarios:gerir", "interno"]);
    expect(acoes[4].gates).toEqual(["gestor de RH", "contratação clt/estagio"]);
  });
  it("sem recurso = só logado; sem permissao = a acao", () => {
    expect(acoes[2].gates).toEqual(["logado"]);
    expect(acoes[3].gates).toEqual(["ponto:bater"]);
  });
  it("função exportada de arquivo use server fica marcada como fora da defineAction", () => {
    expect(acoes[5]).toMatchObject({ nome: "trocarSenha", semDefineAction: true });
    expect(acoesDoArquivo("export async function f() {}")).toEqual([]);
  });
});

describe("lerRota", () => {
  it("métodos exportados e o comentário do handler", () => {
    const r = lerRota(`import x from "y";\n/** Baixa o arquivo. */\nexport async function GET() {}\nexport const POST = async () => {};\nexport const runtime = "nodejs";`);
    expect(r).toEqual({ metodos: ["GET", "POST"], doc: "Baixa o arquivo." });
  });
});

describe("jobsDoArquivo", () => {
  it("lê entradas { fila, cron } e boss.schedule sem repetir fila", () => {
    const texto = `
    const FILA_BACKUP = "backup";
    { fila: "alertas-diarios", cron: "0 8 * * *", // 08:00 — prazos
      handler: x },
    {
      fila: FILA_Y,
      cron: "*/5 * * * *",
      handler: y,
    },
    await boss.schedule(FILA_BACKUP, "0 3 * * *", {}, TZ);
    await boss.schedule("alertas-diarios", "0 8 * * *", {}, TZ);`;
    expect(jobsDoArquivo(texto)).toEqual([
      { fila: "alertas-diarios", cron: "0 8 * * *", nota: "08:00 — prazos" },
      { fila: "FILA_Y", cron: "*/5 * * * *", nota: null },
      { fila: "backup", cron: "0 3 * * *", nota: null },
    ]);
  });
});

describe("lerSchemaPrisma", () => {
  const schema = `
/// Cliente do escritório. Pessoa física ou jurídica.
model Cliente {
  id        String   @id
  nome      String
  // comentário solto
  segmentoId String?
  segmento  Segmento? @relation(fields: [segmentoId], references: [id])
  projetos  Projeto[]
  tags      String[]
  createdAt DateTime @default(now())
  @@index([nome])
}

model Segmento {
  id String @id
  clientes Cliente[]
}

model Projeto {
  id String @id
}

enum TipoCliente {
  PF
  PJ
}`;
  it("compacta campos: tira id/datas, FK duplicada e listas do outro lado", () => {
    const { modelos, enums } = lerSchemaPrisma(schema);
    expect(modelos[0]).toEqual({ nome: "Cliente", doc: "Cliente do escritório.", campos: ["nome", "segmento→Segmento", "tags"] });
    expect(modelos[1]).toEqual({ nome: "Segmento", doc: null, campos: [] });
    expect(enums).toEqual([{ nome: "TipoCliente", valores: ["PF", "PJ"] }]);
  });
});

describe("montarCatalogo", () => {
  it("monta as sete seções com os acessos", () => {
    const md = montarCatalogo({
      geradoEm: "03/12/2026, 10:00",
      commit: "abc123",
      branch: "dev",
      menu: [{ grupo: "Trabalho", titulo: "Projetos", href: "/projetos", permissao: "projetos:ver", tipo: "interno" }],
      telas: [{ rota: "/projetos", titulo: "Projetos", gates: ["projetos:ver"] }],
      acoes: [{ arquivo: "clientes/actions.ts", acoes: [{ nome: "criarCliente", gates: ["clientes:gerir"], doc: "Cria." }] }],
      rotas: [{ rota: "/api/uploads", metodos: ["POST"], doc: null }],
      jobs: [{ fila: "backup", cron: "0 3 * * *", nota: null }],
      permissoes: [{ recurso: "clientes", label: "Clientes", acoes: [{ acao: "ver", label: "Ver", leitura: true, abre: "Clientes" }] }],
      modelos: [{ nome: "Cliente", doc: "Cliente.", campos: ["nome"] }],
      enums: [{ nome: "TipoCliente", valores: ["PF", "PJ"] }],
    });
    for (let n = 1; n <= 7; n++) expect(md).toContain(`## ${n}. `);
    expect(md).toContain("commit `abc123` (branch `dev`)");
    expect(md).toContain("- Projetos — `/projetos` — projetos:ver · interno");
    expect(md).toContain("- `criarCliente` — clientes:gerir — Cria.");
    expect(md).toContain("- `clientes:ver` — Ver (leitura · abre: Clientes)");
    expect(md).toContain("- **Cliente** — Cliente. Campos: nome");
  });
});
