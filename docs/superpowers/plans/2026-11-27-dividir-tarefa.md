# Dividir tarefa (pausa na atividade da EAP) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Uma atividade da EAP pode ter pausas ("depois de N dias de trabalho, continua em DD/MM"); o motor quebra a
linha em pedaços, os dias de pausa não têm hora, e a pausa se cria/edita no painel da linha da EAP e no painel da
barra da tela por pessoa.

**Architecture:** `EapTarefa.pausas` (JSON, entrada) → motor (`agendar`) devolve `trechos` por linha → `reagendarProjeto`
grava `trechosPrevistos` (JSON, saída) para quem lê do banco. Início/término da linha continuam sendo o do 1º e do
último pedaço: só os leitores dia a dia passam a ler `trechos`. Pausa é acompanhamento (livre no aprovado, fora da
`trava-plano`), com escritor único `definirPausasDaLinha`.

**Tech Stack:** Next.js 15 (Server Actions via `defineAction`), Prisma 7 (client em `@/generated/prisma`), Zod, Vitest
(node), tsx smokes.

**Spec:** `docs/superpowers/specs/2026-11-27-dividir-tarefa-design.md`

## Global Constraints

- Código/identificadores em inglês ou no vocabulário já usado no módulo (`pausas`, `trechos`); todo texto de tela em pt-BR.
- Commits semânticos em pt-BR, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; `git add` de arquivos específicos, nunca `-A`.
- Datas como `Dia` (`YYYY-MM-DD`), calendário de `@/lib/calendario-trabalho` (dias úteis + feriados).
- Pausa: `{ aposDias: int; retomaEm: Dia }`, `0 < aposDias < diasOcupados(duracaoDias)`, `aposDias` e `retomaEm` estritamente crescentes, máximo **10** pausas.
- Pausa **passada** = `aposDias < feitos` (feitos = dias feitos pelo %, mesma conta de `motor.ts:400-401`); `aposDias = feitos` vale.
- Pausa **absorvida** = o trabalho antes dela termina em/depois de `retomaEm` → pedaços colam.
- Pausa é acompanhamento: nunca chama `exigirPlanoEditavel`, nunca mexe em `revisaoAlterada`, nunca cria linha de base.
- Mesma frase no motivo desabilitado da tela e no `ActionError` do servidor.
- Dentro de `$transaction`: sem `Promise.all`, sem `select`/`include` de relação aninhada.
- Testes rodam pelo PowerShell (`npx vitest run …`) — Git Bash quebra o vitest (drive minúsculo).

## Review Focus

1. **Retomada em fim de semana/feriado** — continua no próximo dia útil. Teste em Task 2 (`retomada em sábado vira segunda`).
2. **Duração editada para menos que `aposDias`** depois da pausa criada — o motor ignora a pausa fora do intervalo em vez de quebrar; a tela mostra aviso. Teste em Task 2 (`pausa além da duração é ignorada`) e Task 1 (`motivoPausasInvalidas` recusa ao gravar).
3. **JSON gravado ilegível** (edição manual, versão antiga) — `lerPausas` devolve `[]`, nunca lança. Teste em Task 1.
4. **Data de Status + pausa na mesma linha** — os dois pisos valem juntos, o feito não anda. Teste em Task 2.
5. **Horas nunca somem** — soma das horas distribuídas = horas da atribuição, com ou sem pausa (inclusive pedaço sem dia útil). Teste em Task 4.

---

### Task 1: Regras puras da pausa

**Files:**
- Create: `src/modules/planejamento/pausas.ts`
- Test: `src/modules/planejamento/pausas.test.ts`

**Interfaces:**
- Produces:
  - `type Pausa = { aposDias: number; retomaEm: Dia }`
  - `type Trecho = { inicio: Dia; fim: Dia }`
  - `const MAX_PAUSAS = 10`
  - `const pausasSchema: z.ZodType<Pausa[]>` (array de `{ aposDias: int ≥ 1, retomaEm: YYYY-MM-DD válida }`, max 10)
  - `lerPausas(json: unknown): Pausa[]` — tolerante: inválido/`null` → `[]`; ordena por `aposDias`
  - `motivoPausasInvalidas(pausas: Pausa[], linha: { duracaoDias: number; feitos: number; antes: Pausa[] }): string | null`
  - `motivoParaNaoPausarLinha(l: { ehResumo: boolean; tipoEap: string; status: string; fimReal: Dia | null }): string | null`
  - `diaNosTrechos(trechos: readonly Trecho[], dia: Dia): boolean`
  - `textoDaPausa(p: Pausa): string` → `"Depois de 2 dias · continua em 24/09"` (1 dia no singular)
  - Constantes de frase: `MOTIVO_PAUSA_AGRUPAMENTO = "Agrupamento não tem pausa: pause as atividades dentro dele."`, `MOTIVO_PAUSA_MARCO = "Marco não tem pausa."`, `MOTIVO_PAUSA_CONCLUIDA = "A atividade já foi concluída."`, `MOTIVO_PAUSA_FORA = "A pausa precisa cair entre o 1º e o último dia de trabalho da atividade."`, `MOTIVO_PAUSA_ORDEM = "Cada pausa vem depois da anterior, com retomada mais tarde."`, `MOTIVO_PAUSA_FEITO = "A pausa cairia em trabalho já feito."`, `MOTIVO_PAUSA_MAX = "No máximo 10 pausas por atividade."`

- [ ] **Step 1: Write the failing tests** em `pausas.test.ts`:
  - `lerPausas(null)` → `[]`; `lerPausas("x")` → `[]`; `lerPausas([{aposDias:3,retomaEm:"2026-09-28"},{aposDias:1,retomaEm:"2026-09-21"}])` → ordenado por `aposDias`.
  - `motivoPausasInvalidas([{aposDias:5,retomaEm:"2026-09-28"}], {duracaoDias:5,feitos:0,antes:[]})` → `MOTIVO_PAUSA_FORA`; `aposDias:0` → `MOTIVO_PAUSA_FORA`.
  - duas pausas com `retomaEm` igual ou decrescente → `MOTIVO_PAUSA_ORDEM`.
  - `{aposDias:1}` com `feitos:2` → `MOTIVO_PAUSA_FEITO`; mesma pausa presente em `antes` (passada, inalterada) → `null`; `aposDias:2, feitos:2` → `null`.
  - 11 pausas → `MOTIVO_PAUSA_MAX`.
  - `motivoParaNaoPausarLinha` → agrupamento / `tipoEap:"mrc"` / `status:"con"` ou `fimReal` preenchido → frase respectiva; atividade aberta → `null`.
  - `diaNosTrechos([{inicio:"2026-09-14",fim:"2026-09-15"},{inicio:"2026-09-24",fim:"2026-09-28"}], "2026-09-21")` → `false`; `"2026-09-24"` → `true`.
  - `textoDaPausa({aposDias:1,retomaEm:"2026-09-24"})` → `"Depois de 1 dia · continua em 24/09"`.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/pausas.test.ts` — Expected: FAIL (módulo não existe).
- [ ] **Step 3: Implement** `pausas.ts` (puro: só `zod` e tipos de `@/lib/calendario-trabalho`; nada de Prisma/`server-only`).
- [ ] **Step 4: Run** o mesmo comando — Expected: PASS.
- [ ] **Step 5: Commit** `feat(planejamento): regras puras da pausa na atividade`.

---

### Task 2: Motor devolve os pedaços

**Files:**
- Modify: `src/modules/planejamento/motor.ts` (`LinhaEntrada`, `LinhaAgendada`, passe para frente 348-426, passe de volta 474-507, montagem 512-557)
- Test: `src/modules/planejamento/motor-pausas.test.ts` (novo, mesmo molde de `motor-execucao.test.ts`)

**Interfaces:**
- Consumes: `Pausa`, `Trecho` (Task 1).
- Produces:
  - `LinhaEntrada.pausas?: Pausa[]`
  - `LinhaAgendada.trechos: Trecho[]` (sempre ≥ 1; resumo e marco = `[{inicio, fim}]`)
  - `LinhaAgendada.pausasAbsorvidas: number`, `LinhaAgendada.pausasPassadas: number`

Regra (passe para frente, folha não concluída por `fimReal`): posicionar os `ocupados` dias de trabalho um a um. Dia `k`
(1-based) = primeiro dia útil ≥ (dia `k-1` + 1) e ≥ piso(k). Piso(k) = `proximoDiaUtil(retomaEm)` da maior pausa **ativa**
com `aposDias < k`, e, para `k > feitos`, `aposStatus` (como hoje). Pausa ativa = não passada (`aposDias ≥ feitos`) e
`aposDias < ocupados`. Absorvida = ativa cujo piso não empurrou nada (dia `aposDias` já ≥ `retomaEm`). `trechos` = corridas
de dias úteis consecutivos no calendário (dois dias úteis seguidos com só fim de semana/feriado entre eles = mesmo trecho).
`fim` = último dia; `reprogramada` segue só pela Data de Status. Linha **sem pausa** precisa dar `inicio/fim` idênticos aos de
hoje (o `fimPorDuracao` atual). Passe de volta: `inicioPorDuracao(sFimTardio, …)` para toda sucessora — a pausa é só um piso no meio e o início
tardio pela duração nunca fura o piso (ruling da revisão da Task 2, substitui a âncora no início cedo).

- [ ] **Step 1: Write the failing tests** (âncora `2026-09-14`, segunda; `cal = criarCalendario()`):
  - `5 dias, pausa {2, "2026-09-24"}` → `inicio..fim = 2026-09-14..2026-09-28`, `trechos = [14..15, 24..28]`.
  - `pausa absorvida`: `{2, "2026-09-15"}` → `14..18`, um trecho, `pausasAbsorvidas = 1`.
  - `retomada em sábado vira segunda`: `{2, "2026-09-19"}` → `trechos = [14..15, 21..23]`.
  - `duas pausas`: 6 dias, `[{2,"2026-09-21"},{4,"2026-09-28"}]` → `[14..15, 21..22, 28..29]`.
  - `sucessora FS de linha pausada` começa `2026-09-30`.
  - `Data de Status sem pausa vira pedaço`: 5 dias, `progresso 40`, `inicioReal 2026-09-14`, `dataStatus 2026-09-17` → `trechos = [14..15, 18..22]`, `fim 2026-09-22` (igual ao fim de hoje).
  - `Data de Status + pausa`: mesmo caso + pausa `{3, "2026-09-28"}` → `[14..15, 18..18, 28..29]`.
  - `pausa passada é ignorada`: `progresso 60` (feitos 3) + pausa `{2, "2026-09-28"}` → como sem pausa, `pausasPassadas = 1`.
  - `pausa além da duração é ignorada`: 3 dias com pausa `{5, …}` → `14..16`, um trecho.
  - `concluída pelo término real ignora pausas`: `fimReal` → um trecho `[inicioReal..fimReal]`.
  - `linha sem pausa` em todos os testes existentes de `motor.test.ts`/`motor-execucao.test.ts`: continuam passando.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/motor-pausas.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** em `motor.ts`.
- [ ] **Step 4: Run** `npx vitest run src/modules/planejamento/motor` — Expected: PASS (novo + antigos).
- [ ] **Step 5: Commit** `feat(planejamento): motor quebra a atividade em pedaços pelas pausas`.

---

### Task 3: Banco, leitura e gravação do motor, desfazer

**Files:**
- Modify: `prisma/schema.prisma` (`EapTarefa`: `pausas Json?`, `trechosPrevistos Json?`, com comentário de uma linha cada)
- Create: migração via `npm run db:migrate -- --name eap_pausas` (conferir o `migration.sql`: só 2 `ADD COLUMN`)
- Modify: `src/modules/planejamento/agenda.ts` (`planoDoProjeto` lê `pausas` → `lerPausas`; `reagendarProjeto` grava `trechosPrevistos` quando muda — `null` se 1 trecho)
- Modify: `src/modules/planejamento/desfazer/estado.ts` (`"pausas"` em `CAMPOS_DO_PLANO`) e o que mais a foto/restauração precisar para um campo JSON (ver `desfazer/service.ts`)
- Test: `src/modules/planejamento/desfazer/estado.test.ts`, `src/modules/projetos/duplicar-eap.test.ts`

**Interfaces:**
- Consumes: `lerPausas` (Task 1), `LinhaAgendada.trechos` (Task 2).
- Produces: `EapTarefa.pausas` / `EapTarefa.trechosPrevistos` no banco; `PlanoDoProjeto.resultado.linhas.get(id).trechos` para todo leitor de `planoDoProjeto`.

- [ ] **Step 1: Write the failing tests**: em `estado.test.ts`, uma foto com `pausas` diferente conta como plano mudado (mesmo teste já usado para `restricaoData`); em `duplicar-eap.test.ts`, a linha de origem com `pausas` gera cópia sem `pausas`.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/desfazer src/modules/projetos/duplicar-eap.test.ts` — Expected: FAIL no de estado (o de duplicar pode já passar: ele seleciona campos explicitamente — se passar, mantenha como guarda).
- [ ] **Step 3: Implement** schema + migração + `agenda.ts` + `estado.ts`; `npm run db:generate`.
- [ ] **Step 4: Run** os testes de novo e `npm run verify:motor-cronograma` — Expected: PASS; verify sem diferença de início/fim (nenhum projeto tem pausa).
- [ ] **Step 5: Commit** `feat(planejamento): pausas e pedaços gravados na linha da EAP` (schema, migração, agenda, desfazer, testes).

---

### Task 4: Carga sem hora nos dias de pausa

**Files:**
- Modify: `src/modules/planejamento/recursos.ts` (`distribuirHoras`, `LinhaCarga`, `parcelasDasLinhas`, `parcelasDiariasDasLinhas`, `parcelasDePerfis`)
- Modify: `src/modules/planejamento/recursos-queries.ts:247,267` (passa `trechos: agendada.trechos`), `impacto-ausencia-service.ts:125`, `sugestoes-recursos.ts:152` (passam os trechos da linha agendada)
- Test: `src/modules/planejamento/recursos.test.ts`

**Interfaces:**
- Consumes: `Trecho` (Task 1), `LinhaAgendada.trechos` (Task 2).
- Produces: `distribuirHoras(inicio: Dia, fim: Dia, horas: number, cal: Calendario, trechos?: readonly Trecho[] | null): Map<Dia, number>`; `LinhaCarga.trechos?: readonly Trecho[]`.

- [ ] **Step 1: Write the failing tests**:
  - `distribuirHoras("2026-09-14","2026-09-28",40,cal,[{14..15},{24..28}])` → 5 dias com 8 h; `2026-09-21` ausente.
  - `horas nunca somem`: soma dos valores = 40 com e sem trechos; trechos só com dia não útil → tudo no `inicio` do 1º trecho.
  - `parcelasDiariasDasLinhas` de linha com trechos não tem parcela em dia de pausa.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/recursos.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement**; os chamadores passam `trechos`.
- [ ] **Step 4: Run** `npx vitest run src/modules/planejamento` — Expected: PASS (conflitos, sugestões, planejador sem regressão).
- [ ] **Step 5: Commit** `feat(recursos): dia de pausa não conta hora na carga e nos conflitos`.

---

### Task 5: Escritor único, action e avisos

**Files:**
- Create: `src/modules/planejamento/pausas-service.ts`
- Create: `src/modules/planejamento/pausas-actions.ts`
- Modify: `src/modules/planejamento/planejador-service.ts` (`Mudanca` ganha `{ tipo: "pausa"; tarefa: string; pausas: Pausa[] }`; `textoDoAvisoDeMudanca` com texto "pausou"/"tirou a pausa de")
- Modify: `src/modules/planejamento/cascata.ts` (`AvisoCascata.origem` + `"pausa"`), `cascata-service.ts` (`fotoAntesDaPausa`), `src/components/planejamento/aviso-cascata-dialog.tsx` (título `"Pausa registrada: conflito de recurso"`)
- Create: `scripts/smoke-pausa-tarefa.ts` + `package.json` `"smoke:pausa-tarefa"`
- Test: smoke (I/O) + `planejador-service`/`cascata` unit tests existentes para o texto novo

**Interfaces:**
- Consumes: Task 1 (`pausasSchema`, `motivoPausasInvalidas`, `motivoParaNaoPausarLinha`, `lerPausas`), `aposMudarEap`, `comPassoDaAction`, `avisarCoordenacaoDaMudanca`, `avisarCascata`.
- Produces:
  - `definirPausasDaLinha(p: { id: string; pausas: Pausa[] }): Promise<{ projetoId: string; nome: string; antes: Pausa[] }>` — lê a linha (flat), calcula `feitos`, aplica os dois motivos (lança `ActionError` com a frase), grava com `updateMany({ where: { id, updatedAt: lido }, data: { pausas } })` (`count ≠ 1` → `ActionError("A tarefa mudou enquanto você editava. Recarregue e tente de novo.")`). Não chama `exigirPlanoEditavel`.
  - `fotoAntesDaPausa(linhaId: string, pausas: Pausa[]): Promise<FotoDaCarga | null>` — `null` se iguais às gravadas ou cronograma não aprovado.
  - Sucessoras com alfinete: `moverSeguintes: true` reaproveita o caminho do arrasto (`seguintesFixadas` + o deslocamento que `moverLinhaNoPlanejador` já aplica às fixadas), deslocando-as pelo quanto o `fimPrevisto` da linha andou. Só com o plano editável (rascunho/revisão aberta): restrição é plano. No aprovado fechado a pergunta não aparece e a resposta da action lista as fixadas que ficaram (`fixadasQueFicaram: { id; nome }[]`) para a tela avisar "ficam na data fixada" (chamada do plano, dentro de D3).
  - Action `definirPausas = defineAction({ modulo: "planejamento", recurso: "planejamento", permissao: "gerir", acao: "definir-pausas", entidade: "EapTarefa", schema: z.object({ id: z.string().min(1), pausas: pausasSchema, moverSeguintes: z.boolean().default(false) }), entidadeId, capturarAntes: pausas lidas }, comPassoDaAction({ projetoDe: (i) => projetoDaLinha(i.id), rotulo: rotuloDaLinha("Pausar") }, handler))`; handler: foto → `definirPausasDaLinha` → `aposMudarEap` → `avisarCoordenacaoDaMudanca({ tipo: "pausa", … })` → `avisarCascata({ origem: "pausa", … })` → `revalidatePath` (mesmos 4 de `planejador-actions.ts`) → `{ cascata }`.

- [ ] **Step 1: Write the failing smoke** `scripts/smoke-pausa-tarefa.ts` (molde: `smoke-arrasto-planejador.ts`), casos:
  1. rascunho: grava pausa → `trechosPrevistos` com 2 pedaços, `fimPrevisto` andou, horas da pessoa zero no dia da pausa;
  2. aprovado SEM revisão: grava, `revisaoAlterada` continua `false`, nenhuma `EapBaseline` nova;
  3. aprovado: conflito novo em outro aprovado → `avisarCascata` devolve conflito (enviar injetado);
  4. recusas com a frase exata: agrupamento, marco, concluída, `MOTIVO_PAUSA_FEITO`;
  5. corrida: duas gravações com o mesmo `updatedAt` lido → uma recusa;
  6. desfazer no rascunho volta `pausas` ao anterior; duplicar projeto não leva `pausas`;
  7. sucessora com alfinete: rascunho + `moverSeguintes` → anda; aprovado → fica e vem em `fixadasQueFicaram`.
- [ ] **Step 2: Run** `npm run smoke:pausa-tarefa` — Expected: FAIL (serviço não existe).
- [ ] **Step 3: Implement** serviço, action, avisos, cascata.
- [ ] **Step 4: Run** o smoke + `npx vitest run src/modules/planejamento` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(planejamento): pausar atividade (livre no aprovado, aviso à coordenação e em cascata)`.

---

### Task 6: EAP — Gantt em pedaços e seção Pausas no painel da linha

**Files:**
- Modify: `src/modules/planejamento/queries.ts` (~333: DTO ganha `pausas: Pausa[]`, `trechos: Trecho[]`, `pausasAbsorvidas`, `pausasPassadas`)
- Modify: `src/modules/planejamento/gantt-geometria.ts` (+ teste): `segmentosDaBarra(trechos: readonly Trecho[], escala: { xDe(dia: Dia): number; pxPorDia: number }): { pedacos: { x: number; largura: number }[]; pausas: { x: number; largura: number }[] }`
- Modify: `src/components/planejamento/gantt-barra.tsx` (atividade com >1 trecho: pedaços cheios + tracejado fino entre eles; avanço pintado sobre os pedaços na ordem; tooltip lista `textoDaPausa`; ícone/realce para absorvida/passada com a frase "Pausa absorvida: o trabalho antes dela já passa da retomada." / "Pausa já passou.")
- Modify: `src/modules/planejamento/linha-service.ts` (`SalvarLinha.pausas?: Pausa[]`; em `salvarLinhaNoBanco`, quando vier, chama `definirPausasDaLinha` dentro do mesmo fluxo tudo-ou-nada, SEM entrar em `mexeNoPlano`)
- Modify: `src/modules/planejamento/actions.ts` (schema de `salvarLinhaEap` aceita `pausas: pausasSchema.optional()`)
- Modify: `src/components/planejamento/eap-linha-painel.tsx` (seção "Pausas" em `CollapsibleSection` com `resumo` "N pausas"; linhas "Depois de [N] dias · continua em [data]" + remover; "Adicionar pausa"; ausente em agrupamento/marco; passada só remove; validação na tela pelo `motivoPausasInvalidas`)
- Test: `gantt-geometria.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 5.
- Produces: `EapTarefaDTO.trechos`, `EapTarefaDTO.pausas` (usados também pela exportação, Task 8).

- [ ] **Step 1: Write the failing test** `segmentosDaBarra` com 2 trechos → 2 pedaços e 1 pausa, `pausa.x = fim do 1º pedaço`, larguras pela escala.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/gantt-geometria.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** DTO, geometria, barra, `salvarLinhaNoBanco`, painel.
- [ ] **Step 4: Run** `npx vitest run src/modules/planejamento` + `npm run smoke:salvar-linha-eap` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(planejamento): pausas no painel da linha e barra dividida no Gantt da EAP`.

---

### Task 7: Tela por pessoa e Planejamento geral

**Files:**
- Modify: `src/modules/planejamento/planejador-equipe.ts` (`LinhaDoPlanejador.trechos?: readonly Trecho[]`, `pausas?: Pausa[]`; `BarraDoPlanejador.trechos: Trecho[]`, `pausas: Pausa[]`) + teste
- Modify: `src/modules/planejamento/planejador-acoes.ts` (+ teste): `motivoParaNaoPausar(projeto: EdicaoDoProjeto | null | undefined, barra: { marco: boolean; concluida: boolean }): string | null` — só `MOTIVO_SEM_PERMISSAO_NO_PROJETO` e as frases da Task 1; **não** recusa por aprovado nem por iniciada; `aposDiasNoDia(trechos: readonly Trecho[], dia: Dia, cal: Calendario): number | null` — dias de trabalho antes do dia clicado, `null` se o dia não é de trabalho da linha
- Modify: `src/modules/planejamento/recursos-queries.ts` (`cargaDaEquipe` leva `trechos`/`pausas` à linha do planejador)
- Modify: `src/components/recursos/planejador-equipe-view.tsx` (barra desenhada em pedaços + tracejado; guarda o dia clicado; arrastar pedaço ≥ 2 = nova `retomaEm` da pausa que o antecede, mesma confirmação/`aviso-cascata` do arrasto)
- Modify: `src/components/recursos/planejador-barra.tsx` (`PainelDaBarra` ganha `diaClicado?: Dia` e seção "Pausas": "Pausar a partir de [dia]…" com campo "Continua em"; lista com "Mudar retomada" e "Tirar"; desabilitado com `motivoParaNaoPausar`; chama `definirPausas` com a lista inteira; com fixadas a jusante e plano editável, a mesma pergunta "Mover também as seguintes?" do `ConfirmarMudancaDialog`; no aprovado, aviso com `fixadasQueFicaram`)
- Modify: `src/modules/planejamento/planejamento-geral-queries.ts` + `src/components/planejamento/planejamento-geral-view.tsx` (linha leva `trechos` do motor; barra em pedaços)
- Test: `planejador-acoes.test.ts`, `planejador-equipe.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 5.
- Produces: nada para tasks seguintes.

- [ ] **Step 1: Write the failing tests**: `motivoParaNaoPausar` com projeto aprovado sem revisão → `null`; sem permissão → `MOTIVO_SEM_PERMISSAO_NO_PROJETO`; marco → `MOTIVO_PAUSA_MARCO`. `aposDiasNoDia([{14..15},{24..28}], "2026-09-25", cal)` → `3`; `"2026-09-21"` → `null`; `"2026-09-14"` → `0` (e a tela recusa 0 com `MOTIVO_PAUSA_FORA`). `montarPlanejador` repassa `trechos` à barra.
- [ ] **Step 2: Run** `npx vitest run src/modules/planejamento/planejador` — Expected: FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** o mesmo + `npm run smoke:arrasto-planejador` + `npm run smoke:planejamento-geral` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(recursos): pausar e retomar pela tela por pessoa; Planejamento geral em pedaços`.

---

### Task 8: Ponto, exportação, manual

**Files:**
- Modify: `src/modules/ponto/tarefa-ponto.ts` (`TarefaCandidata.janela` ganha `trechos?: Trecho[]`; `agoraExato` só se `hoje` cai num trecho — `diaNosTrechos`; janela ±7 e atrasada seguem por `inicio/fim`) + `tarefa-ponto.test.ts`
- Modify: `src/modules/ponto/tarefa-ponto-service.ts:59-70` (seleciona `trechosPrevistos`, passa `lerTrechos`; acrescentar em `pausas.ts` `lerTrechos(json: unknown): Trecho[] | undefined`)
- Modify: `src/app/api/planejamento/[projetoId]/eap-export/route.ts` (coluna "Pausas" = `textoDaPausa` unidos por "; ")
- Modify: `docs/manual/` (página de planejamento/EAP e a de recursos por pessoa: como pausar, o que acontece com horas, aprovado livre) + `docs/manual/novidades.md`
- Modify: `CLAUDE.md` (linha `npm run smoke:pausa-tarefa` na lista de comandos; um parágrafo curto em Planejamento: pausas = acompanhamento, `trechos` só para leitores dia a dia, escritor `definirPausasDaLinha`)

**Interfaces:**
- Consumes: Tasks 1, 3.

- [ ] **Step 1: Write the failing test**: `sugestaoDoPonto` com hoje num dia de pausa não sugere a tarefa; no 2º pedaço sugere; atrasada aberta continua no topo.
- [ ] **Step 2: Run** `npx vitest run src/modules/ponto/tarefa-ponto.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** ponto, exportação, documentação.
- [ ] **Step 4: Run** o teste + `npm run smoke:ponto-tarefa` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(ponto): atividade em pausa não é sugerida; pausas na exportação e no manual`.

---

### Task 9: Auditoria final

- [ ] **Step 1:** Ler `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: motor + carga + aprovado), rodar `npm run lint`, `npm test`, `npm run build` (sem `next dev` ativo na pasta), `npm run smoke:pausa-tarefa`, `smoke:aviso-cascata`, `smoke:arrasto-planejador`, `smoke:salvar-linha-eap`, `smoke:desfazer-eap`, `smoke:pool-recursos`, `verify:motor-cronograma`.
- [ ] **Step 2:** Verificação em tela (dev server na porta 3000): EAP com pausa (Gantt em pedaços, painel), tela por pessoa (pausar no conflito → conflito some), 390×844 sem rolagem horizontal; prints + `LEIAME.md` em `prints-auditoria/2026-11-27_dividir-tarefa/`.
- [ ] **Step 3:** Revisores (subagentes) do protocolo; corrigir o que estiver no escopo; relatório em pt-BR.
