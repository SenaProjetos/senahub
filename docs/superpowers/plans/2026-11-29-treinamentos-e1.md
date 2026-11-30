# Treinamentos E1 (catálogo, player e gestão) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Área "Treinamentos" dentro dos Guias de uso: catálogo de vídeos não listados do YouTube por setor e disciplina,
player embutido com capítulos e tela de gestão só para o admin.

**Architecture:** Uma tabela `VideoTreinamento` (só catálogo, o arquivo fica no YouTube). Regras puras em
`modules/treinamentos/` (link → ID, capítulos, setor, busca, ações ADR-0002), escrita em `service.ts` chamada por
`actions.ts` (`defineAction`) e pelo smoke, leitura em `queries.ts`. Player client-only com fachada (miniatura até o
clique) sobre a IFrame API do YouTube em `youtube-nocookie.com`.

**Tech Stack:** Next 15 App Router, React 19, Prisma 7 (`@/generated/prisma/client`), Zod, vitest (env node),
shadcn sobre base-ui, IFrame Player API do YouTube, oEmbed do YouTube.

**Spec:** [docs/superpowers/specs/2026-11-29-videos-treinamento-design.md](../specs/2026-11-29-videos-treinamento-design.md)

## Global Constraints

- Nome na tela: "Treinamentos". Rota `/guias/treinamentos`, módulo `modules/treinamentos/`, componentes
  `components/treinamentos/`, permissão `treinamentos:gerir`, smoke `smoke:treinamentos`.
- Leitura: `requireInterno()`, sem permissão de módulo. Escrita: `treinamentos:gerir`, só interno. A permissão NÃO entra
  em `PERMISSOES_BASE` nem em migração de `PermissaoPerfil`: o admin é o `superUsuario` (bypass).
- Setor = chave de `SETORES_GUIA` (`lib/guias.ts`). Nada de enum nem lista repetida.
- Disciplina opcional = `DisciplinaCatalogo`, `onDelete: SetNull`.
- Player: host `https://www.youtube-nocookie.com`, `playerVars` `rel: 0`, `playsinline: 1`, `autoplay: 1`, `start`,
  `origin: window.location.origin`. Nunca `referrerpolicy="no-referrer"`. Nenhum iframe na lista.
- Miniatura: `https://i.ytimg.com/vi/<id>/hqdefault.jpg` em `<img>` com `width`/`height` e `loading="lazy"`
  (`{/* eslint-disable-next-line @next/next/no-img-element */}`, como em `chat-view.tsx`).
- Textos de tela e de erro em pt-BR; código em inglês só nos identificadores que já existem no projeto (os do módulo são
  em português, como no resto de `modules/`).
- Schemas com `.refine`/`.transform` ficam em `schemas.ts` (const no topo), nunca dentro da chamada `defineAction` em
  arquivo `"use server"` — quebra só o `npm run build`.
- Dentro de `$transaction`: sem `Promise.all` e sem `include`/`select` de relação; leitura plana e sequencial.
- Toda página abre com `CabecalhoPagina`. Telas novas: 390×844 sem rolagem horizontal; 1366×768 com menu aberto sem
  sobrepor a barra.
- Migração: NUNCA `npm run db:migrate` (pede reset do banco de dev). Gerar com
  `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, conferir que só tem a
  tabela nova, gravar em `prisma/migrations/20261129120000_video_treinamento/migration.sql`, aplicar com
  `npx prisma migrate deploy`.
- vitest pela ferramenta PowerShell (`Set-Location C:\SENA_ADM\SENAHUB\SENAHub-remake; npx vitest run …`); pelo Git Bash
  todo teste falha.
- Commits semânticos em pt-BR, `git add` de arquivos específicos, ramo `feat/treinamentos` a partir de `dev`.

## Review Focus

1. **Link colado com lixo** (espaços, `https://www.youtube.com/watch?v=ID&list=…&t=42s`, `youtu.be/ID?si=…`, link de
   canal): extrai o ID ou recusa com a frase do link inválido, nunca grava ID errado. → testes em Task 2.
2. **Descrição inteira do YouTube colada nos capítulos** (linhas de texto, links, hashtags, capítulo `1:02:03`): só as
   linhas com tempo viram capítulo; tempo fora de ordem nomeia a linha. → testes em Task 2.
3. **Vídeo em rascunho ou arquivado aberto por link direto** por quem não gerencia: 404, nunca a tarja de rascunho. →
   smoke em Task 5.
4. **Dois admins editando o mesmo vídeo** (formulário aberto em duas abas): a segunda gravação recusa com a frase da
   trava, não sobrescreve. → smoke em Task 5.
5. **Vídeo com incorporação desligada ou removido do YouTube**: o cadastro avisa sem travar e o player mostra a mensagem
   com "Abrir no YouTube", nunca uma caixa preta. → teste da prévia em Task 4 e conferência em tela em Task 9.

---

### Task 1: Tabela `VideoTreinamento` e permissão `treinamentos:gerir`

**Files:**
- Modify: `prisma/schema.prisma` (model novo logo depois de `DisciplinaCatalogo`, mais o lado inverso nele)
- Create: `prisma/migrations/20261129120000_video_treinamento/migration.sql`
- Modify: `src/lib/permissions-catalog.ts` (recurso novo depois de `biblioteca_tecnica`)

**Interfaces:**
- Produces: model Prisma `VideoTreinamento` com os campos da seção "Modelo de dados" da spec (incluindo
  `disciplinaCatalogoId`/`disciplinaCatalogo` e `@@index([disciplinaCatalogoId])`); `DisciplinaCatalogo.videosTreinamento`.
  Par de permissão `treinamentos:gerir`.

- [ ] **Step 1: Criar o ramo**

Run: `git switch -c feat/treinamentos refs/heads/dev`

- [ ] **Step 2: Escrever o model** exatamente como na spec (comentários `///` incluídos).

- [ ] **Step 3: Gerar o SQL**

Run: `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`
Expected: só `CREATE TABLE "VideoTreinamento"`, o índice único de `youtubeId`, os dois índices e a FK para
`DisciplinaCatalogo` com `ON DELETE SET NULL`. Qualquer outra linha = parar e investigar (ver memória
`migracao-conferir-diff`). Gravar em `migration.sql`.

- [ ] **Step 4: Aplicar e gerar o client**

Run: `npx prisma migrate deploy` e `npm run db:generate`
Expected: "1 migration applied"; client gerado sem erro.

- [ ] **Step 5: Catálogo de permissão**

```ts
{
  recurso: "treinamentos",
  label: "Treinamentos",
  acoes: [{ acao: "gerir", label: "Gerenciar treinamentos (cadastrar, publicar, arquivar vídeos)", abre: "Gerenciar treinamentos" }],
},
```

- [ ] **Step 6: Rodar as guardas do catálogo**

Run (PowerShell): `npx vitest run src/lib/permissions-catalog.test.ts src/lib/permissao-genero.test.ts src/lib/so-interno.test.ts src/modules/usuarios/resumo-acesso.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit** — `feat(treinamentos): tabela de vídeos de treinamento e permissão de gestão`

---

### Task 2: Regras puras — link, capítulos, setor, busca

**Files:**
- Create: `src/modules/treinamentos/youtube.ts`, `capitulos.ts`, `setor.ts`, `busca.ts`
- Create: `src/modules/treinamentos/youtube.test.ts`, `capitulos.test.ts`, `setor.test.ts`, `busca.test.ts`,
  `pureza.test.ts`

**Interfaces:**
- Produces:
  - `youtube.ts`: `ID_YOUTUBE: RegExp` (`/^[A-Za-z0-9_-]{11}$/`); `extrairIdDoYoutube(texto: string): string | null`;
    `urlDaMiniatura(id: string): string`; `linkNoYoutube(id: string, inicioSeg?: number): string`
    (`https://youtu.be/<id>` e, com início > 0, `?t=<seg>`); `MOTIVO_LINK_INVALIDO =
    "Cole o link de um vídeo do YouTube (youtu.be/… ou youtube.com/watch?v=…)."`
  - `capitulos.ts`: `type Capitulo = { inicioSeg: number; titulo: string }`;
    `lerCapitulos(texto: string, duracaoSeg?: number | null): { ok: true; capitulos: Capitulo[] } | { ok: false; erro: string }`;
    `capitulosParaTexto(c: Capitulo[]): string`; `capitulosDoBanco(json: unknown): Capitulo[]` (inválido → `[]`);
    `formatarTempo(seg: number): string`; `capituloAtual(c: Capitulo[], seg: number): number` (índice ou `-1`);
    `MAX_CAPITULOS = 100`, `MAX_TITULO_CAPITULO = 120`.
  - `setor.ts`: `setorValido(chave: string): boolean`; `tituloDoSetor(chave: string): string`;
    `ordemDoSetor(chave: string): number` (posição em `SETORES_GUIA`, desconhecido = fim).
  - `busca.ts`: `casaBusca(v: { titulo: string; descricao: string | null; capitulos: Capitulo[] }, q: string): boolean`
    (usa `chaveMatch` de `lib/import/valores.ts`; `q` vazio = `true`; todos os termos separados por espaço precisam
    aparecer em algum dos campos).

- [ ] **Step 1: Testes que falham**

`youtube.test.ts` — `extrairIdDoYoutube` devolve `"hnjmVHlAYUs"` para cada um:
`"youtu.be/hnjmVHlAYUs"`, `"https://youtu.be/hnjmVHlAYUs?si=abc"`, `"  https://www.youtube.com/watch?v=hnjmVHlAYUs&list=PL1&t=42s "`,
`"https://m.youtube.com/watch?feature=share&v=hnjmVHlAYUs"`, `"https://www.youtube.com/embed/hnjmVHlAYUs"`,
`"https://www.youtube-nocookie.com/embed/hnjmVHlAYUs?rel=0"`, `"https://youtube.com/shorts/hnjmVHlAYUs"`,
`"https://www.youtube.com/live/hnjmVHlAYUs"`, `"hnjmVHlAYUs"`.
Devolve `null` para: `""`, `"https://www.youtube.com/@SENAPROJETOSDEENGENHARIA"`,
`"https://www.youtube.com/playlist?list=PL123"`, `"https://vimeo.com/123456"`, `"hnjmVHlAYU"` (10 caracteres),
`"https://evil.com/watch?v=hnjmVHlAYUs"`.
`linkNoYoutube("hnjmVHlAYUs", 200)` → `"https://youtu.be/hnjmVHlAYUs?t=200"`; sem início → sem `?t`.

`capitulos.test.ts`:
- `lerCapitulos("00:00 Abertura\n3:20 Baixa parcial\n1:02:03 – Fechamento")` → ok, `[{0,"Abertura"},{200,"Baixa parcial"},{3723,"Fechamento"}]`.
- Descrição colada: `"Neste vídeo...\n\n0:00 Início\nhttps://senahub\n1:00 Meio\n#senahub"` → só os 2 capítulos.
- `"0:00 A\n2:00 B\n1:00 C"` → `{ ok: false, erro: "Linha 3: 1:00 vem antes do capítulo anterior (2:00)." }`.
- Tempo repetido `"0:00 A\n0:00 B"` → erro `"Linha 2: 0:00 vem antes do capítulo anterior (0:00)."` (mesma frase).
- `"0:00 A\n0:30"` → `"Linha 2: falta o título do capítulo."`.
- Com `duracaoSeg = 120`: `"0:00 A\n2:30 B"` → `"Linha 2: 2:30 passa do fim do vídeo (2:00)."`.
- `"0:75 A"` (segundos ≥ 60) é linha sem tempo válido → ignorada → `{ ok: true, capitulos: [] }`.
- 101 linhas válidas → `"São no máximo 100 capítulos."`.
- `formatarTempo(59)="0:59"`, `formatarTempo(200)="3:20"`, `formatarTempo(3723)="1:02:03"`.
- `capitulosParaTexto` + `lerCapitulos` = ida e volta igual.
- `capitulosDoBanco(null)`, `capitulosDoBanco("x")`, `capitulosDoBanco([{inicioSeg:-1,titulo:"a"}])` → `[]`.
- `capituloAtual([{0},{200}], 199) = 0`, `(…, 200) = 1`, `([], 10) = -1`.

`setor.test.ts`: `setorValido("projetos")` true, `"inicio"` true, `"geral"` false; `ordemDoSetor("inicio") = 0`;
`tituloDoSetor("projetos") = "Projetos"`.

`busca.test.ts`: `casaBusca({titulo:"Estudo preliminar – Elétrica",…}, "eletrica")` true; `"estudo eletri"` true;
`"hidraulica"` false; acha termo só no título de capítulo; `q = "  "` true.

`pureza.test.ts`: mesma guarda de `src/modules/estudos/pureza.test.ts` sobre `youtube.ts`, `capitulos.ts`, `setor.ts`,
`busca.ts`, `acoes.ts` (o player e a gestão importam no navegador).

- [ ] **Step 2: Rodar e ver falhar**

Run (PowerShell): `npx vitest run src/modules/treinamentos`
Expected: FAIL (módulos inexistentes).

- [ ] **Step 3: Implementar**

`extrairIdDoYoutube`: `trim`; se casa `ID_YOUTUBE`, devolve. Senão `new URL(texto.startsWith("http") ? texto : "https://" + texto)`
em `try`; host sem `www.`/`m.` precisa ser `youtu.be`, `youtube.com` ou `youtube-nocookie.com`; `youtu.be` → 1º
segmento; `youtube*.com` → `v` da query em `/watch`, ou o segmento depois de `embed|shorts|live`; o resultado passa por
`ID_YOUTUBE`.
`lerCapitulos`: regex por linha `^\s*(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)\s*(?:[-–—:|]\s*)?(.*)$`; linha que não casa é
ignorada; título com `trim` e corte em `MAX_TITULO_CAPITULO`; ordem estritamente crescente.

- [ ] **Step 4: Rodar e ver passar**

Run (PowerShell): `npx vitest run src/modules/treinamentos`
Expected: PASS.

- [ ] **Step 5: Commit** — `feat(treinamentos): regras de link do YouTube, capítulos, setor e busca`

---

### Task 3: Ações da lista de gestão (ADR-0002)

**Files:**
- Create: `src/modules/treinamentos/acoes.ts`, `src/modules/treinamentos/acoes.test.ts`

**Interfaces:**
- Consumes: `linkNoYoutube` (Task 2).
- Produces:
  - `type VideoParaAcoes = { id: string; youtubeId: string; publicado: boolean; arquivado: boolean; primeiroDoSetor: boolean; ultimoDoSetor: boolean }`
  - `itensDoVideo(v: VideoParaAcoes): AcaoItem[]` (só é chamado na tela de gestão, então não recebe permissão)
  - `itensDoLote(): AcaoItem[]` → publicar e arquivar
  - ids: `ACAO_EDITAR = "editar-video"`, `ACAO_PUBLICAR = "publicar-video"`, `ACAO_DESPUBLICAR = "despublicar-video"`,
    `ACAO_SUBIR = "subir-video"`, `ACAO_DESCER = "descer-video"`, `ACAO_ARQUIVAR = "arquivar-video"`,
    `ACAO_DESARQUIVAR = "desarquivar-video"`, `ACAO_EXCLUIR = "excluir-video"`; links `"assistir-video"`
    (`hrefDoVideo(id)` = `/guias/treinamentos/<id>`) e `"abrir-youtube"` (`novaAba: true`).
  - Motivos (mesma frase no `ActionError` da Task 4): `MOTIVO_JA_PRIMEIRO = "O vídeo já é o primeiro do setor."`,
    `MOTIVO_JA_ULTIMO = "O vídeo já é o último do setor."`, `MOTIVO_EXCLUIR_SO_ARQUIVADO = "Arquive o vídeo antes de excluí-lo."`,
    `MOTIVO_ARQUIVADO_NAO_PUBLICA = "Desarquive o vídeo antes de publicá-lo."`.

- [ ] **Step 1: Testes que falham** (`acoes.test.ts`)
  - rascunho no meio do setor: ids na ordem `editar-video, assistir-video, abrir-youtube, publicar-video, subir-video, descer-video, arquivar-video` (separadores à parte);
  - publicado: tem `despublicar-video`, não tem `publicar-video`;
  - primeiro do setor: `subir-video` com `desabilitado === MOTIVO_JA_PRIMEIRO`; último: `descer-video` com `MOTIVO_JA_ULTIMO`;
  - arquivado: só `editar-video, abrir-youtube, desarquivar-video, excluir-video`; `excluir-video` com `variant: "destructive"` e `confirmar` preenchido;
  - não arquivado: `excluir-video` presente e `desabilitado === MOTIVO_EXCLUIR_SO_ARQUIVADO`;
  - `abrir-youtube` tem `href === "https://youtu.be/<id>"` e `novaAba: true`.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/treinamentos/acoes.test.ts` → FAIL.
- [ ] **Step 3: Implementar** seguindo o formato de `src/modules/estudos/acoes.ts` (ícones lucide).
- [ ] **Step 4: Rodar e ver passar** → PASS (incluindo `pureza.test.ts`).
- [ ] **Step 5: Commit** — `feat(treinamentos): ações do vídeo na gestão`

---

### Task 4: Serviço — prévia do YouTube e escrita

**Files:**
- Create: `src/modules/treinamentos/schemas.ts`, `src/modules/treinamentos/service.ts`, `src/modules/treinamentos/service.test.ts`

**Interfaces:**
- Consumes: Tasks 2 e 3 (motivos), `prisma` de `@/lib/prisma`, `ActionError` de `@/lib/action-error`, `SessionUser`.
- Produces:
  - `schemas.ts`: `novoVideoSchema` (`youtubeId` por `ID_YOUTUBE` com `MOTIVO_LINK_INVALIDO`; `titulo` trim 1–150
    "Informe o título."; `descricao` trim ≤ 2000, vazio → `null`; `setor` por `setorValido` "Escolha o setor.";
    `disciplinaCatalogoId: string | null`; `duracaoSeg: int 1..86400 | null`; `capitulosTexto` ≤ 10000; `publicar: boolean`),
    `edicaoVideoSchema` (= novo sem `publicar`, mais `id` e `versao: int ≥ 1`), `idVideoSchema`, `moverVideoSchema`
    (`id`, `direcao: "subir" | "descer"`), `previaSchema` (`link: string` 1–500). Tipos `NovoVideo`, `EdicaoVideo`.
  - `service.ts`:
    - `type PreviaYoutube = { youtubeId: string; titulo: string | null; aviso: string | null; existenteId: string | null }`
    - `previaDoYoutube(link: string, buscar: typeof fetch = fetch): Promise<PreviaYoutube>` — ID inválido →
      `ActionError(MOTIVO_LINK_INVALIDO, { link: MOTIVO_LINK_INVALIDO })`; chama
      `https://www.youtube.com/oembed?url=${encodeURIComponent(linkNoYoutube(id))}&format=json` com
      `signal: AbortSignal.timeout(5000)`; `existenteId` = vídeo do catálogo com o mesmo `youtubeId` (a consulta ao banco
      recebe um `acharExistente` injetável com padrão no `prisma`, para o teste não tocar banco).
    - Avisos: `AVISO_SEM_INCORPORACAO = "Este vídeo não permite incorporação ou é privado. No YouTube Studio, deixe-o não listado e ative Permitir incorporação."` (401/403),
      `AVISO_NAO_ENCONTRADO = "Vídeo não encontrado no YouTube. Confira o link."` (404),
      `AVISO_SEM_RESPOSTA = "Não foi possível consultar o YouTube agora. Preencha o título à mão."` (rede, timeout, outro status),
      `AVISO_JA_NO_CATALOGO = "Este vídeo já está no catálogo."` (quando `existenteId`; tem precedência na tela).
    - `criarVideo(user: SessionUser, i: NovoVideo): Promise<{ id: string }>` — capítulos por `lerCapitulos(i.capitulosTexto, i.duracaoSeg)`,
      erro → `ActionError(erro, { capitulosTexto: erro })`; `ordem` = maior `ordem` do setor + 1 (0 se vazio);
      `publicadoEm` = agora se `publicar`; P2002 → `ActionError(MOTIVO_JA_NO_CATALOGO = "Este vídeo já está no catálogo.", { link: … })`;
      disciplina inexistente/inativa → `ActionError("Disciplina não encontrada.")`.
    - `editarVideo(user, i: EdicaoVideo): Promise<void>` — `updateMany({ where: { id, versao }, data: { …, versao: { increment: 1 } } })`;
      setor mudou → `ordem` = fim do setor novo; 0 linhas → existe? `MOTIVO_EDITADO_POR_OUTRA_PESSOA =
      "Outra pessoa editou este vídeo. Recarregue a página."` : `MOTIVO_VIDEO_INEXISTENTE = "Vídeo não encontrado."`; P2002 como no criar.
    - `publicarVideo(id)`, `despublicarVideo(id)`, `arquivarVideo(id)` (também tira `publicado`),
      `desarquivarVideo(id)` (volta como rascunho, no fim do setor), `excluirVideo(id)` — todos `updateMany`/`deleteMany`
      condicionados ao estado; 0 linhas → relê e devolve o motivo da Task 3 ou `MOTIVO_VIDEO_INEXISTENTE`; publicar já
      publicado e despublicar rascunho são sem efeito, sem erro.
    - `moverVideo(id, direcao: "subir" | "descer"): Promise<void>` — `$transaction`: `SELECT pg_advisory_xact_lock(hashtext('treinamentos:ordem:' || $1))`
      com o setor; lê os não arquivados do setor por `ordem, createdAt`; troca com o vizinho; regrava `ordem = índice`
      só nas linhas que mudaram, uma a uma; sem vizinho → motivo da Task 3.

- [ ] **Step 1: Testes que falham** (`service.test.ts`, só `previaDoYoutube`, com `buscar` e `acharExistente` falsos):
  - 200 com `{ title: "Estudo preeliminar - Elétrica" }` → `{ youtubeId: "hnjmVHlAYUs", titulo: "Estudo preeliminar - Elétrica", aviso: null, existenteId: null }`;
  - a URL chamada é `https://www.youtube.com/oembed?url=https%3A%2F%2Fyoutu.be%2FhnjmVHlAYUs&format=json`;
  - 401 → `aviso: AVISO_SEM_INCORPORACAO`, `titulo: null`; 403 idem; 404 → `AVISO_NAO_ENCONTRADO`;
  - `buscar` que rejeita → `AVISO_SEM_RESPOSTA`; 500 → `AVISO_SEM_RESPOSTA`;
  - `acharExistente` devolve `"v1"` → `existenteId: "v1"`, `aviso: AVISO_JA_NO_CATALOGO`;
  - link `"https://vimeo.com/1"` → rejeita com `ActionError` de mensagem `MOTIVO_LINK_INVALIDO`, sem chamar `buscar`.

- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/treinamentos/service.test.ts` → FAIL.
- [ ] **Step 3: Implementar `schemas.ts` e `service.ts`.** A escrita (criar/editar/publicar/…/mover) é provada pelo
  smoke da Task 5.
- [ ] **Step 4: Rodar e ver passar** → PASS; e `npx vitest run src/lib/promise-all-em-transacao.test.ts` → PASS.
- [ ] **Step 5: Commit** — `feat(treinamentos): prévia do YouTube e escrita do catálogo`

---

### Task 5: Leitura, actions e smoke

**Files:**
- Create: `src/modules/treinamentos/queries.ts`, `src/modules/treinamentos/actions.ts`, `scripts/smoke-treinamentos.ts`
- Modify: `package.json` (script `"smoke:treinamentos": "tsx --tsconfig tsconfig.server.json scripts/smoke-treinamentos.ts"`),
  `CLAUDE.md` (linha do smoke na lista de comandos)

**Interfaces:**
- Consumes: Tasks 2–4.
- Produces:
  - `queries.ts` (`import "server-only"`):
    - `type CartaoVideo = { id: string; youtubeId: string; titulo: string; setor: string; disciplina: { id: string; nome: string } | null; duracaoSeg: number | null; totalCapitulos: number; publicado: boolean }`
    - `type VideoDetalhe = CartaoVideo & { descricao: string | null; capitulos: Capitulo[] }`
    - `type LinhaGestao = VideoDetalhe & { arquivado: boolean; ordem: number; versao: number; disciplinaCatalogoId: string | null; atualizadoEm: Date; primeiroDoSetor: boolean; ultimoDoSetor: boolean }`
    - `videosPublicados(f: { setor?: string; disciplinaId?: string; q?: string }): Promise<CartaoVideo[]>` — publicados e
      não arquivados, ordem `ordemDoSetor`, `ordem`, `createdAt`; `q` por `casaBusca` em memória.
    - `videoParaAssistir(id: string, podeGerir: boolean): Promise<VideoDetalhe | null>` — `null` se não existe, arquivado,
      ou rascunho sem `podeGerir`.
    - `maisDoSetor(setor: string, excetoId: string, limite = 6): Promise<CartaoVideo[]>`
    - `videosParaGestao(situacao?: "rascunho" | "publicado" | "arquivado"): Promise<LinhaGestao[]>`
    - `contagemPorSetor(): Promise<Record<string, number>>` (publicados)
    - `disciplinasComVideo(): Promise<{ id: string; nome: string }[]>`; `opcoesDeDisciplina(): Promise<{ id: string; nome: string }[]>` (ativas, por `ordem, nome`)
    - `podeGerirTreinamentos(user: SessionUser): Promise<boolean>` = `user.tipo === "interno" && can(user, "treinamentos", "gerir")`
  - `actions.ts` (`"use server"`), base `{ modulo: "treinamentos", recurso: "treinamentos", permissao: "gerir", interno: true, entidade: "VideoTreinamento" }`:
    `previaVideoYoutubeAction` (`audit: false`), `criarVideoAction`, `editarVideoAction`, `publicarVideoAction`,
    `despublicarVideoAction`, `moverVideoAction`, `arquivarVideoAction`, `desarquivarVideoAction`, `excluirVideoAction`.
    `capturarAntes` (findUnique por id) em todas menos prévia e criar; `entidadeId` pelo `id`. Depois de gravar:
    `revalidatePath("/guias", "layout")`.

- [ ] **Step 1: Smoke que falha** — `scripts/smoke-treinamentos.ts`, no formato de `scripts/smoke-estudos.ts`
  (cria o que precisa com prefixo `smoke-treinamentos-` e apaga tudo no `finally`). Usa um `youtubeId` falso de 11
  caracteres (`"SmokeTrein1"`), um interno sem override, um interno com override `PermissaoUsuario`
  `treinamentos:gerir` e um externo. Asserções, cada uma com mensagem:
  1. `criarVideo` rascunho → `videosPublicados({})` não tem; `videoParaAssistir(id, false) === null`; `videoParaAssistir(id, true)` tem.
  2. `criarVideo` com o mesmo `youtubeId` → rejeita com `"Este vídeo já está no catálogo."`.
  3. `publicarVideo` → aparece em `videosPublicados({ setor })`, em `contagemPorSetor()[setor]`, e `publicadoEm` preenchido.
  4. `editarVideo` duas vezes com a mesma `versao` lida → a 1ª passa, a 2ª rejeita com `MOTIVO_EDITADO_POR_OUTRA_PESSOA`.
  5. Três vídeos no setor: `moverVideo(terceiro, "subir")` → ordem nova correta; `moverVideo(primeiro, "subir")` → `MOTIVO_JA_PRIMEIRO`; vídeo de outro setor não muda de ordem.
  6. `excluirVideo` não arquivado → `MOTIVO_EXCLUIR_SO_ARQUIVADO`; `arquivarVideo` → some de `videosPublicados` e `videoParaAssistir(id, true) === null`; `publicarVideo` arquivado → `MOTIVO_ARQUIVADO_NAO_PUBLICA`; `excluirVideo` → apagado.
  7. Disciplina: vídeo com `disciplinaCatalogoId` → `videosPublicados({ disciplinaId })` acha; apagar a disciplina de teste → `disciplinaCatalogoId` vira `null`.
  8. `podeGerirTreinamentos`: interno sem override `false`, com override `true`, externo com o mesmo override `false`.
  9. `capitulosTexto` com tempo fora de ordem → rejeita com a frase da linha.

- [ ] **Step 2: Rodar e ver falhar** — `npm run smoke:treinamentos` → falha (funções de leitura inexistentes).
- [ ] **Step 3: Implementar `queries.ts` e `actions.ts`.** Schemas importados de `schemas.ts`.
- [ ] **Step 4: Rodar e ver passar** — `npm run smoke:treinamentos` → todas as asserções OK, banco limpo.
- [ ] **Step 5: Lint e tipos** — `npm run lint` e `npx tsc --noEmit -p tsconfig.json` (com `NODE_OPTIONS=--max-old-space-size=8192`) → sem erro novo.
- [ ] **Step 6: Commit** — `feat(treinamentos): leitura, actions e smoke do catálogo`

---

### Task 6: Player do YouTube

**Files:**
- Create: `src/components/treinamentos/api-youtube.ts`, `src/components/treinamentos/player-youtube.tsx`,
  `src/components/treinamentos/capitulos-lista.tsx`

**Interfaces:**
- Consumes: `urlDaMiniatura`, `linkNoYoutube` (Task 2), `Capitulo`, `formatarTempo`, `capituloAtual` (Task 2).
- Produces:
  - `api-youtube.ts` (client): `carregarApiYoutube(): Promise<typeof YT>` — injeta `https://www.youtube.com/iframe_api`
    uma vez (promessa guardada em `window.__senahubYt`), resolve no `onYouTubeIframeAPIReady` (encadeando o handler que
    já existir). Tipos mínimos declarados no arquivo (sem pacote `@types/youtube`).
  - `player-youtube.tsx` (`"use client"`):
    `type ControlePlayer = { irPara(seg: number): void }`;
    `PlayerYoutube(props: { youtubeId: string; titulo: string; inicioSeg?: number; autoCarregar?: boolean; onDuracao?(seg: number): void; onTempo?(seg: number): void; onProgresso?(seg: number, duracao: number): void; onTerminou?(): void; onErro?(mensagem: string): void; ref?: Ref<ControlePlayer> })`.
    Fachada: botão 16:9 com a miniatura e o ícone de play, `aria-label={"Assistir: " + titulo}`; clique ou
    `autoCarregar` → cria o player com o host e os `playerVars` das Global Constraints. `onTempo` a cada 1 s só enquanto
    `PLAYING`. `irPara` antes de carregar = carrega já no tempo. Erros: 101/150 → `"O dono do vídeo não permite assisti-lo fora do YouTube."`;
    153 → `"O navegador bloqueou o player do YouTube. Abra o vídeo no YouTube."`; outros → `"Não foi possível tocar este vídeo."` —
    mostrados no lugar do player, com link "Abrir no YouTube" (`linkNoYoutube(id, tempo atual)`, nova aba).
  - `capitulos-lista.tsx`: `CapitulosLista({ capitulos, atual, onEscolher, linkDoTrecho })` — lista de botões
    (tempo + título, `aria-current` no atual) e, por item, "Copiar link deste trecho" (`navigator.clipboard`, toast).

- [ ] **Step 1: Implementar os três arquivos.** Sem teste unitário (o vitest roda sem DOM); a prova é a Task 9.
- [ ] **Step 2: `npm run lint`** → sem erro novo.
- [ ] **Step 3: Commit** — `feat(treinamentos): player do YouTube com fachada e capítulos`

---

### Task 7: Tela de gestão

**Files:**
- Create: `src/app/(dashboard)/guias/treinamentos/gerenciar/page.tsx`
- Create: `src/components/treinamentos/gestao-treinamentos-view.tsx`, `src/components/treinamentos/video-dialog.tsx`

**Interfaces:**
- Consumes: `videosParaGestao`, `opcoesDeDisciplina`, `podeGerirTreinamentos` (Task 5); actions da Task 5;
  `itensDoVideo`, `itensDoLote` (Task 3); `PlayerYoutube` (Task 6); `lerCapitulos`, `capitulosParaTexto`, `extrairIdDoYoutube` (Task 2).
- Produces: rota `/guias/treinamentos/gerenciar`.

- [ ] **Step 1: Página** — `requireInterno()`; sem `podeGerirTreinamentos` → `redirect("/sem-permissao")`;
  `?situacao=` filtra (padrão: todos menos arquivados; aba "Arquivados" à parte). `CabecalhoPagina` título
  "Gerenciar treinamentos", descrição "Cadastre, publique e ordene os vídeos de treinamento da equipe.", ação
  "Novo vídeo", trilha de volta para "Treinamentos".
- [ ] **Step 2: Lista** — tabela (situação com `StatusBadge`, miniatura pequena, título, setor, disciplina, duração,
  atualizado em), agrupada por setor na ordem de `SETORES_GUIA`. `LinhaComMenu` + `BotaoAcoes` + `BarraSelecao` pelo
  mesmo `itensDoVideo` / `itensDoLote`, `useSelecao` + `useLote` (cap 100). Destrutivo: `await confirm()` antes do
  `startTransition`. Componente de linha no nível do módulo, com `key`. `EmptyState` com a ação "Novo vídeo".
- [ ] **Step 3: Dialog** (`DialogBody`, `useFieldErrors`) — "Link do YouTube" (no `blur`: `extrairIdDoYoutube` local;
  válido → `previaVideoYoutubeAction`, preenche o título se vazio, mostra o aviso; `existenteId` → aviso com link para
  editar o existente e botão Salvar desabilitado); `PlayerYoutube` com `autoCarregar={false}` e `onDuracao` preenchendo
  a duração; `onErro` mostra o aviso em vermelho; Setor (`Select`, `SETORES_GUIA`), Disciplina (`Select` com
  "Nenhuma"), Título, Descrição, Capítulos (`Textarea`, placeholder `0:00 Abertura`, erro ao vivo por `lerCapitulos`),
  "Publicar agora" (só no criar, desligado). Editar manda `versao`.
- [ ] **Step 4: `npm run lint`** e `npm run build` (o build pega schema de action mal colocado) → sem erro.
- [ ] **Step 5: Commit** — `feat(treinamentos): tela de gestão dos vídeos`

---

### Task 8: Lista, página do vídeo e ligações nos Guias

**Files:**
- Create: `src/app/(dashboard)/guias/treinamentos/page.tsx`, `loading.tsx`, `[id]/page.tsx`
- Create: `src/components/treinamentos/treinamentos-view.tsx`, `cartao-video.tsx`, `assistir-video-view.tsx`,
  `faixa-treinamentos-setor.tsx`
- Modify: `src/app/(dashboard)/guias/page.tsx` (migrar o título antigo para `CabecalhoPagina`; cartão "Treinamentos" no
  topo; "N vídeos" por setor; setor `em-breve` com vídeo vira link para `/guias/treinamentos?setor=<chave>`)
- Modify: `src/components/guias/guia-shell.tsx` (prop `faixa?: ReactNode`, renderizada logo depois do `</header>`) e as 5
  views (`guia-comercial-view.tsx`, `guia-projetos-view.tsx`, `guia-financeiro-view.tsx`, `guia-rh-ponto-view.tsx`,
  `guia-gestao-view.tsx`: aceitam `{ faixa }` e repassam)
- Modify: `src/app/(dashboard)/guias/[setor]/page.tsx` (busca até 4 vídeos do setor e passa `faixa`)
- Modify: `src/lib/nav-config.ts` (item `{ title: "Treinamentos", href: "/guias/treinamentos", icon: PlayCircle, tipo: "interno", foraDoMenu: true }` no grupo dos Guias),
  `src/components/shell/header.tsx` (item "Treinamentos" no menu "?" entre "Guias de uso" e "Ajuda e manual", com `temTreinamentos`),
  `src/components/shell/user-menu.tsx` (`AtalhosConta.treinamentos` e o item móvel)

**Interfaces:**
- Consumes: Task 5 (queries), Task 6 (player, capítulos), Task 2.
- Produces: rotas `/guias/treinamentos` e `/guias/treinamentos/[id]`.

- [ ] **Step 1: Lista** — `requireInterno()`; lê `?setor=&disciplina=&q=`; `CabecalhoPagina` "Treinamentos",
  descrição "Vídeos curtos que mostram, na prática, como usar cada parte do SenaHub.", ação "Gerenciar" só com
  `podeGerirTreinamentos`. Busca + chips de setor (`flex-wrap`, só setores com vídeo, "Todos") + `Select` de disciplina
  (só com `disciplinasComVideo`), via `useSetParams`. Grade `grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))]`
  agrupada por setor. `CartaoVideo`: link para o vídeo, miniatura 16:9 (`<img width={480} height={360}>`), título,
  `iconeDisciplina(nome)` + nome, duração (`formatarTempo`), "N capítulos". Vazio: sem nenhum vídeo → "Ainda não há
  treinamentos publicados."; com filtro → "Nenhum vídeo encontrado com esses filtros." + "Limpar filtros". `loading.tsx`
  com esqueleto de 6 cartões.
- [ ] **Step 2: Vídeo** — `[id]/page.tsx`: `videoParaAssistir(id, podeGerir)`, `null` → `notFound()`; `?t=` (inteiro ≥ 0)
  vira `inicioSeg`. `AssistirVideoView`: rascunho → tarja "Rascunho — a equipe ainda não vê este vídeo."; player
  `autoCarregar` só quando há `?t`; título, setor, disciplina; descrição em parágrafos; a partir de `lg` coluna à direita
  com `CapitulosLista` (atual por `onTempo` + `capituloAtual`, clicar = `irPara`) e "Mais deste setor"
  (`maisDoSetor`); links "Guia de <setor>" (se `acharGuiaPublicado`) e "Abrir no YouTube". `generateMetadata` com o título.
- [ ] **Step 3: Guias** — índice migrado e com contagem; `faixa` nos guias (`FaixaTreinamentosSetor`: "Treinamentos
  deste setor", até 4 cartões, "Ver todos" → `/guias/treinamentos?setor=<chave>`; não renderiza nada sem vídeo).
- [ ] **Step 4: Menu "?"** — `nav-config.ts`, `header.tsx`, `user-menu.tsx`. Rodar (PowerShell)
  `npx vitest run src/lib/nav-config.test.ts src/lib/permissions-catalog.test.ts` → PASS.
- [ ] **Step 5: `npm run lint`** → sem erro novo.
- [ ] **Step 6: Commit** — `feat(treinamentos): lista, página do vídeo e ligação com os guias`

---

### Task 9: Manual, primeiro vídeo e auditoria final

**Files:**
- Create: `docs/manual/sistema/treinamentos.md` (+ entrada em `docs/manual/search-index.json` no formato das vizinhas)
- Modify: `docs/manual/novidades.md`, `CLAUDE.md` (parágrafo curto de arquitetura "Treinamentos" depois do de Guias/Ajuda,
  e `treinamentos` na lista de módulos)

- [ ] **Step 1: Manual** — para quem gerencia: onde fica, como cadastrar (colar o link, conferir a prévia), como
  deixar o vídeo incorporável no YouTube Studio (Visibilidade: Não listado; Permitir incorporação), formato dos
  capítulos, rascunho × publicado × arquivado, e a regra de gravação (só dados de demonstração — não listado não é
  privado). Para a equipe: onde assistir, capítulos e link de trecho.
- [ ] **Step 2: Verificação completa** — `npm run lint`, (PowerShell) `npx vitest run --maxWorkers=6`, `npm run build`
  (com `next dev` parado nesta pasta), `npm run smoke:treinamentos` → tudo verde.
- [ ] **Step 3: Em tela** (protocolo `docs/PROTOCOLO_AUDITORIA_FINAL.md` §13, prints em
  `prints-auditoria/2026-11-29_treinamentos/` + `LEIAME.md`), logado como superusuário:
  1. Cadastrar pela gestão `https://youtu.be/hnjmVHlAYUs`: título sugerido "Estudo preeliminar - Elétrica" corrigido para
     "Estudo preliminar – Elétrica", setor Projetos, disciplina Elétrica, duração preenchida pelo player; publicar.
  2. Colar o mesmo link de novo → aviso "Este vídeo já está no catálogo.".
  3. Lista: filtro por setor e por disciplina, busca "eletrica"; 390×844 com `scrollWidth === 390`; 1366×768 com menu
     aberto sem sobrepor a barra.
  4. Página do vídeo: play, capítulos (cadastrar 2–3 de teste), `?t=60` abrindo no tempo.
  5. Faixa no guia de Projetos; cartão e contagem no índice dos Guias; item no menu "?".
  6. Usuário interno de demo sem a permissão: vê a lista, não vê "Gerenciar", `/guias/treinamentos/gerenciar` → sem permissão.
  7. Aviso de incorporação: link de um vídeo público com incorporação desligada (ou simular o erro 150 trocando o ID por
     um inexistente) → mensagem com "Abrir no YouTube".
  O vídeo real fica cadastrado no banco de dev; em produção o dono cadastra pela tela depois do deploy.
- [ ] **Step 4: Relatório da auditoria final** em pt-BR, no formato do protocolo.
- [ ] **Step 5: Commit** — `docs(treinamentos): manual, novidades e CLAUDE.md`
