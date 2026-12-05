# Relatórios de horas por tarefa — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tela `/planejamento/relatorios` com Painel, Tabela por dimensão e Ranking de estouros que respondem P1–P13
sobre horas, custo, estouro e atraso por tarefa do dicionário, com gráficos editáveis, Excel, imagem, modo apresentação
e visões salvas.

**Architecture:** Forma A do spec. `queries.ts` (server-only) lê sessões, linhas, linhas de base, rateio e projetos
dentro do alcance de quem pede e entrega dados crus a `fatos.ts` (puro), que monta a `BaseRelatorio` já anonimizada e
sem reais/datas proibidos. Dois motores puros — `motor-horas.ts` (critério "horas trabalhadas no período") e
`motor-concluidas.ts` (critério "tarefas concluídas no período") — produzem os números de todas as visões, do Excel e do
detalhe. Os parâmetros moram no endereço (Zod em `parametros.ts`), e a visão salva guarda esse mesmo objeto. Gráficos
em SVG próprio.

**Tech Stack:** Next 15 / React 19 (RSC + Server Actions), Prisma 7 (`@/generated/prisma/client`), Zod 4, Vitest (node),
shadcn sobre base-ui, ExcelJS (só na rota), SVG próprio.

**Spec:** [docs/superpowers/specs/2026-12-04-relatorios-horas-por-tarefa-design.md](../specs/2026-12-04-relatorios-horas-por-tarefa-design.md)
(decisões da equipe: [2026-12-03-relatorios-por-tarefa-decisoes-equipe.md](../specs/2026-12-03-relatorios-por-tarefa-decisoes-equipe.md)).

## Global Constraints

- Branch `feat/relatorios-horas` a partir de `refs/heads/dev`. O `dev` tem trabalho não commitado da Coordenação
  (`src/components/coordenacao/*`, `src/modules/coordenacao/viewer/*`, `.tmp-audit/`, `docs/videos/`…): **não tocar nem
  commitar** esses arquivos. `git add` de arquivos específicos, nunca `-A`/`.`; conferir `git show --stat`. Commits em
  pt-BR, Conventional, escopo `planejamento`.
- Pastas: regras e I/O em `src/modules/planejamento/relatorios/`; telas em `src/components/planejamento/relatorios/`;
  página `src/app/(dashboard)/planejamento/relatorios/page.tsx`; Excel em
  `src/app/api/planejamento/relatorios/excel/route.ts`.
- Arquivos puros (`tipos`, `estatistica`, `periodo`, `parametros`, `alcance`, `custo-hora`, `fatos`, `dimensoes`,
  `faixas-area`, `motor-horas`, `motor-concluidas`, `visoes/regras`, `visoes/acoes`, `graficos/geometria`) não importam
  `@/lib/prisma`, `server-only`, `next/*` nem `@/generated/prisma/client` (tipos de enum de `@/generated/prisma/enums`
  são permitidos). Guarda na Task 7.
- Dias como `YYYY-MM-DD` de São Paulo (`diaDeSaoPaulo`, `@/lib/dias-iso`); dinheiro em centavos inteiros; horas
  carregadas em minutos e só convertidas na tela/Excel.
- Toda escrita por `defineAction` (só visões salvas e faixas de área). Leituras por action (detalhe) usam `audit: false`.
  Em `$transaction`: sem `Promise.all`, sem relação aninhada.
- Migração: nunca `npm run db:migrate`. `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`,
  conferir que o SQL só cria `visao_relatorio_horas`, gravar em
  `prisma/migrations/20261204130000_visao_relatorio_horas/migration.sql`, `npx prisma migrate deploy`, `npm run db:generate`.
- Telas: `CabecalhoPagina` primeiro; ADR-0002 para menus; `flex-wrap`; `minmax(0,1fr)`; 390×844 sem rolagem lateral e
  1366×768 com menu aberto sem sobrepor; cores só por tokens (claro/escuro); rótulo textual em toda barra/fatia.
- Vitest pelo PowerShell: `npx vitest run <arquivo>`.
- Constantes: `CHAVE_FAIXAS_AREA = "planejamento.relatorios.faixasArea"`, `FAIXAS_AREA_PADRAO = [150, 500, 2000, 10000]`,
  `TIPOS_REVISAO = ["REV", "COR"]` (siglas do `EapCatalogo` `tipo_atividade`), chave do GEN `ID_GEN` de
  `@/modules/planejamento/dicionario/regras` (já existe), frase
  `MOTIVO_FAIXAS_SO_CONTA_PRINCIPAL = "Só as contas principais (superusuário e sócios) alteram as faixas de área."`.
- **Permissão da tela: `planejamento:relatorios`** (ação nova do recurso `planejamento`; spec §5.1). Todo gate da
  feature — página, rota do Excel, actions (detalhe, visões, faixas), item de menu, atalho da aba Resultados — usa esse
  par, nunca `planejamento:ver`. De saída só superusuário e sócios (override nominal gravado pela migração da Task 6);
  **não** entra em `PERMISSOES_BASE`; nada de `if (ehSocio)` para abrir a tela.
- Visibilidade decidida no servidor (spec §5.2): o navegador nunca recebe `userId`/nome de outra pessoa para quem é
  `so_eu`, reais sem `custo`, nem atraso/duração sem `datas`.

## Review Focus

1. **Total da tela ≠ ponto no mesmo filtro** — agrupando por fase/projeto/pessoa, a soma das linhas (com "Sem fase" etc.)
   tem de igualar Σ minutos das sessões do período; agrupando por tarefa, linhas + GEN + sem tarefa também. Teste
   `total fecha com o ponto em todo agrupamento` na Task 4 (itera todas as dimensões).
2. **Projetista agrupa por pessoa ou abre visão compartilhada "por pessoa"** — vê só a própria linha e o restante como
   "Outras pessoas", sem nomes; nenhum `pessoaId` alheio no resultado. Teste na Task 3 (`montarFatos` anonimiza) e na
   Task 4 (`agrupar pessoa com so_eu`).
3. **Período sem nenhuma hora / filtro que zera tudo** — tela mostra estado vazio, gráficos não dividem por zero (sem
   `NaN%`), Excel sai com cabeçalho e "Nenhuma hora no filtro". Teste `filtro vazio` nas Tasks 4 e 5.
4. **Data real absurda (ano digitado errado)** — duração e atraso não derrubam o relatório: valor nulo para o par, como
   `diasUteisOuNulo` faz na EAP. Teste `fimReal absurdo vira nulo` na Task 5.
5. **Parâmetro inválido no endereço (link antigo, visão salva de versão anterior, `top=999`)** — cai no padrão daquele
   campo, nunca erro 500. Teste `valores inválidos caem no padrão` na Task 2.

---

### Task 1: Tipos, estatística e períodos

**Files:**
- Create: `src/modules/planejamento/relatorios/tipos.ts`, `estatistica.ts`, `periodo.ts`
- Test: `src/modules/planejamento/relatorios/estatistica.test.ts`, `periodo.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
  - `type Unidade = "semana" | "mes" | "trimestre" | "semestre" | "ano"`
  - `type Dimensao = "tarefa" | "disciplina" | "fase" | "projeto" | "cliente" | "tipoEmpreendimento" | "sistema" | "tipoAtividade" | "pessoa" | "faixaArea"`
  - `const DIMENSOES_DO_ITEM: readonly Dimensao[] = ["tarefa", "sistema", "tipoAtividade"]`
  - `type MotivoSemTarefa = "sem_card" | "card_manual" | "linha_sem_codigo" | "reuniao"`
  - `type Alcance = { projetos: "todos" | "escopo"; pessoas: "todas" | "so_eu"; custo: boolean; datas: boolean }`
  - `type FatoHora = { projetoId: string; pessoaId: string | null /* null = outra pessoa, anônima */; dia: string; minutos: number; disciplinaId: string | null /* DisciplinaCatalogo */; linhaId: string | null; semTarefa: MotivoSemTarefa | null; custoCent: number | null; estimado: boolean; semCusto: boolean }`
  - `type LinhaFato = { id: string; projetoId: string; itemId: string | null; tarefaChave: string | null /* id da mãe ?? item; null se sem item ou GEN */; ehGen: boolean; faseId: string | null; disciplinaId: string | null; sistemaId: string | null; tipoSigla: string | null; concluida: boolean; inicioReal: string | null; fimReal: string | null; planejadoMin: number; orcadoMin: number | null; fimBase: string | null; nome: string; codigoEap: string | null }`
  - `type ProjetoFato = { id: string; codigo: string; nome: string; clienteId: string; tipoEmpreendimentoId: string | null; areaM2: number | null; situacao: string; temBase: boolean }`
  - `type BaseRelatorio = { fatos: FatoHora[]; linhas: Map<string, LinhaFato>; projetos: Map<string, ProjetoFato>; alcance: Alcance; viewerId: string }`
  - `type Nomes = { tarefas: Map<string, { codigo: string; nome: string; ativo: boolean }>; disciplinas, fases, sistemas, tipos, clientes, tiposEmpreendimento, pessoas: Map<string, string>; faixas: number[] }`
  - `type Resumo = { media: number | null; mediana: number | null; n: number }`
- Produces (`estatistica.ts`): `resumoEstatistico(valores: readonly number[]): Resumo`
- Produces (`periodo.ts`): `chaveDoPeriodo(dia: string, u: Unidade): string`, `rotuloDoPeriodo(chave: string, u: Unidade): string`,
  `periodosEntre(de: string, ate: string, u: Unidade): string[]`

- [ ] **Step 1: Write failing tests**
  - `resumoEstatistico([])` → `{ media: null, mediana: null, n: 0 }`; `[6, 5]` → `{ media: 5.5, mediana: 5.5, n: 2 }`;
    `[1, 9, 2]` → mediana `2`, media `4`.
  - `chaveDoPeriodo("2026-10-07", "semana")` → `"2026-10-05"` (segunda); `"2026-01-01","semana"` → `"2025-12-29"`;
    `"2026-11-30","mes"` → `"2026-11"`; `"2026-10-01","trimestre"` → `"2026-T4"`; `"2026-06-30","semestre"` → `"2026-S1"`;
    `"2026-07-01","semestre"` → `"2026-S2"`; `"2026-12-31","ano"` → `"2026"`.
  - `rotuloDoPeriodo("2026-10","mes")` → `"out/2026"`; `"2026-T4","trimestre"` → `"4º tri/2026"`;
    `"2026-S2","semestre"` → `"2º sem/2026"`; `"2026-10-05","semana"` → `"05/10–11/10/2026"`.
  - `periodosEntre("2026-10-15","2027-01-10","mes")` → `["2026-10","2026-11","2026-12","2027-01"]`.
- [ ] **Step 2:** `npx vitest run src/modules/planejamento/relatorios/estatistica.test.ts src/modules/planejamento/relatorios/periodo.test.ts` → FAIL (módulos não existem).
- [ ] **Step 3:** Implementar com `segundaDaSemana`, `somarDias`, `MESES_CURTOS` existentes.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit `feat(planejamento): tipos, estatística e períodos dos relatórios por tarefa`.

### Task 2: Parâmetros da página (a "visão")

**Files:**
- Create: `src/modules/planejamento/relatorios/parametros.ts`
- Test: `src/modules/planejamento/relatorios/parametros.test.ts`

**Interfaces:**
- Consumes: `Unidade`, `Dimensao` (Task 1).
- Produces:
  - `type ParametrosRelatorio = { visao: "painel" | "tabela" | "ranking"; de: string; ate: string; unidade: Unidade; agrupar: Dimensao; criterio: "horas" | "concluidas"; comparar: "atual" | "original" | null; incluirAndamento: boolean; top: 5 | 10 | 20; ordem: "horas" | "desvio" | "atraso" | "custo"; filtros: { fase: string[]; disciplina: string[]; projeto: string[]; tarefa: string[]; pessoa: string[]; cliente: string[]; tipoEmpreendimento: string[]; faixaArea: string[]; sistema: string[]; tipoAtividade: string[]; situacao: string[] }; graficos: Record<string, "barras" | "rosca" | "linha"> }`
  - `parametrosSchema` (Zod, `.catch()` por campo)
  - `lerParametros(busca: Record<string, string | string[] | undefined>, hoje: string): ParametrosRelatorio`
  - `paraBusca(p: ParametrosRelatorio): string` (omite valores padrão; filtros repetidos `?projeto=a&projeto=b`)
  - `compararEfetivo(p: ParametrosRelatorio): "atual" | "original"` — `p.comparar ?? (p.visao === "ranking" ? "atual" : "original")` (R23)
  - `criterioEfetivo(p)`: ranking sempre `"concluidas"`; painel e tabela usam `p.criterio`.

- [ ] **Step 1: Failing tests**
  - `lerParametros({}, "2026-12-04")` → `de "2026-01-01"`, `ate "2026-12-04"`, `unidade "mes"`, `agrupar "tarefa"`, `visao "painel"`, `top 10`, `ordem "horas"`, `criterio "horas"`, `comparar null`.
  - `valores inválidos caem no padrão`: `{ top: "999", unidade: "dia", agrupar: "x", de: "31/12/2026" }` → `top 10`, `unidade "mes"`, `agrupar "tarefa"`, `de "2026-01-01"`.
  - `de > ate` → troca os dois.
  - `compararEfetivo` → ranking `"atual"`, tabela `"original"`, explícito vence.
  - Ida e volta: `lerParametros(Object.fromEntries(new URLSearchParams(paraBusca(p))) …)` com filtros múltiplos devolve `p` (usar `URLSearchParams.getAll` num helper do teste).
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(planejamento): parâmetros dos relatórios por tarefa`.

### Task 3: Alcance, custo da hora e montagem dos fatos

**Files:**
- Create: `src/modules/planejamento/relatorios/alcance.ts`, `custo-hora.ts`, `fatos.ts`
- Test: `alcance.test.ts`, `custo-hora.test.ts`, `fatos.test.ts`

**Interfaces:**
- Produces:
  - `alcanceDoRelatorio(v: { superUsuario: boolean; ehSocio: boolean; escopoGlobal: boolean; coordenador: boolean; podeVerCusto: boolean; podeVerDatas: boolean }): Alcance`
    — projetos `todos` se super/sócio/escopoGlobal; pessoas `todas` se super/sócio/coordenador.
  - `type TabelaCustoHora`; `tabelaDeCustoHora(rateio: { userId: string; ano: number; mes: number; minutos: number; custoCent: number }[], fechados: { ano: number; mes: number }[]): TabelaCustoHora`
  - `custoDaSessao(t: TabelaCustoHora, userId: string, dia: string, minutos: number): { custoCent: number | null; estimado: boolean }`
  - `type EntradaFatos = { sessoes: { userId: string; projetoId: string; inicio: Date; fim: Date | null; tipoAlocacao: string; disciplinaCatId: string | null; eapTarefaId: string | null; temTarefa: boolean }[]; linhas: { id: string; parentId: string | null; projetoId: string; tipoEap: string; status: string; disciplinaCatId: string | null; etapaId: string | null; itemId: string | null; inicioReal: string | null; fimReal: string | null; nome: string; codigoEap: string | null; planejadoMin: number }[]; itens: Map<string, { maeId: string | null; sistemaId: string | null; tipoSigla: string | null; disciplinaCatId: string | null }>; base: Map<string /*linhaId*/, { orcadoMin: number | null; fim: string }>; projetos: ProjetoFato[]; custo: TabelaCustoHora | null; agora: Date }`
  - `montarFatos(e: EntradaFatos, alcance: Alcance, viewerId: string): BaseRelatorio`

Regras que os testes fixam (spec §5.3, §5.5):
- `dia` = `diaDeSaoPaulo(inicio)`; minutos = `minutosSessao(inicio, fim)` (sessão aberta conta até `agora`).
- `semTarefa`: `tipoAlocacao` `reuniao_*` → `"reuniao"`; `!temTarefa` → `"sem_card"`; tarefa sem `eapTarefaId` →
  `"card_manual"`; linha sem item, ou linha que tem filhas (agrupamento) → `"linha_sem_codigo"`; item `ID_GEN` → `null`
  com `ehGen` na linha.
- `disciplinaId` do fato = a da sessão; nula → efetiva da linha (`efetivasDaArvore`, com `disciplinaCatId` das linhas).
- `tarefaChave` = `itens.get(itemId).maeId ?? itemId`, nulo para GEN/sem item.
- `concluida` = `status === "con"`. Datas: a base (só no servidor) guarda as datas reais, porque o critério concluídas
  filtra por elas; com `alcance.datas === false` os MOTORES devolvem atraso e duração nulos e o detalhe não leva datas
  (Task 5). Custo: `alcance.custo === false` → `custoCent null`, `semCusto false`, tabela não consultada.
- `pessoaId` = `userId` se `alcance.pessoas === "todas"` ou `userId === viewerId`; senão `null`.

- [ ] **Step 1: Failing tests**
  - alcance: projetista → `{ projetos: "escopo", pessoas: "so_eu", custo: false, datas: true }`; sócio → `todos/todas/true`; coordenador sem escopo global → `escopo/todas`.
  - custo-hora (anexo A): Beto out/2031 com linhas `(120 min, 8000)` e `(300 min, 20000)` → sessão de 60 min em out → `{ 4000, estimado: false }`; sessão em nov (aberto) → `{ 4000, true }`; Caio sem rateio → `{ null, false }`; pessoa com custo 0 no mês fechado → `{ null, false }`; sessão em set/2031, antes do 1º mês fechado → `{ null, false }`.
  - fatos: cada motivo de `semTarefa`; variante → `tarefaChave` da mãe; GEN → `ehGen` e `tarefaChave null`;
    `montarFatos anonimiza`: com `so_eu`, fatos de outra pessoa têm `pessoaId null` e o JSON do resultado não contém o id dela;
    sem custo → `custoCent` nulo em todo fato.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(planejamento): alcance, custo da hora e fatos dos relatórios`.

### Task 4: Dimensões, faixas de área e motor "horas trabalhadas no período"

**Files:**
- Create: `src/modules/planejamento/relatorios/dimensoes.ts`, `faixas-area.ts`, `motor-horas.ts`
- Test: `faixas-area.test.ts`, `motor-horas.test.ts`, `fixtures.ts` (o ensaio do anexo A como `BaseRelatorio` + `Nomes`, usado também na Task 5)

**Interfaces:**
- Produces:
  - `faixaDaArea(area: number | null, limites: readonly number[]): string | null` (chaves `"0-150"`, `"150-500"`, …, `"10000+"`), `rotuloDaFaixa(chave: string): string` (`"até 150 m²"`, `"150–500 m²"`, `"acima de 10.000 m²"`), `validarLimites(l: number[]): string | null` (crescentes, > 0, 1 a 10).
  - `valorDaDimensao(dim: Dimensao, ctx: { fato?: FatoHora; linha?: LinhaFato; projeto: ProjetoFato }, nomes: Nomes): { chave: string; rotulo: string; inativo: boolean }` — sem valor → chave `"__sem"`, rótulo `"Sem fase"` / `"Sem disciplina"` / …; pessoa nula → `"__outras"`, `"Outras pessoas"`.
  - `type LinhaHoras = { chave: string; rotulo: string; inativo: boolean; projetos: number; minutos: number; pct: number | null; custoCent: number | null; estimado: boolean; minSemCusto: number; minRevCor: number; pctRevCor: number | null; porPeriodo: Record<string, number> }`
  - `type ResultadoHoras = { linhas: LinhaHoras[]; gen: LinhaHoras | null; semTarefa: { minutos: number; pct: number | null; porMotivo: Record<MotivoSemTarefa, number> }; totalMin: number; periodos: string[] }`
  - `relatorioHoras(base: BaseRelatorio, p: ParametrosRelatorio, nomes: Nomes): ResultadoHoras` — filtra por `p.filtros` e pelo `dia` em `[de, ate]`; em `DIMENSOES_DO_ITEM`, GEN e sem tarefa saem de `linhas` para `gen`/`semTarefa`; nas outras, todo fato entra num grupo; `ordem` (`horas`/`custo`; `desvio`/`atraso` caem em `horas`); `top` não corta aqui (a tela corta); `pctRevCor` = minutos com `tipoSigla ∈ TIPOS_REVISAO` ÷ minutos do grupo.
  - `detalheHoras(base, p, nomes, chave: string): { projetoId: string; linhaId: string | null; rotulo: string; minutos: number; custoCent: number | null }[]`

- [ ] **Step 1: Failing tests** (números do anexo A, período `2031-10-01..2031-11-30`):
  - agrupar `tarefa`: M 660, D 300, R 90; `gen.minutos 60`; `semTarefa.minutos 150` com `{ linha_sem_codigo: 60, sem_card: 30, reuniao: 60, card_manual: 0 }`; `totalMin 1260`; `semTarefa.pct ≈ 11.90`; M `pct ≈ 52.38`, `projetos 2`.
  - custo por tarefa: M `48000` `estimado false`; D `15000` `estimado true` `minSemCusto 120`; R `6000` `estimado true`.
  - `fase`: BS 660, EX 510, `"__sem"` "Sem fase" 90. `projeto`: P1 780, P2 480. `pessoa` (todas): Ana 510, Beto 570, Caio 180.
  - `agrupar pessoa com so_eu` (viewer Caio): linhas Caio 180 e "Outras pessoas" 1080.
  - P4: filtro disciplina Estrutura, agrupar fase → BS 660, EX 510, Sem fase 30 (total 1200).
  - P5: filtros Estrutura + EX + P1, agrupar tarefa → M 120, D 180, R 90, gen 60, semTarefa 60.
  - P9: agrupar disciplina → Estrutura `pctRevCor 7.5`; "Sem disciplina" 60 (reunião).
  - `porPeriodo` mês: M `{ "2031-10": 660 }`.
  - `total fecha com o ponto em todo agrupamento`: para cada `Dimensao`, Σ linhas (+ gen + semTarefa se dimensão do item) = 1260.
  - `filtro vazio`: período sem sessão → `totalMin 0`, `linhas []`, `pct null` (nunca `NaN`).
  - faixas: `faixaDaArea(200, padrão)` → `"150-500"`; `null` → `null`; `150` → `"0-150"`; `validarLimites([500,150])` → frase de erro.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(planejamento): motor de horas por período dos relatórios`.

### Task 5: Motor "tarefas concluídas no período"

**Files:**
- Create: `src/modules/planejamento/relatorios/motor-concluidas.ts`
- Test: `motor-concluidas.test.ts` (usa `fixtures.ts`)

**Interfaces:**
- Consumes: `valorDaDimensao`, `resumoEstatistico`, `chaveDoPeriodo`, `diasDeVariacao` (`planejamento/execucao-real.ts`), `diasUteisEntre` + `Calendario`.
- Produces:
  - `type Par = { projetoId: string; chave: string /* tarefaChave; disciplinaId em paresDeDisciplina */; linhas: LinhaFato[]; parcial: boolean; data: string; realizadoMin: number; orcadoMin: number | null; planejadoMin: number; atrasoDias: number | null; duracaoDias: number | null; porPessoa: Map<string | null, number> }`
  - `paresConcluidos(base, p, nomes, hoje: string, cal: Calendario): Par[]` — par = projeto × `tarefaChave` (GEN e sem item fora). Entra se todas as linhas estão `concluida` e `max(fimReal)` ∈ período; com `incluirAndamento`, os outros entram `parcial: true`, `data = hoje`. `realizadoMin` = Σ fatos de TODAS as datas das linhas do par. `orcadoMin` nulo se nenhuma linha tem orçado; `atrasoDias` = max `diasDeVariacao(fimBase, fimReal)` (nulo se nenhum); `duracaoDias` = `diasUteisEntre(min inicioReal, max fimReal)` em try/catch → nulo.
  - `paresDeDisciplina(base, p, nomes, hoje, cal): Par[]` (P12) — par = projeto × disciplina efetiva das linhas, mesma regra de entrada (todas as linhas `atv` daquela disciplina no projeto concluídas); `realizadoMin` = fatos daquela disciplina no projeto, em qualquer data.
  - `type LinhaComparacao = { chave; rotulo; inativo; pares: number; projetos: number; parciais: number; orcadoMin: number | null; planejadoMin: number; realizadoMin: number; desvioMin: number | null; desvioPct: number | null; semBase: number; atraso: Resumo; horas: Resumo /* em minutos */; hm2: Resumo & { semArea: number }; custoCent: number | null; porPeriodo: Record<string, Resumo>; disciplinaProjeto: { horas: Resumo; duracao: Resumo } | null /* só com agrupar "disciplina", de paresDeDisciplina */ }`
  - `relatorioConcluidas(base, p, nomes, hoje, cal): { linhas: LinhaComparacao[]; periodos: string[] }` — agrupamento dos pares pela dimensão de `p.agrupar` (pessoa: um par por pessoa × projeto × tarefa, P13); desvio pela soma só dos pares com orçado; ordem `atraso` (média, desc, nulos no fim) / `desvio` / `horas`.
  - `detalheConcluidas(base, p, nomes, hoje, cal, chave): ItemDetalheConcluida[]` — DTO plano por par (projeto, rótulo,
    horas, orçado, atraso, parcial e, só com `alcance.datas`, as datas; `porPessoa` sem ids alheios), nunca o `Par` cru.

- [ ] **Step 1: Failing tests** (anexo A):
  - BL-00 (`comparar "original"`), agrupar tarefa: M `pares 2`, `orcadoMin 660`, `realizadoMin 660`, `planejadoMin 720`, `desvioPct 0`, `atraso {3.5, 3.5, 2}`, `horas {330, 330, 2}`, `hm2 { media 0.03, n 1, semArea 1 }`; D `pares 1`, `orcadoMin 60`, `realizadoMin 120`, `desvioPct 100`, `atraso.media 4`.
  - Atual: M `orcadoMin 720`, `desvioMin -60`, `desvioPct ≈ -8.33`, `atraso.media 2`. Ordem `atraso`: `[D, M]`.
  - `incluirAndamento`: D `pares 2`, `parciais 1`, `orcadoMin 300`, `realizadoMin 300`, `desvioPct 0`, `atraso.n 1`.
  - P7 agrupar disciplina (BL-00): Estrutura `orcadoMin 720`, `planejadoMin 840`, `realizadoMin 780`, `desvioPct ≈ 8.33`.
  - P8: agrupar tipoEmpreendimento, filtro tarefa M → Residencial `horas.media 360`, Comercial `300`; agrupar faixaArea → `"150-500"` `hm2.media 0.03`.
  - P11: filtro tarefa M, `porPeriodo["2031-10"]` → `{ media 330, mediana 330, n 2 }`.
  - P12: agrupar disciplina → Estrutura `disciplinaProjeto.horas { media 420, n 1 }` (só P2; P1 tem L3/L8 abertas); teste à parte de `paresDeDisciplina` com `criarCalendario({ feriados: ["2026-10-12", "2026-11-02"] })`, linhas `2026-10-07 … 2026-11-19` → `duracaoDias 30`.
  - P13: agrupar pessoa, filtro tarefa M: Ana `horas { 240, 240, 1 }`, Beto `{ 210, 210, 2 }`.
  - `fimReal absurdo vira nulo`: `fimReal "9026-01-01"` → `duracaoDias null`, sem exceção.
  - `filtro vazio` → `linhas []`.
  - `alcance.datas false` → mesmos pares (M `pares 2`), mas `atraso.n 0`, `disciplinaProjeto.duracao.n 0` e o detalhe
    sem nenhum campo de data.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(planejamento): motor de tarefas concluídas dos relatórios`.

### Task 6: Permissão, leitura do banco e faixas de área (config)

**Files:**
- Modify: `src/lib/permissions-catalog.ts` (recurso `planejamento`, depois de `gerir`:
  `{ acao: "relatorios", label: "Ver relatórios de horas por tarefa", abre: "Relatórios", leitura: true }`)
- Create: `prisma/migrations/20261204120000_permissao_relatorios_horas/migration.sql` (só dados, à mão — nenhuma
  mudança de schema):
  ```sql
  INSERT INTO "permissao_usuario" ("id", "userId", "recurso", "acao", "permitido", "motivo", "criadoEm")
  SELECT gen_random_uuid()::text, s."userId", 'planejamento', 'relatorios', true,
         'Sócio ativo: relatórios de horas por tarefa (decisão do dono, 2026-12-04)', CURRENT_TIMESTAMP
    FROM "socio" s
   WHERE s."ativo" = true
      ON CONFLICT ("userId", "recurso", "acao") DO NOTHING;
  ```
  (conferir o nome real da tabela de `Socio` no `@@map` antes de gravar; aplicar com `npx prisma migrate deploy`)
- Create: `src/modules/planejamento/relatorios/queries.ts`, `faixas-service.ts`, `actions.ts`
- Test: guarda nas Tasks 7; o caminho do banco é coberto pelo smoke (Task 13); o catálogo pelos testes existentes de
  `permissions-catalog`/`permissao-efetiva` (rodar `npx vitest run src/lib`)

**Interfaces:**
- Consumes: Tasks 1–5; `escopoProjeto` (`projetos/queries.ts`), `acessoGlobal`, `podeVerCusto`, `podeVerDatasDoPlanejamento`, `ehPerfilCoordenador`, `montarCalendarioComNomes` (`planejamento/agenda.ts`), `ehContaPrincipal`.
- Produces:
  - `carregarRelatorio(viewer: SessionUser, p: ParametrosRelatorio): Promise<{ base: BaseRelatorio; nomes: Nomes; cal: Calendario; hoje: string }>`
  - `relatorioDaTela(viewer, p): Promise<{ alcance: Alcance; horas: ResultadoHoras; concluidas: ReturnType<typeof relatorioConcluidas>; nomes: NomesDTO }>` (o que a página e a rota de Excel usam; `NomesDTO` = mapas como arrays para serializar)
  - `lerFaixasArea(): Promise<number[]>` (sem config → `FAIXAS_AREA_PADRAO`)
  - actions: `detalheRelatorioAction({ parametros, chave, criterio })` (`recurso "planejamento"`, `permissao "relatorios"`, `interno`, `audit: false`); `salvarFaixasAreaAction({ limites })` (`planejamento:relatorios`, `interno`; handler recusa sem `ehContaPrincipal` com `MOTIVO_FAIXAS_SO_CONTA_PRINCIPAL`; `validarLimites`; upsert em `ConfigSistema`; auditado)

Leitura (uma consulta por model, sem relação aninhada profunda):
- projetos: `where: alcance.projetos === "todos" ? {} : escopoProjeto(viewer)`, mais `p.filtros.projeto/cliente/tipoEmpreendimento/situacao`.
- sessões: `projetoId in projetos`, `inicio` em `[utcInicio(de) − 1 dia, fim(ate) + 1 dia]` para o critério horas; no critério concluídas, TODAS as sessões das linhas candidatas (projetos com alguma linha `con` com `fimReal` no período, ou todas se `incluirAndamento`) — duas consultas, juntadas sem repetir id.
- linhas `atv`/`mrc` dos projetos + `parentId`s para a árvore (todas as linhas do projeto, só `id, parentId, disciplinaId, etapaId` para os agrupamentos).
- linha de base: por projeto, `numero` máx (atual) ou mín (original) conforme `compararEfetivo(p)`; `EapBaselineLinha` com `resumo: false`.
- rateio: só se `alcance.custo`; `RateioHora` dos usuários das sessões até o mês de `ate`, e `FechamentoRateio`.
- `Disciplina.catalogoId` do projeto → `DisciplinaCatalogo` (disciplina legada sem catálogo vira `null` → "Sem disciplina").

- [ ] **Step 1:** Catálogo + migração de dados; `npx prisma migrate deploy`; conferir no banco de dev que só os
  usuários de sócio ativo ganharam a linha; `npx vitest run src/lib` → PASS.
- [ ] **Step 2:** Implementar `queries.ts`, `faixas-service.ts`, `actions.ts`.
- [ ] **Step 3:** `npx tsc -p tsconfig.json --noEmit` (com `NODE_OPTIONS=--max-old-space-size=8192`) → sem erros nos arquivos novos.
- [ ] **Step 4:** Commit `feat(planejamento): permissão e leitura dos relatórios por tarefa, faixas de área`.

### Task 7: Guarda dos arquivos puros

**Files:**
- Create: `src/modules/planejamento/relatorios/pureza-guarda.test.ts`

- [ ] **Step 1:** Teste lê os arquivos puros listados nas Global Constraints e falha se algum contém `@/lib/prisma`, `server-only`, `from "next`, `@/generated/prisma/client` (mesmo padrão da guarda do `liquidez`).
- [ ] **Step 2:** `npx vitest run src/modules/planejamento/relatorios` → PASS (todas as tasks até aqui).
- [ ] **Step 3:** Commit `test(planejamento): guarda de pureza dos relatórios`.

### Task 8: Página, Tabela por dimensão, menu e atalho

**Files:**
- Create: `src/app/(dashboard)/planejamento/relatorios/page.tsx`, `loading.tsx`;
  `src/components/planejamento/relatorios/relatorios-view.tsx` (abas, cabeçalho, critério e linha de base visíveis),
  `filtros-relatorio.tsx`, `tabela-dimensao.tsx`, `detalhe-dialog.tsx`
- Modify: `src/lib/nav-config.ts` (item "Relatórios", `href "/planejamento/relatorios"`, `permissao "planejamento:relatorios"`, `tipo "interno"`, ícone `BarChart3`, depois de "Modelos de EAP"); `src/lib/nav-config.test.ts` (`hrefAtivo("/planejamento/relatorios", …)` acende só "Relatórios"; sem `planejamento:relatorios` em `permitidas` o item some mesmo com `planejamento:ver`); `src/app/(dashboard)/projetos/[id]/resultados/page.tsx` (link "Relatórios por tarefa" → `/planejamento/relatorios?visao=tabela&agrupar=tarefa&projeto=<id>`, só para quem tem `planejamento:relatorios`)

**Interfaces:**
- Consumes: `lerParametros`, `paraBusca`, `relatorioDaTela`, `detalheRelatorioAction`, `useSetParams`.

- [ ] **Step 1:** Página: `requireInterno` + `requirePermission("planejamento","relatorios")`; `lerParametros(searchParams, diaDeSaoPaulo())`; `relatorioDaTela`; `CabecalhoPagina` "Relatórios" ("Horas, custo, estouro e atraso por tarefa do dicionário."), ações: Exportar Excel, Visões (Task 12).
- [ ] **Step 2:** Tabela: colunas por critério (spec §5.10); linhas fixas GEN/sem tarefa só nas dimensões do item, "Horas sem tarefa (n %)" informativa nas outras; colunas de custo só com `alcance.custo`; "estimado" e "+ X h sem custo"; marca "parcial"; texto "Critério: horas trabalhadas no período" / "tarefas concluídas no período" e "Comparar com: linha de base atual/original (BL-00)" com o aviso do "Completar equipe"; com unidade, colunas por período (critério horas). Clique na linha abre `DetalheDialog` (`detalheRelatorioAction`), cada linha com link para `/planejamento/<projetoId>` (EAP).
- [ ] **Step 3:** Filtros: multiseleção por dimensão (opções vindas de `nomes`; "Pessoa" só com `alcance.pessoas === "todas"`, senão "Só as minhas horas"); agrupar; unidade; período; critério; comparar; incluir em andamento.
- [ ] **Step 4:** `npx vitest run src/lib/nav-config.test.ts` → PASS; `npm run lint` sem erro novo.
- [ ] **Step 5:** Verificação em tela (dev server, banco de dev com o ensaio da Task 13 ou dados reais): 390×844 `scrollWidth === 390`; 1366×768 com menu aberto sem sobrepor.
- [ ] **Step 6:** Commit `feat(planejamento): tela de relatórios por tarefa — tabela por dimensão`.

### Task 9: Excel

**Files:**
- Create: `src/modules/planejamento/relatorios/excel.ts` (ExcelJS por `createRequire`, importado só pela rota), `src/app/api/planejamento/relatorios/excel/route.ts`

**Interfaces:**
- Produces: `planilhaDoRelatorio(r: Awaited<ReturnType<typeof relatorioDaTela>>, p: ParametrosRelatorio): Promise<Buffer>`

- [ ] **Step 1:** Rota `GET`: `getSession` (401), interno + `can(session.user, "planejamento", "relatorios")` (403), `lerParametros(Object.fromEntries…)`, `relatorioDaTela`, devolve `.xlsx` (`relatorio-horas-<de>-<ate>.xlsx`). A rota nunca recebe números do navegador.
- [ ] **Step 2:** Planilha: linha 1 com filtros, critério e linha de base em texto; cabeçalho igual à tabela; horas com 2 casas; reais só com `alcance.custo`; linhas GEN/sem tarefa no fim; vazio → linha "Nenhuma hora no filtro".
- [ ] **Step 3:** Smoke (Task 13) confere Excel = tela. Commit `feat(planejamento): Excel dos relatórios por tarefa`.

### Task 10: Gráficos SVG e exportar imagem

**Files:**
- Create: `src/components/planejamento/relatorios/graficos/geometria.ts` (+ `geometria.test.ts`), `barras-horizontais.tsx`, `barras-agrupadas.tsx`, `rosca.tsx`, `linha.tsx`, `exportar-png.ts`, `cartao-grafico.tsx`

**Interfaces:**
- Produces:
  - `escalaLinear(dominio: [number, number], faixa: [number, number]): (v: number) => number`, `ticksBonitos(max: number, alvo?: number): number[]`, `arcosDaRosca(valores: number[], raio: number, espessura: number): { d: string; inicio: number; fim: number }[]`, `cortarTop<T>(itens: T[], n: number, valor: (t: T) => number): { itens: T[]; outros: number }`
  - Componentes recebem `{ dados: { chave: string; rotulo: string; valor: number; valor2?: number; marca?: "parcial" | "estimado" }[]; formato: (v: number) => string; aoClicar?: (chave: string) => void }`.
  - `exportarPng(svg: SVGSVGElement, nome: string): Promise<void>` (copia estilos computados, `canvas` 2×, download).
  - `CartaoGrafico`: título, seletor de agrupamento, tipo (só os permitidos), top 5/10/20, ordem, botão "Imagem"; o estado vai para `graficos` / parâmetros do endereço.

- [ ] **Step 1: Failing tests** (`geometria.test.ts`): `ticksBonitos(11)` → `[0, 2, 4, 6, 8, 10, 12]`; `ticksBonitos(0)` → `[0, 1]`; `arcosDaRosca([1,1], …)` → dois arcos de 180°; `arcosDaRosca([0,0])` → `[]` (sem `NaN`); `cortarTop(5 itens, 3)` → 3 itens + `outros` = soma dos 2.
- [ ] **Step 2:** FAIL. **Step 3:** implementar geometria e componentes (cores por tokens; rótulo de valor em cada barra/fatia; `role="img"` + `aria-label`; alerta × neutro por `--color-status-*`). **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(planejamento): gráficos SVG dos relatórios`.

### Task 11: Painel, Ranking e modo apresentação

**Files:**
- Create: `src/components/planejamento/relatorios/painel.tsx`, `ranking-estouros.tsx`, `modo-apresentacao.tsx`
- Modify: `relatorios-view.tsx`

- [ ] **Step 1:** Painel: cartões Realizado (h) e Horas sem tarefa (%) com "horas trabalhadas no período"; Orçado (h) e Desvio (%) com "tarefas concluídas no período"; Custo (R$) só com `alcance.custo`, "estimado" quando houver. Gráficos: rosca horas por disciplina; barras tarefas que mais consomem (top N); barras agrupadas orçado × realizado por disciplina; linha horas médias de uma tarefa (seletor de tarefa; média, mediana e nº na dica de cada ponto). Clique abre `DetalheDialog`.
- [ ] **Step 2:** Ranking: `relatorioConcluidas` com agrupar tarefa e `compararEfetivo` (padrão atual); barra do desvio %, atraso médio/mediano, nº de projetos, "parcial"; alerta quando desvio > 0 ou atraso > 0, neutro abaixo; ordem padrão atraso, alternativa horas.
- [ ] **Step 3:** Modo apresentação: Painel em tela cheia (Fullscreen API), sem menus, envolvido em `PortalContainerProvider` (gotcha do `CLAUDE.md`); Esc sai.
- [ ] **Step 4:** Verificação em tela: Painel, Ranking e modo apresentação em claro e escuro; 390×844; exportar uma imagem e abri-la.
- [ ] **Step 5:** Commit `feat(planejamento): painel, ranking de estouros e modo apresentação`.

### Task 12: Visões salvas

**Files:**
- Modify: `prisma/schema.prisma` (model abaixo + relação inversa em `User`)
- Create: `prisma/migrations/20261204130000_visao_relatorio_horas/migration.sql`;
  `src/modules/planejamento/relatorios/visoes/regras.ts` (+ test), `acoes.ts` (+ test), `service.ts`, `actions.ts`, `queries.ts`;
  `src/components/planejamento/relatorios/visoes-menu.tsx`, `salvar-visao-dialog.tsx`, `faixas-area-dialog.tsx`

```prisma
model VisaoRelatorioHoras {
  id            String   @id @default(cuid())
  nome          String
  donoId        String
  dono          User     @relation("VisaoRelatorioDono", fields: [donoId], references: [id], onDelete: Cascade)
  compartilhada Boolean  @default(false)
  parametros    Json
  versao        Int      @default(1)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  @@unique([donoId, nome])
  @@index([compartilhada])
  @@map("visao_relatorio_horas")
}
```

**Interfaces:**
- Produces:
  - `regras.ts`: `normalizarNomeVisao(nome: string): string` (trim, 1–80), `motivoParaAlterarVisao(v: { donoId: string; compartilhada: boolean }, u: { id: string; contaPrincipal: boolean }, op: "renomear" | "atualizar" | "compartilhar" | "excluir"): string | null` — dono pode tudo; conta principal só `"excluir"` de compartilhada; frase `MOTIVO_VISAO_DE_OUTRA_PESSOA = "Só quem criou a visão pode alterá-la."`.
  - `acoes.ts`: `itensDaVisao(v, u): AcaoItem[]` (abrir, renomear, atualizar com a tela atual, compartilhar/tornar pessoal, excluir — omitidos sem permissão, desabilitados com a frase).
  - `service.ts`: criar/renomear/atualizar/compartilhar/excluir; `parametros` sempre passa por `parametrosSchema` antes de gravar; escrita por `updateMany` condicionado a `versao` (count ≠ 1 → `"A visão mudou. Recarregue a lista."`); P2002 no nome → `"Você já tem uma visão com esse nome."`.
  - `actions.ts`: `criarVisaoAction`, `renomearVisaoAction`, `atualizarVisaoAction`, `compartilharVisaoAction`, `excluirVisaoAction` (`planejamento:relatorios`, `interno`, `capturarAntes`).
  - `queries.ts`: `visoesDoUsuario(viewer): Promise<{ minhas: VisaoDTO[]; compartilhadas: VisaoDTO[] }>` (compartilhadas de outros, com nome do autor).
- Abrir uma visão = navegar para `paraBusca(lerParametros(parametros))`; parâmetros de pessoa/custo fora do alcance são ignorados pelo servidor (Task 3) e a tela mostra "Alguns filtros desta visão não valem para você."

- [ ] **Step 1: Failing tests** (`regras.test.ts`, `acoes.test.ts`): dono → todas as ops `null`; outra pessoa → frase; conta principal → `"excluir"` só de compartilhada; nome `"  "` recusado; `itensDaVisao` de visão alheia compartilhada para não principal → só "Abrir".
- [ ] **Step 2:** FAIL. **Step 3:** schema + migração (Global Constraints), service, actions, telas (menu ADR-0002 com `LinhaComMenu` + `BotaoAcoes`; excluir com `await confirm()` antes de `startTransition`), diálogo das faixas (só conta principal, `salvarFaixasAreaAction`). **Step 4:** PASS + `npm run lint`.
- [ ] **Step 5:** Conferir `migration.sql` (só `CREATE TABLE visao_relatorio_horas`, índices e FK). Commit `feat(planejamento): visões salvas dos relatórios por tarefa`.

### Task 13: Smoke com o ensaio do anexo A

**Files:**
- Create: `scripts/smoke-relatorios-horas.ts`
- Modify: `package.json` (`"smoke:relatorios-horas": "tsx --tsconfig tsconfig.server.json scripts/smoke-relatorios-horas.ts"`), `CLAUDE.md` (linha do comando na lista de smokes)

- [ ] **Step 1:** Montar o ensaio do anexo A com prefixo `smoke-rel-<timestamp>` (padrão `scripts/smoke-horas-disciplina.ts`); variante criada com código `EST·MOD·SUP-SMK<timestamp>` e apagada no `finally`; aborta com mensagem se `FechamentoRateio` 2031-11 existir; cria `FechamentoRateio` 2031-10 se faltar (e o apaga no fim se foi criado aqui) e as `RateioHora` de Ana e Beto.
- [ ] **Step 2:** Asserções (filtro `projeto = [P1, P2]` para isolar do resto do banco): todos os números do anexo A pelo `relatorioDaTela` com viewer sócio; viewer Caio (projetista, sem custo) → nenhum `userId` de Ana/Beto no JSON, `custoCent` nulo em tudo, agrupar pessoa = Caio + "Outras pessoas"; viewer de outro projeto → `totalMin 0`; visão compartilhada criada pelo sócio e aberta por Caio dá os números de Caio; `planilhaDoRelatorio` relida com ExcelJS = linhas da tela; medir o tempo de `relatorioDaTela` para 12 meses sem filtro de projeto e imprimir.
- [ ] **Step 3:** `npm run smoke:relatorios-horas` → "OK" e tempo impresso (meta ≤ 1 s, spec §8).
- [ ] **Step 4:** Commit `test(planejamento): smoke dos relatórios por tarefa`.

### Task 14: Manual, `CLAUDE.md` e auditoria final

- [ ] **Step 1:** `docs/manual/` — página "Relatórios por tarefa" (visões, critérios de data, linha de base, GEN × sem tarefa, custo estimado, visões salvas, faixas) + entrada em `docs/manual/novidades.md`.
- [ ] **Step 2:** `CLAUDE.md` — parágrafo "Relatórios por tarefa" (arquivos puros, os dois critérios, alcance decidido no servidor, custo da hora estimado, `VisaoRelatorioHoras`, `planejamento.relatorios.faixasArea`) e o smoke.
- [ ] **Step 3:** `npm test`, `npm run lint`, `npm run build` (sem `next dev` ativo nesta pasta).
- [ ] **Step 4:** Ler e executar `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: tela nova, visibilidade de custo/pessoas, migração), revisores do §13, prints em `prints-auditoria/2026-12-04_relatorios-horas/` com `LEIAME.md`.
- [ ] **Step 5:** Commit `docs(planejamento): relatórios por tarefa no manual e no CLAUDE.md`.

---

## Anexo A — ensaio com números calculados à mão

Ano do ensaio: **2031** (longe de meses reais fechados). Out/2031 fechado no rateio; nov/2031 aberto.

**Projetos:** P1 — área 200 m², tipo Residencial, cliente C1, linhas de base BL-00 e BL-01 (atual). P2 — sem área,
tipo Comercial, cliente C2, só BL-00 (atual = original). Disciplina única: Estrutura (catálogo).

**Pessoas:** Ana (CLT, rateio out: 240 min, R$ 200,00 → R$ 50/h), Beto (CLT, rateio out: 120 min R$ 80,00 + 300 min
R$ 200,00 → R$ 40/h), Caio (PJ, sem rateio). Sócio e Caio são os viewers do smoke.

**Itens:** M = `EST·MOD·SUP`; V = variante de M (criada no smoke); D = `EST·DOC·SUP`; R = `EST·REV·GER` (tipo REV); GEN.

| Linha | Proj. | Item | Fase | Status | início real | fim real | BL-00 fim / h | BL-01 fim / h | planejado h |
|---|---|---|---|---|---|---|---|---|---|
| L1 | P1 | M | BS | con | 2031-10-05 | 2031-10-20 | 10-15 / 3 | 10-18 / 4 | 4 |
| L2 | P1 | V | EX | con | 2031-10-06 | 2031-10-25 | 10-20 / 2 | 10-25 / 2 | 2 |
| L3 | P1 | D | EX | and | 2031-11-03 | — | 11-10 / 4 | 11-12 / 4 | 4 |
| L4 | P1 | GEN | EX | and | — | — | — | — | 0 |
| L5 | P1 | (sem item) | EX | and | — | — | — | — | 0 |
| L8 | P1 | R | EX | and | 2031-11-12 | — | — | — | 0 |
| L6 | P2 | M | BS | con | 2031-10-07 | 2031-10-30 | 10-28 / 6 | — | 6 |
| L7 | P2 | D | BS | con | 2031-11-10 | 2031-11-19 | 11-15 / 1 | — | 2 |

**Sessões** (disciplina Estrutura, exceto a reunião):

| Pessoa | Proj. | Ligação | Dia | min |
|---|---|---|---|---|
| Ana | P1 | L1 | 2031-10-05 | 240 |
| Beto | P1 | L2 | 2031-10-06 | 120 |
| Ana | P1 | L3 | 2031-11-03 | 180 |
| Beto | P1 | L4 (GEN) | 2031-11-04 | 60 |
| Caio | P1 | L5 (sem código) | 2031-11-05 | 60 |
| Ana | P1 | sem card | 2031-11-06 | 30 |
| Beto | P1 | L8 (R) | 2031-11-12 | 90 |
| Beto | P2 | L6 | 2031-10-07 | 300 |
| Caio | P2 | L7 | 2031-11-10 | 120 |
| Ana | P2 | reunião (sem disciplina) | 2031-11-11 | 60 |

**Critério horas, período 2031-10-01..2031-11-30**
- Total 1.260 min (21 h). Por tarefa: M 660 (11 h, 52,38%, 2 proj.), D 300 (5 h), R 90 (1,5 h); GEN 60; sem tarefa 150
  (11,90%: sem código 60, sem card 30, reunião 60).
- Custo: M R$ 480,00 (4×50 + 2×40 + 5×40, real); D R$ 150,00 estimado + 2 h sem custo; R R$ 60,00 estimado; GEN
  R$ 40,00 estimado; sem tarefa R$ 75,00 estimado (0,5×50 + 1×50) + 1 h sem custo.
- Por fase: BS 660, EX 510, Sem fase 90. Por projeto: P1 780 (M 360, D 180, R 90, GEN 60, sem tarefa 90), P2 480.
  Por pessoa: Ana 510, Beto 570, Caio 180.
- P4 (Estrutura por fase): BS 660, EX 510, Sem fase 30 → 1.200. P5 (Estrutura + EX + P1): 510 = M 120 + D 180 + R 90 +
  GEN 60 + sem tarefa 60. P6 (tarefa D por fase): EX 180 (P1), BS 120 (P2). P9: Estrutura 90 ÷ 1.200 = 7,5%.

**Critério concluídas, mesmo período**
- Pares concluídos: P1×M (L1, L2; fim 10-25), P2×M (fim 10-30), P2×D (fim 11-19). P1×D é parcial (L3 em andamento).
- BL-00: M orçado 5 + 6 = 11 h, realizado 6 + 5 = 11 h, planejado 6 + 6 = 12 h, desvio 0%; atraso P1 = max(20−15,
  25−20) = 5, P2 = 30−28 = 2 → média 3,5, mediana 3,5, n 2; horas por projeto 6 e 5 → média 5,5; h/m² P1 = 6 ÷ 200 =
  0,03 (P2 sem área, à parte). D orçado 1 h, realizado 2 h, desvio +100%, atraso 19−15 = 4.
- Atual: M orçado 6 + 6 = 12 h, desvio −1 h (−8,33%), atraso P1 = max(20−18, 25−25) = 2, P2 = 2 → média 2. Ranking por
  atraso: D (4) antes de M (2).
- Incluir em andamento: D pares 2 (1 parcial), orçado 1 + 4 = 5 h, realizado 2 + 3 = 5 h, desvio 0%, atraso só P2 (n 1).
- P7 por disciplina (BL-00): Estrutura orçado 12 h, planejado 14 h, realizado 13 h, desvio +8,33%.
- P8: Residencial (P1) M 6 h; Comercial (P2) M 5 h. Faixa 150–500 m²: h/m² 0,03.
- P11 (M por mês de conclusão): out/2031 média 5,5 h, mediana 5,5, n 2; nov sem ponto.
- P12 (Estrutura por projeto): só P2 concluída; horas 300 + 120 = 420 min (7 h). Duração em dias úteis: teste puro com
  calendário explícito (feriados 2026-10-12 e 2026-11-02), 2026-10-07 a 2026-11-19 → 30 dias úteis.
- P13 (M por pessoa): Ana — P1 4 h → média 4, n 1; Beto — P1 2 h, P2 5 h → média 3,5, mediana 3,5, n 2.

Quando a equipe mandar a planilha dela (ponto em aberto 11), os casos entram como mais um ensaio no smoke.
