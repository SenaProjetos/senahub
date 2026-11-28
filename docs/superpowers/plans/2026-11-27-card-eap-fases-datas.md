# Card da disciplina × EAP (fases, datas, responsáveis) — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a EAP nasce Fase › Disciplina a partir dos cards; na aprovação e em cada nova linha de base o combinado volta aos cards em execução; depois disso a data do card só muda pela EAP.

**Architecture:** três regras puras novas em `src/modules/planejamento/card-eap/` (árvore efetiva, trava, sincronização) e uma em `modelos/pelas-fases.ts` (geração), com I/O em services finos. A gravação nos cards roda DENTRO da transação de `congelarBaseline` (aprovar + replanejar). O "Aplicar ao projeto" (`aplicacao.ts`) sai.

**Tech Stack:** Next 15 Server Actions (`defineAction`), Prisma 7 (adapter-pg), vitest (env node), smokes via `tsx --tsconfig tsconfig.server.json`.

**Spec:** `docs/superpowers/specs/2026-11-27-card-eap-fases-datas-design.md` (D1–D10 e "chamadas minhas" valem como requisito).

## Global Constraints

- UI e mensagens em pt-BR; identificadores em inglês ou no vocabulário do módulo (o módulo usa português: siga o vizinho).
- Datas como `Dia` (`YYYY-MM-DD`, `@/lib/calendario-trabalho`) nas regras puras; `Date` UTC meia-noite só no I/O (`paraDataUtc`/`paraDia` de `modules/planejamento/agenda.ts`).
- Arquivos puros (`card-eap/arvore.ts`, `card-eap/trava.ts`, `card-eap/sincronizar.ts`, `modelos/pelas-fases.ts`) sem Prisma, `server-only` ou Next.
- Dentro de `$transaction`: leituras planas e sequenciais (sem `include`/`select` de relação, sem `Promise.all`).
- Toda escrita em `DisciplinaEtapa` leva `// recalculo-ok:` (guarda `status-pelas-fases-guarda.test.ts`) — a sincronização nunca muda status.
- Toda linha nova da EAP com `idCorporativo` via `reservarIdsParaLinhas`; toda mutação da EAP termina em `aposMudarEap`.
- Alvo "em execução" = status `aguardando` ou `em_andamento` (D10). Só ele recebe data e só ele trava.
- Frases fixas (servidor = tela):
  - `MOTIVO_DATAS_DO_CRONOGRAMA` = `"As datas desta fase vêm do cronograma aprovado. Altere na EAP do projeto."`
  - `MOTIVO_PRAZO_DO_CRONOGRAMA` = `"O prazo desta disciplina vem do cronograma aprovado. Altere na EAP do projeto."`
  - `MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA` = `"Esta fase está no cronograma aprovado. Tire a linha dela da EAP numa revisão antes de excluir a fase."`
- Rodar vitest pelo **PowerShell** (`npx vitest run <caminho>`), não pelo Git Bash.
- A árvore de trabalho tem mudanças NÃO relacionadas (pool de recursos, `projeto_membro_sem_papel`): **stage só os arquivos da tarefa**, nunca `git add -A`/`.`; conferir `git show --stat` depois de cada commit.
- Commits Conventional em pt-BR, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Diálogo de etapas reenvia datas iguais junto com % ou status** — a trava só recusa quando `inicio`/`prazo` MUDAM; salvar só o % de uma fase travada passa. (Task 4, smoke Task 8)
2. **Tarefa criada dentro da linha "Elétrico" sem disciplina/fase marcadas** — herda pelo ancestral e entra no min/max do card. (Task 1, Task 2)
3. **Fase reaberta (`em_revisao`) com prazo do "Reabrir"** — nova linha de base não sobrescreve nem trava. (Task 2, smoke Task 8)
4. **Dois cliques simultâneos em "Gerar"** — um só agrupamento "Projeto Básico", nenhuma linha duplicada. (Task 6, smoke Task 8)
5. **Início do card em sábado ou antes do início do cronograma** — duração conta só dias úteis, a opção mostra aviso, a geração não falha. (Task 5)

---

### Task 1: Árvore efetiva e regra da trava (puro)

**Files:**
- Create: `src/modules/planejamento/card-eap/arvore.ts`
- Create: `src/modules/planejamento/card-eap/trava.ts`
- Test: `src/modules/planejamento/card-eap/arvore.test.ts`, `src/modules/planejamento/card-eap/trava.test.ts`

**Interfaces:**
- Produces (arvore.ts):
  - `type LinhaArvore = { id: string; parentId: string | null; disciplinaId: string | null; etapaId: string | null }`
  - `type Efetiva = { disciplinaId: string | null; etapaId: string | null }`
  - `function efetivasDaArvore(linhas: readonly LinhaArvore[]): Map<string, Efetiva>` — cada campo = o da linha, senão o do ancestral mais próximo que tenha (independentes: disciplina de um ancestral, fase de outro). Pai ausente da lista = raiz. Ciclo não trava (visitados).
  - `const chaveDoPar = (disciplinaId: string, etapaId: string) => \`${disciplinaId}:${etapaId}\``
- Produces (trava.ts):
  - `type StatusAlvo = "aguardando" | "em_andamento" | "em_revisao" | "entregue" | "aprovado"`
  - `const emExecucao: (s: StatusAlvo) => boolean`
  - as três frases `MOTIVO_*` das Global Constraints
  - `function alvosNaBase(linhas: readonly (LinhaArvore & { naBase: boolean })[]): { pares: Set<string>; disciplinas: Set<string> }` — `pares` = `chaveDoPar` das linhas `naBase` com disciplina E fase efetivas; `disciplinas` = disciplinas efetivas de linhas `naBase` (com ou sem fase).
  - `function motivoDatasTravadas(p: { aprovado: boolean; naBase: boolean; status: StatusAlvo; alvo: "etapa" | "disciplina" }): string | null` — `aprovado && naBase && emExecucao(status)` → `MOTIVO_DATAS_DO_CRONOGRAMA` (etapa) ou `MOTIVO_PRAZO_DO_CRONOGRAMA` (disciplina); senão `null`.

- [ ] **Step 1: Testes que falham**

```ts
// arvore.test.ts
it("filha sem disciplina/fase herda do ancestral", () => {
  const m = efetivasDaArvore([
    { id: "F", parentId: null, disciplinaId: null, etapaId: "BS" },
    { id: "E", parentId: "F", disciplinaId: "ele", etapaId: null },
    { id: "M", parentId: "E", disciplinaId: null, etapaId: null },
  ]);
  expect(m.get("E")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
  expect(m.get("M")).toEqual({ disciplinaId: "ele", etapaId: "BS" });
  expect(m.get("F")).toEqual({ disciplinaId: null, etapaId: "BS" });
});
it("valor próprio vence o do ancestral", () => { /* E com etapaId "EX" sob F "BS" → EX */ });
it("pai fora da lista conta como raiz e ciclo não trava", () => { /* A.parentId="X" inexistente; B↔C ciclo → termina */ });

// trava.test.ts
it("trava só aprovado + na base + em execução", () => {
  expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: "aguardando", alvo: "etapa" })).toBe(MOTIVO_DATAS_DO_CRONOGRAMA);
  expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: "em_andamento", alvo: "disciplina" })).toBe(MOTIVO_PRAZO_DO_CRONOGRAMA);
  expect(motivoDatasTravadas({ aprovado: false, naBase: true, status: "aguardando", alvo: "etapa" })).toBeNull();
  expect(motivoDatasTravadas({ aprovado: true, naBase: false, status: "aguardando", alvo: "etapa" })).toBeNull();
  for (const s of ["em_revisao", "entregue", "aprovado"] as const)
    expect(motivoDatasTravadas({ aprovado: true, naBase: true, status: s, alvo: "etapa" })).toBeNull();
});
it("alvosNaBase ignora linha fora da base e usa a árvore efetiva", () => {
  const r = alvosNaBase([
    { id: "F", parentId: null, disciplinaId: null, etapaId: "BS", naBase: true },
    { id: "E", parentId: "F", disciplinaId: "ele", etapaId: null, naBase: true },
    { id: "N", parentId: "F", disciplinaId: "inc", etapaId: null, naBase: false },
  ]);
  expect([...r.pares]).toEqual(["ele:BS"]);
  expect([...r.disciplinas]).toEqual(["ele"]);
});
```

- [ ] **Step 2:** `npx vitest run src/modules/planejamento/card-eap` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar `arvore.ts` e `trava.ts` com as assinaturas acima.
- [ ] **Step 4:** `npx vitest run src/modules/planejamento/card-eap` → PASS.
- [ ] **Step 5: Commit** (inclui a spec e este plano)

```bash
git add docs/superpowers/specs/2026-11-27-card-eap-fases-datas-design.md docs/superpowers/plans/2026-11-27-card-eap-fases-datas.md src/modules/planejamento/card-eap/
git commit -m "feat(planejamento): árvore efetiva e trava das datas do card pela EAP"
```

---

### Task 2: Regra da sincronização EAP → card (puro)

**Files:**
- Create: `src/modules/planejamento/card-eap/sincronizar.ts`
- Test: `src/modules/planejamento/card-eap/sincronizar.test.ts`

**Interfaces:**
- Consumes: `efetivasDaArvore`, `chaveDoPar` (Task 1), `emExecucao`, `StatusAlvo` (Task 1).
- Produces:

```ts
export type LinhaComDatas = LinhaArvore & { inicio: Dia; fim: Dia; pessoas: string[] }; // pessoas = userIds não nulos das atribuições
export type EtapaDoCard = { id: string; etapaId: string; sigla: string; status: StatusAlvo; inicio: Dia | null; prazo: Dia | null };
export type DisciplinaDoCard = { id: string; nome: string; status: StatusAlvo; prazo: Dia | null; responsaveis: string[]; etapas: EtapaDoCard[] };
export type MudancaDoCard =
  | { alvo: "etapa"; id: string; disciplinaId: string; rotulo: string; antes: { inicio: Dia | null; prazo: Dia | null }; depois: { inicio: Dia; prazo: Dia } }
  | { alvo: "disciplina"; id: string; disciplinaId: string; rotulo: string; antes: { prazo: Dia | null }; depois: { prazo: Dia } };
export type TipoAvisoCard = "responsavel_diferente" | "fase_fora_do_card" | "linha_sem_fase" | "fase_sem_linha" | "passa_prazo_projeto";
export type AvisoDoCard = { tipo: TipoAvisoCard; texto: string };
export type PlanoDatasDosCards = { mudancas: MudancaDoCard[]; avisos: AvisoDoCard[] };
export function planejarDatasDosCards(e: {
  linhas: readonly LinhaComDatas[];
  disciplinas: readonly DisciplinaDoCard[];
  prazoPlanejado: Dia | null;
  nomeDaPessoa: ReadonlyMap<string, string>;
  siglaDaFase: ReadonlyMap<string, string>; // etapaId → sigla, para fase que o card não tem
}): PlanoDatasDosCards;
```

Regras (spec §6.2): agrupa por (disciplina, fase) EFETIVAS; disciplina com etapas → etapa da fase recebe `min(inicio)`/`max(fim)`; disciplina sem etapa → `prazo = max(fim)` de todas as linhas dela. Só alvo `emExecucao`. Mudança só quando difere. `rotulo` = `"Elétrico · BS"` (etapa) ou `"Estrutural"` (disciplina). Avisos, um por ocorrência, ordenados por `rotulo`:
- `responsavel_diferente` (por disciplina × pessoa): `"Elétrico: Fulano 03 está na EAP e não é responsável no card."`
- `fase_fora_do_card` (disciplina COM etapas, par sem etapa): `"Elétrico: a EAP tem a fase AP, que o card não tem."`
- `linha_sem_fase` (disciplina COM etapas, linha sem fase efetiva; um por disciplina): `"Elétrico: há linha na EAP sem fase."`
- `fase_sem_linha` (etapa em execução sem linha): `"Elétrico · EX: sem linha na EAP, continua com a data do card."`
- `passa_prazo_projeto` (mudança com `depois.prazo > prazoPlanejado`): `"Elétrico · EX: termina em 20/12/2026, depois do prazo planejado do projeto (16/12/2026)."` (datas `dd/mm/aaaa`)

- [ ] **Step 1: Testes que falham** — um `it` por regra, com o caso do print (Elétrico BS 27/11–04/12, EX 09/12–16/12; Incêndio BS 27/11–01/12, EX 02/12–04/12):

```ts
it("menor início e maior término por disciplina + fase efetivas", () => {
  // F(BS) › E(ele) › [M1 27/11–01/12, M2 02/12–05/12]
  expect(p.mudancas).toContainEqual(expect.objectContaining({ alvo: "etapa", id: "ele-bs", depois: { inicio: "2026-11-27", prazo: "2026-12-05" } }));
});
it("não gera mudança quando o card já está igual", ...);
it("etapa em_revisao, entregue ou aprovado não muda e não vira fase_sem_linha", ...);
it("disciplina sem etapa recebe só o prazo (maior término)", ...);
it("disciplina sem etapa com status entregue não muda", ...);
it("responsavel_diferente só para pessoa da EAP fora do card; perfil (sem userId) não conta", ...);
it("fase_fora_do_card, linha_sem_fase (uma por disciplina), fase_sem_linha", ...);
it("passa_prazo_projeto com datas dd/mm/aaaa; sem prazoPlanejado não avisa", ...);
```

- [ ] **Step 2:** `npx vitest run src/modules/planejamento/card-eap/sincronizar.test.ts` → FAIL.
- [ ] **Step 3:** Implementar `planejarDatasDosCards`.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(planejamento): regra da data do card pelo combinado da EAP`.

---

### Task 3: Gravar nos cards ao congelar a linha de base; prévia; tirar "Aplicar ao projeto"

**Files:**
- Create: `src/modules/planejamento/card-eap/sincronizar-service.ts`
- Modify: `src/modules/planejamento/service.ts` (`congelarBaseline` ~148–255, `aprovarCronograma`, `replanejar`, tipo `ResultadoAprovacao`)
- Modify: `src/modules/planejamento/actions.ts` (remover `aplicarAoProjeto` 619–669 e o import de `planejarAplicacao`; nova action de prévia)
- Delete: `src/modules/planejamento/aplicacao.ts`, `src/modules/planejamento/aplicacao.test.ts`
- Modify: `src/modules/planejamento/acoes-planejamento.ts` (remover `ACAO_APLICAR` e o item), `acoes-planejamento.test.ts`, `src/components/planejamento/eap-workspace.tsx` (remover `previaAplicacao`, `aplicar`, o `case ACAO_APLICAR` e o import), `src/modules/planejamento/linha-service.ts:37` (comentário cita `aplicarAoProjeto`: apontar para `card-eap/sincronizar.ts`)

**Interfaces:**
- Consumes: `planejarDatasDosCards`, tipos (Task 2); `planoDoProjeto` (`agenda.ts`); `travarDisciplina` (`projetos/status-pelas-fases-service.ts`); `sincronizarPrazoDisciplina` (`projetos/etapas-service.ts`).
- Produces:
  - `type ResultadoDatasDosCards = { alterados: MudancaDoCard[]; avisos: AvisoDoCard[] }`
  - `async function entradaDosCards(db: Prisma.TransactionClient | typeof prisma, projetoId: string, linhas: LinhaComDatas[]): Promise<Parameters<typeof planejarDatasDosCards>[0]>` — lê disciplinas, etapas (com sigla), responsáveis, nomes, siglas das fases e `Projeto.prazoPlanejado`, **leituras planas e sequenciais** (roda dentro da transação).
  - `async function gravarDatasDosCardsNoTx(tx: Prisma.TransactionClient, p: { projetoId: string; linhas: LinhaComDatas[]; autorId: string | null; baselineNumero: number }): Promise<ResultadoDatasDosCards>` — para cada disciplina com mudança, em ordem de `disciplinaId` crescente: `travarDisciplina`, `update` da etapa (`inicio`, `prazo`; `// recalculo-ok: só datas do cronograma aprovado, status intacto`) ou da disciplina (`prazo`), `sincronizarPrazoDisciplina` quando mexeu em etapa, e `auditLog.create` `{ modulo: "planejamento", acao: "datas-do-card-pelo-cronograma", entidade: "DisciplinaEtapa" | "Disciplina", entidadeId, detalhe: { antes, novo: { ...depois, baseline: "BL-0N" } } }`.
  - `async function previaDatasDosCards(projetoId: string): Promise<ResultadoDatasDosCards>` — mesmas linhas a partir de `planoDoProjeto` (o que vai virar linha de base), sem gravar.
  - `ResultadoAprovacao` ganha `cards: ResultadoDatasDosCards`.
  - Action `previaDatasDosCardsAction` (`recurso: "cronograma"`, `permissao: "aprovar"`, `audit: false`, schema `projetoIdSchema`, `noEscopoDoProjeto`) → `ResultadoDatasDosCards`.

- [ ] **Step 1:** Em `congelarBaseline`, acrescentar ao `select` de `tarefas` `disciplinaId`, `etapaId` (o `parentId` e `atribuicoes.userId` já vêm). Montar `linhas: LinhaComDatas[]` ANTES da transação a partir de `plano.resultado.linhas.get(t.id)` (`inicio`/`fim` já são `Dia`), pulando tarefa sem resultado.
- [ ] **Step 2:** Dentro da transação, depois do laço que grava `inicioBaseline/fimBaseline`, `cards = await gravarDatasDosCardsNoTx(tx, { projetoId, linhas, autorId, baselineNumero: numero })`; devolver `{ baselineNumero, linhas, cards }`.
- [ ] **Step 3:** Remover `aplicarAoProjeto`, `aplicacao.ts`/`.test.ts`, `ACAO_APLICAR` e o uso no `eap-workspace.tsx`; ajustar `acoes-planejamento.test.ts` (o item não existe mais).
- [ ] **Step 4:** `npx tsc --noEmit -p tsconfig.json` (com `$env:NODE_OPTIONS="--max-old-space-size=8192"`) → sem erro; `npx vitest run src/modules/planejamento` → PASS (inclui `status-pelas-fases-guarda`).
- [ ] **Step 5: Commit** `feat(planejamento): aprovar e nova linha de base gravam o combinado nos cards`.

---

### Task 4: Trava das datas no card (servidor e tela)

**Files:**
- Create: `src/modules/planejamento/card-eap/trava-service.ts`
- Modify: `src/modules/projetos/etapas-actions.ts` (`salvarEtapaDisciplina`, `excluirEtapaDisciplina`, `carregarEtapasDisciplina`; tipo `EtapaParaTela` em `projetos/etapas.ts`)
- Modify: `src/modules/projetos/actions.ts` (`editarDisciplina` ~951–972, `editarDisciplinasEmMassa` ~761–774)
- Modify: `src/components/projetos/disciplina-etapas-dialog.tsx`, `src/components/projetos/disciplina-edit-dialog.tsx`, `src/components/projetos/disciplina-card.tsx` (~678–695), `src/components/projetos/disciplinas-operacionais.tsx` (~141) e a página que o alimenta

**Interfaces:**
- Consumes: `alvosNaBase`, `motivoDatasTravadas`, `MOTIVO_*` (Task 1).
- Produces:
  - `type TravasDoProjeto = { aprovado: boolean; pares: Set<string>; disciplinas: Set<string> }`
  - `async function travasDoProjeto(db: Db, projetoId: string): Promise<TravasDoProjeto>` — `cronogramaProjeto.aprovado` + `eapTarefa { id, parentId, disciplinaId, etapaId, fimBaseline }` com `naBase = fimBaseline != null` (cache da linha de base vigente; linha criada na revisão = fora).
  - `function motivoDaEtapa(t: TravasDoProjeto, e: { disciplinaId: string; etapaId: string; status: StatusAlvo }): string | null` e `function motivoDaDisciplina(t: TravasDoProjeto, d: { id: string; status: StatusAlvo }): string | null` (finos sobre `motivoDatasTravadas`).
  - `async function exigirDatasDaEtapaLivres(db: Db, p: { disciplinaId: string; etapaId: string; inicio: Dia | null; prazo: Dia | null }): Promise<void>` — lê a etapa gravada; se não existe, ou as datas são iguais às gravadas, passa; senão, com `motivoDaEtapa` ≠ null, `throw new ActionError(motivo)`.
  - `async function exigirFaseExcluivel(db: Db, etapaDisciplinaId: string): Promise<void>` — travada → `ActionError(MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA)`.
  - `EtapaParaTela` ganha `motivoDatasTravadas: string | null`.

- [ ] **Step 1:** `salvarEtapaDisciplina` chama `exigirDatasDaEtapaLivres` com o `inicio` efetivo (o mesmo `inicioEfetivo` que a action já calcula) e o `prazo` do input, antes da transação. Mesmas datas com % ou status novos passam. (A recusa P-08 continua só para edição manual.)
- [ ] **Step 2:** `excluirEtapaDisciplina` chama `exigirFaseExcluivel` antes da transação.
- [ ] **Step 3:** `editarDisciplina` (sem etapa, prazo diferente do atual) e `editarDisciplinasEmMassa` (com `prazo`, qualquer disciplina travada do lote) → `ActionError` com `MOTIVO_PRAZO_DO_CRONOGRAMA` (no lote, prefixado pelo nome: `` `${nome}: ${MOTIVO}` ``, como as recusas vizinhas).
- [ ] **Step 4:** `carregarEtapasDisciplina` preenche `motivoDatasTravadas`; o diálogo de etapas desabilita início e prazo da fase com `title` = motivo e uma linha de texto com o motivo + link `Abrir planejamento` (`/planejamento/${projetoId}`).
- [ ] **Step 5:** `DisciplinaEditDialog` ganha prop `motivoPrazoTravado?: string | null` (desabilita o prazo com o motivo, como o `temEtapas`); a página das disciplinas calcula `travasDoProjeto` uma vez e passa por `disciplinas-operacionais` → `disciplina-card`.
- [ ] **Step 6:** `npx vitest run src/modules/projetos src/modules/planejamento` → PASS; `npm run lint` → sem erro novo.
- [ ] **Step 7: Commit** `feat(projetos): datas do card travadas pelo cronograma aprovado`.

---

### Task 5: Regra da geração pelas fases (puro)

**Files:**
- Create: `src/modules/planejamento/modelos/pelas-fases.ts`
- Test: `src/modules/planejamento/modelos/pelas-fases.test.ts`
- Modify: `src/modules/planejamento/modelos/disciplina-service.ts` (trocar o `fimDe` local por `fimDaLinhaUnica`)

**Interfaces:**
- Consumes: `efetivasDaArvore`, `chaveDoPar` (Task 1); `diasUteisEntre`, `ehDiaUtil` e `Calendario` de `@/lib/calendario-trabalho`.
- Produces:

```ts
export type FaseDoCard = { etapaId: string; sigla: string; nomeFase: string; ordemFase: number; inicio: Dia | null; prazo: Dia | null };
export type DisciplinaParaGerar = { disciplinaId: string; nome: string; ordem: number; prazo: Dia | null; fases: FaseDoCard[] };
export type Escolha = { disciplinaId: string; etapaId: string | null }; // null = linha única (disciplina sem fase)
export type LinhaNova = {
  chave: string;                 // "fas:<etapaId>" | "atv:<disciplinaId>:<etapaId|unica>"
  pai: { chave: string } | { idExistente: string } | null;
  tipoEap: "fas" | "atv"; nome: string;
  disciplinaId: string | null; etapaId: string | null;
  duracaoDias: number; restricaoInicio: Dia | null;
};
export function fimDaLinhaUnica(prazo: Dia | null, ancora: Dia, prazoProjeto: Dia | null): Dia; // regra atual P-36: prazo > âncora, senão prazo do projeto > âncora, senão âncora + 14 dias corridos
export function avisoDaFase(f: FaseDoCard, ancora: Dia, cal: Calendario): string | null;
export function planejarEapPelasFases(e: {
  disciplinas: readonly DisciplinaParaGerar[];
  escolhas: readonly Escolha[];
  agrupamentos: readonly { id: string; etapaId: string }[]; // raiz, tipoEap "fas", sem disciplina
  ancora: Dia; prazoProjeto: Dia | null; cal: Calendario;
}): LinhaNova[];
```

Ordem da saída: agrupamentos novos por `ordemFase`; dentro de cada fase, linhas por `ordem` da disciplina; linhas únicas por último. Agrupamento existente com o mesmo `etapaId` é reaproveitado (`pai: { idExistente }`), nunca recriado. `duracaoDias` = `max(1, diasUteisEntre(inicio, prazo))`; sem `prazo` = 1; sem `inicio` = `restricaoInicio: null`. Linha única: `duracaoDias = max(1, diasUteisEntre(ancora, fimDaLinhaUnica(...)))`, sem restrição, `pai: null`.
`avisoDaFase`: sem as duas datas → `"sem datas no card"`; `inicio < ancora` → `` `começa ${dd/mm} no card; o cronograma começa ${dd/mm}` ``; `inicio` não útil → `` `começa ${dd/mm} no card, dia sem expediente: a linha começa no próximo dia útil` ``; senão `null`.

- [ ] **Step 1: Testes que falham**

```ts
it("caso do print: 2 agrupamentos e 4 linhas com duração e restrição do card", () => {
  const r = planejarEapPelasFases({ /* ele: BS 2026-11-27..2026-12-04, EX 2026-12-09..2026-12-16; inc: BS 2026-11-27..2026-12-01, EX 2026-12-02..2026-12-04 */ });
  expect(r.filter((l) => l.tipoEap === "fas").map((l) => l.etapaId)).toEqual(["BS", "EX"]);
  expect(r.find((l) => l.chave === "atv:ele:BS")).toMatchObject({ pai: { chave: "fas:BS" }, duracaoDias: 6, restricaoInicio: "2026-11-27", disciplinaId: "ele", etapaId: "BS" });
});
it("reaproveita agrupamento existente da fase", ...);           // pai: { idExistente: "g1" }, nenhum "fas:BS" novo
it("fase sem prazo dura 1; sem início não tem restrição", ...);
it("disciplina sem fase vira linha única na raiz, depois das fases", ...);
it("avisoDaFase: sem datas, antes da âncora, sábado, ok", ...);
it("fimDaLinhaUnica mantém a regra P-36", ...);
```

- [ ] **Step 2:** `npx vitest run src/modules/planejamento/modelos/pelas-fases.test.ts` → FAIL.
- [ ] **Step 3:** Implementar; trocar `fimDe` de `disciplina-service.ts` por `fimDaLinhaUnica` (comportamento igual).
- [ ] **Step 4:** `npx vitest run src/modules/planejamento/modelos` → PASS.
- [ ] **Step 5: Commit** `feat(planejamento): regra da EAP pelas fases dos cards`.

---

### Task 6: Gerar pelas fases (service, action, diálogo)

**Files:**
- Create: `src/modules/planejamento/modelos/pelas-fases-service.ts`
- Modify: `src/modules/planejamento/actions.ts` (nova action ao lado de `gerarEapDasDisciplinas` ~675)
- Modify: `src/app/(dashboard)/planejamento/[projetoId]/page.tsx:81`, `src/components/planejamento/eap-workspace.tsx` (~933 e ~1078, passar as opções novas), `src/components/planejamento/modelos/gerar-eap-disciplinas-dialog.tsx`

**Interfaces:**
- Consumes: `planejarEapPelasFases`, `avisoDaFase` (Task 5); `efetivasDaArvore`, `chaveDoPar` (Task 1); `reservarIdsParaLinhas`, `herdarResponsaveisNoProjeto`, `montarCalendario`, `exigirPlanoEditavel`, `descartarPassos`, `aposMudarEap`.
- Produces:
  - `type OpcaoPelasFases = { disciplinaId: string; nome: string; responsavel: string | null; fases: { etapaId: string; sigla: string; inicio: Dia | null; prazo: Dia | null; aviso: string | null; agrupamentoExiste: boolean }[]; linhaUnica: boolean }` — só pares SEM linha na EAP (pela árvore efetiva); `linhaUnica` = disciplina sem etapa e sem linha nenhuma; disciplina sem nada a gerar fica fora.
  - `async function opcoesPelasFases(projetoId: string): Promise<OpcaoPelasFases[]>`
  - `async function gerarEapPelasFasesNoProjeto(p: { projetoId: string; escolhas: Escolha[] }): Promise<{ criadas: number; agrupamentos: number }>` — numa transação: `SELECT pg_advisory_xact_lock(hashtext(${"gerar-eap:" + projetoId}))` primeiro; relê a árvore e recusa se algum par escolhido já tem linha (`"Alguém gerou a EAP destas fases agora há pouco. Recarregue a página."`); relê os agrupamentos de fase da raiz; `planejarEapPelasFases`; reserva ids; cria agrupamentos e linhas (`ordem` da raiz depois do máximo; dentro de agrupamento existente, depois do máximo dos filhos; `inicioPrevisto` = restrição ou âncora, `fimPrevisto` = `inicioPrevisto`, o motor acerta), `restricaoTipo: "iniciar_nao_antes_de"` quando há `restricaoInicio`; `herdarResponsaveisNoProjeto(tx, projetoId, idsDasLinhasAtv)`. Escolha vazia → `"Escolha ao menos uma fase."`.
  - Action `gerarEapPelasFases` (`...plan`, `acao: "gerar-eap-pelas-fases"`, `entidade: "EapTarefa"`, schema `{ projetoId, escolhas: z.array(z.object({ disciplinaId: z.string().min(1), etapaId: z.string().min(1).nullable() })).min(1).max(400) }`): `exigirPlanoEditavel` → service → `descartarPassos` → `aposMudarEap` → `revProjeto`.

- [ ] **Step 1:** Service + action.
- [ ] **Step 2:** Página carrega `opcoesPelasFases` junto de `opcoesParaGerarDisciplinas`; o diálogo recebe as duas listas. Topo: rádio `Formato: Pelas fases dos cards | Por disciplina (modelos)`; padrão "Pelas fases" quando alguma opção tem fase. No formato por fase: uma linha por disciplina com checkbox por fase (`BS 27/11 → 04/12`) e o `aviso` em texto pequeno; disciplina `linhaUnica` com `"sem fase no card: linha única até o prazo"`; rodapé `Vai criar N agrupamento(s) de fase e M linha(s).` (agrupamentos = fases escolhidas com `agrupamentoExiste = false`, contadas uma vez por fase). Botão do gatilho continua desabilitado só quando as DUAS listas estão vazias. O formato "Por disciplina" fica como está.
- [ ] **Step 3:** `npm run lint`; `npx tsc --noEmit` (heap 8 GB) → sem erro.
- [ ] **Step 4: Commit** `feat(planejamento): gerar a EAP pelas fases dos cards`.

---

### Task 7: Prévia e resultado na aprovação e na nova linha de base

**Files:**
- Modify: `src/components/planejamento/faixa-cronograma.tsx` (`aprovar` ~182–221, `replanejar` ~223–237)
- Create: `src/components/planejamento/datas-dos-cards.tsx` (lista `ResultadoDatasDosCards`, reutilizada no confirm e no resultado)

**Interfaces:**
- Consumes: `previaDatasDosCardsAction`, `ResultadoAprovacao.cards` (Task 3).

- [ ] **Step 1:** `aprovar()`: antes do confirm atual, chamar `previaDatasDosCardsAction`; havendo mudanças ou avisos, o confirm mostra (junto das descrições que já existem) `Datas nos cards: N fase(s) mudam` + a lista `Elétrico · BS: 27/11–04/12 → 27/11–05/12` e os avisos. Sem mudanças nem avisos, segue o fluxo de hoje. Como `confirm` só aceita texto, usar um `Dialog` local com `DatasDosCards` quando houver itens (o `useConfirm` fica para os outros casos).
- [ ] **Step 2:** O diálogo de "Fechar revisão / nova linha de base" mostra a mesma prévia abaixo do motivo (carregada ao abrir).
- [ ] **Step 3:** Depois de gravar, o toast diz `N card(s) atualizado(s)` e, com avisos, `description` = os avisos (até 5, depois "e mais X").
- [ ] **Step 4:** `npm run lint` → sem erro novo.
- [ ] **Step 5: Commit** `feat(planejamento): prévia das datas dos cards ao aprovar e replanejar`.

---

### Task 8: Smoke e script de deploy

**Files:**
- Create: `scripts/smoke-card-eap-fases.ts`, `scripts/card-eap-sincronizar.ts`
- Modify: `package.json` (scripts `smoke:card-eap-fases`, `card-eap:sincronizar`, no padrão `tsx --tsconfig tsconfig.server.json scripts/<arquivo>.ts`)

**Interfaces:**
- Consumes: `gerarEapPelasFasesNoProjeto`, `opcoesPelasFases` (Task 6); `aprovarCronograma` e `replanejar` (`planejamento/service.ts`); `abrirRevisao` (`planejamento/trava-plano-service.ts`); `reagendarProjeto` (`planejamento/agenda.ts`); `travasDoProjeto` (Task 4); `gravarDatasDosCardsNoTx`, `previaDatasDosCards` (Task 3). Estrutura igual a `scripts/smoke-disciplina-eap.ts` (`check`, `erroDe`, projeto com tag, limpeza no `finally`).

- [ ] **Step 1: Smoke** — checks, nesta ordem:
  1. Projeto com Elétrico (BS 27/11–04/12, EX 09/12–16/12) e Incêndio (BS 27/11–01/12, EX 02/12–04/12), responsáveis distintos, cronograma com início 27/11/2026, rascunho.
  2. Gerar pelas fases: 2 agrupamentos `fas` (BS, EX), 4 linhas `atv` com disciplina+fase, `restricaoTipo = iniciar_nao_antes_de` no início do card, atribuição herdada; depois do `reagendarProjeto`, `inicioPrevisto`/`fimPrevisto` = datas do card.
  3. Dois `gerarEapPelasFasesNoProjeto` simultâneos (`Promise.allSettled`) para um par novo → um agrupamento e uma linha.
  4. Fase acrescentada ao card depois (Incêndio "AP" com datas, se houver terceira fase no catálogo) aparece em `opcoesPelasFases` e entra no agrupamento novo.
  5. Rascunho: mudar a duração na EAP NÃO muda o card.
  6. Aprovar: etapas recebem o combinado; `AuditLog` `datas-do-card-pelo-cronograma` gravado; `cards.alterados` coerente com `previaDatasDosCards` lida antes.
  7. Trava: `travasDoProjeto` marca os pares; `exigirDatasDaEtapaLivres` recusa data nova com `MOTIVO_DATAS_DO_CRONOGRAMA` e aceita as mesmas datas (só o % muda); `exigirFaseExcluivel` recusa com `MOTIVO_EXCLUIR_FASE_DO_CRONOGRAMA`.
  8. Data real/Data de Status movendo o previsto NÃO muda o card.
  9. Pôr a etapa EX do Elétrico em `em_revisao` com prazo X (como o "Reabrir"), abrir revisão, mudar a duração, nova linha de base: EX mantém X; BS recebe o combinado novo; EX não está travada.
  10. Aviso `responsavel_diferente` quando uma pessoa fora do card é atribuída numa linha.
- [ ] **Step 2:** `npm run smoke:card-eap-fases` → todos `ok`, exit 0.
- [ ] **Step 3: Script de deploy** `card-eap:sincronizar [-- --gravar]`: para cada projeto com cronograma aprovado, linhas = cache `inicioBaseline/fimBaseline` da EAP (a linha de base vigente), imprime `projeto · rotulo: antes → depois` e os avisos; com `--gravar`, uma transação por projeto chamando `gravarDatasDosCardsNoTx` (baseline = número da última `EapBaseline`). Sem `--gravar` só lê.
- [ ] **Step 4:** `npm run card-eap:sincronizar` no banco de dev → lista sem erro.
- [ ] **Step 5: Commit** `test(planejamento): smoke e carga de deploy das datas do card pela EAP`.

---

### Task 9: Documentação e auditoria final

**Files:**
- Modify: `CLAUDE.md` (bullet "O card da disciplina NÃO é ligado à EAP" em "Etapas no card, ponto e avisos da EAP" → descreve a regra nova e aponta para a spec; lista de comandos ganha `smoke:card-eap-fases` e `card-eap:sincronizar`)
- Modify: `prisma/schema.prisma` só o comentário de `DisciplinaEtapa.inicio` ("o card não é ligado à EAP" deixa de valer) — sem mudança de schema, sem migração
- Modify: `docs/manual/` — página do Planejamento (Gerar EAP pelas fases, aprovação atualiza os cards) e do card da disciplina (datas travadas depois de aprovado); `docs/manual/novidades.md`

- [ ] **Step 1:** Atualizar os textos.
- [ ] **Step 2:** Ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: mexe em escrita de prazo usada por alertas e pagamento), incluindo verificação em tela no servidor de dev desta pasta (gerar pelas fases, aprovar com prévia, card travado) com prints em `prints-auditoria/2026-11-27_card-eap-fases/`.
- [ ] **Step 3: Commit** `docs: card da disciplina e EAP se comunicam (fases, datas e responsáveis)`.
