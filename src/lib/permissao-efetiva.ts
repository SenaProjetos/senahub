import "server-only";
import { cache } from "react";
import { LruCache } from "@/lib/cache";
import { prisma } from "@/lib/prisma";
import { chaveSoParaInterno, soParaInterno } from "@/lib/so-interno";

/**
 * Motor de permissão por Perfil de acesso (Onda A da separação Setor × Contratação × Perfil).
 * Plano: docs/superpowers/plans/2026-07-27-setor-contratacao-perfil-acesso.md (§5.1, §5.2)
 *
 * ISOLADO DE PROPÓSITO de `lib/permissions.ts`: `can()` continua sendo a ÚNICA fonte real de
 * autorização até a Onda D fazer o codemod dos call-sites. Nada aqui é chamado por
 * `with-action.ts`/`requirePermission` ainda — esta função só é exercida pelo arnês de
 * equivalência (`scripts/checar-equivalencia-permissoes.ts`) enquanto a Onda B não semeia
 * perfis reais. Com `perfilId` nulo para todo mundo, `permissaoEfetiva` resolve `false` para
 * tudo que não seja `superUsuario` — é o comportamento esperado nesta onda, não um bug.
 *
 * Resolução (nesta ordem — a ordem É a garantia de segurança):
 *   1. usuário inativo            → nega
 *   2. superUsuario                → concede (bypass total, não passa pela matriz — mesmo
 *                                    espírito do `role === "admin"` em `can()`: bypass como
 *                                    linha editável de tabela é a falha que este motor evita)
 *   3. override não expirado       → vale o override, inclusive para NEGAR o que o perfil concede
 *   4. permissão do perfil         → default negado se não houver linha
 *
 * Não há passo de Setor: Setor nunca concedeu nem concederá permissão (decisão do dono,
 * 2026-07-27 — a regra "Diretoria vê tudo" foi deliberadamente rejeitada pelo conselho).
 */

export type SubjectPermissao = {
  id: string;
  ativo: boolean;
  superUsuario: boolean;
  perfilId: string | null;
  /**
   * Interno × externo. Opcional porque nem todo chamador o tem à mão; ausente, o motor lê `User.tipo` só quando a
   * permissão pedida é de interno (`so-interno.ts`). Sem linha no banco falha FECHADO: externo.
   */
  tipo?: "interno" | "externo";
};

async function tipoDoSujeito(subject: SubjectPermissao): Promise<"interno" | "externo"> {
  if (subject.tipo) return subject.tipo;
  const u = await prisma.user.findUnique({ where: { id: subject.id }, select: { tipo: true } });
  return u?.tipo === "interno" ? "interno" : "externo";
}

/** "recurso:acao" → permitido, por perfil. Mesmo padrão de `lib/permissions.ts`, chave própria. */
const cachePerfil = new LruCache<string, Map<string, boolean>>({ max: 64, ttlMs: 10 * 60_000 });

/**
 * Leitura da matriz em andamento, por perfil: várias checagens simultâneas com o LRU frio (a sessão e
 * a home pedem 3–4 em paralelo) esperam a MESMA consulta em vez de repeti-la.
 */
const carregandoPerfil = new Map<string, Promise<Map<string, boolean>>>();

async function loadPerfil(perfilId: string): Promise<Map<string, boolean>> {
  const cached = cachePerfil.get(perfilId);
  if (cached) return cached;
  const emAndamento = carregandoPerfil.get(perfilId);
  if (emAndamento) return emAndamento;

  const geracao = geracaoPerfis;
  const leitura = (async () => {
    const rows = await prisma.permissaoPerfil.findMany({ where: { perfilId } });
    const map = new Map<string, boolean>();
    for (const r of rows) map.set(`${r.recurso}:${r.acao}`, r.permitido);
    // Invalidado durante a leitura: não grava a matriz velha no LRU (quem esperava recebe a leitura).
    if (geracaoPerfis === geracao) cachePerfil.set(perfilId, map);
    return map;
  })();
  carregandoPerfil.set(perfilId, leitura);
  const fim = () => {
    if (carregandoPerfil.get(perfilId) === leitura) carregandoPerfil.delete(perfilId);
  };
  leitura.then(fim, fim);
  return leitura;
}

/** Sobe a cada invalidação: uma leitura que começou antes não grava no LRU. */
let geracaoPerfis = 0;

/** Invalida o cache de um perfil (chamar ao editar a matriz do perfil). */
export function invalidatePerfil(perfilId?: string) {
  geracaoPerfis++;
  if (perfilId) {
    cachePerfil.delete(perfilId);
    carregandoPerfil.delete(perfilId);
  } else {
    cachePerfil.clear();
    carregandoPerfil.clear();
  }
}

type OverrideLido = { permitido: boolean; expiraEm: Date | null };

/**
 * TODOS os overrides de um usuário, numa leitura indexada por `userId`, memoizada pelo React `cache`
 * só DENTRO de um render de Server Component. Entre requests continua NÃO CACHEADO (§5.2): é onde
 * mora todo bug de invalidação em sistema de permissão, e um override vale — inclusive para revogar —
 * no request seguinte. Dentro do render, a mesma leitura servia a `getSession` (3 checagens), ao menu
 * (`permissoesEfetivas`) e a cada `can()` da página, uma ida ao banco por vez; agora é uma só.
 * Fora do render (Server Action, job, script, teste) o `cache` do React não memoriza: cada chamada lê.
 * A validade (`expiraEm`) é conferida por quem lê, na hora.
 */
const overridesDoUsuario = cache(async (userId: string): Promise<ReadonlyMap<string, Readonly<OverrideLido>>> => {
  const rows = await prisma.permissaoUsuario.findMany({
    where: { userId },
    select: { recurso: true, acao: true, permitido: true, expiraEm: true },
  });
  return new Map(rows.map((r) => [`${r.recurso}:${r.acao}`, { permitido: r.permitido, expiraEm: r.expiraEm }]));
});

function vigente(o: OverrideLido | undefined, agora: number): boolean | null {
  if (!o) return null;
  if (o.expiraEm && o.expiraEm.getTime() < agora) return null;
  return o.permitido;
}

async function overrideVigente(userId: string, recurso: string, acao: string): Promise<boolean | null> {
  return vigente((await overridesDoUsuario(userId)).get(`${recurso}:${acao}`), Date.now());
}

/**
 * TODAS as permissões efetivas do usuário, de uma vez: `["recurso:acao", ...]`.
 *
 * Existe para o menu. Filtrar 41 itens de navegação chamando `permissaoEfetiva` item a item
 * seriam 41 consultas por render — diferente das 1-3 por página que `can()` custa, e
 * indefensável. Aqui são **duas** leituras: a matriz do perfil (que já é LRU) e um único
 * `findMany` dos overrides do usuário.
 *
 * Isto **não** é um cache de override: o resultado é calculado a cada chamada e serve àquele
 * render. Uma revogação continua valendo no próximo request, que é a garantia de §5.2 — o que
 * se evita aqui é repetir a MESMA leitura N vezes dentro de um render, não reaproveitá-la entre
 * requests.
 *
 * `superUsuario` recebe o catálogo inteiro: é o mesmo bypass de `permissaoEfetiva`, materializado
 * para que o consumidor (puro, client-side) não precise conhecer o conceito.
 */
export async function permissoesEfetivas(subject: SubjectPermissao): Promise<string[]> {
  if (!subject.ativo) return [];

  const { PERMISSOES_CATALOGO } = await import("@/lib/permissions-catalog");
  const todas = PERMISSOES_CATALOGO.flatMap((r) => r.acoes.map((a) => `${r.recurso}:${a.acao}`));
  if (subject.superUsuario) {
    // Nem o superusuário externo leva o que é só de interno (o mesmo vale em `permissaoEfetiva`).
    if (subject.tipo === "interno") return todas;
    const externoSu = (await tipoDoSujeito(subject)) !== "interno";
    return externoSu ? todas.filter((c) => !chaveSoParaInterno(c)) : todas;
  }

  const doPerfil = subject.perfilId ? await loadPerfil(subject.perfilId) : new Map<string, boolean>();
  const overrides = await overridesDoUsuario(subject.id);

  const externo = (await tipoDoSujeito(subject)) !== "interno";
  const agora = Date.now();

  // Mesma ordem de resolução de `permissaoEfetiva`: override vence o perfil, inclusive negando.
  return todas.filter(
    (chave) =>
      !(externo && chaveSoParaInterno(chave)) && (vigente(overrides.get(chave), agora) ?? doPerfil.get(chave) ?? false),
  );
}

/** Verifica se o subject pode executar `recurso:acao` pelo motor de Perfil de acesso. */
export async function permissaoEfetiva(subject: SubjectPermissao, recurso: string, acao: string): Promise<boolean> {
  if (!subject.ativo) return false;
  // Antes do bypass: o que é só de interno (Financeiro da empresa) nunca chega a externo, nem por perfil, override
  // ou superusuário (decisão do dono, 2026-11-19).
  if (soParaInterno(recurso, acao) && (await tipoDoSujeito(subject)) !== "interno") return false;
  if (subject.superUsuario) return true;

  const override = await overrideVigente(subject.id, recurso, acao);
  if (override !== null) return override;

  if (!subject.perfilId) return false;
  const map = await loadPerfil(subject.perfilId);
  return map.get(`${recurso}:${acao}`) ?? false;
}

/**
 * Quem, entre `userIds`, tem QUALQUER uma das `chaves` (`recurso:acao`). Para o público de um vídeo de treinamento
 * restrito (spec 2026-12-01-treinamentos-restricao-design.md) sem uma consulta por pessoa: três leituras — os
 * usuários, a matriz de cada perfil (LRU) e os overrides desses usuários só para as chaves pedidas.
 *
 * Mesma ordem de resolução de `permissaoEfetiva` (o teste de equivalência cobre): inativo nega, só-interno nega
 * externo, superusuário concede, override vigente vence o perfil (inclusive negando), depois o perfil.
 * `chaves` vazia = todos (vídeo aberto), sem tocar o banco.
 */
export async function usuariosComAlguma(userIds: readonly string[], chaves: readonly string[]): Promise<Set<string>> {
  if (chaves.length === 0) return new Set(userIds);
  if (userIds.length === 0) return new Set();

  const usuarios = await prisma.user.findMany({
    where: { id: { in: [...userIds] } },
    select: { id: true, ativo: true, superUsuario: true, perfilId: true, tipo: true },
  });
  const pares = chaves.map((c) => {
    const [recurso, acao] = c.split(":");
    return { recurso, acao };
  });
  const overrides = await prisma.permissaoUsuario.findMany({
    where: { userId: { in: usuarios.map((u) => u.id) }, OR: pares },
    select: { userId: true, recurso: true, acao: true, permitido: true, expiraEm: true },
  });
  const agora = Date.now();
  const porOverride = new Map<string, boolean>();
  for (const o of overrides) {
    if (o.expiraEm && o.expiraEm.getTime() < agora) continue;
    porOverride.set(`${o.userId}|${o.recurso}:${o.acao}`, o.permitido);
  }

  const dentro = new Set<string>();
  for (const u of usuarios) {
    if (!u.ativo) continue;
    const externo = u.tipo !== "interno";
    for (const chave of chaves) {
      if (externo && chaveSoParaInterno(chave)) continue;
      if (u.superUsuario) {
        dentro.add(u.id);
        break;
      }
      const override = porOverride.get(`${u.id}|${chave}`);
      const permitido = override ?? (u.perfilId ? (await loadPerfil(u.perfilId)).get(chave) ?? false : false);
      if (permitido) {
        dentro.add(u.id);
        break;
      }
    }
  }
  return dentro;
}
