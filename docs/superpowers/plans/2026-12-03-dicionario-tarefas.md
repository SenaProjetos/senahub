# Dicionário de tarefas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cadastro de tarefas padrão com código permanente, escolhido na linha da EAP, levado pelos modelos, sugerido na
importação e na classificação assistida — a base dos relatórios por tarefa (projeto 2).

**Architecture:** Tabela própria `TarefaDicionario`; a linha da EAP só aponta para o item (`EapTarefa.tarefaDicionarioId`)
e todo atributo (tipo, sistema, mãe) é lido do item. O nome é a única cópia na linha. Regras em arquivos puros testados
(`src/modules/planejamento/dicionario/*.ts`), I/O em `*-service.ts`, escrita por `defineAction`. `GEN` nasce na própria
migração com id fixo, então todo caminho de criação o usa sem consulta.

**Tech Stack:** Next 15 / React 19, Prisma 7 (client em `@/generated/prisma/client`), Zod, Vitest (node), shadcn sobre base-ui.

**Spec:** [docs/superpowers/specs/2026-12-03-dicionario-tarefas-design.md](../specs/2026-12-03-dicionario-tarefas-design.md)
(decisões da equipe: [2026-12-03-relatorios-por-tarefa-decisoes-equipe.md](../specs/2026-12-03-relatorios-por-tarefa-decisoes-equipe.md)).

## Global Constraints

- Branch `feat/dicionario-tarefas` a partir de `dev` (nunca `master`). Commits em pt-BR, Conventional; `git add` de
  arquivos específicos, nunca `-A`; conferir `git show --stat`.
- Código em inglês onde já é o padrão do módulo; nomes de domínio em português como no resto de `planejamento`; todo
  texto de tela em pt-BR.
- Migração: **nunca** `npm run db:migrate` (pede reset). Gerar com
  `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, conferir que o SQL só
  tem a mudança nova, gravar em `prisma/migrations/20261204120000_dicionario_tarefas/migration.sql`, aplicar com
  `npx prisma migrate deploy`, depois `npm run db:generate`.
- Toda escrita por `defineAction` (auditoria). Dentro de `$transaction`: sem `Promise.all`, sem `select`/`include`
  aninhado de relação (ler plano, um model por consulta).
- Escrita concorrente: `updateMany` condicionado ao valor lido; `count !== 1` → `ActionError` com a frase do motivo.
- Toda mutação que muda nome/disciplina de linha da EAP chama `aposMudarEap(projetoId, autorId)` (`planejamento/pos-eap.ts`)
  depois da transação.
- Telas: `CabecalhoPagina` primeiro, ADR-0002 (descritor puro `itensDe…` → `LinhaComMenu` + `BotaoAcoes` + `BarraSelecao`;
  destrutivo com `await confirm()` antes de `startTransition`; nunca `contextmenu` à mão), 390×844 sem rolagem lateral.
- Vitest pelo PowerShell (Git Bash quebra o vitest): `npx vitest run <arquivo>`.
- Constantes fixas: `ID_GEN = "dicionario-gen"`, `CODIGO_GEN = "GEN"`, separador `·` (U+00B7), categoria de notificação
  `dicionario_tarefa`, chave de memória `planejamento.dicionario.memoria` em `ConfigSistema`.
- Conta principal = `superUsuario || ehSocio` (sessão). Escolher/solicitar na EAP = `planejamento:gerir`. Ler o dicionário
  = interno com `planejamento:ver`.

## Review Focus

1. **Duas pessoas escolhem item na mesma linha, ou a classificação assistida grava enquanto o painel está aberto** — o
   segundo recebe "A linha mudou…" e nada é sobrescrito (Task 7, teste no smoke).
2. **Dois itens ativos com o mesmo nome na mesma disciplina** — a pessoa espera recusa ("Já existe…"), senão o R9 vira
   duas tarefas iguais na lista (Task 2 regra pura + Task 5 serviço).
3. **Disciplina do projeto sem catálogo (legada)** — a lista abre com todas as disciplinas e o verificador não acusa
   divergência (Task 2 `opcoesParaLinha`, Task 7 `divergeDoDicionario`).
4. **Modelo com código de item desativado ou inexistente** — a linha nasce `GEN` e a tela de aplicação lista os códigos
   ignorados (Task 10).
5. **Linha de atividade vira agrupamento depois de classificada** — o valor fica gravado, a lista e o verificador o
   ignoram, e o nome deixa de ser travado (Task 2 `linhaCarregaCodigo`, Task 7).

---

### Task 1: Schema e migração (com `GEN`)

**Files:**
- Modify: `prisma/schema.prisma` (novos models perto de `EapCatalogo`, ~linha 4986; coluna em `EapTarefa`, ~5245;
  relações inversas em `DisciplinaCatalogo`, `EapCatalogo`, `User`, `Projeto`)
- Create: `prisma/migrations/20261204120000_dicionario_tarefas/migration.sql`

**Interfaces:**
- Produces: models `TarefaDicionario` (`@@map("tarefa_dicionario")`), `SolicitacaoTarefaDicionario`
  (`@@map("solicitacao_tarefa_dicionario")`), enum `StatusSolicitacaoDicionario { aberta atendida recusada }`, coluna
  `EapTarefa.tarefaDicionarioId String?` (relação `onDelete: Restrict`, `@@index([tarefaDicionarioId])`).

- [ ] **Step 1: Escrever os models**

`TarefaDicionario`: `id` cuid, `codigo String @unique`, `nome`, `disciplinaCatalogoId String?` (Restrict),
`tipoAtividadeId String?` (→ `EapCatalogo`, relação `"DicionarioTipo"`, Restrict), `sistemaId String?` (→ `EapCatalogo`,
`"DicionarioSistema"`, Restrict), `maeId String?` (auto-relação `"DicionarioVariantes"`, Restrict), `ativo Boolean @default(true)`,
`ordem Int @default(0)`, `versao Int @default(1)`, `autorId String?` (→ User, SetNull), `createdAt`, `updatedAt`;
`@@index([disciplinaCatalogoId])`, `@@index([maeId])`. Comentário `///` em cada campo dizendo a regra do spec (código
imutável, `GEN` fixo, Restrict = item não se apaga).

`SolicitacaoTarefaDicionario`: `id`, `solicitanteId` (→ User, Restrict), `projetoId String?` (SetNull),
`eapTarefaId String?` (SetNull), `disciplinaCatalogoId String?` (SetNull), `nomeSugerido`, `observacao String?`,
`status StatusSolicitacaoDicionario @default(aberta)`, `itemId String?` (→ TarefaDicionario, SetNull), `resposta String?`,
`decididoPorId String?` (→ User, SetNull), `decididoEm DateTime?`, `createdAt`; `@@index([status])`.

- [ ] **Step 2: Gerar o SQL e acrescentar a linha do `GEN`**

Run: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
Expected: só CREATE TYPE/TABLE/INDEX/FK das duas tabelas e o ALTER TABLE de `eap_tarefa`. Gravar no arquivo da migração e
acrescentar no fim:

```sql
INSERT INTO "tarefa_dicionario" ("id", "codigo", "nome", "ativo", "ordem", "versao", "createdAt", "updatedAt")
VALUES ('dicionario-gen', 'GEN', 'Fora do dicionário', true, 0, 1, now(), now())
ON CONFLICT ("codigo") DO NOTHING;
```

- [ ] **Step 3: Aplicar e gerar o client**

Run: `npx prisma migrate deploy` e `npm run db:generate`
Expected: "1 migration applied"; generate sem erro.

- [ ] **Step 4: Commit** — `feat(planejamento): tabelas do dicionário de tarefas e GEN`

---

### Task 2: Regras puras do dicionário

**Files:**
- Create: `src/modules/planejamento/dicionario/regras.ts`
- Test: `src/modules/planejamento/dicionario/regras.test.ts`

**Interfaces:**
- Produces (todas exportadas, sem Prisma/Next):
  - `ID_GEN = "dicionario-gen"`, `CODIGO_GEN = "GEN"`, `SEP = "·"`
  - `ABREVIACAO_TIPO: Readonly<Record<string, string>>` — sigla do catálogo de tipos → abreviação do código:
    `PLN→PLA, LEV→LEV, MOD→MOD, LAN→LAN, DIM→DIM, CAL→CAL, DET→DET, DOC→DOC, CMP→COM, ANA→ANA, COR→COR, REV→REV, VAL→VAL, APR→APR, EMT→EMI, RCL→RCL, RIN→RIN`
  - `sugerirCodigo(p: { siglaDisciplina: string | null; siglaTipo: string; siglaSistema: string | null }, existentes: ReadonlySet<string>): string`
  - `validarCodigo(codigo: string): string | null` (regex `^(GEN|[A-Z]{3}·[A-Z]{3}·[A-Z0-9]{2,4}(-\d{2})?)$`)
  - `type ItemRegra = { id: string; codigo: string; nome: string; disciplinaCatalogoId: string | null; maeId: string | null; ativo: boolean }`
  - `motivoParaMae(item: { id: string | null; disciplinaCatalogoId: string | null; temVariantes: boolean }, mae: ItemRegra | null): string | null`
  - `motivoParaAlterarGen(codigo: string): string | null`
  - `motivoNomeRepetido(nome: string, disciplinaCatalogoId: string | null, itens: readonly ItemRegra[], ignorarId?: string): string | null` (compara sem acento/caixa, só ativos)
  - `linhaCarregaCodigo(l: { tipoEap: string; ehResumo: boolean }): boolean` — `atv`/`mrc` e não resumo
  - `valorInicialDaLinha(tipoEap: string): string | null` — `atv`/`mrc` → `ID_GEN`, resto `null`
  - `opcoesParaLinha<T extends ItemRegra>(itens: readonly T[], f: { disciplinaCatalogoId: string | null; todas: boolean }): { mae: T; variantes: T[] }[]`
  - `divergeDoDicionario(efetivaCatalogoId: string | null, itemCatalogoId: string | null): boolean`
  - `motivoParaRenomearLinha(l: { codigoItem: string | null; tipoEap: string; ehResumo: boolean }): string | null`
  - Frases exportadas: `MOTIVO_GEN_FIXO = "GEN é o item fixo de \"Fora do dicionário\" e não muda."`,
    `MOTIVO_MAE_TEM_MAE = "A tarefa-mãe escolhida já é variante de outra. O dicionário tem só dois níveis."`,
    `MOTIVO_ITEM_COM_VARIANTES = "Esta tarefa já é mãe de variantes e não pode virar variante."`,
    `MOTIVO_MAE_OUTRA_DISCIPLINA = "A tarefa-mãe é de outra disciplina."`, `MOTIVO_MAE_ELA_MESMA = "Uma tarefa não pode ser mãe de si mesma."`,
    `MOTIVO_NOME_REPETIDO = "Já existe uma tarefa ativa com este nome nesta disciplina."`,
    `MOTIVO_NOME_DO_DICIONARIO = "Nome padrão do dicionário. Para mudar, troque a tarefa ou use GEN."`

- [ ] **Step 1: Testes que falham** (`regras.test.ts`), entre eles:

```ts
it("sugere o código pela disciplina, tipo e sistema", () => {
  expect(sugerirCodigo({ siglaDisciplina: "EST", siglaTipo: "MOD", siglaSistema: "SUP" }, new Set())).toBe("EST·MOD·SUP");
  expect(sugerirCodigo({ siglaDisciplina: "HID", siglaTipo: "CMP", siglaSistema: null }, new Set())).toBe("HID·COM·GER");
  expect(sugerirCodigo({ siglaDisciplina: null, siglaTipo: "PLN", siglaSistema: null }, new Set())).toBe("GER·PLA·GER");
});
it("colisão ganha -02, -03", () => {
  expect(sugerirCodigo({ siglaDisciplina: "ELE", siglaTipo: "LAN", siglaSistema: null }, new Set(["ELE·LAN·GER", "ELE·LAN·GER-02"]))).toBe("ELE·LAN·GER-03");
});
it("valida o formato", () => {
  expect(validarCodigo("PCI·LAN·DTE")).toBeNull();
  expect(validarCodigo("ELE·DIM·SPDA")).toBeNull();
  expect(validarCodigo("EST-MOD-SUP")).not.toBeNull();
});
it("dois níveis", () => {
  const mae = { id: "m", codigo: "ELE·LAN·GER", nome: "x", disciplinaCatalogoId: "ele", maeId: "avó", ativo: true };
  expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "ele", temVariantes: false }, mae)).toBe(MOTIVO_MAE_TEM_MAE);
  expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "ele", temVariantes: true }, { ...mae, maeId: null })).toBe(MOTIVO_ITEM_COM_VARIANTES);
  expect(motivoParaMae({ id: "v", disciplinaCatalogoId: "hid", temVariantes: false }, { ...mae, maeId: null })).toBe(MOTIVO_MAE_OUTRA_DISCIPLINA);
});
it("GEN não muda", () => expect(motivoParaAlterarGen("GEN")).toBe(MOTIVO_GEN_FIXO));
it("nome repetido na mesma disciplina, ignorando acento e caixa", () => { /* "Modelagem Elétrica" × "modelagem eletrica" → MOTIVO_NOME_REPETIDO; outra disciplina → null; inativo → null */ });
it("lista da linha: disciplina + itens sem disciplina; sem disciplina = todas; só ativos; GEN primeiro; variantes sob a mãe", () => { /* … */ });
it("agrupamento não carrega código e não trava nome", () => {
  expect(linhaCarregaCodigo({ tipoEap: "atv", ehResumo: true })).toBe(false);
  expect(motivoParaRenomearLinha({ codigoItem: "EST·MOD·SUP", tipoEap: "atv", ehResumo: true })).toBeNull();
  expect(motivoParaRenomearLinha({ codigoItem: "EST·MOD·SUP", tipoEap: "atv", ehResumo: false })).toBe(MOTIVO_NOME_DO_DICIONARIO);
  expect(motivoParaRenomearLinha({ codigoItem: "GEN", tipoEap: "atv", ehResumo: false })).toBeNull();
});
it("diverge só com as duas disciplinas conhecidas e diferentes", () => {
  expect(divergeDoDicionario("a", "b")).toBe(true);
  expect(divergeDoDicionario(null, "b")).toBe(false);
  expect(divergeDoDicionario("a", null)).toBe(false);
});
```

- [ ] **Step 2:** `npx vitest run src/modules/planejamento/dicionario/regras.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `regras.ts` com as assinaturas acima. Normalização de nome: reusar `chaveDeNome` de
  `planejamento/modelos/mapeamento.ts` (já exportada).
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** — `feat(planejamento): regras do dicionário de tarefas`

---

### Task 3: Conta principal e categoria de notificação

**Files:**
- Create: `src/lib/conta-principal.ts`, `src/lib/conta-principal.test.ts`, `src/lib/conta-principal-queries.ts`
- Modify: `src/modules/usuarios/preferencias/queries.ts` (~linha 73), `src/components/configuracoes/preferencias-view.tsx`

**Interfaces:**
- Produces: `ehContaPrincipal(u: { superUsuario: boolean; ehSocio: boolean }): boolean`;
  `MOTIVO_SO_CONTA_PRINCIPAL = "Só as contas principais (superusuário e sócios) alteram o dicionário de tarefas."`;
  `idsDasContasPrincipais(): Promise<string[]>` (server-only: usuários `ativo`, internos, com `superUsuario` ou
  `socio.ativo`); preferência `notifDicionarioTarefa` (`notif_dicionario_tarefa !== false`).

- [ ] **Step 1:** teste: superusuário → true; sócio → true; nenhum → false.
- [ ] **Step 2:** `npx vitest run src/lib/conta-principal.test.ts` → FAIL.
- [ ] **Step 3:** implementar os dois arquivos; acrescentar a preferência e o interruptor "Dicionário de tarefas (pedidos
  de tarefa nova e respostas)" na tela de Preferências, no mesmo padrão de `notifAlteracaoCronograma`.
- [ ] **Step 4:** teste → PASS.
- [ ] **Step 5: Commit** — `feat(planejamento): conta principal e aviso do dicionário`

---

### Task 4: Carga inicial (99 itens + sistemas) e o smoke

**Files:**
- Create: `src/modules/planejamento/dicionario/carga-inicial.ts` (dados puros), `carga-inicial.test.ts`,
  `src/modules/planejamento/dicionario/carga.ts` (resolução pura), `carga.test.ts`,
  `src/modules/planejamento/dicionario/carga-service.ts`, `scripts/carregar-dicionario.ts`,
  `scripts/smoke-dicionario-tarefas.ts`
- Modify: `package.json` (scripts `dicionario:carregar`, `smoke:dicionario-tarefas`), `prisma/seed.ts` (depois de
  `semearEapCatalogo`, chamar `carregarDicionario(prisma, { gravar: true })` e imprimir o relatório)

**Interfaces:**
- Consumes: `ABREVIACAO_TIPO`, `ID_GEN` (Task 2); `versaoMaisRecente` (`projetos/nomenclatura/versao.ts`).
- Produces:
  - `SISTEMAS_NOVOS: { sigla: string; nome: string }[]` — os 11 do spec §3 (FUN, INF, SUP, CNT, ARC, DUT, EXA, CEN, DIS, DAD, CAM).
  - `type ItemInicial = { codigo: string; nome: string; siglaDisciplina: string | null; siglaTipo: string /* sigla do catálogo de tipos */; siglaSistema: string | null /* sigla do catálogo de sistemas */; maeCodigo?: string }`
  - `ITENS_INICIAIS: ItemInicial[]` — a lista da fonte §4 com as trocas do spec §3. Sufixo do código → sigla do catálogo
    para sistemas que já existem: `AGF→AF`, `AGQ→AQ`, `HDT→HID`, `SPK→SPR`, `DTE→DET`, `ALM→ALA`, `PDA→SPDA`; os
    demais (ILU, TOM, FOR, QUA, MED, ATE, REC, RES, ESG, PLU, EXT, ROT e os 11 novos) são iguais.
  - `disciplinaPelaSigla(sigla: string, versao: number, siglas: readonly { sigla: string; categoria: string; oficial: boolean; versaoDesde: number; versaoAte: number | null; disciplinaCatalogoId: string | null }[], disciplinas: readonly { id: string; versaoDesde: number; versaoAte: number | null }[]): string | null`
  - `carregarDicionario(db: PrismaClient, o: { gravar: boolean }): Promise<{ sistemasCriados: string[]; itensCriados: string[]; itensExistentes: number; pulados: { codigo: string; motivo: string }[] }>`

- [ ] **Step 1: Testes dos dados** (`carga-inicial.test.ts`): 99 itens; códigos únicos; nenhum `GEN`; contagem por
  prefixo `{ EST: 12, FUN: 8, ELE: 18, HID: 15, PCI: 12, CLI: 10, GAS: 8, TEL: 7, SEG: 1, PDA: 5, GER: 3 }`; todo
  `validarCodigo` nulo; o meio do código = `ABREVIACAO_TIPO[siglaTipo]`; o prefixo = `siglaDisciplina ?? "GER"`; toda
  `maeCodigo` existe, não tem mãe e tem a mesma `siglaDisciplina`; todo `siglaSistema` está em `EAP_CATALOGO` (sistema,
  importado de `prisma/seed-catalogos.ts`) ou em `SISTEMAS_NOVOS`; `CLI·DIM·ARC`, `TEL·LAN·DAD`, `SEG·LAN·CAM`,
  `ELE·DIM·PDA`, `PDA·DIM·PDA` presentes; nenhum código começa com `INC` ou `CAB`.
- [ ] **Step 2: Teste de `disciplinaPelaSigla`**: na versão 2, `SEG` resolve Segurança e Alarme (sigla oficial com
  `versaoDesde: 2`) e não o CFTV antigo (`versaoAte: 1`); `PDA` resolve SPDA; sinônimo (`oficial: false`) não resolve;
  disciplina encerrada na versão não resolve.
- [ ] **Step 3:** `npx vitest run src/modules/planejamento/dicionario/carga` → FAIL.
- [ ] **Step 4:** implementar dados, `carga.ts` e `carga-service.ts`: versão = `versaoMaisRecente` das publicadas; cria
  sistemas novos que faltam (global, `projetoId: null`); cria itens que faltam por `codigo` (primeira passada sem mãe,
  segunda liga `maeId`); nunca altera item existente; disciplina/tipo/sistema não achado → `pulados` com o motivo. Sem
  `--gravar` só relata. `scripts/carregar-dicionario.ts` imprime o relatório.
- [ ] **Step 5:** testes → PASS. Rodar `npm run dicionario:carregar` (relatório, nada gravado) e depois
  `npm run dicionario:carregar -- --gravar` duas vezes: a segunda com `itensCriados` vazio.
- [ ] **Step 6: Smoke inicial** — `scripts/smoke-dicionario-tarefas.ts` (padrão dos smokes existentes, banco de dev,
  limpa o que cria): carga idempotente (2 rodadas, mesma contagem); `GEN` existe com id `dicionario-gen`.
- [ ] **Step 7: Commit** — `feat(planejamento): carga inicial do dicionário de tarefas`

---

### Task 5: Serviço e actions de gestão (itens e sistemas)

**Files:**
- Create: `src/modules/planejamento/dicionario/schemas.ts`, `service.ts`, `actions.ts`, `queries.ts`
- Modify: `scripts/smoke-dicionario-tarefas.ts`

**Interfaces:**
- Consumes: regras da Task 2; `ehContaPrincipal`, `MOTIVO_SO_CONTA_PRINCIPAL` (Task 3); `sincronizarCards(db, projetoId, autorId)` (`planejamento/recursos-service.ts`).
- Produces:
  - `type NovoItem = { codigo: string; nome: string; disciplinaCatalogoId: string | null; tipoAtividadeId: string; sistemaId: string | null; maeId: string | null }`
  - `criarItemNoTx(tx, i: NovoItem, autorId: string): Promise<{ id: string; codigo: string }>` (usada também pela Task 9)
  - `criarItemNoBanco(i: NovoItem, autorId): Promise<{ id; codigo }>`
  - `editarItemNoBanco(i: { id: string; versao: number; nome: string; tipoAtividadeId: string; sistemaId: string | null; maeId: string | null }, autorId): Promise<{ linhasRenomeadas: number }>`
  - `definirAtivoNoBanco(i: { id: string; versao: number; ativo: boolean }): Promise<void>`
  - `criarSistemaNoBanco(i: { sigla: string; nome: string }): Promise<{ id: string }>`, `editarSistemaNoBanco(i: { id: string; nome: string; ativo: boolean }): Promise<void>`
  - Actions (`defineAction`, `modulo: "planejamento"`, `interno: true`, handler começa com `if (!ehContaPrincipal(ctx.user)) throw new ActionError(MOTIVO_SO_CONTA_PRINCIPAL)`, `capturarAntes` nas edições):
    `criarItemDicionario`, `editarItemDicionario`, `definirAtivoItemDicionario`, `criarSistemaDicionario`, `editarSistemaDicionario`
  - Queries: `listarDicionario(): Promise<ItemDaLista[]>` (`ItemDaLista` = item + sigla vigente e nome da disciplina,
    sigla/nome de tipo e sistema, código da mãe, `linhas: number`), `opcoesDoDicionario(): Promise<OpcaoDicionario[]>`
    (`{ id, codigo, nome, disciplinaCatalogoId, maeId, ativo }` dos ativos + `GEN`), `listarSistemas()`.
  - `MOTIVO_ITEM_MUDOU = "Outra pessoa alterou esta tarefa do dicionário. Recarregue e tente de novo."`

- [ ] **Step 1:** Zod em `schemas.ts` (nome 3–150, código pelo `validarCodigo`, sigla de sistema `^[A-Z0-9]{2,4}$` em maiúsculas).
- [ ] **Step 2:** implementar o serviço. Criar: confere categoria de tipo/sistema, `motivoParaMae`, `motivoNomeRepetido`,
  P2002 de `codigo` → "Já existe uma tarefa com o código X.". Editar: `motivoParaAlterarGen`; `updateMany` por
  `{ id, versao }` com `versao: { increment: 1 }` (0 → `MOTIVO_ITEM_MUDOU`); se o nome mudou, na mesma transação
  `eapTarefa.updateMany({ where: { tarefaDicionarioId: id, tipoEap: { in: ["atv", "mrc"] } }, data: { nome } })`; os
  `projetoId` afetados são lidos antes, e depois do commit `sincronizarCards` roda em cada um. Desativar `GEN` recusa.
- [ ] **Step 3:** smoke: criar item com nome repetido recusa; editar com versão velha recusa; renomear um item usado em
  duas linhas de dois projetos renomeia as duas e o título do card gerado; conta sem superusuário nem sócio recusada nas
  cinco actions (chamar o serviço com o gate da action reproduzido, como os outros smokes fazem).
- [ ] **Step 4:** `npm run smoke:dicionario-tarefas` → todas as verificações OK.
- [ ] **Step 5: Commit** — `feat(planejamento): gestão do dicionário e dos sistemas`

---

### Task 6: Tela de gestão (Tarefas e Sistemas)

**Files:**
- Create: `src/app/(dashboard)/configuracoes/dicionario-tarefas/page.tsx`, `src/components/planejamento/dicionario/dicionario-view.tsx`,
  `item-dicionario-dialog.tsx`, `sistema-dialog.tsx`, `src/modules/planejamento/dicionario/acoes.ts`, `acoes.test.ts`
- Modify: `src/app/(dashboard)/configuracoes/page.tsx` (cartão "Dicionário de tarefas", depois de "Tipos de empreendimento")

**Interfaces:**
- Consumes: queries e actions da Task 5; `sugerirCodigo` (Task 2).
- Produces: `itensDeItemDicionario(i: { codigo: string; ativo: boolean }, ctx: { podeGerir: boolean }): AcaoItem[]` (ids
  `editar`, `desativar`/`ativar`; `GEN` → desabilitados com `MOTIVO_GEN_FIXO`; sem `podeGerir` → `[]`);
  `itensDeSistema(s: { ativo: boolean }, ctx: { podeGerir: boolean }): AcaoItem[]`. Abas por `?aba=tarefas|sistemas|solicitacoes`
  (a terceira chega na Task 9).

- [ ] **Step 1:** testes dos descritores (`acoes.test.ts`): GEN desabilitado com a frase; sem permissão vazio; ativo
  mostra "Desativar", inativo "Ativar".
- [ ] **Step 2:** `npx vitest run src/modules/planejamento/dicionario/acoes.test.ts` → FAIL; implementar; → PASS.
- [ ] **Step 3:** página: `requireInterno()` + `planejamento:ver`; `podeGerir = ehContaPrincipal(user)`. Lista agrupada por
  disciplina, mãe › variantes, filtros disciplina/tipo/sistema/ativos e busca; colunas código, nome, tipo, sistema, nº de
  linhas. Diálogo de criação mostra o código sugerido (editável só na criação, validado); edição sem campo de código, e
  quando o nome muda mostra "N linhas da EAP passam a se chamar …". Sem permissão: só leitura.
- [ ] **Step 4:** conferir em tela (dev server desta pasta) a 390×844 e 1366×768 com menu aberto; prints em
  `prints-auditoria/2026-12-xx_dicionario/`.
- [ ] **Step 5: Commit** — `feat(planejamento): tela do dicionário de tarefas`

---

### Task 7: Linha da EAP — escolha, nome travado, caminhos de criação, verificador

**Files:**
- Create: `src/modules/planejamento/dicionario/escolha-service.ts`, `src/modules/planejamento/dicionario/criacao-guarda.test.ts`
- Modify: `src/modules/planejamento/queries.ts` (`eapDoProjeto`, ~linha 480), `src/modules/planejamento/linha-service.ts`
  (`editarLinhaNoBanco` ~103, `salvarLinhaNoBanco` ~253), `src/modules/planejamento/actions.ts` (nova action + `criarEapTarefa` ~206),
  os caminhos de criação (`arvore-service.ts:99`, `colar-tarefas-service.ts:66`, `colar-bloco-service.ts:147`,
  `desfazer/service.ts:208`, `modelos/disciplina-service.ts:216,259`, `modelos/pelas-fases-service.ts:198-199`,
  `modelos/service.ts:473`, `projetos/duplicar-service.ts:211` + `projetos/duplicar-eap.ts`),
  `src/modules/planejamento/qualidade.ts`, `qualidade.test.ts`, o chamador de `verificarCronograma` em `planejamento/service.ts`,
  `scripts/smoke-dicionario-tarefas.ts`

**Interfaces:**
- Consumes: Task 2 (`ID_GEN`, `valorInicialDaLinha`, `linhaCarregaCodigo`, `motivoParaRenomearLinha`, `divergeDoDicionario`);
  `efetivasDaArvore` (`card-eap/arvore.ts`); `aposMudarEap`.
- Produces:
  - `EapTarefaDTO` ganha `dicionario: { id: string; codigo: string; nome: string; disciplinaCatalogoId: string | null } | null`
    e `disciplinaCatalogoIdEfetiva: string | null`.
  - `definirTarefaDaLinha(p: { linhaId: string; itemId: string; lidoId: string | null }, autorId: string): Promise<{ projetoId: string }>`
  - Action `definirTarefaDicionarioLinha` (`planejamento:gerir`, schema `{ linhaId, itemId, lidoId }`, chama `aposMudarEap` depois).
  - Frases: `MOTIVO_LINHA_MUDOU = "A tarefa do dicionário desta linha mudou enquanto você escolhia. Recarregue e tente de novo."`,
    `MOTIVO_ITEM_INATIVO = "Esta tarefa do dicionário está desativada."`, `MOTIVO_LINHA_SEM_CODIGO = "Só atividades e marcos recebem tarefa do dicionário."`
  - `RegraQualidade` ganha `"disciplina_diferente_dicionario"` (severidade `alerta`); `LinhaQualidade` ganha `dicionarioDiverge?: boolean`.

- [ ] **Step 1: Guarda que falha** (`criacao-guarda.test.ts`, no molde de `inicio-pelo-ponto-guarda.test.ts`): toda linha com
  `eapTarefa.create(` / `createMany(` em `src/` (fora de `generated` e testes) precisa de `dicionario-ok:` nas 6 linhas
  acima. Run: `npx vitest run src/modules/planejamento/dicionario/criacao-guarda.test.ts` → FAIL listando os 10 lugares.
- [ ] **Step 2: Caminhos de criação.** Em cada um, o valor e o comentário `// dicionario-ok: <motivo>`:
  nova linha (`criarEapTarefa`, `arvore-service`) e colar tarefas → `valorInicialDaLinha(tipoEap)`; colar bloco e duplicar
  projeto → o `tarefaDicionarioId` da origem como está (`duplicar-eap.ts` ganha o campo no tipo e copia); desfazer →
  comentário apenas (a foto já traz a coluna); pelas fases → `ID_GEN` nas `atv`; modelos (`service.ts:473`,
  `disciplina-service.ts`) → o que `aplicarModelo` devolver (Task 10; até lá, `valorInicialDaLinha`). Guarda → PASS.
- [ ] **Step 3: Teste do verificador que falha** (`qualidade.test.ts`): linha `atv` com `dicionarioDiverge: true` gera um
  achado `disciplina_diferente_dicionario` `alerta`; sem a flag, nenhum; resumo nunca. Run → FAIL; implementar em
  `qualidade.ts`; o chamador calcula a flag com `divergeDoDicionario(catálogo da disciplina efetiva, item.disciplinaCatalogoId)`
  só quando `linhaCarregaCodigo`. → PASS.
- [ ] **Step 4: `eapDoProjeto`** passa o item e a disciplina efetiva de catálogo (`efetivasDaArvore` + mapa
  `Disciplina.id → catalogoId`; disciplina legada sem catálogo → `null`).
- [ ] **Step 5: `definirTarefaDaLinha`.** Fora da transação lê linha (tipo, nome, disciplinaId, projetoId,
  `tarefaDicionarioId`, nº de filhas) e item; recusa `MOTIVO_LINHA_SEM_CODIGO` se `!linhaCarregaCodigo`, `MOTIVO_ITEM_INATIVO`
  se inativo e diferente do atual. Na transação: `updateMany({ where: { id, tarefaDicionarioId: lidoId }, data: { tarefaDicionarioId: itemId, ...(item ≠ GEN ? { nome: item.nome } : {}) } })`,
  0 → `MOTIVO_LINHA_MUDOU`; se a linha não tem disciplina própria nem herdada e o projeto tem exatamente uma `Disciplina`
  com `catalogoId = item.disciplinaCatalogoId`, grava `disciplinaId` (condicionado a `disciplinaId: null`). Nunca chama
  `exigirPlanoEditavel` (plano aprovado é livre — spec §5.4). Auditoria pela action.
- [ ] **Step 6: Nome travado.** `editarLinhaNoBanco` e `salvarLinhaNoBanco` leem `nome` e o `codigo` do item; se `i.nome`
  difere do gravado e `motivoParaRenomearLinha(...)` devolve frase → `ActionError(MOTIVO_NOME_DO_DICIONARIO)`. Procurar
  outro caminho que grave `nome` de `eapTarefa` (`rg "eapTarefa\.update" src/modules/planejamento`) e aplicar o mesmo.
- [ ] **Step 7: Smoke:** escolher item troca o nome; `GEN` mantém; disciplina vazia preenchida e preenchida intacta; plano
  aprovado aceita sem abrir revisão; duas escolhas com o mesmo `lidoId` → a segunda recusa `MOTIVO_LINHA_MUDOU`;
  renomear linha com item recusa, com `GEN` passa; linha nova à mão nasce `GEN`; duplicar projeto copia o item; achado
  aparece com disciplina divergente.
- [ ] **Step 8:** `npx vitest run src/modules/planejamento` e `npm run smoke:dicionario-tarefas` → PASS; rodar também
  `npm run smoke:salvar-linha-eap`, `smoke:eap-lote`, `smoke:duplicar-projeto`, `smoke:desfazer-eap` (nada quebrou).
- [ ] **Step 9: Commit** — `feat(planejamento): tarefa do dicionário na linha da EAP`

---

### Task 8: Linha da EAP — tela (painel, menu, lote)

**Files:**
- Create: `src/components/planejamento/dicionario/campo-tarefa-dicionario.tsx`
- Modify: `src/components/planejamento/eap-linha-painel.tsx`, `src/components/planejamento/eap-workspace.tsx`,
  `src/modules/planejamento/acoes-eap.ts`, `acoes-eap.test.ts`, a página que monta a EAP (carregar `opcoesDoDicionario()`)

**Interfaces:**
- Consumes: `opcoesParaLinha`, `MOTIVO_NOME_DO_DICIONARIO` (Task 2); `OpcaoDicionario` (Task 5); `definirTarefaDicionarioLinha`, DTO (Task 7).
- Produces: `CampoTarefaDicionario({ valor: string | null /* id */, disciplinaCatalogoId: string | null, opcoes: OpcaoDicionario[], desabilitado?: string, onEscolher(id: string): void, onSolicitar?(): void })`
  — reutilizado na Task 10 (editor de modelo); `ACAO_DEFINIR_TAREFA = "definir-tarefa-dicionario"`.

- [ ] **Step 1: Teste do descritor que falha** (`acoes-eap.test.ts`): com `podeGerir`, linha não resumo traz
  `definir-tarefa-dicionario` "Definir tarefa do dicionário" (também com `planoTravado`, sem desabilitar); resumo não traz;
  sem `podeGerir` não traz. Run → FAIL; implementar; → PASS.
- [ ] **Step 2:** `CampoTarefaDicionario` com `Popover` + campo de busca + lista agrupada (mãe › variantes), interruptor
  "Todas as disciplinas" (ligado e travado quando `disciplinaCatalogoId` é nulo), rodapé "Não achei: solicitar item novo"
  quando `onSolicitar` existe. Toque: alvos do padrão (`pointer-coarse`).
- [ ] **Step 3:** no painel da linha: o campo acima do nome, com `lidoId` = item atual; com item ≠ `GEN` e linha de
  atividade, o nome fica desabilitado com `MOTIVO_NOME_DO_DICIONARIO` como texto de ajuda. Menu/`…`/barra: a ação abre um
  diálogo com o campo e repete `definirTarefaDicionarioLinha` por `useLote` (limite 100, relatório de falhas parciais).
- [ ] **Step 4:** conferir em tela (prints): escolher, busca, filtro, lote de 3 linhas, nome travado, 390 px.
- [ ] **Step 5: Commit** — `feat(planejamento): escolher tarefa do dicionário na EAP`

---

### Task 9: Solicitações de item novo

**Files:**
- Create: `src/modules/planejamento/dicionario/solicitacao-service.ts`, `solicitacao-actions.ts`,
  `src/components/planejamento/dicionario/solicitar-item-dialog.tsx`, `solicitacoes-aba.tsx`
- Modify: `src/modules/planejamento/dicionario/acoes.ts` (+ teste), `dicionario-view.tsx`, `eap-linha-painel.tsx`
  (`onSolicitar`), `scripts/smoke-dicionario-tarefas.ts`

**Interfaces:**
- Consumes: `criarItemNoTx`, `NovoItem` (Task 5); `idsDasContasPrincipais` (Task 3); `notificarMuitos`/`notificar` (`lib/notificar.ts`); `ID_GEN`.
- Produces:
  - `solicitarItem(i: { nomeSugerido: string; disciplinaCatalogoId: string | null; observacao: string | null; projetoId: string | null; eapTarefaId: string | null }, autorId: string): Promise<{ id: string }>`
  - `atenderSolicitacao(i: { solicitacaoId: string; item: NovoItem }, autorId: string): Promise<{ itemId: string; aplicadaNaLinha: boolean; projetoId: string | null }>`
  - `recusarSolicitacao(i: { solicitacaoId: string; resposta: string }, autorId: string): Promise<void>`
  - Actions: `solicitarItemDicionario` (`planejamento:gerir`), `atenderSolicitacaoDicionario`, `recusarSolicitacaoDicionario` (conta principal).
  - `itensDeSolicitacao(s: { status: string }, ctx: { podeGerir: boolean }): AcaoItem[]` (ids `atender`, `recusar`; só `aberta`).
  - `MOTIVO_SOLICITACAO_DECIDIDA = "Este pedido já foi respondido por outra pessoa."`

- [ ] **Step 1:** teste do descritor (só aberta tem ações; sem permissão vazio) → FAIL → implementar → PASS.
- [ ] **Step 2:** serviço. Solicitar: cria e avisa as contas principais (`titulo: "Pedido de tarefa no dicionário"`,
  `href: "/configuracoes/dicionario-tarefas?aba=solicitacoes"`, `{ categoria: "dicionario_tarefa" }`). Atender: transação
  com `updateMany({ where: { id, status: "aberta" }, data: { status: "atendida", … } })` (0 → `MOTIVO_SOLICITACAO_DECIDIDA`),
  `criarItemNoTx`, grava `itemId`; se `eapTarefaId` e a linha ainda está em `ID_GEN`, `updateMany` condicionado a `ID_GEN`
  aplica item e nome. Depois: `aposMudarEap` se aplicou; avisa o solicitante. Recusar: resposta 3–500, avisa o solicitante.
- [ ] **Step 3:** telas: diálogo de pedido (nome, disciplina padrão = da linha, observação); aba Solicitações (só conta
  principal) com Atender (abre o diálogo de item preenchido) e Recusar (pede resposta).
- [ ] **Step 4: Smoke:** pedido avisa as contas principais (contar notificações); atender aplica na linha se ainda `GEN`
  e não aplica se a linha já tem outro item; atender duas vezes → a segunda recusa; recusar sem resposta recusa.
- [ ] **Step 5:** smoke e vitest → PASS. **Commit** — `feat(planejamento): pedido de tarefa nova no dicionário`

---

### Task 10: Modelos de EAP levam o código (salvar, aplicar, editor)

**Files:**
- Modify: `src/modules/planejamento/modelos/estrutura.ts`, `estrutura-do-projeto.ts` (+ teste), `aplicar.ts` (+ teste),
  `por-disciplina.ts` (+ teste), `edicao.ts` (+ teste), `service.ts` (`previaDaAplicacao`, `aplicarModeloNoProjeto`),
  `disciplina-service.ts`, `salvar-do-projeto-service.ts`, `src/components/planejamento/modelos/modelo-eap-editor.tsx`,
  `aplicar-modelo-dialog.tsx`, `gerar-eap-disciplinas-dialog.tsx`, `scripts/smoke-dicionario-tarefas.ts`

**Interfaces:**
- Consumes: `ID_GEN`, `CODIGO_GEN` (Task 2); `CampoTarefaDicionario` (Task 8); `opcoesDoDicionario` (Task 5).
- Produces:
  - `linhaModeloSchema` + `codigoTarefa: z.string().min(1).max(20).nullable().default(null)`; `estruturaModeloSchema` +
    `mapaTarefa: z.record(z.string(), z.string().nullable()).default({})` (`versao` continua `1`).
  - `ContextoAplicacao` + `itemPorCodigo: ReadonlyMap<string, string>` (código → id, só ativos e `GEN`);
    cada linha produzida ganha `tarefaDicionarioId`; `ResultadoAplicacao` + `codigosIgnorados: string[]`.
  - Operação de edição do modelo `definirTarefa(linhaId: string, codigo: string | null)` em `edicao.ts`.

- [ ] **Step 1: Testes que falham:** modelo antigo sem os campos ainda passa no `estruturaModeloSchema` (default nulo e
  `{}`); `estruturaDoProjeto` grava o código das `atv`/`mrc` e `null` nos agrupamentos; `aplicarModelo` com `EST·MOD·SUP`
  conhecido → id do item; código desconhecido → `ID_GEN` e entra em `codigosIgnorados`; código nulo em `atv` → `ID_GEN`;
  agrupamento → `null`; `por-disciplina` preserva o código; `definirTarefa` grava e recusa em agrupamento.
- [ ] **Step 2:** `npx vitest run src/modules/planejamento/modelos` → FAIL.
- [ ] **Step 3:** implementar; os serviços montam `itemPorCodigo` e passam `tarefaDicionarioId` aos creates (troca o
  provisório da Task 7, Step 2); prévia e diálogos mostram "N tarefas com código desconhecido ou desativado entram como
  GEN: …"; editor de modelo ganha o `CampoTarefaDicionario` em `atv`/`mrc` (o campo trabalha com id; o editor converte
  código ↔ id pelas `opcoesDoDicionario`, e código sem opção aparece como "código desconhecido — vira GEN ao aplicar").
- [ ] **Step 4:** testes → PASS. **Smoke:** salvar a EAP de um projeto como modelo e aplicar em outro leva os códigos;
  desativar um item e aplicar de novo → `GEN` + aviso. Rodar também `smoke:salvar-modelo-eap`, `smoke:modelo-disciplina`.
- [ ] **Step 5: Commit** — `feat(planejamento): modelos de EAP guardam a tarefa do dicionário`

---

### Task 11: Sugestão por nome, memória e importação do MS Project

**Files:**
- Create: `src/modules/planejamento/dicionario/sugestao.ts`, `sugestao.test.ts`, `memoria-service.ts`
- Modify: `src/modules/planejamento/modelos/mapeamento.ts` (exportar `acharNoCatalogo`; `mapearArquivo` e `aplicarRespostas`
  com a coluna de tarefa), `mapeamento.test.ts`, `modelos/service.ts` (`catalogosParaMapear`, `salvarModeloDeEap`),
  `src/components/planejamento/modelos/importar-modelo-dialog.tsx`

**Interfaces:**
- Consumes: `CODIGO_GEN` (Task 2), `acharNoCatalogo`, `chaveDeNome`.
- Produces:
  - `chaveDaMemoria(nome: string, disciplinaCatalogoId: string | null): string` → `${disciplinaCatalogoId ?? "-"}|${chaveDeNome(nome)}`
  - `type ItemSugestao = { codigo: string; nome: string; disciplinaCatalogoId: string | null; ativo: boolean }`
  - `sugerirItem(l: { nome: string; disciplinaCatalogoId: string | null; tipoEap: string }, itens: readonly ItemSugestao[], memoria: Readonly<Record<string, string>>): { codigo: string; como: "lembrado" | "exato" | "parecido" | "marco" | "nenhum" }`
  - `lerMemoria(): Promise<Record<string, string>>`, `lembrar(pares: { chave: string; codigo: string }[]): Promise<void>` (`ConfigSistema` `planejamento.dicionario.memoria`, mescla, nunca apaga)
  - `CatalogosParaMapear` ganha `dicionario?: { itens: ItemSugestao[]; memoria: Record<string, string> }`; cada linha
    `atv`/`mrc` do resultado ganha `sugestaoTarefa: { codigo: string; como: … }`.

- [ ] **Step 1: Testes que falham** (`sugestao.test.ts`): "Elaboração de pranchas" na disciplina Hidro → `HID·DOC·GER`
  (não `ELE·DOC·GER`); o mesmo nome sem disciplina → `GEN`/`nenhum` (ambíguo); nome exato e único sem disciplina → o item;
  "Modelagem da superestrutura" em Estrutura → `EST·MOD·SUP`/`parecido`; memória vence o reconhecimento; marco →
  `GEN`/`marco`; item inativo nunca sugerido; itens `GER·…` entram em qualquer disciplina.
- [ ] **Step 2:** `npx vitest run src/modules/planejamento/dicionario/sugestao.test.ts` → FAIL; implementar; → PASS.
- [ ] **Step 3:** importação: `mapearArquivo` sugere por linha; a conferência mostra a coluna "Tarefa do dicionário" com a
  sugestão e o `CampoTarefaDicionario`; `aplicarRespostas` grava `codigoTarefa` e `mapaTarefa`; `salvarModeloDeEap` chama
  `lembrar`. Teste em `mapeamento.test.ts`: reimportar com `mapaTarefa` responde "lembrado" sem perguntar.
- [ ] **Step 4:** `npx vitest run src/modules/planejamento/modelos` → PASS (os testes antigos de disciplina e fase intactos).
- [ ] **Step 5: Commit** — `feat(planejamento): sugestão de tarefa do dicionário na importação`

---

### Task 12: Classificação assistida

**Files:**
- Create: `src/modules/planejamento/dicionario/classificacao-queries.ts`, `classificacao-service.ts`, `classificacao-actions.ts`,
  `src/app/(dashboard)/configuracoes/dicionario-tarefas/classificar/page.tsx`, `src/components/planejamento/dicionario/classificacao-view.tsx`
- Modify: `dicionario-view.tsx` (link "Classificar EAPs em andamento" para conta principal), `scripts/smoke-dicionario-tarefas.ts`

**Interfaces:**
- Consumes: `sugerirItem`, `lerMemoria`, `lembrar`, `chaveDaMemoria` (Task 11); `linhaCarregaCodigo`, `ID_GEN` (Task 2); `efetivasDaArvore`; `aposMudarEap`.
- Produces:
  - `projetosParaClassificar(): Promise<{ projetoId: string; codigo: string; nome: string; aprovado: boolean; pendentes: number }[]>`
    — `situacao = em_andamento`, com linhas `atv`/`mrc` não resumo e `tarefaDicionarioId` nulo; aprovados primeiro.
  - `linhasParaClassificar(projetoId: string): Promise<{ linhaId: string; nome: string; disciplina: string | null; fase: string | null; sugestao: { codigo: string; como: string }; nomePadrao: string | null }[]>`
  - `confirmarClassificacao(i: { projetoId: string; itens: { linhaId: string; codigo: string }[] }, autorId: string): Promise<{ gravadas: number; puladas: string[] }>`
  - Action `confirmarClassificacaoDicionario` (conta principal, até 500 itens).
  - `MOTIVO_PROJETO_FORA = "Só projetos em andamento são classificados."`

- [ ] **Step 1:** serviço: recusa projeto fora de `em_andamento`; por linha, `updateMany({ where: { id, projetoId, tarefaDicionarioId: null, tipoEap: { in: ["atv","mrc"] } }, data: { tarefaDicionarioId, ...(≠ GEN ? { nome } : {}) } })`
  numa transação; `count = 0` → vai para `puladas` (alguém classificou antes ou a linha mudou), sem desfazer as outras;
  depois `lembrar` dos pares confirmados e `aposMudarEap`.
- [ ] **Step 2:** tela: lista de projetos (aprovados primeiro, nº pendente) → tabela das linhas com nome atual → nome
  padrão, sugestão e "como achou", seleção (`useSelecao`), atalho "Marcar as sugestões exatas", troca por
  `CampoTarefaDicionario`, Confirmar com o total no confirm; relatório das puladas.
- [ ] **Step 3: Smoke:** projeto concluído não aparece e é recusado; confirmar grava só o marcado; linha classificada no
  meio entra em `puladas`; nome padrão aplicado; memória faz a próxima sugestão sair "lembrado".
- [ ] **Step 4:** smoke → PASS; prints da tela. **Commit** — `feat(planejamento): classificação assistida das EAPs em andamento`

---

### Task 13: Documentação e auditoria final

**Files:**
- Modify: `CLAUDE.md` (comandos `dicionario:carregar` e `smoke:dicionario-tarefas`; um parágrafo "Dicionário de tarefas"
  em Architecture com as invariantes: código imutável, `GEN` = `dicionario-gen`, atributo só no item, nome travado,
  guarda `dicionario-ok:`; categoria `dicionario_tarefa` na lista de categorias), `docs/manual/` (página do dicionário e
  da escolha na EAP; `novidades.md`), `docs/DEPLOY.md` (passo do deploy: `migrate deploy` → `npm run dicionario:carregar`
  para conferir → `-- --gravar`)

- [ ] **Step 1:** escrever a documentação.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build` (sem `next dev` ativo nesta pasta) → sem erro.
- [ ] **Step 3:** seguir `docs/PROTOCOLO_AUDITORIA_FINAL.md` (reler; nível pelo risco — mexe em EAP aprovada e em todos
  os caminhos de criação: nível 3), com os revisores do §13 e prints em `prints-auditoria/`.
- [ ] **Step 4: Commit** — `docs(planejamento): dicionário de tarefas no manual e no CLAUDE.md`
