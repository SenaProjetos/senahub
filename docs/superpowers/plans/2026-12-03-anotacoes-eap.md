# Anotações na atividade da EAP — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada linha da EAP ganha uma anotação de texto livre (como a aba "Anotações" do MS Project), com um botão que leva o
texto ao diário da coordenação, ligado à atividade.

**Architecture:**
- Coluna nova `EapTarefa.anotacao`, gravada por um escritor único com trava pelo conteúdo lido. É acompanhamento: não
  reagenda, não marca revisão e não entra no Ctrl+Z.
- `DiarioEntrada` ganha `eapTarefaId` (FK `SetNull`) e `eapTarefaRotulo` (foto do nome da atividade).
- A entrada do diário com atividade sai por um serviço novo, chamado pela action do diário da coordenação que já existe.
- Tela: seção no `EapLinhaPainel`, ícone na célula Nome do `plano-gantt`, linha "Atividade" no diário e coluna no Excel.

**Tech Stack:** Next 15 Server Actions (`defineAction`), Prisma 7, Zod, vitest, React 19 (base-ui), ExcelJS.

**Spec:** `docs/superpowers/specs/2026-12-03-anotacoes-eap-design.md`

## Global Constraints

- O campo se chama `anotacao` (singular), `String? @db.Text`. Máximo de 5.000 caracteres. Texto em branco grava `null`.
- Escrever a anotação exige `planejamento:gerir` e o projeto no escopo (`noEscopoDoProjeto`).
- Registrar no diário segue a mesma regra de `criarEntradaCoordenacao`: `projetos:diario`, `interno`, e coordenador do
  projeto ou `podeAtuarEmDisciplinaAlheia`.
- A anotação nunca chama `exigirPlanoEditavel`, `aposMudarEap`, `reagendarProjeto` nem `comPassoDaAction`, e nunca entra
  em `CAMPOS_DO_PLANO`.
- A trava é pelo CONTEÚDO (`anotacaoLida`), nunca pelo `updatedAt`, porque o reagendamento regrava a linha.
- Os textos de tela e as mensagens ficam em pt-BR. A frase do conflito é exatamente: `Outra pessoa mudou esta anotação. Recarregue para ver a versão atual.`
- Migração: gerar com `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`. Ler o SQL
  inteiro e aplicar com `npx prisma migrate deploy`. Nunca aceitar o reset do `migrate dev`.
- Rodar o vitest pelo PowerShell (`Set-Location C:\SENA_ADM\SENAHUB\SENAHub-remake; npx vitest run …`). Pelo Git Bash ele quebra.
- Não usar `Promise.all` nem `select`/`include` aninhado dentro de `$transaction`.
- Fazer `git add` só dos arquivos da tarefa (nunca `-A`). As mensagens de commit seguem o padrão semântico em pt-BR e
  terminam com a linha `Co-Authored-By` da sessão.

## Review Focus

1. **Duas abas abertas na mesma linha.** A segunda a salvar recebe a frase do conflito e nunca apaga o texto da primeira.
   Teste no Task 2, `recusa quando o texto lido não é o gravado`. Também no smoke (Task 7), com um `reagendarProjeto` no
   meio, que não pode causar recusa.
2. **Cronograma aprovado, com ou sem revisão aberta.** Salvar funciona e não mexe em `emRevisao`/`revisaoAlterada`, não
   cria linha de base e não cria `EapPassoDesfazer`. Smoke no Task 7.
3. **Texto só com espaços ou quebras de linha.** Ele grava `null` e o ícone some. Teste no Task 1,
   `normalizarAnotacao("  \n ")`.
4. **Atividade apagada depois de registrada no diário.** A entrada continua com o rótulo e mostra o texto sem link. Smoke
   no Task 7 e renderização no Task 5.
5. **`eapTarefaId` de outro projeto enviado à mão.** A gravação recusa com `Atividade não encontrada neste projeto.` Smoke
   no Task 7.

---

### Task 1: Schema, migração e regras puras

**Files:**
- Modify: `prisma/schema.prisma`, nos models `EapTarefa` (perto de `motivoBloqueio`) e `DiarioEntrada`
- Create: `prisma/migrations/20261203120000_eap_anotacao/migration.sql`
- Create: `src/modules/planejamento/anotacao.ts`
- Test: `src/modules/planejamento/anotacao.test.ts`

**Interfaces:**
- Produces (schema):
  - `EapTarefa.anotacao String? @db.Text` e `EapTarefa.diarioEntradas DiarioEntrada[]`.
  - `DiarioEntrada.eapTarefaId String?`, com relação `eapTarefa EapTarefa? @relation(fields: [eapTarefaId], references: [id], onDelete: SetNull)`, `@@index([eapTarefaId])` e `eapTarefaRotulo String?`.
  - Cada campo leva o comentário `///` em pt-BR que explica o papel dele, no padrão do schema.
- Produces (`anotacao.ts`, puro, sem Prisma, sem `server-only`):
  - `ANOTACAO_MAX = 5000`
  - `MOTIVO_ANOTACAO_MUDOU = "Outra pessoa mudou esta anotação. Recarregue para ver a versão atual."`
  - `MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO = "Atividade não encontrada neste projeto."`
  - `normalizarAnotacao(texto: string | null | undefined): string | null`: `trim` nas pontas, preserva as quebras internas; vazio vira `null`.
  - `rotuloDaAtividade(l: { idCorporativo: string | null; nome: string }): string`: `"ATV-01842 · Nome"`; sem id, só o nome.
  - `resumoDaAnotacao(texto: string, max = 300): string`: corta em `max` e termina em `…` quando passa do limite.
  - `anotacaoSchema = z.string().max(ANOTACAO_MAX, "A anotação passa de 5.000 caracteres.")`. Zod é client-safe e já é usado em módulos puros.

- [ ] **Step 1: Write the failing tests** em `anotacao.test.ts`:
  - `normalizarAnotacao("  \n ")` → `null`; `normalizarAnotacao(null)` → `null`.
  - `normalizarAnotacao("  a\n\nb  ")` → `"a\n\nb"`.
  - `rotuloDaAtividade({ idCorporativo: "ATV-01842", nome: "Modelagem superestrutura" })` → `"ATV-01842 · Modelagem superestrutura"`; com `idCorporativo: null`, só o nome.
  - `resumoDaAnotacao("x".repeat(301))` tem 301 caracteres e termina em `"…"`; `resumoDaAnotacao("abc")` → `"abc"`.
  - `anotacaoSchema.safeParse("x".repeat(5001)).success` → `false`; com 5.000 caracteres, `true`.
- [ ] **Step 2: Run and see it fail.** Run: `npx vitest run src/modules/planejamento/anotacao.test.ts` (PowerShell). Expected: FAIL, porque o módulo não existe.
- [ ] **Step 3: Implement `anotacao.ts`** com as assinaturas acima.
- [ ] **Step 4: Run and see it pass.** Mesmo comando. Expected: PASS.
- [ ] **Step 5: Schema + migração.**
  - Editar o schema com `Edit`, numa âncora única por model (nunca `sed`). Rodar `npm run db:generate`.
  - Gerar o SQL com `migrate diff` e gravar no arquivo da migração.
  - Conferir com `grep -n "^ALTER\|^DROP\|^CREATE" …/migration.sql`. Expected: só `eap_tarefa` ADD `anotacao`, `diario_entrada` ADD 2 colunas, 1 índice e 1 FK. Nenhum DROP.
  - Rodar `npx prisma migrate deploy`.
- [ ] **Step 6: Commit.** `feat(planejamento): campo de anotação na linha da EAP e ligação do diário com a atividade`

### Task 2: Escritor da anotação + action

**Files:**
- Create: `src/modules/planejamento/anotacao-service.ts`
- Create: `src/modules/planejamento/anotacao-actions.ts` (`"use server"`)
- Modify: `src/modules/planejamento/queries.ts:266-340` (`mapearTarefaDTO`: acrescentar `anotacao: t.anotacao`)
- Test: `scripts/smoke-anotacoes-eap.ts`, criado aqui com os cenários 1–3 do Task 7. O módulo não tem teste de serviço com
  prisma mockado; os serviços são provados por smoke contra o banco de dev.
- Modify: `package.json` (`"smoke:anotacoes-eap": "tsx --tsconfig tsconfig.server.json scripts/smoke-anotacoes-eap.ts"`)

**Interfaces:**
- Consumes: `normalizarAnotacao`, `MOTIVO_ANOTACAO_MUDOU` e `anotacaoSchema` (Task 1); `noEscopoDoProjeto`
  (`planejamento/escopo.ts`); `projetoDaLinha` (`planejamento/desfazer/passo.ts`).
- Produces:
  - `salvarAnotacaoNoBanco(p: { id: string; texto: string; anotacaoLida: string | null }, db = prisma): Promise<{ projetoId: string; anotacao: string | null }>`
    - Faz `updateMany({ where: { id, anotacao: normalizarAnotacao(anotacaoLida) }, data: { anotacao: normalizarAnotacao(texto) } })`.
    - Com `count === 0`, relê a linha: se ela não existe, lança `ActionError("Linha não encontrada.")`; se existe, lança `ActionError(MOTIVO_ANOTACAO_MUDOU)`.
    - Atenção: com o lido nulo, o `where` precisa de `anotacao: null`, e o Prisma aceita isso.
    - Texto igual ao gravado: devolve sem escrever.
  - `salvarAnotacaoEap`: `defineAction({ modulo: "planejamento", recurso: "planejamento", permissao: "gerir", acao: "salvar-anotacao-eap", entidade: "EapTarefa", schema: z.object({ id, texto: anotacaoSchema, anotacaoLida: z.string().nullable() }), entidadeId: (_d, i) => i.id, capturarAntes: (i) => select { anotacao } })`.
    - O handler é envolvido em `noEscopoDoProjeto(async (i) => projetoDaLinha(i.id), …)`.
    - Ele chama o serviço, faz `revalidatePath(`/planejamento/${projetoId}`)` e `revalidatePath(`/projetos/${projetoId}/eap`)`, e devolve `{ anotacao }`.
  - `EapTarefaDTO.anotacao: string | null`.

- [ ] **Step 1: Write the failing smoke** com os cenários 1–3 do Task 7 (`grava texto normalizado`, `recusa quando o texto lido não é o gravado`, que inclui o reagendamento no meio, e a corrida), mais `linha inexistente → "Linha não encontrada."`.
- [ ] **Step 2: Run and see it fail.** Run: `npm run smoke:anotacoes-eap`. Expected: falha de import (`anotacao-service` não existe).
- [ ] **Step 3: Implement** o serviço, a action e o campo do DTO.
- [ ] **Step 4: Run and see it pass.** Rodar `npm run smoke:anotacoes-eap` (saída 0) e `npx vitest run src/modules/planejamento src/lib/promise-all-em-transacao.test.ts` (PowerShell, PASS).
- [ ] **Step 5: Commit.** `feat(planejamento): salvar anotação da linha com trava pelo conteúdo`

### Task 3: Diário — gravar entrada ligada à atividade + leitura por linha

**Files:**
- Create: `src/modules/projetos/diario/service.ts`
- Modify: `src/modules/projetos/diario/schemas.ts` (`criarEntradaCoordenacaoSchema` + `eapTarefaId: z.string().min(1).optional()`)
- Modify: `src/modules/projetos/diario/actions.ts` (`criarEntradaCoordenacao` passa a chamar o serviço; nova `entradasDoDiarioDaLinha`)
- Modify: `src/modules/projetos/diario/acesso.ts` (exportar `MOTIVO_SO_COORDENACAO`, com a frase que hoje está inline na action)
- Modify: `src/modules/projetos/diario/queries.ts` (`EntradaCoordenacao` + `atividade: { id: string | null; rotulo: string } | null`; nova `entradasDaLinha`)

**Interfaces:**
- Consumes: `rotuloDaAtividade` e `MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO` (Task 1).
- Produces:
  - `gravarEntradaCoordenacao(p: { projetoId: string; autorId: string; data: string; texto: string; eapTarefaId?: string }, db = prisma): Promise<{ id: string }>`.
    - Com `eapTarefaId`, lê `{ projetoId, idCorporativo, nome }`. Se a linha não existe ou é de outro projeto, lança `ActionError(MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO)`.
    - Grava `eapTarefaId` e `eapTarefaRotulo = rotuloDaAtividade(...)`.
    - A permissão fica na action (como hoje), não no serviço.
  - `criarEntradaCoordenacao`: comportamento de hoje + `eapTarefaId` opcional. Com ele, também faz `revalidatePath(`/planejamento/${projetoId}`)`.
  - `MOTIVO_SO_COORDENACAO = "Só o coordenador do projeto (ou quem coordena as disciplinas) pode escrever no diário da coordenação."`
  - `entradasDaLinha(eapTarefaId: string, n = 5): Promise<{ id: string; data: string; autorNome: string; resumo: string }[]>`, em ordem `data desc, createdAt desc`, com `resumo = resumoDaAnotacao(texto, 160)`.
  - `entradasDoDiarioDaLinha`: `defineAction({ modulo: "projetos", recurso: "projetos", permissao: "diario", interno: true, audit: false, acao: "entradas-diario-linha", schema: z.object({ eapTarefaId }) })`.
    - Confere a linha num projeto do `escopoProjeto(user)`; se não estiver, lança `ActionError("Linha não encontrada.")`.
    - Devolve `entradasDaLinha(...)`.
  - `diarioCoordenacao(...).entradas[i].atividade`: `null` sem rótulo; `{ id: eapTarefaId, rotulo }` com rótulo (`id` nulo = linha apagada).

- [ ] **Step 1: Write the failing test** em `acesso.test.ts` (ou o arquivo de teste do diário que existir): `MOTIVO_SO_COORDENACAO` é a frase exata acima.
- [ ] **Step 2: Run and see it fail.** Run: `npx vitest run src/modules/projetos/diario`. Expected: FAIL.
- [ ] **Step 3: Implement** o serviço, o schema, as actions e a query. A action de criar continua usando `podeEscreverNaCoordenacao` e lança `MOTIVO_SO_COORDENACAO`.
- [ ] **Step 4: Run and see it pass.** Mesmo comando. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(diario): entrada da coordenação ligada a uma atividade da EAP`

### Task 4: Painel da linha — seção Anotações e "Registrar no diário"

**Files:**
- Create: `src/components/planejamento/anotacao-secao.tsx`
- Create: `src/components/planejamento/registrar-diario-dialog.tsx`
- Modify: `src/components/planejamento/eap-linha-painel.tsx` (renderizar a seção; somar o "sujo" da anotação em `onAlteracoes`)
- Modify: `src/components/planejamento/eap-workspace.tsx` (repassar a prop nova ao painel)
- Modify: `src/app/(dashboard)/planejamento/[projetoId]/page.tsx` (calcular `diario`)

**Interfaces:**
- Consumes: `salvarAnotacaoEap` (Task 2); `criarEntradaCoordenacao`, `entradasDoDiarioDaLinha` e `MOTIVO_SO_COORDENACAO` (Task 3); `EapTarefaDTO.anotacao`.
- Produces:
  - Prop `diario: { podeRegistrar: true } | { podeRegistrar: false; motivo: string } | null`, passada `page → EapWorkspace → EapLinhaPainel`.
    - `null` = sem `projetos:diario` (botão e lista "No diário" omitidos).
    - Sem ser coordenador nem atuar em disciplina alheia: `{ podeRegistrar: false, motivo: MOTIVO_SO_COORDENACAO }`.
    - A page usa `can(user, "projetos", "diario")`, `user.tipo === "interno"`, `ehCoordenadorDoProjeto` e `podeAtuarEmDisciplinaAlheia`.
  - `AnotacaoSecao({ linha, diario, onSujo }: { linha: EapTarefaDTO; diario: …; onSujo: (sujo: boolean) => void })`:
    - `<section id="secao-anotacoes">` com o título "Anotações" (mesmo `Secao` visual do painel), um `Textarea` (`maxLength={5000}`) e o contador `n/5000`.
    - Botão "Salvar anotação": envia `anotacaoLida = linha.anotacao`; erro vira `toast.error(r.error)`; sucesso vira `router.refresh()`.
    - Botão "Registrar no diário": `disabled` com `title={motivo}` quando não pode; oculto quando `diario === null`.
    - Lista "No diário" (carregada por `entradasDoDiarioDaLinha` ao abrir a linha): data `dd/mm/aaaa`, autor e resumo. Vazia = "Nada registrado no diário ainda."
    - A seção NUNCA fica desabilitada por `planoTravado`.
  - `RegistrarDiarioDialog({ projetoId, linha, textoInicial, open, onOpenChange })`:
    - Campos Data (hoje no dia de São Paulo, formato `YYYY-MM-DD`) e Texto (preenchido com a anotação, editável, 1–5.000).
    - Chama `criarEntradaCoordenacao({ projetoId, data, texto, eapTarefaId: linha.id })` e mostra `toast.success("Registrado no diário da coordenação.")`.
    - Usa `DialogBody`/`DialogFooter`.
- Fechar o painel ou navegar com texto não salvo cai no confirm que já existe no workspace (`alteracoesNoPainel`), porque o "sujo" entra na contagem de `onAlteracoes`.

- [ ] **Step 1: Implement** os componentes, a prop e o cálculo na page.
- [ ] **Step 2: Verify types and lint.** Run: `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json` e `npx eslint` nos arquivos tocados. Expected: sem erros novos.
- [ ] **Step 3: Commit.** `feat(planejamento): seção Anotações no painel da linha e registro no diário`

### Task 5: Ícone na grade, linha "Atividade" no diário, coluna no Excel

**Files:**
- Modify: `src/components/planejamento/plano-gantt.tsx:643-652` (ícone depois do `Pin`)
- Modify: `src/components/planejamento/eap-workspace.tsx` (ao abrir pelo ícone, rolar até `#secao-anotacoes`)
- Modify: `src/components/projetos/diario-view.tsx` (entrada da coordenação com `atividade`)
- Modify: `src/app/api/planejamento/[projetoId]/eap-export/route.ts` (coluna)

**Interfaces:**
- Consumes: `resumoDaAnotacao` (Task 1); `EapTarefaDTO.anotacao` (Task 2); `EntradaCoordenacao.atividade` (Task 3).
- Produces:
  - Ícone `StickyNote` (lucide), `size-3`, `text-muted-foreground`, com `aria-label="Tem anotação"` e `title={resumoDaAnotacao(t.anotacao)}`, quando `t.anotacao` existe.
    - Com `onAbrir` presente, o ícone é um `button` que abre o painel naquela linha e rola até a seção.
    - Sem `onAbrir` (aba EAP do projeto, só leitura), é um `span` com `role="img"`.
    - O ícone aparece também em agrupamento e marco.
  - No diário, abaixo do texto da entrada:
    - Com `atividade.id`: "Atividade: " + `<Link href={`/planejamento/${projetoId}`}>{rotulo}</Link>`.
    - Com `id` nulo: "Atividade: {rotulo} (excluída da EAP)".
  - No Excel, a coluna `{ header: "Anotações", key: "anotacao", width: 50 }` vem depois de "Pausas", com `alignment: { wrapText: true, vertical: "top" }`.

- [ ] **Step 1: Implement** os três pontos.
- [ ] **Step 2: Verify.** `tsc` e `eslint` como no Task 4. Rodar também `npx vitest run src/components src/lib/campos/guarda-campos.test.ts` (guardas que varrem a UI). Expected: PASS.
- [ ] **Step 3: Commit.** `feat(planejamento): ícone de anotação na EAP, atividade no diário e coluna no Excel`

### Task 6: Manual

**Files:**
- Modify: `docs/manual/projetos/planejamento.md` (seção "Anotações da atividade": o que é, que vale no aprovado sem revisão, o ícone, o "Registrar no diário" e o exemplo da data estimada pelo cliente)
- Modify: `docs/manual/novidades.md` (entrada curta no topo, linguagem de usuário)
- Modify: o arquivo do manual que descreve o diário (achar com `grep -rln "Diário de projeto" docs/manual`): uma linha sobre a entrada ligada a uma atividade.

- [ ] **Step 1: Write** as três mudanças.
- [ ] **Step 2: Commit.** `docs(manual): anotações na atividade da EAP`

### Task 7: Smoke `smoke:anotacoes-eap` completo

**Files:**
- Modify: `scripts/smoke-anotacoes-eap.ts` (nascido no Task 2): monta, confere e apaga os dados, no padrão de
  `scripts/smoke-pausa-tarefa.ts`. Aqui ganha os cenários 4–7.
- Modify: `CLAUDE.md` (linha na lista de comandos, depois de `smoke:pausa-tarefa`)

**Interfaces:**
- Consumes: `salvarAnotacaoNoBanco` (Task 2), `gravarEntradaCoordenacao` (Task 3), `reagendarProjeto`, `comPasso`/`desfazerUltimoPasso` e `duplicarProjetoNoBanco`.

Cenários. Cada um com `assert` e mensagem em pt-BR:
1. Grava `"  pendências\n- a\n- b  "` e lê `"pendências\n- a\n- b"`. Grava `"   "` e lê `null`.
2. Com `anotacaoLida` velha: recusa com `MOTIVO_ANOTACAO_MUDOU` e o texto do banco fica intacto. Com `reagendarProjeto` entre a leitura e a gravação, e o `anotacaoLida` certo: grava.
3. Duas gravações simultâneas (`Promise.all` FORA de transação) com o mesmo `anotacaoLida`: exatamente uma passa.
4. Cronograma aprovado, com e sem revisão aberta: grava. Antes e depois, conferir que são iguais: `cronogramaProjeto.emRevisao/revisaoAlterada`, a contagem de `EapBaseline` e a contagem de `EapPassoDesfazer`.
5. Rascunho: um passo de desfazer que apaga a linha anotada, seguido de `desfazerUltimoPasso`, recria a linha com a mesma `anotacao`.
6. `gravarEntradaCoordenacao` com `eapTarefaId`: grava `eapTarefaRotulo = "ATV-… · nome"`. Com linha de outro projeto: recusa com `MOTIVO_ATIVIDADE_DE_OUTRO_PROJETO`. Ao apagar a linha, a entrada fica com `eapTarefaId = null` e o rótulo intacto.
7. `duplicarProjetoNoBanco`: as linhas copiadas têm `anotacao = null`.

- [ ] **Step 1: Write** o script.
- [ ] **Step 2: Run.** Run: `npm run smoke:anotacoes-eap`. Expected: todos os cenários `ok` e saída 0.
- [ ] **Step 3: Commit.** `test(planejamento): smoke das anotações da EAP`

### Task 8: Auditoria final

- [ ] Ler e seguir `docs/PROTOCOLO_AUDITORIA_FINAL.md` no nível 2 ou 3 (schema + UI), incluindo `npm run lint`, `npx vitest run --maxWorkers=6` (PowerShell) e `npm run build` (sem `next dev` ativo nesta pasta).
- [ ] Verificação em tela (dev server na porta 3000):
  - anotar uma linha no cronograma aprovado;
  - ver o ícone e o `title`;
  - registrar no diário e ver a entrada com "Atividade";
  - a 390×844, `scrollWidth` = 390 no painel.
  - Guardar as capturas e o `LEIAME.md` em `prints-auditoria/2026-12-03_anotacoes-eap/`.
- [ ] Entregar o relatório da auditoria em pt-BR.
