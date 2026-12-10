import "server-only";
import { prisma } from "@/lib/prisma";
import { paresBaseDoPapel } from "@/lib/permissoes-base";

/**
 * Quem está sendo autorizado. `can()` recebe o SUJEITO, não o papel — mudança de assinatura
 * deliberada da Onda D (§8.1 do plano de Setor × Contratação × Perfil de acesso): uma assinatura
 * retrocompatível deixaria qualquer call-site esquecido continuar resolvendo pela matriz legada,
 * que é **fail-open com cara de sucesso**. Quebrando a assinatura, o compilador enumera os sites.
 *
 * Os campos de perfil (`superUsuario`, `perfilId`) já vêm do `getSession()` desde a Onda A e são
 * o que `permissaoEfetiva` consome quando o corpo de `can()` for religado no motor novo.
 */
export type SubjectAutorizacao = {
  id: string;
  ativo: boolean;
  superUsuario: boolean;
  perfilId: string | null;
  /** Interno × externo; ausente, o motor lê do banco quando a permissão é só de interno (`lib/so-interno.ts`). */
  tipo?: "interno" | "externo";
};

/**
 * LEGADO — o que a SEMENTE (`PERMISSOES_BASE`) dá a um papel. admin tem bypass total.
 *
 * Continua exportada porque duas coisas legítimas ainda precisam perguntar "o que o papel X
 * poderia": o **piso de sócio** em `requirePermission` (`can(user) || (ehSocio && canRole("supervisor"))`)
 * e o **arnês de equivalência**. Até a Onda F lia a tabela `Permissao`, que só repetia a constante;
 * agora lê a constante direto (bloco F1 do plano). Nenhum gate novo deve chamar isto — use
 * `can(subject, ...)`.
 */
export async function canRole(role: string, recurso: string, acao: string): Promise<boolean> {
  if (role === "admin") return true;
  return paresBaseDoPapel(role).has(`${recurso}:${acao}`);
}

/**
 * Verifica se o usuário pode executar `recurso:acao`. **Fonte real de autorização.**
 *
 * Desde a Onda D resolve por `permissaoEfetiva` (Perfil de acesso + override individual), não mais
 * pela matriz por `role`. Três diferenças de comportamento, todas deliberadas e todas cobertas
 * pelo gate de equivalência (`scripts/checar-equivalencia-permissoes.ts`):
 *
 *   1. **O bypass deixa de ser `role === "admin"` e passa a ser `superUsuario`.** É a razão de o
 *      backfill ter que rodar ANTES deste código chegar numa base: sem `superUsuario` marcado, o
 *      admin se tranca para fora junto com todo mundo.
 *   2. **Usuário inativo é negado aqui também**, não só no gate de sessão do `defineAction`.
 *   3. **Sem `perfilId`, nega tudo** — default negado, que é o mesmo princípio da matriz antiga
 *      (linha ausente = negado), agora aplicado à pessoa e não ao papel.
 *
 * `canRole` continua existindo para o piso de sócio e para o arnês; não é caminho de autorização.
 *
 * Custo: override **não é cacheado entre requests, de propósito** (§5.2 do plano: é onde mora todo
 * bug de invalidação, e revogação tem que valer na hora). Dentro de um render de Server Component os
 * overrides do usuário são lidos UMA vez (React `cache` em `overridesDoUsuario`) e servem a sessão, o
 * menu e todo `can()` da página; fora do render cada chamada lê. Nunca um cache com TTL.
 */
export async function can(subject: SubjectAutorizacao, recurso: string, acao: string): Promise<boolean> {
  const { permissaoEfetiva } = await import("@/lib/permissao-efetiva");
  return permissaoEfetiva(subject, recurso, acao);
}

/**
 * Escrita na disciplina de OUTRA pessoa — enviar e renomear arquivo, editar pendência e apontamento
 * de coordenação, diário, vistas, status e revisões. Até 2026-09-15 era o papel (`GLOBAL_ROLES`),
 * espalhado em ~10 `ehGlobal()` locais; a coordenadora de papel CLT com perfil Coordenador não
 * alcançava nenhum. Sem piso de sócio de propósito: é escrita (§15.7), e `escopo:global` também
 * não concede — enxergar o projeto inteiro não é mexer na disciplina alheia.
 */
export function podeAtuarEmDisciplinaAlheia(user: SubjectAutorizacao): Promise<boolean> {
  return can(user, "projetos", "atuar_disciplina_alheia");
}

/**
 * Visibilidade de informações financeiras (margem, custo, valor de contrato, faturamento).
 * Permitido a quem tem a permissão `financeiro:ver` OU é sócio ativo (registro `Socio`).
 * Centraliza a regra para uso consistente nas páginas/queries financeiras.
 */
export async function podeVerFinanceiro(user: SubjectAutorizacao): Promise<boolean> {
  if (await can(user, "financeiro", "ver")) return true;
  // O piso de sócio não abre o Financeiro da empresa a externo (mesma trava do motor, `lib/so-interno.ts`).
  if (user.tipo === "externo") return false;
  const socio = await prisma.socio.findUnique({ where: { userId: user.id }, select: { ativo: true } });
  return socio?.ativo === true;
}
