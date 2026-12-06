# QR code no carimbo da prancha — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** toda prancha PDF liberada para obra que sai do sistema leva, no espaço marcado do carimbo, um QR que abre uma página pública com a situação da folha e o PDF vigente.

**Architecture:** o arquivo guardado nunca muda. Na hora de servir, `pdfParaServir` decide se a cópia leva QR, carimba com `pdf-lib` sobre a posição do texto marcador (lida com pdfjs) e guarda a cópia em cache no storage. Uma página pública `/q/<codigo>/<revisao>` resolve a revisão vigente na hora da leitura. Tudo fica desligado até Configurações → QR na prancha.

**Tech Stack:** Next.js 15 (App Router, rotas de API só para arquivo), Prisma 7, `pdf-lib`, `pdfjs-dist` (build `legacy`, servidor), `qrcode-generator`, Vitest (node), smokes em `tsx`.

**Spec:** [docs/superpowers/specs/2026-12-06-qr-prancha-design.md](../specs/2026-12-06-qr-prancha-design.md)

## Global Constraints

- Função desligada por padrão: `ConfigSistema` chave `arquivos.qrPrancha`, `{ ativo: false, marcador: "QR-SENAHUB", tamanhoMm: 25 }`, `tamanhoMm` inteiro de 15 a 40.
- O arquivo do upload NUNCA é reescrito. Toda cópia carimbada vai para o cache.
- Qualquer falha ao carimbar serve o original. Um download nunca falha por causa do QR.
- URL do QR, definitiva: `${APP_URL}/q/<codigo>/<numero>`, com `numero` = `DocumentoRevisao.numero` cru (1 = R00 na tela, via `rotuloRevisao`).
- Código: 10 caracteres do alfabeto `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sem 0/O/1/I/L), aleatório com `crypto.randomInt`.
- Só a revisão liberada para obra (`DocumentoDisciplina.revisaoLiberadaObraId`) e só arquivo `.pdf` levam QR.
- A página do QR serve PDF sem login, nunca o 3D.
- Textos de tela em pt-BR; identificadores em inglês ou no padrão do módulo (o repositório usa português nos nomes de domínio — seguir o vizinho).
- Toda mutação por `defineAction`. Dentro de `$transaction`: nada de `Promise.all` nem `select` aninhado.
- Leitura de texto do PDF: passar a pdfjs uma CÓPIA dos bytes (`new Uint8Array(bytes)`), porque pdfjs pode desanexar o buffer e o `pdf-lib` usa os mesmos bytes depois.
- Vitest roda pelo PowerShell (`npx vitest run …`), nunca pelo Git Bash.
- Migração: nunca aceitar reset. Gerar com `npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script`, conferir que só tem a tabela nova e aplicar com `npx prisma migrate deploy`.
- Commits: arquivos nomeados um a um (outra sessão trabalha na mesma pasta), mensagem semântica em pt-BR, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Conferir `git show --stat` depois de cada commit.

## Review Focus

1. **Página do PDF com `/Rotate` 90/270 e MediaBox com origem diferente de 0,0.** O QR deve cair sobre o marcador, não deslocado. Teste na Task 3 (`quadradoDoQr` com origem deslocada) e na Task 4 (PDF gerado com `/Rotate 90`).
2. **Marcador escrito em caixa ou com espaços diferentes** (`qr-senahub`, `QR - SENAHUB`), e marcador que não existe. Teste na Task 3.
3. **Dois downloads simultâneos da mesma prancha ainda sem código.** Os dois recebem o mesmo código e o mesmo arquivo. Teste no smoke (Task 9) e em `garantirCodigoQr` (P2002 = sucesso).
4. **Configuração mudada depois que a cópia já está em cache.** A cópia velha nunca é servida. Teste na Task 5 (`chaveDoCache` muda com marcador/tamanho/código/revisão/versão).
5. **Cliente do projeto inativado depois da impressão, e prancha que perdeu a liberação.** A página não entrega arquivo. Teste na Task 6 (`estadoDaPaginaQr`) e no smoke.

---

### Task 1: Configuração e código do QR (dados)

**Files:**
- Create: `src/modules/uploads/qr-prancha/config.ts`, `config.test.ts`
- Create: `src/modules/uploads/qr-prancha/codigo.ts`, `codigo.test.ts`
- Create: `src/modules/uploads/qr-prancha/dados.ts` (server-only)
- Modify: `prisma/schema.prisma` (model novo + relação inversa em `DocumentoDisciplina`)
- Create: `prisma/migrations/20261206180000_qr_prancha/migration.sql`

**Interfaces:**
- Produces:
  - `CHAVE_CONFIG_QR_PRANCHA = "arquivos.qrPrancha"`
  - `type ConfigQrPrancha = { ativo: boolean; marcador: string; tamanhoMm: number }`
  - `CONFIG_QR_PADRAO: ConfigQrPrancha`
  - `normalizarConfigQr(valor: unknown): ConfigQrPrancha` — valor ilegível/ausente = padrão; campo inválido = o do padrão
  - `configQrSchema` (Zod, para a action da Task 8): `marcador` trim, 3–40 caracteres; `tamanhoMm` int 15–40
  - `ALFABETO_CODIGO_QR`, `gerarCodigoQr(aleatorio?: (max: number) => number): string`
  - `lerConfigQrPrancha(): Promise<ConfigQrPrancha>` e `garantirCodigoQr(documentoId: string): Promise<string>` em `dados.ts`
  - Model `QrPrancha { id String @id @default(cuid()); documentoId String @unique; codigo String @unique; createdAt DateTime @default(now()) }`, FK para `DocumentoDisciplina` com `onDelete: Cascade`, `@@map("qr_prancha")`

- [ ] **Step 1: Testes que falham** — `config.test.ts`: `normalizarConfigQr(undefined)` igual ao padrão; `{ ativo: true, tamanhoMm: 99 }` → `ativo: true, tamanhoMm: 25`; `marcador: "  "` → `"QR-SENAHUB"`. `codigo.test.ts`: 10 caracteres, todos em `ALFABETO_CODIGO_QR`; com `aleatorio = () => 0` devolve `"2222222222"`; o alfabeto não contém `0 O 1 I L`.
- [ ] **Step 2: Rodar e ver falhar** — `npx vitest run src/modules/uploads/qr-prancha` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar** `config.ts` e `codigo.ts` (puros, sem Prisma). `dados.ts`: `lerConfigQrPrancha` = `configSistema.findUnique` + `normalizarConfigQr` (molde de `prazosCertidoes`). `garantirCodigoQr`: lê `qrPrancha` por `documentoId`; sem linha, `create` com `gerarCodigoQr()`; P2002 em `documentoId` → relê e devolve o código que venceu; P2002 em `codigo` → tenta de novo com outro código (até 3 vezes).
- [ ] **Step 4: Schema e migração** — model no `schema.prisma`; SQL pelo `migrate diff`; conferir que o SQL só cria `qr_prancha` e os índices; `npx prisma migrate deploy`; `npm run db:generate`.
- [ ] **Step 5: Rodar** `npx vitest run src/modules/uploads/qr-prancha` → PASS.
- [ ] **Step 6: Commit** — `feat(arquivos): configuração e código do QR da prancha`.

### Task 2: Leitura de texto de todas as páginas

**Files:**
- Modify: `src/modules/uploads/ciclo/carimbo-servidor.ts`

**Interfaces:**
- Produces: `itensTextoDoPdf(dados: Uint8Array, opcoes: { todasAsPaginas: boolean }): Promise<ItemTextoPdf[]>` exportado. Cada item traz `pagina` (1…n) e `giro`, como hoje. Com `todasAsPaginas: false`, comportamento atual (só a página 1).
- `lerCarimboDoArquivo` passa a usar `itensTextoDoPdf(…, { todasAsPaginas: false })`, sem mudar o resultado nem o limite de 20 s.

- [ ] **Step 1:** extrair `itensDaPrimeiraPagina` para `itensTextoDoPdf`, que recebe os bytes (quem chama lê o arquivo). O `try/finally` com `tarefa.destroy()` continua.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/ciclo` → PASS (nada muda no resultado).
- [ ] **Step 3: Commit** — `refactor(arquivos): leitura de texto do PDF por bytes e por página`.

### Task 3: Onde e como desenhar o QR (puro)

**Files:**
- Create: `src/modules/uploads/qr-prancha/localizar.ts`, `localizar.test.ts`
- Create: `src/modules/uploads/qr-prancha/desenho.ts`, `desenho.test.ts`

**Interfaces:**
- Consumes: `ItemTextoPdf` (`@/lib/ler-texto-pdf`): `{ str, x, y, w, h, pagina, giro }`. `x`/`y` são a origem da linha de base no **espaço de usuário do PDF** (o mesmo do `pdf-lib`, sem `/Rotate` aplicado); `w` vai na direção do texto, `h` perpendicular.
- Produces:
  - `type Marcador = { pagina: number; centro: { x: number; y: number } }`
  - `normalizarMarcador(s: string): string` — maiúsculas, sem espaços
  - `marcadoresNoPdf(itens: readonly ItemTextoPdf[], marcador: string): Marcador[]` — item cujo `normalizarMarcador(str)` é igual ao do marcador; centro = origem + rotação de `(w/2, h/2)` pelo `giro`
  - `MM_EM_PT = 72 / 25.4`
  - `quadradoDoQr(centro: {x,y}, tamanhoMm: number): { x: number; y: number; lado: number }` — canto inferior esquerdo + lado em pontos, centrado no marcador
  - `modulosDoQr(url: string): boolean[][]` — matriz do `qrcode-generator` (tipo 0 = automático, correção `"M"`)
  - `retangulosDoQr(modulos: boolean[][], quadrado): { x; y; w; h }[]` — zona branca de 2 módulos DENTRO do quadrado; um retângulo por módulo escuro, linha 0 no topo do quadrado

O QR é desenhado alinhado aos eixos do espaço do PDF. A leitura do QR não depende da orientação, então não precisa compensar `/Rotate`.

- [ ] **Step 1: Testes que falham** —
  - `marcadoresNoPdf`: `"qr - senahub"` casa com `"QR-SENAHUB"`; `"QR-SENAHUB-2"` não casa; duas ocorrências em páginas 1 e 2 → dois marcadores; item `{ x: 100, y: 200, w: 40, h: 10, giro: 0 }` → centro `(120, 205)`; o mesmo com `giro: 90` → centro `(95, 220)`; lista vazia → `[]`.
  - `quadradoDoQr({ x: 500, y: 300 }, 25)`: `lado ≈ 70.866`, `x ≈ 464.567`, `y ≈ 264.567` (`toBeCloseTo(…, 2)`); centro em coordenada negativa (MediaBox com origem deslocada) continua centrado.
  - `modulosDoQr("https://exemplo.com/q/7KX2M9PQRT/3")`: matriz quadrada, lado ≥ 21; os três quadrados de posição nos cantos estão escuros em `[0][0]`, `[0][n-1]` e `[n-1][0]`.
  - `retangulosDoQr`: nenhum retângulo fora do quadrado; o módulo `[0][0]` cai a 2 módulos da borda esquerda e do topo.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/qr-prancha` → FAIL.
- [ ] **Step 3: Implementar** os dois arquivos, puros (sem Prisma, sem `server-only`).
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** — `feat(arquivos): posição e módulos do QR da prancha`.

### Task 4: Carimbar um PDF

**Files:**
- Create: `src/modules/uploads/qr-prancha/carimbar.ts` (server-only), `carimbar.test.ts`

**Interfaces:**
- Consumes: Task 2 `itensTextoDoPdf`; Task 3 `marcadoresNoPdf`, `quadradoDoQr`, `modulosDoQr`, `retangulosDoQr`.
- Produces: `carimbarPdf(bytes: Uint8Array, opcoes: { url: string; marcador: string; tamanhoMm: number }): Promise<{ bytes: Uint8Array | null; paginas: number[] }>` — `bytes: null` quando nenhum marcador foi achado. Lança em PDF ilegível (quem chama trata).

Para cada marcador: retângulo branco do tamanho do quadrado (cobre o texto do marcador), depois os retângulos pretos. `PDFDocument.load(bytes, { updateMetadata: false })`. Se a página tem `/Rotate`, nada muda no desenho (Task 3).

- [ ] **Step 1: Teste que falha** — monta um PDF com `pdf-lib`: página 1 A3 paisagem com `"QR-SENAHUB"` em Helvetica em (800, 100); página 2 com `/Rotate 90` e o marcador; página 3 sem marcador. Espera `paginas = [1, 2]`. Relê o resultado com `itensTextoDoPdf` e confirma que o texto do marcador continua no conteúdo (o retângulo só cobre visualmente) e que o PDF tem 3 páginas. Um segundo caso: PDF sem marcador → `bytes: null, paginas: []`.
  Se `pdfjs-dist/legacy` não carregar no Vitest, mover estes dois casos para o smoke (Task 9) e anotar no commit.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/qr-prancha/carimbar.test.ts` → FAIL.
- [ ] **Step 3: Implementar** `carimbarPdf`. Passar `new Uint8Array(bytes)` ao pdfjs.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** — `feat(arquivos): carimbar o QR no PDF`.

### Task 5: Decidir o que servir e cache

**Files:**
- Create: `src/modules/uploads/qr-prancha/servir-regras.ts`, `servir-regras.test.ts`
- Create: `src/modules/uploads/qr-prancha/servir.ts` (server-only)

**Interfaces:**
- Consumes: Task 1 `lerConfigQrPrancha`, `garantirCodigoQr`; Task 4 `carimbarPdf`.
- Produces:
  - `VERSAO_CARIMBO_QR = 1`
  - `LIMITE_BYTES_CARIMBO_QR = 80 * 1024 * 1024`
  - `type MotivoSemQr = "desligado" | "nao_pdf" | "nao_liberada" | "substituido" | "grande"`
  - `motivoParaNaoCarimbar(e: { ativo: boolean; nomeArquivo: string; tamanho: number; revisaoId: string | null; revisaoLiberadaObraId: string | null; substituido: boolean }): MotivoSemQr | null`
  - `chaveDoCache(p: { uploadId: string; codigo: string; numero: number; marcador: string; tamanhoMm: number }): string` — `<uploadId>-<12 primeiros hex do sha256 de "codigo|numero|normalizarMarcador(marcador)|tamanhoMm|VERSAO_CARIMBO_QR">`
  - `caminhoDoCache(caminhoUpload: string, chave: string, semMarcador: boolean): string` — `<pasta do upload>/QR/<chave>.pdf` ou `<chave>.sem-marcador`, sempre com `/`
  - `urlDoQr(appUrl: string, codigo: string, numero: number): string` — sem barra dupla
  - `type ResultadoServir = { caminho: string; qr: "carimbado" | "sem_marcador" | "fora" | "erro" }`
  - `pdfParaServir(upload: { id: string; caminho: string; nomeArquivo: string }, opcoes?: { forcar?: boolean }): Promise<ResultadoServir>` — `caminho` relativo ao storage, pronto para `arquivoParaStream`/`resolverCaminho`. `forcar` ignora `ativo` e liberação (só para o Testar da Task 8).
  - `caminhosParaServir<T extends { uploadId: string; caminho: string; nome: string }>(entradas: T[]): Promise<T[]>` — troca `caminho` em sequência (para o `.zip`)

`pdfParaServir`, na ordem: lê config; lê o upload (`revisaoId`, `substituidoPorId`, `tamanho`), a revisão (`numero`, `documentoId`) e o documento (`revisaoLiberadaObraId`), em leituras planas; `motivoParaNaoCarimbar` (com `forcar`, só `nao_pdf` e `grande` valem) → `fora`; `garantirCodigoQr`; cache `.pdf` existe → `carimbado`; `.sem-marcador` existe → `sem_marcador`; senão carimba, grava em `<destino>.gravando` e renomeia (`salvarArquivo` + `moverArquivo` de `lib/storage.ts`); sem marcador grava o `.sem-marcador` vazio. Qualquer exceção → `console.error` + `{ caminho: upload.caminho, qr: "erro" }`. Dois pedidos da mesma chave no mesmo processo esperam a mesma `Promise` (mapa em `globalThis`, retirado no `finally`).

Cópias velhas: ao gravar uma cópia nova, apagar na pasta `QR/` os arquivos `<uploadId>-*` de outra chave (`listarArquivos` + `removerArquivo`, erros ignorados).

- [ ] **Step 1: Testes que falham** (`servir-regras.test.ts`): `motivoParaNaoCarimbar` devolve `desligado`, `nao_pdf` (`planta.dwg`; `PLANTA.PDF` passa), `nao_liberada` (`revisaoId ≠ revisaoLiberadaObraId`, e liberada nula), `substituido`, `grande` (limite + 1); tudo certo → `null`. `chaveDoCache` muda quando muda cada um de: código, número, marcador, tamanho; e NÃO muda de `"QR-SENAHUB"` para `"qr senahub"`. `urlDoQr("https://x.com/", "AB", 3)` → `"https://x.com/q/AB/3"`. `caminhoDoCache("PRJ/EST/a.pdf", "k", false)` → `"PRJ/EST/QR/k.pdf"`.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/qr-prancha` → FAIL.
- [ ] **Step 3: Implementar** `servir-regras.ts` (puro) e `servir.ts`. `APP_URL` de `process.env.APP_URL`; sem ela → `erro`.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5: Commit** — `feat(arquivos): servir prancha com QR a partir do cache`.

### Task 6: Página pública do QR

**Files:**
- Create: `src/modules/uploads/qr-prancha/pagina.ts`, `pagina.test.ts` (puro)
- Create: `src/modules/uploads/qr-prancha/pagina-queries.ts` (server-only)
- Create: `src/app/q/layout.tsx` (mesmo `PublicoShell` de `src/app/p/layout.tsx`), `src/app/q/[codigo]/[revisao]/page.tsx`
- Create: `src/app/api/q/[codigo]/arquivo/route.ts`
- Create: `src/components/qr-prancha/pagina-qr.tsx`
- Modify: `src/middleware.ts` (`"/q"` e `"/api/q"` em `PUBLIC_PATHS`, e o comentário)
- Modify: `src/modules/uploads/historico/eventos.ts` (`OrigemEvento` ganha `"qr_prancha"`), `historico/queries.ts:92` (aceitar a origem nova), `src/components/projetos/arquivos/historico-documento.tsx:111` (rótulo `"QR da prancha"`)
- Modify: `src/modules/portal/modelo3d/queries.ts` (exportar `modelosDoAlcance`)

**Interfaces:**
- Consumes: Task 1 (`lerConfigQrPrancha`), Task 5 (`pdfParaServir`); `alcanceDaObra`, `alcanceDoPortal` (`link-publico-regras.ts`); `uploadLiberadoNoAlcance` (`link-publico.ts`); `motivoBloqueioDosUploads`; `resolverDocumentoCanonico` (`uploads/queries.ts`); `modelosDoAlcance`; `rotuloRevisao`, `formatarData`.
- Produces:
  - `type EstadoQr = { tipo: "indisponivel" } | { tipo: "nao_liberada"; projeto; prancha } | { tipo: "vigente" | "substituida" | "neutro"; projeto; prancha; vigente: { numero: number; liberadaEm: Date }; bloqueada: boolean; uploadId: string }`
  - `estadoDaPaginaQr(e: { ativo: boolean; achou: boolean; clienteAtivo: boolean; absorvido: boolean; numeroUrl: number; liberada: { numero: number; liberadaEm: Date; uploadId: string } | null; bloqueada: boolean; projeto: { codigo: string; nome: string }; prancha: { codigo: string; titulo: string | null } }): EstadoQr`
  - `dadosDaPaginaQr(codigo: string, numeroUrl: number): Promise<EstadoQr & { projetoId?: string; tem3d?: boolean }>`

`dadosDaPaginaQr`: acha `QrPrancha` pelo código; segue `resolverDocumentoCanonico` (`absorvido` = id canônico ≠ id do QR); projeto e cliente (`ativo`); `revisaoLiberadaObraId` do canônico → número e `aplicadoEm` do controle `liberado_obra` ativo; o PDF dessa revisão (primeiro `.pdf` por `createdAt`, fora da lixeira) passa por `uploadLiberadoNoAlcance(alcanceDaObra(projeto), id)` — `null` vira `liberada: null`; `bloqueada` por `motivoBloqueioDosUploads(…, "download")`; `tem3d` = `modelosDoAlcance(projeto.id, alcanceDoPortal(projeto), { incluirRecebidos: false })` não vazio.

Decisão do plano (desvio pequeno da spec §6.5): prancha cujo PDF liberado foi para a lixeira mostra "não liberada", não "indisponível" — o recorte `uploadLiberadoNoAlcance` já trata os dois casos juntos, e a mensagem continua sem entregar arquivo.

Regras de `estadoDaPaginaQr`, nesta ordem: `!ativo || !achou || !clienteAtivo` → `indisponivel`; `liberada === null` → `nao_liberada`; `absorvido` → `neutro`; `numeroUrl === liberada.numero` → `vigente`; senão `substituida`.

Textos (copiar exatos da spec §6.5): selo verde "Esta folha é a revisão vigente para obra (R03, liberada em dd/mm/aaaa)"; vermelho "Esta folha foi substituída. Vigente: R04, liberada em dd/mm/aaaa"; amarelo "Esta prancha não está liberada para obra no momento. Fale com a coordenação do projeto."; bloqueada "Download suspenso. Fale com a coordenação."; neutro "Revisão vigente para obra: R04 — confira com a sua folha"; indisponível "QR indisponível.". Botões "Abrir PDF" (`?disposition=inline`) e "Baixar", só quando há `uploadId` e não `bloqueada`. Link "Ver modelo 3D (entrar no portal)" → `/portal/<projetoId>/modelo` quando `tem3d`. Cores dos selos pelos tokens `--color-status-*`. Celular primeiro (390 px sem rolagem lateral).

Rota `/api/q/[codigo]/arquivo`: recalcula `dadosDaPaginaQr(codigo, 0)`; sem `uploadId` ou `bloqueada` → 404 `"Arquivo indisponível."`; `pdfParaServir` → stream com os mesmos cabeçalhos das rotas de link público (`abreNoNavegador`, `contentDisposition`, `contentTypeDoDownload`, `nosniff`); `logAudit({ modulo: "uploads", acao: "download-qr-prancha", entidade: "Upload", detalhe: { codigo } })`; `registrarAcessoUploads({ origem: "qr_prancha", userId: null, linkId: null, … })`.

- [ ] **Step 1: Testes que falham** (`pagina.test.ts`): um caso por regra acima, incluindo: cliente inativo com prancha liberada → `indisponivel`; função desligada → `indisponivel`; `absorvido` com número igual → `neutro` (nunca `vigente`); `bloqueada` preserva `vigente`/`substituida` com `bloqueada: true`.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/qr-prancha/pagina.test.ts` → FAIL.
- [ ] **Step 3: Implementar** `pagina.ts`, `pagina-queries.ts`, a página, o componente, a rota, o middleware e a origem nova do histórico.
- [ ] **Step 4:** `npx vitest run src/modules/uploads` → PASS; `npm run lint` → sem erro novo.
- [ ] **Step 5: Commit** — `feat(arquivos): página pública do QR da prancha`.

### Task 7: QR nos downloads do cliente

**Files:**
- Modify: `src/app/api/p/arquivos/[token]/[uploadId]/route.ts`
- Modify: `src/app/api/p/arquivos/[token]/zip/route.ts`
- Modify: `src/app/api/portal/projetos/[projetoId]/arquivos/[uploadId]/route.ts`
- Modify: `src/app/api/portal/projetos/[projetoId]/arquivos/zip/route.ts`

**Interfaces:**
- Consumes: Task 5 `pdfParaServir`, `caminhosParaServir`.

Nas rotas de arquivo: depois das recusas (alcance, bloqueio) e antes de `arquivoParaStream`, `const servir = await pdfParaServir(upload)` e abrir `servir.caminho`. `Content-Length` sai do arquivo aberto (já é assim). Nas rotas de `.zip`: `caminhosParaServir(entradas)` depois de `separarPorExistencia`, antes de `zipEmStream`. Auditoria e histórico não mudam (continuam pelo `upload.id`).

- [ ] **Step 1:** aplicar nas quatro rotas.
- [ ] **Step 2:** `npm run lint` e `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.json --noEmit` → sem erro novo.
- [ ] **Step 3: Commit** — `feat(arquivos): pranchas liberadas para obra saem com QR no portal e no link`.

### Task 8: Tela de Configurações e "Baixar com QR"

**Files:**
- Create: `src/modules/uploads/qr-prancha/actions.ts`
- Create: `src/app/(dashboard)/configuracoes/qr-prancha/page.tsx`
- Create: `src/components/configuracoes/qr-prancha-view.tsx`
- Modify: `src/app/(dashboard)/configuracoes/page.tsx` (item no grupo "Projetos & Operação", depois de "Portal do cliente": título "QR na prancha", descrição "QR no carimbo das pranchas liberadas para obra, com a revisão vigente.", ícone `QrCode` do lucide)
- Modify: `src/app/api/uploads/[id]/download/route.ts` (`?qr=1`)
- Modify: `src/modules/uploads/acoes-documento.ts`, `acoes-documento.test.ts`
- Modify: onde `ContextoAcoesDocumento` é montado (a tela de arquivos do projeto e a de consulta) para passar `qrPrancha`

**Interfaces:**
- Consumes: Task 1 (`configQrSchema`, `CHAVE_CONFIG_QR_PRANCHA`, `lerConfigQrPrancha`), Task 5 (`pdfParaServir`).
- Produces:
  - `salvarConfigQrPrancha` — `defineAction({ modulo: "configuracoes", recurso: "configuracoes", permissao: "gerir", schema: configQrSchema.extend({ ativo: z.boolean() }), capturarAntes })`, upsert em `ConfigSistema`
  - `testarQrPrancha` — mesma permissão, schema `{ uploadId: string }`; chama `pdfParaServir(upload, { forcar: true })`; devolve `{ qr: ResultadoServir["qr"] }` para a tela dizer "Marcador encontrado" ou "Marcador não encontrado"
  - `buscarPranchasParaTeste` — mesma permissão, schema `{ q: string }` (mín. 2 caracteres); até 20 uploads `.pdf` fora da lixeira cujo nome contém `q`, com código do projeto e revisão
  - `ContextoAcoesDocumento.qrPrancha?: boolean`; item `{ tipo: "link", id: "baixar-com-qr", rotulo: "Baixar com QR", icone: QrCode, href: "/api/uploads/<pdf.id>/download?qr=1" }` logo depois dos itens "Baixar", só quando `ctx.qrPrancha && pdf && d.naPasta?.liberado_obra != null && d.naPasta.liberado_obra === d.versao` (conferir que os dois são `DocumentoRevisao.numero`; se não forem, comparar pelo id da revisão)

Página com `requirePermission("configuracoes", "gerir")`, `CabecalhoPagina` como primeiro elemento. Conteúdo: interruptor, marcador, tamanho (mm), botão Salvar; bloco "Como preparar o carimbo" com o texto da spec §6.3 (quadrado do tamanho configurado; marcador numa linha só, centrado; **fonte TrueType como Arial, nunca SHX**); bloco "Testar" com a busca, o resultado e o link "Abrir cópia de teste" (`/api/uploads/<id>/download?qr=1&teste=1&disposition=inline`).

Download interno: com `qr=1`, depois de todas as checagens atuais, `pdfParaServir(upload, { forcar: teste && podeGerirConfiguracoes })`; sem `teste`, sem `forcar`. Se o resultado não é `carimbado`, serve o original com cabeçalho `X-Qr-Prancha: <qr>`. A tela, ao clicar "Baixar com QR", não lê o cabeçalho (é um link): o aviso "Carimbo sem o marcador QR-SENAHUB: baixado sem QR" fica no Testar. Registrar como decisão do plano: o aviso no menu ficou fora porque o item é um link de download.

- [ ] **Step 1: Teste que falha** (`acoes-documento.test.ts`): "Baixar com QR" aparece com `qrPrancha: true`, PDF e revisão atual = liberada; some com `qrPrancha` falso, sem PDF, ou liberada ≠ atual.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/acoes-documento.test.ts` → FAIL.
- [ ] **Step 3: Implementar** item, actions, página, componente e a rota interna. Campos de texto da tela: `marcador` é texto livre (`// campo-ok: marcador do carimbo, não é campo com formato`).
- [ ] **Step 4:** `npx vitest run src/modules/uploads` → PASS; `npm run lint` → sem erro novo.
- [ ] **Step 5: Commit** — `feat(configuracoes): QR na prancha — ligar, testar e baixar com QR`.

### Task 9: Smoke, manual e auditoria final

**Files:**
- Create: `scripts/smoke-qr-prancha.ts`
- Modify: `package.json` (`"smoke:qr-prancha": "tsx --tsconfig tsconfig.server.json scripts/smoke-qr-prancha.ts"`)
- Modify: `CLAUDE.md` (linha do smoke em Commands; parágrafo curto do QR na seção Architecture, perto de "Document lifecycle")
- Modify: `docs/manual/projetos/projetos.md:1008` ("…com a impressão digital do arquivo original de cada um. A cópia baixada com QR tem impressão digital diferente; vale a do original.")
- Create: seção no manual (`docs/manual/projetos/` — arquivo de Arquivos ou `projetos.md`) "QR na prancha": o que é, como preparar o carimbo, o que a obra vê
- Modify: `docs/manual/novidades.md`

**Interfaces:**
- Consumes: tudo acima.

Smoke (molde de `scripts/smoke-portal-obra.ts`, banco de dev, cria e limpa os próprios dados), PDFs gerados com `pdf-lib` no storage de teste:
1. desligado → `pdfParaServir` = `fora` e caminho original;
2. ligado, revisão liberada com marcador → `carimbado`, cópia em `QR/`, original com o mesmo `hashSha256` de antes;
3. revisão não liberada → `fora`; sem marcador → `sem_marcador` e o `.sem-marcador` gravado;
4. segunda chamada reaproveita a cópia (mesmo caminho, sem nova escrita: `mtime` igual); mudar `tamanhoMm` → caminho novo e a cópia velha apagada;
5. `Promise.all` de duas `garantirCodigoQr` para o mesmo documento → um só código, uma só linha;
6. `dadosDaPaginaQr` nos estados: vigente, substituída (URL com número antigo), não liberada (controle removido), bloqueada (controle `bloqueio` com escopo `download`), cliente inativo → indisponível, documento absorvido → neutro;
7. o `.zip` do link público, via `caminhosParaServir`, troca só a entrada liberada.

- [ ] **Step 1:** escrever o smoke; `npm run smoke:qr-prancha` → todas as verificações OK.
- [ ] **Step 2:** manual, novidades e CLAUDE.md.
- [ ] **Step 3:** suíte e build: `npx vitest run --maxWorkers=6` (PowerShell), `npm run lint`, `npm run build` (sem `next dev` desta pasta no ar) → verdes.
- [ ] **Step 4:** auditoria final pelo `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: rota pública nova sem login e entrega de arquivo), com revisores `upload-storage-auditor` e `action-guardian`, e verificação em tela: Configurações (1366×768 com menu aberto), página `/q/...` nos estados (390×844), PDF carimbado aberto e o QR lido. Prints em `prints-auditoria/2026-12-06_qr-prancha/` com `LEIAME.md`.
- [ ] **Step 5: Commit** — `test(arquivos): smoke do QR da prancha` e `docs: QR na prancha no manual`.
