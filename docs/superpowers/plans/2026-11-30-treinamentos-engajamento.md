# Treinamentos E2 (engajamento) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar quanto cada pessoa assistiu de cada vídeo de treinamento, em blocos de 5 s tocados, e mostrar um
relatório de engajamento a admin, RH e líderes (só a própria equipe).

**Architecture:** Uma tabela `VisualizacaoTreinamento` (mapa de bits por pessoa e vídeo). O player junta os blocos
tocados num coletor puro e os manda por uma action sem auditoria. O serviço junta por OR sob trava de linha. Regras
puras (`blocos.ts`, `coletor.ts`, `engajamento.ts`) fazem as contas; `queries.ts` aplica o alcance (todos × equipe)
dentro do `where`. Telas novas sob `/guias/treinamentos/engajamento`.

**Tech Stack:** Next 15 App Router, React 19, Prisma 7 (`Bytes` = `Uint8Array`), Zod, vitest (node), IFrame API do YouTube.

**Spec:** [docs/superpowers/specs/2026-11-30-treinamentos-engajamento-design.md](../specs/2026-11-30-treinamentos-engajamento-design.md)
(continua [2026-11-29-videos-treinamento-design.md](../specs/2026-11-29-videos-treinamento-design.md); código da E1 em
`src/modules/treinamentos/` e `src/components/treinamentos/`).

## Global Constraints

- Ramo `feat/treinamentos-engajamento` (já criado a partir de `dev`). O arquivo `src/app/(dashboard)/projetos/[id]/inputs/page.tsx`
  tem alteração de outra sessão: **nunca** incluir em commit nem mexer.
- `SEGUNDOS_POR_BLOCO = 5`, `LIMITE_CONCLUIDO = 0.9`, `MAX_BLOCOS_POR_ENVIO = 800`, envio a cada 15 s.
- Alcance (D4): admin = `podeGerirTreinamentos(user)`; RH = `user.gereRh`; líder = `LiderancaPessoa` com `liderId = user.id`
  e `fim: null`. Admin/RH → todos; só líder → equipe; nenhum → sem acesso. Nenhuma permissão nova.
- Público de "nunca abriu" (D5): todos = `User` `tipo: "interno"`, `ativo: true`; equipe = liderados ativos com `ativo: true`.
- Período (D6): `"tudo" | "30" | "90"`, filtra `ultimaVezEm >= hoje − N dias`. Com período ≠ tudo, sem lista "nunca abriu",
  só a contagem "N pessoas não assistiram no período".
- Rascunho nunca registra (D7b); arquivado também não registra (não toca para a equipe).
- Frases exatas:
  - `MOTIVO_EXCLUIR_COM_VISUALIZACAO = "Este vídeo já tem visualizações. Arquive em vez de excluir."`
  - `MOTIVO_LINK_COM_VISUALIZACAO = "Este vídeo já tem visualizações. Para trocar o vídeo, arquive este e cadastre outro."`
  - Aviso D8: `"Seu progresso neste vídeo fica registrado para acompanhar o engajamento da equipe."`
  - Líder: `"Mostrando só a sua equipe (N pessoas)."`
- `registrarVisualizacaoAction`: `interno: true`, sem `recurso`/`permissao`, `audit: false`.
- Migração: nunca `db:migrate`. `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`,
  conferir, gravar em `prisma/migrations/20261130120000_visualizacao_treinamento/migration.sql`, `npx prisma migrate deploy`,
  `npm run db:generate`.
- vitest pela ferramenta PowerShell; dentro de `$transaction` sem `Promise.all` e sem `include` de relação; schemas com
  `.refine` só em `schemas.ts`; sem `router.refresh()` depois de action que revalida.
- Toda página nova: `CabecalhoPagina` primeiro, `loading.tsx`, 390×844 sem rolagem lateral. A curva segue a skill `dataviz`
  (carregar antes de desenhar).
- Commits semânticos em pt-BR, `git add` de arquivos específicos.

## Review Focus

1. **Aba fechada no meio do vídeo**: o que tocou até 15 s antes fica; nada some do que já estava gravado. → `coletor.test.ts` (devolver) e smoke (OR).
2. **Mesmo vídeo em duas abas ao mesmo tempo**: soma, sem perder bloco. → smoke com chamadas concorrentes (Task 4).
3. **Líder que também lidera alguém inativo ou que saiu**: não vê essa pessoa em lista nem em média. → smoke de alcance (Task 5).
4. **Vídeo sem duração no catálogo** (cadastro antigo): o primeiro registro aprende a duração; o % não divide por zero. → `blocos.test.ts` e smoke (Task 4).
5. **Pessoa sem nenhum vídeo aberto** na aba "Por pessoa" e no `/rh/minha-equipe`: aparece com 0, não some, não quebra. → `engajamento.test.ts` (Task 3) e tela (Task 8).

---

### Task 1: Tabela `VisualizacaoTreinamento`

**Files:**
- Modify: `prisma/schema.prisma` (model depois de `VideoTreinamento`; lado inverso em `User` e `VideoTreinamento`)
- Create: `prisma/migrations/20261130120000_visualizacao_treinamento/migration.sql`

**Interfaces:**
- Produces: model `VisualizacaoTreinamento` exatamente como na seção "Modelo de dados" da spec (`@@map("visualizacao_treinamento")`,
  `@@unique([userId, videoId])`, `@@index([videoId])`, FK user `Cascade`, FK vídeo `Restrict`); `User.visualizacoesTreinamento`,
  `VideoTreinamento.visualizacoes`.

- [ ] **Step 1:** Escrever o model e os lados inversos.
- [ ] **Step 2:** Gerar o SQL. Expected: só `CREATE TABLE "visualizacao_treinamento"`, o unique, o índice e as duas FKs
  (`ON DELETE CASCADE` no usuário, `ON DELETE RESTRICT` no vídeo). Gravar no `migration.sql`.
- [ ] **Step 3:** `npx prisma migrate deploy` → "1 migration applied"; `npm run db:generate` → sem erro.
- [ ] **Step 4:** Commit — `feat(treinamentos): tabela de visualizações dos vídeos`

---

### Task 2: Regras puras — blocos e coletor

**Files:**
- Create: `src/modules/treinamentos/blocos.ts`, `blocos.test.ts`, `coletor.ts`, `coletor.test.ts`
- Modify: `src/modules/treinamentos/pureza.test.ts` (inclui `blocos.ts`, `coletor.ts`)

**Interfaces:**
- Produces (`blocos.ts`):
  - constantes `SEGUNDOS_POR_BLOCO`, `LIMITE_CONCLUIDO`, `MAX_BLOCOS_POR_ENVIO`;
  - `totalDeBlocos(duracaoSeg: number): number` = `max(1, ceil(d/5))`;
  - `blocoDoTempo(seg: number): number` = `floor(max(0, seg)/5)`;
  - `juntarBlocos(atual: Uint8Array, novos: readonly number[], total: number): Uint8Array` — novo array de `ceil(total/8)` bytes,
    bit `i` = byte `i>>3`, máscara `1 << (i & 7)`; índice fora de `[0, total)` ou não inteiro ignorado; `atual` menor é estendido;
  - `contarBlocos(mapa: Uint8Array, total: number): number`;
  - `percentualVisto(vistos: number, total: number): number` (inteiro, para baixo; `total ≤ 0` → 0);
  - `concluiu(vistos: number, total: number): boolean` = `total > 0 && vistos / total >= 0.9`;
  - `type Faixa = { inicioSeg: number; fimSeg: number; rotulo: string }`;
  - `faixasDoVideo(duracaoSeg: number, capitulos: Capitulo[]): Faixa[]` — com capítulos: uma por capítulo, rótulo = título,
    a última vai até o fim; sem: 10 partes iguais, rótulo `"m:ss–m:ss"` (usa `formatarTempo`);
  - `curvaDeAbandono(linhas: { blocos: Uint8Array; totalBlocos: number }[], faixas: Faixa[], duracaoSeg: number): { rotulo: string; percentual: number }[]`
    — base = linhas com algum bloco; para cada faixa, % (inteiro) das linhas com algum bloco dentro dela, convertendo a faixa
    para os blocos de cada linha pela proporção dela (`floor(inicio/duracao × totalBlocos)` até `ceil(fim/duracao × totalBlocos)`, exclusivo).
- Produces (`coletor.ts`): `criarColetor(): { marcar(seg: number): void; retirar(): number[]; devolver(blocos: number[]): void; temPendentes(): boolean }`
  — `marcar` ignora bloco já pendente ou já enviado; `retirar` devolve os pendentes em ordem crescente e os move para enviados;
  `devolver` tira de enviados e põe de volta em pendentes.

- [ ] **Step 1: Testes que falham**
  - `totalDeBlocos(2314) === 463`, `totalDeBlocos(0) === 1`; `blocoDoTempo(4.9) === 0`, `blocoDoTempo(5) === 1`, `blocoDoTempo(-3) === 0`.
  - `juntarBlocos(new Uint8Array(), [0, 9, 9, 20, -1, 1.5], 10)`: `contarBlocos(r, 10) === 2` (0 e 9; 20, −1 e 1.5 ignorados); `r.length === 2`.
  - OR: juntar `[1]` sobre o resultado acima → 3; juntar de novo `[1]` → 3.
  - `percentualVisto(462, 463) === 99`, `percentualVisto(0, 0) === 0`; `concluiu(417, 463) === true`, `concluiu(416, 463) === false`.
  - "pular até o fim não conclui": blocos `[0, 462]` de 463 → `concluiu` falso e `percentualVisto === 0`.
  - `faixasDoVideo(100, [])` → 10 faixas, a primeira `{ inicioSeg: 0, fimSeg: 10, rotulo: "0:00–0:10" }`.
  - `faixasDoVideo(100, [{0,"A"},{60,"B"}])` → `[{0,60,"A"},{60,100,"B"}]`.
  - `curvaDeAbandono`: duas linhas de 20 blocos (100 s), uma com blocos 0–19 e outra com 0–5; faixas do caso acima → `[{A,100},{B,50}]`; linha vazia não entra na base.
  - Coletor: `marcar(1); marcar(2); marcar(7)` → `retirar()` = `[0, 1]`; `marcar(3)` de novo → nada pendente; `devolver([1])` → `retirar()` = `[1]`.
- [ ] **Step 2:** `npx vitest run src/modules/treinamentos` → FAIL (módulos inexistentes).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmo comando → PASS.
- [ ] **Step 5:** Commit — `feat(treinamentos): regras de blocos assistidos e coletor do player`

---

### Task 3: Regras puras — alcance e resumo do engajamento

**Files:**
- Create: `src/modules/treinamentos/engajamento.ts`, `engajamento.test.ts`
- Modify: `pureza.test.ts` (inclui `engajamento.ts`)

**Interfaces:**
- Produces:
  - `type Alcance = { tipo: "todos" } | { tipo: "equipe"; userIds: string[] }`;
  - `alcanceDoEngajamento(i: { podeGerir: boolean; gereRh: boolean; lideradosAtivos: string[] }): Alcance | null`;
  - `type Periodo = "tudo" | "30" | "90"`; `periodoDe(texto: string | undefined): Periodo` (inválido → `"tudo"`);
    `desdeDoPeriodo(p: Periodo, agora: Date): Date | null`;
  - `type Pessoa = { userId: string; nome: string }`;
  - `type LinhaVisualizacao = Pessoa & { percentual: number; concluido: boolean; ultimaVezEm: Date }`;
  - `type PessoaNoVideo = Pessoa & { percentual: number | null; concluido: boolean; ultimaVezEm: Date | null }` (nulo = nunca abriu);
  - `type ResumoVideo = { abriram: number; concluiram: number; mediaVista: number | null; pessoas: PessoaNoVideo[]; naoAssistiram: number }`;
  - `resumoDoVideo(linhas: LinhaVisualizacao[], publico: Pessoa[], listarNuncaAbriu: boolean): ResumoVideo`
    — `linhas` já filtradas pelo alcance e pelo período, só com algum bloco; média inteira só de quem abriu (nulo sem ninguém);
    `naoAssistiram` = público sem linha; ordem: quem abriu por % desc e nome; depois nunca abriu por nome (só com `listarNuncaAbriu`).
  - `type LinhaPessoa = Pessoa & { abertos: number; concluidos: number; ultimaVezEm: Date | null }`;
  - `resumoPorPessoa(linhas: { userId: string; concluido: boolean; ultimaVezEm: Date }[], publico: Pessoa[]): LinhaPessoa[]`
    — uma linha por pessoa do público, inclusive com 0; ordem por nome.

- [ ] **Step 1: Testes que falham**
  - alcance: `{podeGerir:true}` → todos; `{gereRh:true, lideradosAtivos:["a"]}` → todos; só `lideradosAtivos:["a","b"]` → equipe `["a","b"]`; nada → `null`.
  - `periodoDe("30") === "30"`, `periodoDe("7") === "tudo"`; `desdeDoPeriodo("30", 2026-11-30T12:00Z)` = 2026-10-31T12:00Z; `"tudo"` → `null`.
  - `resumoDoVideo`: linhas Ana 100% concluído, Beto 40%; público Ana, Beto, Caio →
    `abriram 2, concluiram 1, mediaVista 70, naoAssistiram 1`, pessoas `[Ana, Beto, Caio(null)]`; com `listarNuncaAbriu=false` não lista Caio e `naoAssistiram` segue 1; sem linhas → `mediaVista null`.
  - `resumoPorPessoa`: público Ana, Beto; linhas só da Ana (2 vídeos, 1 concluído) → Ana `{abertos 2, concluidos 1}`, Beto `{0, 0, null}`.
- [ ] **Step 2:** `npx vitest run src/modules/treinamentos/engajamento.test.ts` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** → PASS (incluindo `pureza.test.ts`).
- [ ] **Step 5:** Commit — `feat(treinamentos): alcance e resumo do engajamento`

---

### Task 4: Registro da visualização e travas de exclusão e link

**Files:**
- Modify: `src/modules/treinamentos/service.ts`, `schemas.ts`, `actions.ts`, `acoes.ts`, `acoes.test.ts`
- Modify: `scripts/smoke-treinamentos.ts`

**Interfaces:**
- Consumes: Task 2 (`juntarBlocos`, `contarBlocos`, `concluiu`, `totalDeBlocos`, `MAX_BLOCOS_POR_ENVIO`).
- Produces:
  - `acoes.ts`: `MOTIVO_EXCLUIR_COM_VISUALIZACAO`, `MOTIVO_LINK_COM_VISUALIZACAO`; `VideoParaAcoes.temVisualizacao: boolean`
    — "Excluir de vez" de arquivado com visualização fica desabilitado com `MOTIVO_EXCLUIR_COM_VISUALIZACAO`.
  - `schemas.ts`: `registroSchema` = `{ videoId: string min 1, blocos: array de int ≥ 0 com no máximo MAX_BLOCOS_POR_ENVIO, duracaoSeg: int 1–86400 | null }` (mensagens em pt-BR).
  - `service.ts`: `registrarVisualizacao(user: SessionUser, i: { videoId: string; blocos: number[]; duracaoSeg: number | null }): Promise<{ registrado: boolean }>`
    — não publicado, arquivado, inexistente, sem duração conhecida ou `blocos` vazio → `{ registrado: false }` sem erro.
    Duração: `video.duracaoSeg` ou, se nula, a enviada, e então `updateMany({ where: { id, duracaoSeg: null }, data: { duracaoSeg } })`.
    Transação: `$executeRaw` `INSERT INTO visualizacao_treinamento (id, "userId", "videoId", blocos, "totalBlocos", "blocosVistos", "ultimaVezEm") VALUES (…, '\x'::bytea, total, 0, now()) ON CONFLICT ("userId","videoId") DO NOTHING`
    (id por `createId` de `@paralleldrive/cuid2` se já for dependência; senão `crypto.randomUUID()`), depois
    `$queryRaw` `SELECT id, blocos, "totalBlocos", "concluidoEm" … FOR UPDATE`, junta com o `totalBlocos` da linha, e `update`
    com `blocos`, `blocosVistos`, `ultimaVezEm: new Date()` e `concluidoEm` (só se nulo e `concluiu`).
  - `excluirVideo(id)`: arquivado com visualização → `ActionError(MOTIVO_EXCLUIR_COM_VISUALIZACAO)` (conferido antes do `deleteMany`; a FK `Restrict` é a rede).
  - `editarVideo`: `youtubeId` diferente do gravado e vídeo com visualização → `ActionError(MOTIVO_LINK_COM_VISUALIZACAO, { link: … })`.
  - `actions.ts`: `registrarVisualizacaoAction` (config dos Global Constraints, `modulo: "treinamentos"`, `acao: "registrar-visualizacao"`), devolve `{ registrado }`.

- [ ] **Step 1: Testes e smoke que falham**
  - `acoes.test.ts`: arquivado com `temVisualizacao: true` → `excluir-video.desabilitado === MOTIVO_EXCLUIR_COM_VISUALIZACAO`; sem → habilitado.
  - Smoke, novas asserções (vídeo publicado de teste com `duracaoSeg: 100` = 20 blocos, e outro com `duracaoSeg: null`):
    1. registrar `[0, 19]` → linha com `blocosVistos 2`, `concluidoEm null` ("pular até o fim não conclui");
    2. registrar `[1..17]` → `blocosVistos 19`, `concluidoEm` preenchido; registrar `[]` → `{ registrado: false }`, nada muda;
    3. duas chamadas ao mesmo tempo (`Promise.all` fora de transação, blocos `[0..9]` e `[10..19]` para outro usuário) → `blocosVistos 20`;
    4. rascunho → `{ registrado: false }` também para o admin; arquivado idem;
    5. vídeo sem duração + `duracaoSeg: 60` → `registrado: true`, `video.duracaoSeg === 60`, `totalBlocos 12`;
    6. `excluirVideo` de arquivado com visualização → `MOTIVO_EXCLUIR_COM_VISUALIZACAO`;
    7. `editarVideo` trocando o link → `MOTIVO_LINK_COM_VISUALIZACAO`; mudando só o título → passa;
    8. apagar o usuário de teste → as visualizações dele somem (Cascade);
    9. a limpeza do smoke apaga visualizações antes dos vídeos.
- [ ] **Step 2:** `npm run smoke:treinamentos` e o vitest de `acoes` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mesmos comandos → PASS; `npx vitest run src/lib/promise-all-em-transacao.test.ts` → PASS.
- [ ] **Step 5:** Commit — `feat(treinamentos): registra trechos assistidos e trava excluir e trocar link`

---

### Task 5: Leituras do engajamento com alcance

**Files:**
- Modify: `src/modules/treinamentos/queries.ts`, `scripts/smoke-treinamentos.ts`

**Interfaces:**
- Consumes: Tasks 2 e 3.
- Produces (`queries.ts`):
  - `alcanceDoUsuario(user: SessionUser): Promise<Alcance | null>`;
  - `publicoDoAlcance(alcance: Alcance): Promise<Pessoa[]>` (D5);
  - `type LinhaEngajamentoVideo = { videoId: string; titulo: string; setor: string; arquivado: boolean; abriram: number; concluiram: number; mediaVista: number | null }`;
  - `engajamentoPorVideo(alcance: Alcance, periodo: Periodo, setor?: string): Promise<LinhaEngajamentoVideo[]>` — vídeos publicados,
    mais qualquer vídeo (arquivado ou de volta ao rascunho) que tenha linha no alcance; ordem por `abriram` desc, depois título;
  - `engajamentoDoVideo(videoId: string, alcance: Alcance, periodo: Periodo): Promise<{ video: { id; titulo; arquivado; duracaoSeg: number | null; capitulos: Capitulo[] }; resumo: ResumoVideo; curva: { rotulo: string; percentual: number }[] } | null>`
    — `curva` vazia quando o vídeo não tem duração;
  - `engajamentoPorPessoa(alcance: Alcance, periodo: Periodo): Promise<LinhaPessoa[]>`;
  - `engajamentoDaPessoa(userId: string, alcance: Alcance): Promise<{ nome: string; videos: { videoId; titulo; setor; arquivado; percentual; concluido; ultimaVezEm: Date }[] } | null>`
    — `null` se a pessoa está fora do alcance;
  - `meuProgresso(userId: string): Promise<Record<string, { percentual: number; concluido: boolean }>>`;
  - `LinhaGestao.temVisualizacao: boolean` (em `videosParaGestao`).
  - Em toda leitura, o alcance `equipe` entra como `userId: { in: userIds }` no `where` do Prisma; `todos` não filtra usuário.

- [ ] **Step 1: Smoke que falha** (novas asserções; um líder de teste com `LiderancaPessoa` ativa sobre o usuário A e
  encerrada (`fim` preenchido) sobre o usuário B, os dois com visualização):
  1. `alcanceDoUsuario(lider)` → equipe `[A]`; `alcanceDoUsuario(semNada)` → `null`; usuário com override `treinamentos:gerir` → todos;
  2. `engajamentoDoVideo(…, equipe [A], "tudo")`: `resumo.abriram === 1`, pessoas só A; com todos: abriram ≥ 2;
  3. `engajamentoDaPessoa(B, equipe [A])` → `null`;
  4. período: `ultimaVezEm` de B posto 60 dias atrás por `update` direto → com "30", B fora de `abriram` e fora de `pessoas`; com "tudo", B volta;
  5. `meuProgresso(A)` tem o vídeo com o % certo; `videosParaGestao()` marca `temVisualizacao`.
- [ ] **Step 2:** `npm run smoke:treinamentos` → FAIL.
- [ ] **Step 3:** Implementar. Agregados em memória sobre `findMany` com `select` mínimo (o catálogo é pequeno); a curva lê `blocos` só no detalhe.
- [ ] **Step 4:** → `TUDO CERTO`; `npm run lint` e `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.json` sem erro novo.
- [ ] **Step 5:** Commit — `feat(treinamentos): leituras do engajamento por vídeo e por pessoa`

---

### Task 6: Player registra; página do vídeo e lista mostram o progresso

**Files:**
- Modify: `src/components/treinamentos/player-youtube.tsx`, `assistir-video-view.tsx`, `cartao-video.tsx`, `treinamentos-view.tsx`
- Modify: `src/app/(dashboard)/guias/treinamentos/page.tsx`, `[id]/page.tsx`, `src/app/(dashboard)/guias/[setor]/page.tsx` (faixa recebe o progresso, se a faixa usar `CartaoVideo`)
- Modify: `src/components/treinamentos/faixa-treinamentos-setor.tsx`

**Interfaces:**
- Consumes: `criarColetor` (Task 2), `registrarVisualizacaoAction` (Task 4), `meuProgresso` (Task 5).
- Produces:
  - `PlayerYoutube` prop nova `aoRegistrar?(blocos: number[], duracaoSeg: number): Promise<boolean>`;
  - `CartaoVideo` prop nova `progresso?: { percentual: number; concluido: boolean }`.

- [ ] **Step 1: Player** — com `aoRegistrar`:
  - a cada leitura de 1 s em `PLAYING` chama `coletor.marcar(t)`;
  - envia `coletor.retirar()` a cada 15 s, no estado 2 (pausa) e 0 (fim), em `visibilitychange` → `hidden` e no cleanup;
  - `aoRegistrar` falso ou com erro → `coletor.devolver(blocos)`;
  - nunca mostra erro na tela;
  - sem `aoRegistrar` (prévia do cadastro), nada é coletado.
- [ ] **Step 2: Página do vídeo**:
  - tira o link "Abrir no YouTube" (D9);
  - mostra o aviso D8 em `text-xs text-muted-foreground` abaixo do player;
  - mostra "Você assistiu X%" ou o selo "Assistido", vindo de `meuProgresso` na página;
  - `aoRegistrar` só para vídeo publicado (rascunho não registra), chamando a action e devolvendo `r.ok && r.data.registrado`.
- [ ] **Step 3: Lista e faixa**:
  - a página busca `meuProgresso(user.id)` e passa `progresso` a cada `CartaoVideo`;
  - concluído: selo "Assistido" (`StatusBadge tone="success"`) sobre a miniatura;
  - aberto e não concluído: barra fina na base da miniatura, com `aria-label="Assistido X%"`.
- [ ] **Step 4:** `npx eslint src/components/treinamentos "src/app/(dashboard)/guias"` → sem erro.
- [ ] **Step 5:** Commit — `feat(treinamentos): player registra o que foi assistido e a pessoa vê o próprio progresso`

---

### Task 7: Telas de engajamento e trava do link no formulário

**Files:**
- Create: `src/app/(dashboard)/guias/treinamentos/engajamento/page.tsx`, `loading.tsx`, `video/[id]/page.tsx`, `pessoa/[userId]/page.tsx`
- Create: `src/components/treinamentos/engajamento-view.tsx`, `engajamento-video-view.tsx`, `treinamentos-da-pessoa.tsx`, `curva-abandono.tsx`
- Modify: `src/components/treinamentos/treinamentos-view.tsx` (botão "Engajamento"), `src/app/(dashboard)/guias/treinamentos/page.tsx` (passa `temAlcance`)
- Modify: `src/components/treinamentos/video-dialog.tsx` (link travado), `gestao-treinamentos-view.tsx` (passa `temVisualizacao` ao `itensDoVideo`)

**Interfaces:**
- Consumes: Task 5 (todas as leituras), Task 3 (`periodoDe`, `ResumoVideo`, `LinhaPessoa`), Task 4 (`MOTIVO_LINK_COM_VISUALIZACAO`).
- Produces: `TreinamentosDaPessoa({ videos })` (componente de servidor, sem `"use client"`), usado na Task 8.

- [ ] **Step 1: Página "Engajamento"**:
  - **Acesso:** `requireInterno()` + `alcanceDoUsuario`; nulo → `redirect("/sem-permissao")`.
  - **Parâmetros:** `?aba=pessoas|videos` (padrão `videos`), `?periodo=` (`periodoDe`), `?setor=`.
  - **Cabeçalho:** `CabecalhoPagina` "Engajamento", descrição "Quem assistiu aos treinamentos e quanto." e trilha
    Treinamentos › Engajamento.
  - **Abaixo do cabeçalho:** a frase do líder, só com alcance `equipe` e N = tamanho do público; as abas; o período em 3 botões;
    o setor num `Select`.
  - **Aba vídeos:** tabela (Vídeo, Abriram, Concluíram, Média vista; "Arquivado" como `StatusBadge neutral`), e cada linha
    leva a `video/[id]`.
  - **Aba pessoas:** tabela (Pessoa, Abriram, Concluíram, Última vez), e cada linha leva a `pessoa/[userId]`.
  - **Vazio:** "Ninguém assistiu ainda." quando todas as linhas estão zeradas.
- [ ] **Step 2: Detalhe do vídeo** (`video/[id]`):
  - mesmo acesso; `engajamentoDoVideo` nulo → `notFound()`;
  - números do topo;
  - `CurvaAbandono` (barras horizontais, uma por faixa, % de quem abriu; carregar a skill `dataviz` antes);
  - lista de pessoas: quem nunca abriu fica em `text-muted-foreground`; com período, só a frase "N pessoas não assistiram no período.".
- [ ] **Step 3: Detalhe da pessoa** (`pessoa/[userId]`): `engajamentoDaPessoa` nulo → `notFound()`; `TreinamentosDaPessoa`
  lista vídeo, %, "Assistido" e última vez; vazio "Ainda não assistiu a nenhum treinamento.".
- [ ] **Step 4: Formulário** — em edição com `video.temVisualizacao`: campo do link `disabled` com a frase
  `MOTIVO_LINK_COM_VISUALIZACAO` abaixo; sem a prévia do player refeita.
- [ ] **Step 5:** `npm run lint` e `npm run build` (sem `next dev` nesta pasta) → sem erro.
- [ ] **Step 6:** Commit — `feat(treinamentos): relatório de engajamento por vídeo e por pessoa`

---

### Task 8: Minha equipe, manual e auditoria final

**Files:**
- Modify: `src/app/(dashboard)/rh/minha-equipe/[userId]/page.tsx` (seção "Treinamentos")
- Modify: `docs/manual/sistema/treinamentos.md`, `docs/manual/novidades.md`, `CLAUDE.md` (parágrafo Treinamentos: E2 feita, regras-chave)

- [ ] **Step 1:** Na página do liderado, depois do desenvolvimento: título "Treinamentos" e
  `TreinamentosDaPessoa({ videos: (await engajamentoDaPessoa(userId, { tipo: "equipe", userIds: [userId] }))?.videos ?? [] })`
  (a página já garante a liderança ativa).
- [ ] **Step 2:** Manual: seção "Engajamento" (quem vê o quê, o que é "assistido", 5 s e 90%, período, por que não dá para
  excluir nem trocar o link de vídeo já assistido) e o aviso de que a pessoa vê o próprio progresso. Novidades: um bloco curto.
  CLAUDE.md: trocar "Trilhas/assistido (E2) … só desenhados" pelo resumo da E2 (tabela, coletor, alcance no `where`,
  action sem auditoria, travas D7/D7a/D7b).
- [ ] **Step 3: Verificação completa**:
  - `npm run lint`;
  - (PowerShell) `npx vitest run --maxWorkers=6`;
  - `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.server.json --noEmit`;
  - `npm run build`;
  - `npm run smoke:treinamentos`.

  Tudo verde.
- [ ] **Step 4: Em tela** (protocolo §13; prints em `prints-auditoria/2026-11-30_<hhmm>_treinamentos-engajamento/` + `LEIAME.md`):
  1. Usuário A toca 30 s do vídeo real e fecha a aba. A barra aparece na lista e o detalhe do vídeo mostra ~X%.
  2. Pular até o fim não dá "Assistido".
  3. Como RH (override temporário de `rh:gerir`): vê todos.
  4. Como líder (liderança temporária): só a equipe, com a frase. A pessoa de fora dá 404 no detalhe.
  5. Como colega: `/guias/treinamentos/engajamento` → sem permissão; não vê o botão.
  6. `/rh/minha-equipe/[userId]` com a seção.
  7. Excluir arquivado com visualização desabilitado com a frase; link travado no formulário.
  8. 390×844 em todas as telas novas.

  Apagar os overrides e a liderança temporários no fim.
- [ ] **Step 5:** Relatório da auditoria final em pt-BR (nível 3, revisores do §13 em paralelo).
- [ ] **Step 6:** Commit — `docs(treinamentos): manual, novidades e CLAUDE.md da etapa de engajamento`
