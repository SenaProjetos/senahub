# Botões "Baixar" nas pastas das entregas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o ícone cinza de .zip de cada pasta da árvore de entregas por botões com texto: disciplina em azul cheio ("Baixar Elétrico"), situação/fase/formato contornados.

**Architecture:** Uma regra pura (`botaoDaPasta`) decide estilo, texto e nome acessível por nível; `BaixarPasta` passa a recebê-la por `nivel` + `nome` e renderiza `Button` com texto largo (≥ `sm`) e curto (< `sm`). As 4 chamadas em `arquivos-publico-view.tsx` passam o nível.

**Tech Stack:** Next 15 / React 19, shadcn sobre base-ui (`Button` com `render`), Tailwind, vitest (ambiente node).

**Spec:** `docs/superpowers/specs/2026-12-17-botoes-baixar-pasta-design.md`

## Global Constraints

- Texto de tela em pt-BR; identificadores em inglês ou no vocabulário já usado no arquivo.
- Disciplina: `variant="default"`; situação, fase, formato: `variant="outline"`; todos `size="sm"`.
- Texto largo (≥ 640 px): disciplina "Baixar {nome}", situação "Baixar {rótulo}", fase e formato "Baixar". Texto curto (< 640 px): sempre "Baixar".
- `aria-label` e `title`: `Baixar {caminho} (.zip)` — mesmo caminho de hoje (`Elétrico / EX / PDF`), sem aspas.
- Ícone `Download` (lucide), no lugar de `FileArchive`.
- Não sobrescrever altura de toque do `Button` (`pointer-coarse:`).
- Quando o botão some não muda (`temArquivoBaixavel`; situação só com `total > 0`).

## Review Focus

- Nome de disciplina longo ("Climatização (AVAC)", 40+ caracteres) em 390 px: o nome trunca, o botão fica inteiro, sem rolagem lateral.
- Leitor de tela: o texto visível curto ("Baixar") não pode virar o nome acessível — o `aria-label` com o caminho completo vence.
- Tema escuro: botão contornado legível sobre o `Card` (`outline` já tem `dark:` — só conferir no print).
- Linha de situação: botão contornado ao lado do contador "28 arquivos" sem empurrar a explicação ("Enviados para a sua análise.") para fora.
- Portal e conta de obra usam a mesma árvore: conferir que mudaram junto (sem código próprio a mexer).

---

### Task 1: Regra pura do botão da pasta

**Files:**
- Create: `src/components/arquivos/botao-pasta.ts`
- Test: `src/components/arquivos/botao-pasta.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type NivelPasta = "situacao" | "disciplina" | "fase" | "formato";
  export function botaoDaPasta(nivel: NivelPasta, nome: string, caminho: string): {
    variante: "default" | "outline";
    textoLargo: string;   // ≥ sm
    textoCurto: string;   // < sm
    rotuloAcessivel: string; // aria-label e title
  };
  ```

- [ ] **Step 1: Write the failing test** — `botao-pasta.test.ts`:
  - `botaoDaPasta("disciplina", "Elétrico", "Elétrico")` → `{ variante: "default", textoLargo: "Baixar Elétrico", textoCurto: "Baixar", rotuloAcessivel: "Baixar Elétrico (.zip)" }`
  - `botaoDaPasta("situacao", "Compartilhado", "Compartilhado")` → `variante: "outline"`, `textoLargo: "Baixar Compartilhado"`
  - `botaoDaPasta("fase", "EX", "Elétrico / EX")` → `variante: "outline"`, `textoLargo: "Baixar"`, `rotuloAcessivel: "Baixar Elétrico / EX (.zip)"`
  - `botaoDaPasta("formato", "PDF", "Elétrico / EX / PDF")` → `variante: "outline"`, `textoLargo: "Baixar"`, `rotuloAcessivel: "Baixar Elétrico / EX / PDF (.zip)"`
- [ ] **Step 2: Run to fail** — `npx vitest run src/components/arquivos/botao-pasta.test.ts` (pelo PowerShell). Expected: FAIL, módulo não existe.
- [ ] **Step 3: Implement** `botaoDaPasta` em `botao-pasta.ts` — arquivo puro, sem React, sem zod.
- [ ] **Step 4: Run to pass** — mesmo comando. Expected: PASS (4 casos).

### Task 2: `BaixarPasta` com texto e as 4 chamadas

**Files:**
- Modify: `src/components/arquivos/arquivos-publico-view.tsx:54-82` (`BaixarPasta`), `:248-257` (formato), `:315` (disciplina), `:358-363` (fase), `:415` (situação)

**Interfaces:**
- Consumes: `botaoDaPasta`, `NivelPasta` da Task 1.
- `BaixarPasta` props: troca `rotulo: string` por `nivel: NivelPasta`, `nome: string`, `caminho: string`; mantém `base`, `params`, `arquivos`.

- [ ] **Step 1: Reescrever `BaixarPasta`** — `Button size="sm" variant={variante}` com `title`/`aria-label` = `rotuloAcessivel`, `render={<a href=… rel="noopener" />}` igual a hoje; filhos: `<Download aria-hidden />`, `<span className="hidden sm:inline">{textoLargo}</span>`, `<span className="sm:hidden">{textoCurto}</span>`. Remover import de `FileArchive` se ficar sem uso. Atualizar o comentário do componente (deixa de ser "ícone").
- [ ] **Step 2: Atualizar as chamadas:**
  - situação: `nivel="situacao" nome={situacao.rotulo} caminho={situacao.rotulo}`
  - disciplina: `nivel="disciplina" nome={disciplina.nome} caminho={disciplina.nome}`
  - fase: `nivel="fase" nome={fase.rotulo} caminho={`${disciplina.nome} / ${fase.rotulo}`}`
  - formato: `nivel="formato" nome={pasta.rotulo} caminho={`${prefixoRotulo} / ${pasta.rotulo}`}`
- [ ] **Step 3: Checar tipos e lint** — `npx tsc --noEmit -p tsconfig.json` (com `NODE_OPTIONS=--max-old-space-size=8192`) e `npx eslint src/components/arquivos`. Expected: sem erros.
- [ ] **Step 4: Testes do repositório** — `npm test` pelo PowerShell. Expected: tudo verde, guardas incluídas.

### Task 3: Verificação em tela + auditoria

- [ ] **Step 1:** Subir dev server na porta 3000 desta pasta; abrir um link público de arquivos por situação com dados (dev DB) e o portal de um cliente demo.
- [ ] **Step 2:** Prints em 390×844 e 1366×768 (claro e escuro) em `prints-auditoria/2026-12-17_botoes-baixar-pasta/` + `LEIAME.md`; conferir `document.documentElement.scrollWidth === 390` e os itens da Review Focus.
- [ ] **Step 3:** Rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 1 — só tela) e entregar o relatório.
- [ ] **Step 4:** Commit só dos arquivos desta tarefa (spec, plano, `botao-pasta.ts`, teste, `arquivos-publico-view.tsx`), quando o dono pedir:
  `feat(arquivos): botões "Baixar" nas pastas das entregas do cliente`
