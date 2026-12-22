# Reemissão de revisão publicada — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o administrador transforma os arquivos da revisão aberta R(n+1) na versão seguinte da revisão publicada R(n)
(R00 v2), apagando a R(n+1), com motivo e evento no histórico.

**Architecture:** regra pura nova (`ciclo/reemissao.ts`) e escritor único (`ciclo/reemissao-service.ts`, uma transação
com `FOR UPDATE` nas duas revisões). Reaproveita as conferências do envio para análise (`problemasDoEnvio`, carimbo,
leitura do nome), que ganham um flag para pular a descrição. A tela entra pelo descritor do ciclo (ADR-0002) e pelo
`ciclo-acao-dialog.tsx`. A rota `/api/uploads` não muda.

**Tech Stack:** Next 15 Server Actions (`defineAction`), Prisma 7, vitest (node), smoke com `tsx`.

**Spec:** [docs/superpowers/specs/2026-12-22-reemissao-revisao-publicada-design.md](../specs/2026-12-22-reemissao-revisao-publicada-design.md)

## Global Constraints

- Só `ehAdminDoCiclo(user)` (superusuário) reemite. A action também exige `arquivos:publicar` e `exigirEscopoDaRevisao`.
- Motivo obrigatório: `z.string().trim().min(1, "Informe o motivo.").max(500)`.
- Estados e controles nunca mudam. Os ponteiros `revisaoCompartilhadaId`/`revisaoLiberadaObraId` também não.
- Trava sempre R(n) antes de R(n+1). Dentro da transação: uma consulta por vez, sem `Promise.all`, sem `select`
  aninhado de relação.
- Frases recusadas: a mesma string no `ActionError` e no item desabilitado do menu.
- Textos de tela em pt-BR. Commits semânticos em pt-BR, só com os arquivos da tarefa (nunca `git add -A`).
- Evento novo: `tipo = "revisao_reemitida"`, categoria `alteracao`, rótulo "Reemitiu a revisão".
- Notificação: categoria `ciclo_documental`. Vai para os responsáveis da disciplina mais os autores dos arquivos
  movidos, sem o autor da ação.

## Review Focus

1. **R(n+1) com versões internas (v1 substituída pela v2 dentro dela):** todos os uploads vão para a R(n) com o mesmo
   `versaoNaRevisao`. Só os vigentes substituem os da R(n). Os substituídos continuam com `substituidoPorId`. Teste no
   smoke (Task 5).
2. **R(n+1) só com PDF, DWG não reenviado:** troca só o PDF, e o DWG v1 da R(n) continua vigente. Teste puro de
   `trocasDaReemissao` (Task 2).
3. **Dois cliques simultâneos:** um reemite, o outro recebe `MOTIVO_MUDOU` ou "Revisão não encontrada.", sem a R(n)
   avançar duas versões. Teste no smoke (Task 5).
4. **Arquivo da R(n+1) com ajuste solicitado (`revisaoObs`):** recusa, porque viraria arquivo validado numa publicada
   com ajuste pendente. Teste puro (Task 2).
5. **R(n+1) só com arquivos na lixeira:** recusa "sem arquivo" (os da lixeira não contam). Teste puro (Task 2).

---

### Task 1: Conferências reaproveitáveis (descrição opcional + leitura do nome)

**Files:**
- Modify: `src/modules/uploads/ciclo/envio-regras.ts` (`EntradaEnvio`, `problemasDoEnvio`)
- Modify: `src/modules/uploads/ciclo/envio-analise.ts` (extrair a leitura do nome)
- Test: `src/modules/uploads/ciclo/envio-regras.test.ts`

**Interfaces:**
- Produces:
  - `EntradaEnvio.semDescricao?: boolean`: quando `true`, `problemasDoEnvio` não chama `problemasDaDescricao`.
  - `export async function contextoDoNome(tx: Tx, p: { projetoId: string; disciplinaId: string; nomeArquivo: string }): Promise<{ nome: EntradaEnvio["nome"]; camposDoPadrao: string[]; modelo: string | null; codigoProjeto: string; nomenclaturaLivre: boolean }>`
    em `envio-analise.ts`. `disciplinaId` é o id da `Disciplina` do projeto (a função lê o `disciplinaId` do
    catálogo). É o mesmo código que hoje está inline em `verificarEnvioParaAnalise`, que passa a chamá-la.

- [ ] **Step 1:** Escrever o teste `problemasDoEnvio com semDescricao não pede descrição na R01`. Entrada com
  `numero: 2`, `descricao: null`, `carimbo: { tipo: "vazia" }`, arquivos válidos e diferentes dos anteriores, nome
  casado. Esperado: `semDescricao: true` → `[]`; sem o flag → contém `motivoDescricaoVazia("R01")`.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/ciclo/envio-regras.test.ts` (PowerShell). Esperado: FALHA no
  caso com `semDescricao`.
- [ ] **Step 3:** Implementar o flag (`if (!e.pularConferencias && !e.semDescricao)`). Extrair `contextoDoNome` sem
  mudar comportamento.
- [ ] **Step 4:** `npx vitest run src/modules/uploads/ciclo`. Esperado: tudo verde. `npm run smoke:ciclo-documental`
  continua `[OK]`, porque o envio para análise não mudou.
- [ ] **Step 5:** Commit com a spec junto: `refactor(arquivos): conferências do envio reaproveitáveis pela reemissão`
  (inclui `docs/superpowers/specs/2026-12-22-reemissao-revisao-publicada-design.md` e este plano).

### Task 2: Regra pura da reemissão

**Files:**
- Create: `src/modules/uploads/ciclo/reemissao.ts`
- Test: `src/modules/uploads/ciclo/reemissao.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type ArquivoReemissao = { id: string; nome: string; ext: string; hash: string; ajusteSolicitado: boolean };
  export type SituacaoReemissao = {
    aberta: { numero: number; estado: EstadoRevisao; ultimaDoDocumento: boolean; arquivos: ArquivoReemissao[];
              temPendencia: boolean; temPedidoCliente: boolean; temControle: boolean };
    anterior: { numero: number; estado: EstadoRevisao; bloqueada: boolean; arquivos: ArquivoReemissao[] } | null;
  };
  export function motivoParaNaoReemitir(s: SituacaoReemissao): string | null;
  export type TrocaReemissao = { ext: string; novoId: string; novoNome: string; antigoId: string; antigoNome: string };
  export function trocasDaReemissao(aberta: ArquivoReemissao[], anterior: ArquivoReemissao[]): TrocaReemissao[];
  export const MOTIVO_REEMISSAO_SEM_PUBLICADA = "Só dá para reemitir quando a revisão anterior está publicada.";
  export const MOTIVO_REEMISSAO_NAO_ABERTA = "A reemissão parte de uma revisão em andamento.";
  export const MOTIVO_REEMISSAO_NAO_ULTIMA = "A reemissão parte da última revisão do documento.";
  export const MOTIVO_REEMISSAO_SEM_ARQUIVO = "A revisão não tem arquivo para reemitir.";
  export const motivoReemissaoFormatoNovo = (ext: string, rotulo: string) =>
    `A reemissão só troca arquivos que a ${rotulo} já tem (${ext.toUpperCase()} não está nela).`;
  export const MOTIVO_REEMISSAO_AJUSTE = "Há arquivo com ajuste solicitado nesta revisão. Resolva antes de reemitir.";
  export const MOTIVO_REEMISSAO_VINCULOS = "Esta revisão tem apontamento, pedido do cliente ou controle. Ela não pode ser reemitida.";
  export const rotuloReemitir = (numeroAnterior: number) => `Reemitir como ${rotuloRevisao(numeroAnterior)}…`;
  ```
  Ordem das recusas: anterior nula ou não `publicado` → `MOTIVO_REEMISSAO_SEM_PUBLICADA`; aberta não `em_andamento`
  → `MOTIVO_REEMISSAO_NAO_ABERTA`; não última → `MOTIVO_REEMISSAO_NAO_ULTIMA`; anterior bloqueada →
  `MOTIVO_BLOQUEADA` (de `transicoes.ts`); sem arquivo → `MOTIVO_REEMISSAO_SEM_ARQUIVO`; formato novo →
  `motivoReemissaoFormatoNovo`; ajuste → `MOTIVO_REEMISSAO_AJUSTE`; pendência, pedido ou controle →
  `MOTIVO_REEMISSAO_VINCULOS`. `anterior.numero` tem de ser `aberta.numero - 1`; se não for, usar
  `MOTIVO_REEMISSAO_NAO_ULTIMA`. Os `arquivos` são só os vigentes (fora da lixeira, não substituídos).
  `trocasDaReemissao`: uma troca por arquivo da aberta, casando pela `ext` com o da anterior.

- [ ] **Step 1:** Testes, um por recusa, na ordem acima. Mais:
  - caso feliz: `null`;
  - `trocasDaReemissao` com aberta `[pdf]` e anterior `[pdf, dwg]` → uma troca, `ext: "pdf"`, o DWG fica fora;
  - aberta com arquivo `ajusteSolicitado: true` → `MOTIVO_REEMISSAO_AJUSTE`;
  - aberta com `arquivos: []` → `MOTIVO_REEMISSAO_SEM_ARQUIVO`;
  - `rotuloReemitir(1)` → `"Reemitir como R00…"`.
- [ ] **Step 2:** `npx vitest run src/modules/uploads/ciclo/reemissao.test.ts`. Esperado: FALHA (módulo inexistente).
- [ ] **Step 3:** Implementar. Arquivo puro: sem Prisma, sem `server-only`, sem zod.
- [ ] **Step 4:** Rodar o teste. Esperado: verde.
- [ ] **Step 5:** Commit `feat(arquivos): regra da reemissão de revisão publicada`.

### Task 3: Escritor `reemitirNoBanco` + evento

**Files:**
- Create: `src/modules/uploads/ciclo/reemissao-service.ts`
- Modify: `src/modules/uploads/historico/eventos.ts` (tipo `revisao_reemitida`: rótulo e detalhe)
- Test: `src/modules/uploads/historico/eventos.test.ts` (se existir; senão o teste do detalhe vai junto em
  `reemissao.test.ts`)

**Interfaces:**
- Consumes: `motivoParaNaoReemitir`, `trocasDaReemissao` (Task 2); `contextoDoNome`, `problemasDoEnvio` com
  `semDescricao` (Task 1); `conferirCarimbo`, `MOTIVO_CARIMBO_ILEGIVEL` (`carimbo.ts`); `gravarEventoNoTx`;
  `MOTIVO_MUDOU`; `CarimboDoEnvio` (`envio-analise.ts`).
- Produces:
  ```ts
  export type ResultadoReemissao = { revisaoId: string; numero: number; versao: number; documentoId: string; nome: string;
    projetoId: string; disciplinaId: string; autores: string[]; trocas: TrocaReemissao[] };
  export async function situacaoDaReemissao(db: Tx | typeof prisma, revisaoAbertaId: string): Promise<SituacaoReemissao & { ids: { aberta: string; anterior: string | null } }>;
  export async function reemitirNoBanco(p: { revisaoAbertaId: string; userId: string; motivo: string;
    carimbo: CarimboDoEnvio; confirmarSemCarimbo: boolean }): Promise<ResultadoReemissao>;
  export async function problemasDaReemissao(db: Tx | typeof prisma, revisaoAbertaId: string, carimbo: CarimboDoEnvio): Promise<{ problemas: string[]; carimboIlegivel: boolean; trocas: TrocaReemissao[] }>;
  ```
  `problemasDaReemissao` junta `motivoParaNaoReemitir` com `problemasDoEnvio({ numero: anterior.numero, arquivos:
  aberta, anteriores: anterior, semDescricao: true, carimbo: null, contestada: false, descricao: null,
  ...contextoDoNome(nome do PDF da aberta ou do mais recente) })` e com `conferirCarimbo(leitura, { nomeArquivo,
  numero: anterior.numero, conferirRevisao: !nomenclaturaLivre })`. A prévia da tela (Task 4) e o escritor usam a
  mesma função.

Escrita (`prisma.$transaction`, P2002 → `MOTIVO_MUDOU`):
1. `SELECT id FROM documento_revisao WHERE id = ${anteriorId} FOR UPDATE`, depois a mesma trava para a aberta.
   Relê `situacaoDaReemissao` e `problemasDaReemissao`. Qualquer problema → `ActionError(mensagemDosProblemas(...))`.
   Carimbo ilegível sem `confirmarSemCarimbo` → `ActionError(MOTIVO_CARIMBO_ILEGIVEL)`.
2. `updateMany({ where: { id: anteriorId, estado: "publicado", ultimaVersao: lida }, data: { ultimaVersao: lida + 1 } })`.
   Se `count !== 1` → `MOTIVO_MUDOU`.
3. Para cada troca: `updateMany` no antigo (`substituidoPorId: null`) → `substituidoPorId: novoId, substituidoEm: now`.
   Se `count !== 1` → `MOTIVO_MUDOU`.
4. `upload.updateMany({ where: { revisaoId: abertaId, substituidoPorId: { not: undefined }, excluidoEm: { not: undefined } }, data: { revisaoId: anteriorId, versaoNaRevisao: v } })`.
   O `not: undefined` também pega os substituídos e os da lixeira (extensão `versaoAtual`).
   Depois os vigentes movidos: `validado: true, validadoPorId: userId, validadoEm: now, revisaoEm: null, revisaoPorId: null`.
5. `documentoEvento.updateMany({ where: { revisaoId: abertaId }, data: { revisaoId: anteriorId } })`.
6. `gravarEventoNoTx` com `tipo: "revisao_reemitida"` e `detalhe: { motivo, revisao: anterior.numero, daRevisao:
   aberta.numero, deVersao: lida, paraVersao: lida + 1, arquivos: trocas.map(t => t.novoNome), semCarimbo }`.
   Se o carimbo foi confirmado ilegível, `semCarimbo` é `true`.
7. `documentoRevisao.delete({ where: { id: abertaId } })`.

Rótulo em `eventos.ts`: `revisao_reemitida: { categoria: "alteracao", rotulo: "Reemitiu a revisão" }`. Detalhe:
`R00 · v1 → v2 · <motivo> · <arquivos>`, mais "sem conferência de carimbo" quando `semCarimbo`.

- [ ] **Step 1:** Teste do detalhe do evento (`detalheDoEvento` ou a função que `eventos.ts` exporta), com o texto
  esperado `"R00 · v1 → v2 · Logomarca do contratado · X.pdf, X.dwg"`.
- [ ] **Step 2:** Rodar. Esperado: FALHA.
- [ ] **Step 3:** Implementar o rótulo, o detalhe e `reemissao-service.ts` (`import "server-only"`).
- [ ] **Step 4:** `npx vitest run src/modules/uploads` verde. `lib/promise-all-em-transacao.test.ts` verde.
- [ ] **Step 5:** Commit `feat(arquivos): escritor da reemissão de revisão publicada`.

### Task 4: Action, aviso e tela

**Files:**
- Modify: `src/modules/uploads/ciclo/actions.ts` (`previaReemissao`, `reemitirRevisao`)
- Modify: `src/modules/uploads/ciclo/notificacoes.ts` (`notificarReemissao`)
- Modify: `src/modules/uploads/ciclo/acoes.ts` (+ `acoes.test.ts`)
- Modify: `src/modules/uploads/documentos-agrupados.ts` (preencher os campos novos de `CicloDaLinha`, incluindo `CICLO_FORA`)
- Modify: `src/components/projetos/arquivos/ciclo-acao-dialog.tsx`, `use-acoes-documento.tsx`, `painel-documento-detalhe.tsx`
- Modify: `src/modules/uploads/queries.ts` (`HistoricoRevisao.reemissoes`) e `historico-revisoes-dialog.tsx`

**Interfaces:**
- Consumes: `problemasDaReemissao`, `reemitirNoBanco` (Task 3); `rotuloReemitir`, `MOTIVO_BLOQUEADA`.
- Produces:
  - `CicloDaLinha.podeReemitir: boolean` (= `ehAdminDoCiclo` e `escreveNaDisciplina`) e
    `CicloDaLinha.anterior: { numero: number; estado: EstadoRevisao; bloqueada: boolean } | null`. A anterior é a
    revisão `numero - 1` de `d.revisoes`.
  - `EscolhaCiclo` ganha `{ tipo: "reemitir" }`, com o id `ciclo:reemitir` (`ID_REEMITIR`). `escolhaDoCiclo` testa
    esse id ANTES do prefixo `ciclo:`.
  - `itensDoCiclo`: com `podeReemitir && estado === "em_andamento" && anterior?.estado === "publicado"`, entra o item
    `{ id: ID_REEMITIR, rotulo: rotuloReemitir(anterior.numero), icone: RotateCcw, desabilitado: travado ??
    (anterior.bloqueada ? MOTIVO_BLOQUEADA : undefined) }`, depois do "Enviar para análise".
  - `previaReemissao` (`audit: false`, `arquivos:publicar`, só administrador) → `{ problemas: string[];
    carimboIlegivel: boolean; trocas: TrocaReemissao[]; rotulo: string }`.
  - `reemitirRevisao`: schema `{ revisaoId, motivo, confirmarSemCarimbo?: boolean }`, `entidade:
    "DocumentoRevisao"`, `capturarAntes` com as duas revisões (flat). Lê o carimbo com `carimboDaRevisao` antes da
    transação. Depois do commit: `notificarReemissao`, `revalidatePath` igual ao das outras ações do ciclo.
  - `HistoricoRevisao.reemissoes: { em: string; motivo: string | null; deVersao: number; paraVersao: number }[]`, lido
    dos `DocumentoEvento` `revisao_reemitida` das revisões do documento, numa consulta.

Diálogo: título "Reemitir como R00". Corpo, nesta ordem:
- lista das trocas no formato `PDF  X.pdf → v2`;
- os `problemas` da prévia, se houver, com o botão desabilitado;
- a caixa "O carimbo não pôde ser lido. Reemitir mesmo assim?", quando `carimboIlegivel`;
- o campo Motivo, obrigatório;
- o aviso "Link público, portal e QR passam a servir os arquivos novos. A R01 deixa de existir."

Botão: "Reemitir". O histórico mostra o selo `Reemitida dd/mm/aaaa · v1 → v2` com o motivo no `title`.

- [ ] **Step 1:** Testes em `acoes.test.ts`:
  - administrador, em andamento, anterior publicada → item com rótulo `"Reemitir como R00…"`;
  - anterior bloqueada → `desabilitado === MOTIVO_BLOQUEADA`;
  - `podeReemitir: false` → item ausente;
  - anterior `arquivado` → item ausente;
  - `escolhaDoCiclo("ciclo:reemitir")` → `{ tipo: "reemitir" }`.
- [ ] **Step 2:** Rodar. Esperado: FALHA.
- [ ] **Step 3:** Implementar o descritor, os campos novos de `CicloDaLinha`, as actions, o aviso e a tela.
  `EscolhaCiclo` fica exaustivo em todo `switch`/`if` que o consome (o `tsc` acusa).
- [ ] **Step 4:** `npx vitest run src/modules/uploads` verde. `npm run lint` sem erro nos arquivos tocados.
- [ ] **Step 5:** Commit `feat(arquivos): reemitir como R00 no menu do documento`.

### Task 5: Smoke, documentação e auditoria final

**Files:**
- Create: `scripts/smoke-reemissao-revisao.ts` (modelo: `scripts/smoke-ciclo-documental.ts`, tag `SMKREEMIT_*`)
- Modify: `package.json` (`"smoke:reemissao-revisao": "tsx --tsconfig tsconfig.server.json scripts/smoke-reemissao-revisao.ts"`)
- Modify: `CLAUDE.md` (linha do smoke na lista de comandos; um parágrafo curto no bloco do ciclo documental)
- Modify: `docs/manual/` (página do ciclo documental: "Reemitir uma revisão publicada") e `docs/manual/novidades.md`

**Interfaces:**
- Consumes: `reemitirNoBanco`, `problemasDaReemissao`, `situacaoDaReemissao` (Task 3); `publicarNoBanco`,
  `enviarParaAnaliseNoBanco` (`service.ts`); `conteudoPublicoPorToken` (link público).

O smoke monta um documento com R00 publicada (PDF + DWG) e "enviado ao cliente". Usa `carimbo: null` para não
depender de PDF real; a leitura de carimbo já tem cobertura no smoke do ciclo. Depois cria a R01 em andamento e
confere:
- caso feliz: a R00 fica `ultimaVersao` 2, com os uploads v2 vigentes e validados; os v1 ficam com `substituidoPorId`;
  a R01 não existe mais; o evento `revisao_reemitida` está na R00; os eventos da R01 passaram para a R00; o link
  público serve os ids novos;
- R01 com v1 e v2 internas: todas vão para a R00, e só a vigente substitui (Review Focus 1);
- recusas, cada uma com a frase: R00 bloqueada; formato novo (XLSX); PDF idêntico; R01 em análise; anterior arquivada;
- não administrador: verificado no teste da action (`ehAdminDoCiclo`), não no smoke;
- corrida: duas `reemitirNoBanco` com `Promise.allSettled` → exatamente uma `fulfilled`, e a R00 termina com
  `ultimaVersao` 2 (Review Focus 3);
- limpeza de tudo no fim.

- [ ] **Step 1:** Escrever o smoke.
- [ ] **Step 2:** `npm run smoke:reemissao-revisao`. Esperado: todas as linhas `[OK]`.
- [ ] **Step 3:** Documentação (CLAUDE.md, manual, novidades).
- [ ] **Step 4:** Ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: escreve em revisão publicada). Inclui
  lint, test, build e a verificação em tela com prints em `prints-auditoria/2026-12-22_reemissao/`.
- [ ] **Step 5:** Commit `test(arquivos): smoke da reemissão e documentação`.
