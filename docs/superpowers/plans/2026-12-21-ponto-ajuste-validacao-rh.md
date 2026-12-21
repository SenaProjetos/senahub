# Ajuste do próprio ponto com validação do RH — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O ajuste que o colaborador faz no próprio ponto vira um pedido que só vale depois que o RH aprova (ou depois de 7 dias sem decisão), com aviso diário ao RH.

**Architecture:** Model novo `PedidoAjustePonto` guarda os itens digitados e a foto do dia. Aprovar reaplica pelo núcleo de `editarDia` (dividido em validação + `aplicarEdicaoDiaNoTx`) dentro de uma transação que trava o pedido e confere a foto. Regras puras em `modules/ponto/pedido-ajuste/regras.ts`; escrita só em `pedido-ajuste/service.ts`; dois jobs pg-boss (aprovação automática e aviso).

**Tech Stack:** Next 15 Server Actions (`defineAction`), Prisma 7 + PostgreSQL, pg-boss, vitest, base-ui/shadcn.

**Spec:** `docs/superpowers/specs/2026-12-21-ponto-ajuste-validacao-rh-design.md`

## Global Constraints

- UI, mensagens e commits em pt-BR; código em inglês/identificadores como o resto do módulo.
- Pedido aguardando NUNCA mexe em `Batida`, `SessaoTrabalho`, `BancoHorasMensal` ou `AjustePonto`.
- Prazo da aprovação automática: **mais de 7 dias corridos** desde `createdAt`.
- Aviso: seg–sex **08:00**, um por destinatário por dia, só se houver pedido que ele pode decidir.
- Job automático: diário **03:15**.
- Quem decide: `bloqueioDeDecisao` (`modules/rh/quem-decide.ts`) — ninguém o próprio; de quem é do RH (`ehDoRh`) só superusuário; superusuário decide qualquer um.
- Ações de decisão com `gereRh: true`; página com `requireGestorRh()`.
- `ajustarPontoEquipe` (RH ajustando outra pessoa) não muda de comportamento.
- Sem `Promise.all` e sem `select`/`include` aninhado dentro de `$transaction` (CLAUDE.md, gotchas).
- Menu da tela pelo padrão ADR-0002 (descritor puro + `LinhaComMenu`/`BotaoAcoes`/`BarraSelecao`, `useSelecao` + `useLote`).
- Categoria de notificação nova: `ajuste_ponto` (preferência `notif_ajuste_ponto`).
- Testes vitest pelo **PowerShell** (`npx vitest run <arquivo>`), nunca pelo Git Bash.

## Review Focus

1. **Dois aprovadores ao mesmo tempo (ou RH + job)** — um aplica, o outro recebe "Este pedido já foi decidido." Teste no smoke (Task 8, `corrida`).
2. **RH corrige o dia entre pedido e aprovação** — aprovar (manual ou job) marca `desatualizado` e não apaga a correção. Teste no smoke (Task 8) e `diaMudou` puro (Task 2).
3. **Pedido feito no dia 30, aprovado depois do fechamento do banco** — aplica e o `BancoHorasMensal` do mês muda. Teste no smoke (Task 8, `mes-fechado`).
4. **Novo pedido no mesmo dia com um aguardando** — o antigo vira `substituido`, só um `aguardando` existe. Teste no smoke (Task 8).
5. **Jornada que cruza a meia-noite / foto com batida do dia seguinte** — `diaMudou` compara pela lista ordenada de `tipo|horario ISO|projetoId|tipoAlocacao`, não pelo dia. Teste puro (Task 2, `jornada noturna igual não conta como mudança`).

---

## File Structure

- `prisma/schema.prisma` — enum `StatusPedidoAjustePonto`, model `PedidoAjustePonto`, relações em `User`.
- `prisma/migrations/20261221100000_pedido_ajuste_ponto/migration.sql` — tabela + índice parcial.
- `src/modules/ponto/pedido-ajuste/regras.ts` (+ `.test.ts`) — puro: foto, `diaMudou`, `pedidoVencido`, motivos.
- `src/modules/ponto/pedido-ajuste/acoes.ts` (+ `.test.ts`) — descritor ADR-0002.
- `src/modules/ponto/service.ts` — dividir `editarDia`.
- `src/modules/ponto/pedido-ajuste/service.ts` — pedir/aprovar/recusar, aprovação automática, aviso.
- `src/modules/ponto/pedido-ajuste/queries.ts` — fila do RH, pedidos do espelho.
- `src/modules/ponto/actions.ts`, `schemas.ts` — ações.
- `src/lib/jobs-handlers.ts`, `src/lib/jobs.ts` — dois jobs.
- `src/modules/usuarios/preferencias/queries.ts`, `src/components/configuracoes/preferencias-view.tsx` — preferência.
- `src/app/(dashboard)/ponto/ajustes/page.tsx`, `src/components/ponto/ajustes-validar-view.tsx`, `recusar-ajuste-dialog.tsx` — tela.
- `src/components/ponto/ponto-subnav.tsx` — aba condicional.
- `src/modules/ponto/queries.ts` (`espelhoDetalhado`), `src/components/ponto/espelho-view.tsx`, `editar-dia-dialog.tsx` — espelho.
- `scripts/smoke-ajuste-ponto-rh.ts`, `package.json`, `CLAUDE.md`, `docs/manual/…`, `docs/manual/novidades.md`.

---

### Task 1: Schema e migração

**Files:**
- Modify: `prisma/schema.prisma` (perto de `model AjustePonto`, ~linha 3023)
- Create: `prisma/migrations/20261221100000_pedido_ajuste_ponto/migration.sql`

**Interfaces:**
- Produces: `prisma.pedidoAjustePonto`; enum `StatusPedidoAjustePonto = aguardando | aprovado | aprovado_automatico | recusado | substituido | desatualizado`.

- [ ] **Step 1: Model**

```prisma
enum StatusPedidoAjustePonto {
  aguardando
  aprovado
  aprovado_automatico
  recusado
  substituido
  desatualizado
}

/// Pedido do colaborador para ajustar o PRÓPRIO dia: só vale depois que o RH aprova (ou 7 dias).
/// Enquanto aguarda, as batidas originais continuam valendo. Um `aguardando` por userId+dia
/// (índice parcial `pedido_ajuste_ponto_um_aguardando`, fora deste arquivo).
model PedidoAjustePonto {
  id            String                  @id @default(cuid())
  userId        String
  user          User                    @relation("PedidoAjustePontoUsuario", fields: [userId], references: [id], onDelete: Cascade)
  dia           DateTime                @db.Date
  justificativa String
  /// Itens do editor (`ItemEdicaoBatida[]`), reaplicados por `aplicarEdicaoDiaNoTx`.
  itens         Json
  /// Foto das batidas do dia no momento do pedido (`FotoBatida[]`).
  fotoAntes     Json
  /// Resumo do depois para a tela (mesmo formato do `AjustePonto.snapshotDepois`).
  resumoDepois  Json
  status        StatusPedidoAjustePonto @default(aguardando)
  decididoPorId String?
  decididoPor   User?                   @relation("PedidoAjustePontoDecisor", fields: [decididoPorId], references: [id])
  decididoEm    DateTime?
  motivoRecusa  String?
  /// AjustePonto criado ao aplicar (sem relação, como os ids informativos do ponto).
  ajusteId      String?
  createdAt     DateTime                @default(now())

  @@index([userId, dia])
  @@index([status, createdAt])
  @@map("pedido_ajuste_ponto")
}
```

Adicionar em `model User`: `pedidosAjustePonto PedidoAjustePonto[] @relation("PedidoAjustePontoUsuario")` e `pedidosAjustePontoDecididos PedidoAjustePonto[] @relation("PedidoAjustePontoDecisor")`.

- [ ] **Step 2: Gerar o SQL sem `migrate dev`** (memória: `migrate dev` pede reset neste banco)

Run (PowerShell): `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` e salvar em `prisma/migrations/20261221100000_pedido_ajuste_ponto/migration.sql`. Acrescentar no fim:

```sql
CREATE UNIQUE INDEX "pedido_ajuste_ponto_um_aguardando" ON "pedido_ajuste_ponto"("userId", "dia") WHERE "status" = 'aguardando';
```

Ler o SQL inteiro: só pode conter o enum, a tabela, os índices e as duas FKs novas (nenhum `ALTER` em outra tabela).

- [ ] **Step 3: Aplicar e gerar o client**

Run: `npx prisma migrate deploy; npm run db:generate`
Expected: "1 migration applied", client gerado sem erro.

- [ ] **Step 4: Commit**

```bash
git add prisma/schema.prisma prisma/migrations/20261221100000_pedido_ajuste_ponto/migration.sql
git commit -m "feat(ponto): tabela de pedidos de ajuste do próprio ponto"
```

---

### Task 2: Regras puras do pedido

**Files:**
- Create: `src/modules/ponto/pedido-ajuste/regras.ts`
- Test: `src/modules/ponto/pedido-ajuste/regras.test.ts`

**Interfaces:**
- Consumes: `bloqueioDeDecisao` de `@/modules/rh/quem-decide`.
- Produces:
  - `type FotoBatida = { tipo: string; horario: string; projetoId: string | null; tipoAlocacao: string | null }`
  - `fotoDasBatidas(b: { tipo: string; horario: Date; projetoId: string | null; tipoAlocacao: string | null }[]): FotoBatida[]` — ordena por horário, horário em ISO.
  - `diaMudou(foto: unknown, atuais: FotoBatida[]): boolean` — JSON ilegível = mudou.
  - `PRAZO_APROVACAO_AUTOMATICA_DIAS = 7`; `pedidoVencido(criadoEm: Date, agora: Date): boolean` (> 7 × 24 h).
  - `diasParaAprovarSozinho(criadoEm: Date, agora: Date): number` (≥ 0, arredonda para cima).
  - constantes `MOTIVO_PEDIDO_JA_DECIDIDO = "Este pedido já foi decidido."`, `MOTIVO_PEDIDO_PROPRIO = "Ninguém valida o próprio ajuste de ponto."`, `MOTIVO_PEDIDO_DE_RH = "Ajuste de ponto de quem é do RH: só um administrador valida."`, `MOTIVO_DIA_MUDOU = "O dia mudou depois do pedido; o colaborador precisa pedir de novo."`.
  - `motivoParaNaoDecidirPedido(p: { status: string; userId: string; donoEhRh: boolean }, quem: { id: string; superUsuario: boolean }): string | null`.

- [ ] **Step 1: Testes que falham**

```ts
describe("diaMudou", () => {
  const a = { tipo: "entrada", horario: "2026-12-18T11:07:00.000Z", projetoId: "p1", tipoAlocacao: "projeto" };
  const b = { tipo: "saida", horario: "2026-12-18T19:22:00.000Z", projetoId: null, tipoAlocacao: null };
  it("mesma lista em outra ordem não mudou", () => expect(diaMudou([b, a], [a, b])).toBe(false));
  it("horário diferente mudou", () => expect(diaMudou([a, b], [a, { ...b, horario: "2026-12-18T19:30:00.000Z" }])).toBe(true));
  it("projeto diferente mudou", () => expect(diaMudou([a], [{ ...a, projetoId: "p2" }])).toBe(true));
  it("batida a mais mudou", () => expect(diaMudou([a], [a, b])).toBe(true));
  it("dia vazio continua vazio", () => expect(diaMudou([], [])).toBe(false));
  it("foto ilegível conta como mudou", () => expect(diaMudou("x", [])).toBe(true));
  it("jornada noturna igual não conta como mudança", () => {
    const e = { ...a, horario: "2026-12-19T01:00:00.000Z" }; const s = { ...b, horario: "2026-12-19T09:00:00.000Z" };
    expect(diaMudou([e, s], [e, s])).toBe(false);
  });
});
describe("pedidoVencido", () => {
  const criado = new Date("2026-12-10T12:00:00Z");
  it("7 dias exatos ainda não", () => expect(pedidoVencido(criado, new Date("2026-12-17T12:00:00Z"))).toBe(false));
  it("mais de 7 dias sim", () => expect(pedidoVencido(criado, new Date("2026-12-17T12:00:01Z"))).toBe(true));
  it("faltam dias", () => expect(diasParaAprovarSozinho(criado, new Date("2026-12-15T12:00:00Z"))).toBe(2));
});
describe("motivoParaNaoDecidirPedido", () => {
  const p = { status: "aguardando", userId: "u1", donoEhRh: false };
  it("RH decide pedido de outro", () => expect(motivoParaNaoDecidirPedido(p, { id: "rh", superUsuario: false })).toBeNull());
  it("já decidido", () => expect(motivoParaNaoDecidirPedido({ ...p, status: "aprovado" }, { id: "rh", superUsuario: false })).toBe(MOTIVO_PEDIDO_JA_DECIDIDO));
  it("próprio", () => expect(motivoParaNaoDecidirPedido(p, { id: "u1", superUsuario: false })).toBe(MOTIVO_PEDIDO_PROPRIO));
  it("dono do RH só admin", () => expect(motivoParaNaoDecidirPedido({ ...p, donoEhRh: true }, { id: "rh", superUsuario: false })).toBe(MOTIVO_PEDIDO_DE_RH));
  it("superusuário decide o próprio", () => expect(motivoParaNaoDecidirPedido(p, { id: "u1", superUsuario: true })).toBeNull());
});
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/ponto/pedido-ajuste/regras.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar** `regras.ts` (sem import de Prisma/server-only/zod). `diaMudou` compara as listas ordenadas por `horario` como strings `tipo|horario|projetoId|tipoAlocacao`.
- [ ] **Step 4: Rodar e ver passar** — mesmo comando → PASS.
- [ ] **Step 5: Commit** — `feat(ponto): regras puras do pedido de ajuste`.

---

### Task 3: Dividir `editarDia`

**Files:**
- Modify: `src/modules/ponto/service.ts:335-456`

**Interfaces:**
- Produces:
  - `validarEdicaoDia(p: { userId: string; diaISO: string; itens: ItemEdicaoBatida[]; proprio: boolean; checarMesFechado: boolean }): Promise<BatidaEditada[]>` — tudo que hoje vem antes do `$transaction` (dia futuro, mês fechado se `checarMesFechado`, sequência, 20 h, R2 se `proprio`). `BatidaEditada` = retorno de `montarBatidasEdicao` (exportar o tipo).
  - `aplicarEdicaoDiaNoTx(tx: Prisma.TransactionClient, p: { userId: string; editorId: string; dia: Date; novas: BatidaEditada[]; justificativa: string; proprio: boolean; status: "pendente_ciencia" | null }): Promise<string>` — o corpo atual da transação, devolve `ajusteId`.
  - `editarDia` mantém assinatura e comportamento: `validarEdicaoDia(…, checarMesFechado: true)` + `$transaction(tx => aplicarEdicaoDiaNoTx(…))`.

- [ ] **Step 1: Extrair as duas funções** sem mudar mensagens nem ordem das checagens.
- [ ] **Step 2: Verificar** — `npx tsc -p tsconfig.json --noEmit` (PowerShell, `NODE_OPTIONS=--max-old-space-size=8192`) sem erros novos; `npx vitest run src/modules/ponto` PASS.
- [ ] **Step 3: Commit** — `refactor(ponto): separa validação e aplicação da edição do dia`.

---

### Task 4: Serviço do pedido

**Files:**
- Create: `src/modules/ponto/pedido-ajuste/service.ts`

**Interfaces:**
- Consumes: Task 2 (`fotoDasBatidas`, `diaMudou`, `pedidoVencido`, `motivoParaNaoDecidirPedido`, motivos), Task 3 (`validarEdicaoDia`, `aplicarEdicaoDiaNoTx`), `ehDoRh` (`modules/rh/gestores-rh.ts`), `recalcularBancoDaPessoa` (`modules/rh/banco/service.ts`), `notificar` com `{ categoria: "ajuste_ponto" }`.
- Produces:
  - `pedirAjusteProprio(p: { userId: string; diaISO: string; itens: ItemEdicaoBatida[]; justificativa: string }): Promise<{ pedidoId: string }>`
  - `aprovarPedidoAjuste(pedidoId: string, quem: { id: string; superUsuario: boolean } | "automatico"): Promise<{ resultado: "aprovado" | "desatualizado" }>`
  - `recusarPedidoAjuste(pedidoId: string, quem: { id: string; superUsuario: boolean }, motivo: string): Promise<void>`

Regras:
- `pedirAjusteProprio`: `validarEdicaoDia(…, proprio: true, checarMesFechado: true)`; transação: `updateMany({ userId, dia, status: "aguardando" } → "substituido")`, lê batidas do dia (`select` plano: `tipo, horario, projetoId, tipoAlocacao`), cria o pedido com `fotoAntes = fotoDasBatidas(...)`, `resumoDepois` no formato do `snapshotDepois`. P2002 → `ActionError("Já existe um pedido aguardando para este dia; tente de novo.")`.
- `aprovarPedidoAjuste`: transação: `SELECT … FOR UPDATE` no pedido (`$queryRaw`); fora de `aguardando` → `ActionError(MOTIVO_PEDIDO_JA_DECIDIDO)`; se `quem !== "automatico"`, `ehDoRh(userId)` é lido ANTES da transação e `motivoParaNaoDecidirPedido` recusa; lê batidas atuais; `diaMudou` → `update` status `desatualizado` e retorna `desatualizado` (manual: a action transforma em `ActionError(MOTIVO_DIA_MUDOU)` DEPOIS do commit, para o estado gravado ficar); senão `validarEdicaoDia(…, proprio: false, checarMesFechado: false)` (R2 não se repete — spec) feita antes da transação, `aplicarEdicaoDiaNoTx(tx, { editorId: userId, proprio: true, status: null, … })`, grava `aprovado | aprovado_automatico`, `decididoPorId` (null no automático), `decididoEm`, `ajusteId`. Depois do commit: se existe `BancoHorasMensal` do mês do dia → `recalcularBancoDaPessoa(userId, dia)`; notifica o colaborador ("Ajuste de ponto aprovado" / "aprovado automaticamente" / "não aplicado: o dia mudou"), `href: /ponto/espelho?a=AAAA&m=M`.
- `recusarPedidoAjuste`: mesmo `motivoParaNaoDecidirPedido`; `updateMany({ id, status: "aguardando" })` → count 0 = `MOTIVO_PEDIDO_JA_DECIDIDO`; notifica com o motivo.

- [ ] **Step 1: Implementar** as três funções.
- [ ] **Step 2: tsc** sem erros novos (comando da Task 3).
- [ ] **Step 3: Commit** — `feat(ponto): serviço do pedido de ajuste (pedir, aprovar, recusar)`.

(O comportamento contra o banco é provado pelo smoke da Task 8.)

---

### Task 5: Ações

**Files:**
- Modify: `src/modules/ponto/actions.ts:290-307`, `src/modules/ponto/schemas.ts`

**Interfaces:**
- Consumes: Task 4.
- Produces:
  - `ajustarPontoProprio` (mesmo nome/schema) agora chama `pedirAjusteProprio` e devolve `{ pedidoId }`.
  - `aprovarPedidoAjustePonto` — `{ ...base, gereRh: true, acao: "aprovar-ajuste-ponto", entidade: "PedidoAjustePonto", schema: pedidoAjusteIdSchema }`.
  - `recusarPedidoAjustePonto` — mesmo gate, `schema: recusarPedidoAjusteSchema`.
  - Schemas: `pedidoAjusteIdSchema = z.object({ pedidoId: z.string().min(1) })`; `recusarPedidoAjusteSchema = pedidoAjusteIdSchema.extend({ motivo: z.string().trim().min(5, "Descreva o motivo da recusa (mín. 5 caracteres).") })`.
- Ambas revalidam `/ponto/ajustes` e `/ponto/espelho`.

- [ ] **Step 1: Implementar**; `aprovar` lança `ActionError(MOTIVO_DIA_MUDOU)` quando o serviço devolve `desatualizado`.
- [ ] **Step 2: Verificar** — `npm run lint` sem erros nos arquivos tocados; `npx vitest run src/lib/with-action.test.ts src/lib/campos/guarda-campos.test.ts` PASS.
- [ ] **Step 3: Commit** — `feat(ponto): ajuste próprio vira pedido e ações do RH`.

---

### Task 6: Jobs e preferência

**Files:**
- Modify: `src/modules/ponto/pedido-ajuste/service.ts`, `src/lib/jobs-handlers.ts`, `src/lib/jobs.ts`, `src/modules/usuarios/preferencias/queries.ts`, `src/components/configuracoes/preferencias-view.tsx`

**Interfaces:**
- Produces:
  - `aprovarPedidosVencidos(agora = new Date()): Promise<{ aprovados: number; desatualizados: number; falhas: number }>` — cada pedido `aguardando` com `pedidoVencido` chama `aprovarPedidoAjuste(id, "automatico")` em try/catch próprio.
  - `avisarPedidosAguardando(agora = new Date()): Promise<number>` — lê `aguardando` (`userId`); `idsDoRh()` uma vez; para cada pedido, destinatários = superusuários ativos se o dono é do RH, senão `idsDoRh()`; sempre sem o dono. Conta por destinatário e manda UM `notificar` por pessoa: título "Ajustes de ponto aguardando validação", corpo "N ajuste(s) de ponto aguardando a sua validação.", `href: "/ponto/ajustes"`, `tag: "ajustes-ponto-<AAAA-MM-DD de SP>"`, `categoria: "ajuste_ponto"`. Devolve o número de avisos.
  - Jobs em `lib/jobs.ts`: `{ fila: "aprovar-ajustes-ponto-vencidos", cron: "15 3 * * *" }` e `{ fila: "aviso-ajustes-ponto", cron: "0 8 * * 1-5" }` (handlers finos em `jobs-handlers.ts`, log só quando > 0).
  - Preferência `notifAjustePonto: prefs.notif_ajuste_ponto !== false` e item "Ajustes de ponto a validar — aviso diário dos pedidos aguardando e resposta ao seu pedido."

- [ ] **Step 1: Implementar.**
- [ ] **Step 2: Verificar** — tsc sem erros novos; `npx vitest run src/lib` PASS.
- [ ] **Step 3: Commit** — `feat(ponto): aprovação automática em 7 dias e aviso diário ao RH`.

---

### Task 7: Tela "Ajustes a validar" e espelho

**Files:**
- Create: `src/modules/ponto/pedido-ajuste/queries.ts`, `src/modules/ponto/pedido-ajuste/acoes.ts` (+ `acoes.test.ts`), `src/app/(dashboard)/ponto/ajustes/page.tsx`, `src/components/ponto/ajustes-validar-view.tsx`, `src/components/ponto/recusar-ajuste-dialog.tsx`
- Modify: `src/components/ponto/ponto-subnav.tsx`, `src/modules/ponto/queries.ts` (`espelhoDetalhado`, `DiaEspelhoDetalhe`), `src/components/ponto/espelho-view.tsx`, `src/components/ponto/editar-dia-dialog.tsx:91-102`, páginas `/ponto`, `/ponto/espelho`, `/ponto/horas` (passar `mostrarAjustes`)

**Interfaces:**
- Consumes: Tasks 2, 5.
- Produces:
  - `filaDeAjustes(quem: { id: string; superUsuario: boolean }, filtro: "aguardando" | "decididos"): Promise<PedidoAjusteLinha[]>` com `PedidoAjusteLinha = { id; userId; nome; diaISO; justificativa; antes: string; depois: string; criadoEm: string; diasParaAprovarSozinho: number; desatualizado: boolean; status; motivoRecusa: string | null; decididoPor: string | null; bloqueio: string | null }` — `antes`/`depois` pelo `resumoSnapshot` existente (exportar de `ponto/queries.ts`); `desatualizado` = `diaMudou(foto, batidas atuais)` ao vivo; `bloqueio` = `motivoParaNaoDecidirPedido`. "Decididos" = últimos 30 dias.
  - `itensDoPedidoAjuste(l: PedidoAjusteLinha): AcaoItem[]` — ids `aprovar`, `recusar`, `ver-espelho`; `aprovar`/`recusar` desabilitados com `l.bloqueio` ou, se `desatualizado`, `aprovar` desabilitado com `MOTIVO_DIA_MUDOU`; status ≠ aguardando → só `ver-espelho`.
  - `DiaEspelhoDetalhe.pedido: { status; justificativa; depois: string; criadoEm: string; motivoRecusa: string | null } | null` — o pedido mais recente do dia que está `aguardando`, ou decidido como `recusado`/`desatualizado` nos últimos 30 dias.
  - `PontoSubnav({ mostrarAjustes }: { mostrarAjustes?: boolean })` — aba "Ajustes a validar" (`/ponto/ajustes`, ícone `ShieldCheck`) só com `mostrarAjustes` (as páginas passam `user.gereRh`).

- [ ] **Step 1: Teste do descritor que falha**

```ts
it("aguardando decidível tem aprovar, recusar e ver espelho", () =>
  expect(itensDoPedidoAjuste(linha()).map((i) => i.id)).toEqual(["aprovar", "recusar", "ver-espelho"]));
it("bloqueado desabilita com a frase", () => {
  const item = itensDoPedidoAjuste(linha({ bloqueio: MOTIVO_PEDIDO_DE_RH })).find((i) => i.id === "aprovar");
  expect(item?.tipo === "acao" && item.desabilitado).toBe(MOTIVO_PEDIDO_DE_RH);
});
it("desatualizado não aprova", () => {
  const item = itensDoPedidoAjuste(linha({ desatualizado: true })).find((i) => i.id === "aprovar");
  expect(item?.tipo === "acao" && item.desabilitado).toBe(MOTIVO_DIA_MUDOU);
});
it("decidido só ver espelho", () =>
  expect(itensDoPedidoAjuste(linha({ status: "recusado" })).map((i) => i.id)).toEqual(["ver-espelho"]));
```

(`aprovar`/`recusar` são `AcaoItemAcao` com `desabilitado`; `ver-espelho` é `AcaoItemLink` para `/ponto/espelho?u=<userId>&a=&m=`; `linha()` é uma fábrica local de `PedidoAjusteLinha` aguardando, sem bloqueio.)

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/ponto/pedido-ajuste/acoes.test.ts` → FAIL.
- [ ] **Step 3: Implementar** queries, descritor, página (`requireGestorRh()`, `CabecalhoPagina` como primeiro elemento: "Ajustes a validar" / "Ajustes que os colaboradores fizeram no próprio ponto e que só valem depois da sua validação."), view com lista/abas Aguardando|Decididos, `LinhaComMenu` + `BotaoAcoes` + `BarraSelecao` (lote só de Aprovar, `useLote`, confirmação com a contagem), diálogo de recusa com motivo, `EmptyState` "Nenhum ajuste aguardando validação.". Cada linha mostra "aprova sozinho em N dia(s)" e selo "Desatualizado".
- [ ] **Step 4: Espelho** — selo "Aguardando RH" no dia + bloco do pedido (mesmo visual do bloco "Ajuste próprio"), recusado com o motivo; no espelho de outra pessoa visto pelo RH, link "Validar em Ajustes a validar". No `EditarDiaDialog` sem `userId`: aviso no corpo "O ajuste só vale depois que o RH validar." e toast "Pedido enviado ao RH.".
- [ ] **Step 5: Rodar** — `npx vitest run src/modules/ponto src/lib` PASS; `npm run lint` sem erros novos.
- [ ] **Step 6: Commit** — `feat(ponto): tela de ajustes a validar e pedido no espelho`.

---

### Task 8: Smoke, docs e auditoria final

**Files:**
- Create: `scripts/smoke-ajuste-ponto-rh.ts` (padrão de `scripts/smoke-aviso-agendado.ts`: dados throwaway com tag, `check()`, limpeza no `finally`)
- Modify: `package.json` (`"smoke:ajuste-ponto-rh": "tsx --tsconfig tsconfig.server.json scripts/smoke-ajuste-ponto-rh.ts"`), `CLAUDE.md` (linha do smoke na lista de comandos + `ajuste_ponto` na lista de categorias), manual do ponto em `docs/manual/` (seção do espelho), `docs/manual/novidades.md`

Checks do smoke (pessoa CLT throwaway, dia útil passado do mês corrente):
1. `pedido`: `pedirAjusteProprio` não muda `Batida`, `SessaoTrabalho` nem cria `AjustePonto`.
2. `substituição`: segundo pedido no mesmo dia → primeiro `substituido`, um só `aguardando`.
3. `aprovar`: batidas = itens do pedido, `AjustePonto.proprio = true`, pedido `aprovado` com `ajusteId`.
4. `corrida`: dois `aprovarPedidoAjuste` simultâneos (`Promise.allSettled`, fora de transação) → um ok, outro `MOTIVO_PEDIDO_JA_DECIDIDO`, um só `AjustePonto` novo.
5. `desatualizado`: pedido, depois `editarDia` (RH) no mesmo dia, depois aprovar → `desatualizado`, batidas = as do RH. Repetir pelo automático.
6. `7 dias`: pedido com `createdAt` recuado 8 dias → `aprovarPedidosVencidos` aprova (`aprovado_automatico`, `decididoPorId` nulo); recuado 6 dias → fica.
7. `mes-fechado`: pedido do mês anterior criado antes, `fecharBancoDoMes` do mês, aprovar → `BancoHorasMensal.saldoMinutos` mudou.
8. `quem decide`: dono = pessoa com `rh:gerir` → aprovar por outro do RH recusa `MOTIVO_PEDIDO_DE_RH`; próprio recusa `MOTIVO_PEDIDO_PROPRIO`.
9. `recusar`: status `recusado`, motivo gravado, batidas intactas.
10. `aviso`: `avisarPedidosAguardando` duas vezes no mesmo dia → uma notificação por destinatário (mesma `tag`), o dono não recebe.

- [ ] **Step 1: Escrever o smoke.**
- [ ] **Step 2: Rodar** — `npm run smoke:ajuste-ponto-rh` → todas as linhas `[OK]`.
- [ ] **Step 3: Docs** (manual, novidades, CLAUDE.md).
- [ ] **Step 4: Auditoria final** — ler e seguir `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível pelo risco: mexe em horas/banco de horas → nível 3), incluindo verificação em tela (`/ponto/espelho` pedindo ajuste, `/ponto/ajustes` aprovando/recusando, 390×844 e 1366×768 com menu aberto) e relatório em pt-BR.
- [ ] **Step 5: Commit** — `test(ponto): smoke do pedido de ajuste` e `docs(ponto): ajuste do próprio ponto com validação do RH` (arquivos específicos, nunca `git add -A`).
