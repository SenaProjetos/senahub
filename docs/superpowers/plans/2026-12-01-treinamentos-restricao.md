# Treinamentos — vídeo restrito por permissão — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada vídeo de treinamento pode ter uma lista de permissões; com a lista preenchida, só quem tem qualquer uma
delas vê o vídeo, em todas as telas e no relatório.

**Architecture:** Coluna `VideoTreinamento.permissoes text[]`. Regra pura em `modules/treinamentos/restricao.ts`
(`podeVerVideo`, `ondeLeitorVe`) sobre um `Leitor` = `"tudo"` (quem gere) ou o conjunto de permissões efetivas da
pessoa, calculado uma vez por requisição por `chavesDoLeitor`. Toda consulta de vídeo recebe o leitor e filtra no
`where`. O público do relatório usa `usuariosComAlguma` (lote) em `lib/permissao-efetiva.ts`.

**Tech Stack:** Next 15 (RSC + Server Actions), Prisma 7 + PostgreSQL, Zod, Vitest, smoke em `tsx`.

**Spec:** [docs/superpowers/specs/2026-12-01-treinamentos-restricao-design.md](../specs/2026-12-01-treinamentos-restricao-design.md)

## Global Constraints

- Ramo `feat/treinamentos-restricao`, a partir de `dev`. Commits semânticos em pt-BR; `git add` de arquivos nomeados, nunca `-A`.
- Texto de tela em pt-BR; identificadores em inglês ou no vocabulário do módulo (já em pt).
- Lista vazia = todo interno vê. Nenhum vídeo existente muda.
- "Basta uma": o vídeo aparece se a pessoa tem **qualquer** chave da lista.
- Permissão = a efetiva (superusuário → ajuste por pessoa vigente, inclusive negando → perfil), mesma ordem de `permissaoEfetiva`.
- Quem gere (`treinamentos:gerir`) vê tudo, em todas as telas, com selo "Restrito". Quem não gere nunca vê selo nem chave.
- Vídeo restrito pelo endereço direto = mesma resposta do arquivado (`notFound()`); registro de visualização = `{ registrado: false }`.
- Máximo 10 permissões por vídeo; gravadas sem repetição e em ordem alfabética.
- Frases exatas: `"No máximo 10 permissões por vídeo."`; `` `A permissão ${chave} não existe mais. Tire-a da lista.` ``;
  aviso do formulário `"Restringir esconde o vídeo no SenaHub. Quem tiver o link do YouTube ainda consegue assistir."`;
  aviso da gestão `` `Permissão que não existe mais: ${chave}` ``.
- Relatório: público do vídeo = quem pode vê-lo hoje dentro do alcance; visualizações gravadas continuam contando; quem lê
  só vê vídeos que ele mesmo pode ver (quem gere vê todos).
- Vitest pelo PowerShell (`npx vitest run …`) — no Git Bash o vitest quebra pelo drive minúsculo.
- Migração: `npx prisma migrate diff` + `npx prisma migrate deploy`; nunca aceitar o reset que o `migrate dev` pede
  neste banco (drift de checksum em migrações antigas). Ler o `migration.sql` antes do commit.
- Antes de declarar pronto: `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: toca acesso a dados).

## Review Focus

1. **Título do vídeo restrito na aba do navegador** — `generateMetadata` de `/guias/treinamentos/[id]` hoje chama
   `videoParaAssistir(id, false)` sem leitor; quem não pode ver deve ler "Treinamento". Teste: Task 4, smoke.
2. **Ajuste por pessoa negando** a permissão que o perfil dá esconde o vídeo; ajuste **vencido** não libera.
   Teste: Task 3 (equivalência) e Task 4 (smoke).
3. **Busca que casa só no capítulo de um vídeo restrito** não devolve o vídeo (o filtro roda no `where`, antes da busca
   em memória). Teste: Task 4, smoke.
4. **Filtro de disciplina e contagem do índice** não denunciam o vídeo restrito (disciplina que só tem vídeo restrito não
   aparece no `Select`; contagem do setor não sobe). Teste: Task 4, smoke.
5. **Vídeo com chave que saiu do catálogo**: editar o título sem tirar a chave é recusado com a frase exata; tirando a
   chave, salva. Publicar/arquivar não olham a lista. Teste: Task 2, smoke.

---

### Task 1: Regra pura `restricao.ts`

**Files:**
- Create: `src/modules/treinamentos/restricao.ts`
- Create: `src/modules/treinamentos/restricao.test.ts`
- Modify: `src/modules/treinamentos/pureza.test.ts` (incluir `"restricao.ts"` em `PUROS`)

**Interfaces:**
- Produces (todos exportados de `restricao.ts`):
  - `type Leitor = "tudo" | ReadonlySet<string>`
  - `MAX_PERMISSOES = 10`
  - `MOTIVO_MAX_PERMISSOES = "No máximo 10 permissões por vídeo."`
  - `motivoPermissaoInexistente(chave: string): string` → `` `A permissão ${chave} não existe mais. Tire-a da lista.` ``
  - `avisoPermissaoInexistente(chave: string): string` → `` `Permissão que não existe mais: ${chave}` ``
  - `AVISO_LINK_DO_YOUTUBE = "Restringir esconde o vídeo no SenaHub. Quem tiver o link do YouTube ainda consegue assistir."`
  - `podeVerVideo(permissoes: readonly string[], leitor: Leitor): boolean`
  - `ondeLeitorVe(leitor: Leitor): Record<string, never> | { OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: string[] } }] }`
  - `normalizarPermissoes(lista: readonly string[]): string[]`
  - `chavesForaDoCatalogo(lista: readonly string[]): string[]`
  - `rotuloDaPermissao(chave: string): string` → `` `${recurso.label} · ${acao.label}` `` ou a própria chave
  - `opcoesDePermissao(): { id: string; rotulo: string; detalhe: string }[]` — `id` = chave, `detalhe` = chave, na ordem de `PERMISSOES_CATALOGO`
  - `restritoParaTela(permissoes: readonly string[], leitor: Leitor): string[]` → `permissoes` só se `leitor === "tudo"`, senão `[]`

- [ ] **Step 1: Escrever os testes que falham** (`restricao.test.ts`)

```ts
describe("podeVerVideo", () => {
  it("lista vazia = todos", () => expect(podeVerVideo([], new Set())).toBe(true));
  it("basta uma", () => expect(podeVerVideo(["rh:gerir", "planejamento:gerir"], new Set(["planejamento:gerir"]))).toBe(true));
  it("nenhuma em comum = não vê", () => expect(podeVerVideo(["rh:gerir"], new Set(["financeiro:ver"]))).toBe(false));
  it("quem gere vê tudo", () => expect(podeVerVideo(["rh:gerir"], "tudo")).toBe(true));
});
describe("ondeLeitorVe", () => {
  it("tudo = sem filtro", () => expect(ondeLeitorVe("tudo")).toEqual({}));
  it("conjunto = vazio OU alguma", () =>
    expect(ondeLeitorVe(new Set(["rh:gerir"]))).toEqual({ OR: [{ permissoes: { isEmpty: true } }, { permissoes: { hasSome: ["rh:gerir"] } }] }));
});
it("normalizarPermissoes tira espaço, repetição e ordena", () =>
  expect(normalizarPermissoes([" rh:gerir", "cronograma:gerir", "rh:gerir"])).toEqual(["cronograma:gerir", "rh:gerir"]));
it("chavesForaDoCatalogo", () => expect(chavesForaDoCatalogo(["rh:gerir", "xpto:ver"])).toEqual(["xpto:ver"]));
it("rotuloDaPermissao", () => {
  expect(rotuloDaPermissao("planejamento:gerir")).toBe("Planejamento · Editar EAP, linha de base e aplicar plano");
  expect(rotuloDaPermissao("xpto:ver")).toBe("xpto:ver");
});
it("opcoesDePermissao cobre o catálogo inteiro", () =>
  expect(opcoesDePermissao().length).toBe(PERMISSOES_CATALOGO.flatMap((r) => r.acoes).length));
it("restritoParaTela só mostra a quem gere", () => {
  expect(restritoParaTela(["rh:gerir"], "tudo")).toEqual(["rh:gerir"]);
  expect(restritoParaTela(["rh:gerir"], new Set(["rh:gerir"]))).toEqual([]);
});
it("frases", () => expect(motivoPermissaoInexistente("x:y")).toBe("A permissão x:y não existe mais. Tire-a da lista."));
```

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/treinamentos/restricao.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar `restricao.ts`** — importa só `PERMISSOES_CATALOGO` de `@/lib/permissions-catalog` (sem
  Prisma). `ondeLeitorVe` devolve `hasSome: [...leitor].sort()` para o teste ser determinístico.
- [ ] **Step 4: Rodar** `npx vitest run src/modules/treinamentos` → PASS (inclui a guarda de pureza).
- [ ] **Step 5: Commit** — `feat(treinamentos): regra pura de vídeo restrito por permissão`

---

### Task 2: Coluna `permissoes` e gravação

**Files:**
- Modify: `prisma/schema.prisma` (model `VideoTreinamento`, campo da spec "Modelo de dados")
- Create: `prisma/migrations/20261201120000_video_treinamento_permissoes/migration.sql`
- Modify: `src/modules/treinamentos/schemas.ts` (`camposDoVideo.permissoes`)
- Modify: `src/modules/treinamentos/schemas.test.ts`
- Modify: `src/modules/treinamentos/service.ts` (`criarVideo`, `editarVideo`)
- Modify: `scripts/smoke-treinamentos.ts` (helper `dados()` ganha `permissoes: []`; casos abaixo)

**Interfaces:**
- Consumes: Task 1 — `MAX_PERMISSOES`, `MOTIVO_MAX_PERMISSOES`, `normalizarPermissoes`, `chavesForaDoCatalogo`, `motivoPermissaoInexistente`.
- Produces: `NovoVideo.permissoes: string[]` e `EdicaoVideo.permissoes: string[]` (obrigatório no schema; a tela sempre manda).

- [ ] **Step 1: Teste do schema que falha** — em `schemas.test.ts`: `novoVideoSchema` com 11 chaves recusa com
  `"No máximo 10 permissões por vídeo."`; com `[]` passa; sem o campo recusa.
- [ ] **Step 2: Rodar** `npx vitest run src/modules/treinamentos/schemas.test.ts` → FAIL.
- [ ] **Step 3: Schema Zod** — `permissoes: z.array(texto("Permissão inválida."), { message: "Permissões inválidas." }).max(MAX_PERMISSOES, MOTIVO_MAX_PERMISSOES)`.
- [ ] **Step 4: Rodar** → PASS.
- [ ] **Step 5: Coluna** — `permissoes String[] @default([])` com o comentário da spec. Gerar o SQL com
  `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` (conferir a flag na
  versão instalada), gravar em `migration.sql` e conferir que ele contém **só**
  `ALTER TABLE "video_treinamento" ADD COLUMN "permissoes" TEXT[] DEFAULT ARRAY[]::TEXT[];` (+ `NOT NULL` se o diff
  gerar). Aplicar com `npx prisma migrate deploy` e `npm run db:generate`.
- [ ] **Step 6: Serviço** — em `criarVideo` e `editarVideo`, antes de gravar: `const fora = chavesForaDoCatalogo(i.permissoes)`;
  se houver, `throw new ActionError(motivoPermissaoInexistente(fora[0]))`; grava `permissoes: normalizarPermissoes(i.permissoes)`.
  Nenhuma outra ação (publicar, arquivar, mover) olha a lista.
- [ ] **Step 7: Smoke — escrita** (seção nova "Restrição — gravação"):
  - criar com `["rh:gerir", "cronograma:gerir", "rh:gerir"]` → banco tem `["cronograma:gerir", "rh:gerir"]`;
  - criar com `["xpto:ver"]` → erro `motivoPermissaoInexistente("xpto:ver")`;
  - Review Focus 5: gravar `["xpto:ver"]` direto no banco (`prisma.videoTreinamento.update`), `editarVideo` só com título
    novo e a lista lida → mesma recusa; `editarVideo` com `permissoes: []` → passa; `publicarVideo` com a chave velha no
    banco → passa.
- [ ] **Step 7b: Rodar** `npm run smoke:treinamentos` → `TUDO CERTO`.
- [ ] **Step 8: Commit** — `feat(treinamentos): coluna de permissões do vídeo e validação ao gravar`

---

### Task 3: `usuariosComAlguma` em lote

**Files:**
- Modify: `src/lib/permissao-efetiva.ts`
- Modify: `src/lib/permissao-efetiva.test.ts` (o mock ganha `user.findMany`)

**Interfaces:**
- Produces: `usuariosComAlguma(userIds: readonly string[], chaves: readonly string[]): Promise<Set<string>>`
  — devolve os ids que têm **qualquer** chave. `chaves` vazia → `new Set(userIds)` sem consultar o banco.

- [ ] **Step 1: Testes que falham** (`describe("usuariosComAlguma")`, mesmo estilo de mocks do arquivo):
  - inativo fora, mesmo superusuário;
  - superusuário interno dentro sem ler perfil;
  - externo fora quando a chave é só de interno (`financeiro:ver`), dentro quando não é;
  - perfil concede → dentro; ajuste `permitido: false` vigente sobre o perfil → fora;
  - ajuste `permitido: true` com `expiraEm` no passado → não libera;
  - basta uma: perfil só com a segunda chave → dentro;
  - **equivalência**: para 6 sujeitos montados com os casos acima, `usuariosComAlguma(ids, [c])` contém `id` ⇔
    `permissaoEfetiva(sujeito, ...c.split(":"))` (mesmos mocks).
- [ ] **Step 2: Rodar** `npx vitest run src/lib/permissao-efetiva.test.ts` → FAIL.
- [ ] **Step 3: Implementar** — três leituras: `prisma.user.findMany({ where: { id: { in } }, select: { id, ativo, superUsuario, perfilId, tipo } })`;
  `loadPerfil` por `perfilId` distinto (LRU já existe); um `prisma.permissaoUsuario.findMany` com
  `userId in` e `OR` de `{ recurso, acao }` das chaves. Por pessoa, por chave, na ordem: inativo → `chaveSoParaInterno`
  com tipo ≠ interno → superusuário → ajuste vigente → perfil → `false`.
- [ ] **Step 4: Rodar** → PASS.
- [ ] **Step 5: Commit** — `feat(permissoes): checar várias pessoas contra uma lista de permissões de uma vez`

---

### Task 4: Leitor no catálogo, na página do vídeo e no registro

**Files:**
- Create: `src/modules/treinamentos/leitor.ts` (`import "server-only"`)
- Modify: `src/modules/treinamentos/queries.ts` (consultas do catálogo, tipos `CartaoVideo`/`LinhaGestao`)
- Modify: `src/modules/treinamentos/service.ts` (`registrarVisualizacao`)
- Modify: `src/app/(dashboard)/guias/page.tsx`, `src/app/(dashboard)/guias/treinamentos/page.tsx`,
  `src/app/(dashboard)/guias/treinamentos/[id]/page.tsx` (página e `generateMetadata`),
  `src/app/(dashboard)/guias/[setor]/page.tsx` + `src/components/treinamentos/faixa-treinamentos-setor.tsx` (recebe `leitor` em vez de buscar sem ele)
- Modify: `scripts/smoke-treinamentos.ts` (chamadas existentes: `videoParaAssistir(id, false)` → `new Set()`, `true` → `"tudo"`; demais consultas ganham o leitor)

**Interfaces:**
- Consumes: Task 1 — `Leitor`, `ondeLeitorVe`, `podeVerVideo`, `restritoParaTela`; Task 2 — coluna.
- Produces:
  - `chavesDoLeitor(user: SessionUser): Promise<Leitor>` — `"tudo"` se `user.tipo === "interno" && can(user, "treinamentos", "gerir")`;
    senão `new Set(await permissoesEfetivas({ id, ativo, superUsuario, perfilId, tipo }))`, com os eixos lidos do banco
    como em `app/(dashboard)/layout.tsx`.
  - `videosPublicados(f, leitor: Leitor)`, `videoParaAssistir(id, leitor: Leitor)` (rascunho só para `"tudo"`),
    `maisDoSetor(setor, excetoId, leitor: Leitor, limite = 6)`, `contagemPorSetor(leitor: Leitor)`, `disciplinasComVideo(leitor: Leitor)`.
  - `CartaoVideo.restrito: string[]` (via `restritoParaTela`); `VideoDetalhe` herda.
  - `LinhaGestao.permissoes: string[]` e `LinhaGestao.foraDoCatalogo: string[]`.
  - `SELECT` do módulo inclui `permissoes: true`.

- [ ] **Step 1: Smoke que falha** (seção "Restrição — leitura"), com vídeo publicado `R` em `["rh:gerir"]`, título e
  capítulo com termo único, disciplina própria do smoke, e usuários: `semPermissao` (já existe), `rhPerfil` (perfil
  smoke com `rh:gerir`), `rhAjuste` (só `PermissaoUsuario` `rh:gerir` permitido), `rhNegado` (perfil com `rh:gerir` +
  ajuste negando), `rhVencido` (ajuste permitido com `expiraEm` ontem), `gestor`:
  - `semPermissao`: `R` fora de `videosPublicados({})`, de `videosPublicados({ q: <termo do capítulo> })`, de
    `videosPublicados({ setor })`, de `maisDoSetor`; `videoParaAssistir(R) === null`; `contagemPorSetor()[SETOR]` não
    conta `R`; disciplina do smoke fora de `disciplinasComVideo` (Review Focus 3, 4);
  - `rhPerfil` e `rhAjuste` veem `R`; `rhNegado` e `rhVencido` não (Review Focus 2);
  - vídeo com `["rh:gerir", "cronograma:gerir"]`: pessoa só com `cronograma:gerir` vê;
  - `gestor`: vê `R` com `restrito = ["rh:gerir"]`; `rhPerfil` vê `R` com `restrito = []`;
  - vídeo com `[]` continua visível para `semPermissao`;
  - `registrarVisualizacao(semPermissao, R)` → `{ registrado: false }` e nenhuma linha em `visualizacaoTreinamento`;
    `rhPerfil` → `registrado: true`.
- [ ] **Step 2: Rodar** `npm run smoke:treinamentos` → falha de tipo/assinatura.
- [ ] **Step 3: Implementar** `leitor.ts`, as consultas (espalhar `...ondeLeitorVe(leitor)` no `where`, inclusive no
  `some` de `disciplinasComVideo`) e o registro (lê `permissoes`; não vazio → `podeVerVideo(v.permissoes, await chavesDoLeitor(user))`).
- [ ] **Step 4: Páginas** — cada página chama `chavesDoLeitor(user)` uma vez e passa adiante. `generateMetadata` da
  página do vídeo: `requireInterno()` + `videoParaAssistir(id, await chavesDoLeitor(user))`, título `"Treinamento"`
  quando nulo (Review Focus 1). A faixa recebe `leitor` como prop.
- [ ] **Step 5: Rodar** `npm run smoke:treinamentos` → `TUDO CERTO`; `npx vitest run src/modules/treinamentos` → PASS;
  `npx tsc --noEmit -p tsconfig.json` sem erro novo.
- [ ] **Step 6: Commit** — `feat(treinamentos): esconder vídeo restrito de quem não tem a permissão`

---

### Task 5: Relatório de engajamento

**Files:**
- Modify: `src/modules/treinamentos/queries.ts` (`engajamentoPorVideo`, `engajamentoDoVideo`, `engajamentoDaPessoa`)
- Modify: `src/app/(dashboard)/guias/treinamentos/engajamento/page.tsx`, `…/engajamento/video/[id]/page.tsx`,
  `…/engajamento/pessoa/[userId]/page.tsx`, `src/app/(dashboard)/rh/minha-equipe/[userId]/page.tsx`
- Modify: `scripts/smoke-treinamentos.ts`

**Interfaces:**
- Consumes: Task 3 — `usuariosComAlguma`; Task 4 — `chavesDoLeitor`, `Leitor`.
- Produces:
  - `engajamentoPorVideo(alcance, periodo, leitor: Leitor, setor?)` — `LinhaEngajamentoVideo.restrito: string[]`
  - `engajamentoDoVideo(videoId, alcance, periodo, leitor: Leitor)` — `null` se `!podeVerVideo`; `video.permissoes: string[]`
    (para a linha "Público: …"; a página só chega aqui com alcance, e quem não pode ver recebeu `null`)
  - `engajamentoDaPessoa(userId, alcance, leitor: Leitor)` — vídeos fora de `ondeLeitorVe(leitor)` saem da lista
  - `engajamentoPorPessoa` sem mudança.

- [ ] **Step 1: Smoke que falha** (seção "Restrição — relatório"), com `R` em `["rh:gerir"]` e visualizações de
  `rhPerfil` e de `ex` (pessoa que viu e depois perdeu `rh:gerir`):
  - `engajamentoDoVideo(R, todos, "tudo", "tudo")`: `semPermissao` não está em `resumo.pessoas` como "nunca abriu";
    `ex` conta em `abriram`;
  - com período `"30"`: `naoAssistiram` não conta `semPermissao`;
  - líder sem `rh:gerir`: `engajamentoDaPessoa(rhPerfil, equipe, leitorDoLider)` não traz `R`;
    `engajamentoPorVideo(…, leitorDoLider)` não traz `R`; `engajamentoDoVideo(R, …, leitorDoLider) === null`;
  - RH com `rh:gerir` (sem `treinamentos:gerir`) vê `R` no relatório.
- [ ] **Step 2: Rodar** → falha.
- [ ] **Step 3: Implementar** — `engajamentoPorVideo`: `...ondeLeitorVe(leitor)` no `where` dos vídeos e descartar
  linhas de visualização de vídeo fora dele. `engajamentoDoVideo`: lê `permissoes`; com lista, filtra o público por
  `usuariosComAlguma(publico.map((p) => p.userId), v.permissoes)` antes de `resumoDoVideo`. `engajamentoDaPessoa`:
  `video: ondeLeitorVe(leitor)` no `where` das visualizações.
- [ ] **Step 4: Páginas** passam `await chavesDoLeitor(user)`.
- [ ] **Step 5: Rodar** `npm run smoke:treinamentos` → `TUDO CERTO`.
- [ ] **Step 6: Commit** — `feat(treinamentos): relatório só conta quem pode ver o vídeo restrito`

---

### Task 6: Telas — formulário, gestão e selos

**Files:**
- Modify: `src/components/treinamentos/video-dialog.tsx` (seção "Quem pode ver")
- Modify: `src/components/treinamentos/gestao-treinamentos-view.tsx` (coluna "Quem vê", aviso de D9)
- Modify: `src/components/treinamentos/cartao-video.tsx`, `assistir-video-view.tsx` (selo para quem gere)
- Modify: tela da lista e do detalhe do engajamento (selo + linha "Público: …")

**Interfaces:**
- Consumes: Task 1 — `opcoesDePermissao`, `rotuloDaPermissao`, `avisoPermissaoInexistente`, `AVISO_LINK_DO_YOUTUBE`, `MAX_PERMISSOES`;
  Task 4 — `CartaoVideo.restrito`, `LinhaGestao.permissoes/foraDoCatalogo`; Task 5 — `restrito`, `video.permissoes`.

- [ ] **Step 1: Formulário** — depois de setor/disciplina, `CollapsibleSection` "Quem pode ver" com
  `resumo` = `"Todos os colaboradores"` (lista vazia) ou `` `Restrito: ${n} ${n === 1 ? "permissão" : "permissões"}` ``;
  `SeletorMultiplo` (`components/ui/seletor-multiplo.tsx`) com `opcoesDePermissao()`; chave fora do catálogo como chip
  vermelho "não existe mais", removível; `AVISO_LINK_DO_YOUTUBE` fixo abaixo; o estado vai em `permissoes` no envio.
  Erro do campo pelo `useFieldErrors` já usado no dialog.
- [ ] **Step 2: Gestão** — coluna "Quem vê": `"Todos"` ou `` `Restrito (${n})` `` com a lista por `rotuloDaPermissao`
  no `Tooltip`; linha com `foraDoCatalogo` mostra `avisoPermissaoInexistente(chave)` em texto de alerta.
- [ ] **Step 3: Selos** — `restrito.length > 0` → selo "Restrito" com as permissões no `Tooltip` (cartão, cabeçalho do
  vídeo, linha e detalhe do engajamento). Detalhe do engajamento: linha "Público: quem tem uma destas permissões — …".
  Cor do selo por token de status do design system, com texto (não só cor).
- [ ] **Step 4: Verificar em tela** (dev server desta worktree, protocolo §13) em 390×844 e 1366×768 com menu aberto:
  formulário recolhido/aberto, gestão com vídeo restrito e com chave velha, lista como quem gere (selo) e como usuário
  de demonstração sem a permissão (vídeo ausente). `scrollWidth` = 390 no celular. Prints + `LEIAME.md` em
  `prints-auditoria/2026-12-01_treinamentos-restricao/`.
- [ ] **Step 5: `npm run lint`** sem erro novo.
- [ ] **Step 6: Commit** — `feat(treinamentos): escolher quem pode ver o vídeo e selo de restrito`

---

### Task 7: Documentação e auditoria final

**Files:**
- Modify: `docs/manual/sistema/treinamentos.md` (seção "Restringir um vídeo", com o aviso do YouTube)
- Modify: `docs/manual/novidades.md`
- Modify: `CLAUDE.md` (parágrafo **Treinamentos**: uma linha — `VideoTreinamento.permissoes`, basta uma, toda leitura
  passa por `chavesDoLeitor` + `ondeLeitorVe`, público do relatório por `usuariosComAlguma`)

- [ ] **Step 1: Escrever os três textos.**
- [ ] **Step 2: Auditoria** — ler `docs/PROTOCOLO_AUDITORIA_FINAL.md` e rodar o nível 3: `npm run lint`, `npm test`,
  `npm run build` (sem `next dev` ativo nesta pasta), `npm run smoke:treinamentos`, revisores `action-guardian` e
  `prisma-migration-reviewer`; corrigir o que estiver no escopo e entregar o relatório em pt-BR.
- [ ] **Step 3: Commit** — `docs(treinamentos): restringir vídeo por permissão no manual e nas novidades`
