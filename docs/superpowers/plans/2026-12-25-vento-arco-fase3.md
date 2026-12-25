# Vento em cobertura em arco (fase 3) e aprovação do RT nas leituras de tabela — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Duas entregas.
- Nas três ferramentas de vento em estruturas (galpão, cobertura isolada e arco), toda interpolação, extrapolação e extensão de
  tabela vira uma lista de **leituras**. O RT precisa aprovar essa lista antes de exportar, com justificativa quando há
  extrapolação ou extensão.
- Calculadora e estudo "Vento — cobertura em arco" (NBR 6123:2023, 6.2.3, e a extensão de 7.2 para o arco aberto).

**Architecture:**
- O tipo comum `Leitura` e as regras de aprovação ficam em `estruturas/leituras.ts`, puro.
- Galpão e cobertura isolada ganham uma função própria `leiturasDo…(e)`, e o resultado deles não muda (os snapshots seguem).
- O arco é uma chave nova em `estruturas/arco/`. O motor dele faz a cobertura (Tab. 15–17, Tab. 25 equivalente, seis barras) e
  chama o galpão para as paredes do fechado, com a opção nova `soParedes`. As leituras do arco saem no próprio resultado.
- Estudo: um item conferido novo, `leituras_tabela`, com justificativa.
- Calculadora: `entradasJson.aprovacaoLeituras`, conferida também no servidor (memória e DXF).

**Tech Stack:** TypeScript, Next 15, Zod (só em `*-schema.ts`), vitest, `lib/dxf.ts` (R12), memória `MemoriaDoc` (PDF/DOCX/XLSX).

**Spec:** [docs/superpowers/specs/2026-12-24-vento-arco-design.md](../specs/2026-12-24-vento-arco-design.md), filha de
[2026-12-22-vento-estruturas-metalicas-design.md](../specs/2026-12-22-vento-estruturas-metalicas-design.md).
- Fonte das contas: a norma em `docs/engenharia/referencias/NBR 6123-2023.pdf`, fora do git.
  - 6.2.3, Fig. 7 e Tab. 15: pág. 48 do arquivo.
  - Tab. 16 e 17: pág. 49–50.
  - 7.2 e Tab. 25: pág. 61–63.
  - Os valores estão transcritos no spec §4.3, §5 e no resumo abaixo.
- Modelos do trabalho: os planos `2026-12-22-vento-galpao-fase1.md` e `2026-12-23-vento-cobertura-isolada-fase2.md`, com os
  arquivos que eles citam.

**Tab. 15 (6 partes iguais em ângulo, a partir do barlavento), transcrita no spec:**

| f/ℓ2 | h/ℓ2 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| 1/5 | 0 | +0,3 | −0,3 | −0,6 | −0,7 | −0,6 | −0,2 |
| 1/5 | 1/8 | −0,5 | −0,5 | −0,7 | −0,7 | −0,5 | −0,2 |
| 1/5 | 1/4 | −0,9 | −0,6 | −0,8 | −0,8 | −0,4 | −0,2 |
| 1/5 | 1/2 | −1,2 | −0,7 | −0,9 | −0,8 | −0,3 | −0,2 |
| 1/5 | 1 | −1,4 | −0,8 | −0,9 | −0,9 | −0,4 | −0,4 |
| 1/5 | 5 | −1,8 | −1,0 | −1,1 | −1,2 | −0,8 | −0,7 |
| 1/10 | 1/8 | −1,0 | −0,4 | −0,4 | −0,4 | −0,4 | −0,3 |
| 1/10 | 1/4 | −1,2 | −0,5 | −0,4 | −0,4 | −0,4 | −0,3 |
| 1/10 | 1/2 | −1,5 | −1,0 | −0,7 | −0,5 | −0,4 | −0,3 |
| 1/10 | 1 | −1,6 | −1,0 | −0,8 | −0,6 | −0,4 | −0,3 |

- Tab. 16 (vento paralelo à geratriz): quatro faixas iguais de a/4 a partir do barlavento: A1+A2 −0,8, B −0,6, C −0,3, D1+D2 −0,2.
- Tab. 17: A1 e D1 = −1,8, em faixas de 0,1·b nas duas extremidades do comprimento a.

## Global Constraints

- **Chaves persistidas nunca mudam:** `vento-arco-nbr6123-2023` (registry), `vento_arco` (`EstudoProjeto.tipo`) e o item
  `leituras_tabela`. Os campos do documento são em português. Campo novo entra com `.default(...)`.
- **Ordem dos itens conferidos:** `leituras_tabela` entra no FIM de `ITENS_CONFIRMAVEIS`. A ordem dos itens antigos não muda.
- **Motor puro:** sem Prisma, sem `server-only`, sem Next e sem Zod fora de `*-schema.ts`. O guarda `zod-fora-do-cliente`
  vale.
- **Galpão e cobertura não mudam de número:** `versaoCalc` não sobe, e os snapshots do galpão (`__snapshots__`) passam sem
  regenerar. A única mudança de valor é o atrito por pórtico da cobertura (Task 2).
- **Unidades:** entrada em m, pressão no motor em N/m². Tela e memória mostram kN/m², kN/m e kN, com tf entre parênteses
  (`tf = kN × 0,101972`).
- **Sinais:**
  - Tab. 15, 16 e 17 com cpi: c = cpe − cpi, p = c·q; positivo = sobrepressão, empurra a superfície (4.2.4).
  - Caso para baixo: positivo = ↓ comprime a cobertura, a convenção da fase 2.
  - A saída sempre escreve o sentido em palavras.
- **Eixos do arco** (os do galpão):
  - X ao longo de a (geratriz), Y ao longo de b (vão).
  - 0° = +X (paralelo à geratriz), 90° = +Y; a parte 1 é a de y = 0 em 90° e a de y = b em 270°.
  - φ = ângulo da normal EXTERNA da corda com a vertical, positivo para +Y; na parte 1 (y < b/2), φ < 0.
  - Componentes de uma carga normal w (positiva = sobrepressão): Fh = −w·sen φ (positivo = +Y) e Fv = w·cos φ (positivo = para
    baixo).
- **q:** sempre no topo, z = h + f (D8).
  - Estrutura (pórtico, panos, atrito, abas): classe escolhida.
  - Telhas e terças: classe A, com o 0,92·S3 opcional (`qVedacao`).
- **Cada caso é independente:** direção × cpi, e o caso para baixo à parte. A envoltória sai só nos esforços (pórtico e
  terças).
- **Pendências:** toda pendência bloqueia memória e DXF, também no servidor (`MemoriaBloqueadaError`). A falta da aprovação das
  leituras é uma pendência como as outras.
- **Textos exatos** (copiar verbatim do spec):
  - item: "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico";
  - faixa: "Resultados preliminares: falta a aprovação do RT para as leituras de tabela";
  - caixa da calculadora: "Ciente e aprovo como responsável técnico";
  - memória: "Ciente e aprovado pelo responsável técnico: <nome>, em <data>";
  - extensão do aberto: o parágrafo do spec §5.1;
  - textos do caso para baixo: spec §5.2.
- **Justificativa:** até 2000 caracteres. É obrigatória, com pelo menos 20 caracteres sem os espaços das pontas, quando a lista
  tem `extrapolacao` ou `extensao`.
- **vitest:** rodar pelo PowerShell (`Set-Location C:\SENA_ADM\SENAHUB\SENAHub-remake; npx vitest run <arquivo>`). Pelo Git
  Bash o vitest quebra.
- **Commits:** Conventional em pt-BR, `git add` arquivo por arquivo, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Trabalho no branch `dev`, na pasta principal. Outra sessão
  trabalha na mesma pasta: nunca pare o dev server dela, nunca faça stage dos arquivos dela
  (`docs/superpowers/specs/2026-12-23-vento-galpao-leitura-ifc-design.md` e
  `docs/SenaHub link de arquivos do cliente (proposta visual).html`).

## Decisões deste plano (registrar na ficha de validação, Task 12)

1. **Terças e telhas usam q classe A** (D8). O spec §7 dá a terça do `vento2` com o q da estrutura (0,52, classe B),
   −1,456 kN/m. O teste usa −1,12 × qVedacao × 2,5, e a ficha registra a diferença, como fez a fase 2 nas vedações.
2. **Panos:** cada pano é um retângulo parte × trecho de x.
   - 90°/270°: um trecho, de 0 a a, então seis panos.
   - 0°/180°: as quatro faixas da Tab. 16, então 24 panos, com o mesmo valor nas seis partes de uma faixa.
   - Os panos da Tab. 17 são das telhas e terças, nunca do pórtico, e saem à parte.
3. **Leituras da Tab. 15:** uma por parte (`tab15.p1` … `tab15.p6`). O tipo de uma leitura é o mais grave das duas direções
   (h/b e f/b), na ordem `extensao` > `extrapolacao` > `interpolacao` > `entre_linhas`.
4. **Nós das terças no arco:** nós em s = 0, e, 2e, …, e no outro arranque (s = comprimento do arco), ao longo do arco. Cada
   nó leva a integral da carga normal na sua faixa de influência (meio caminho até os vizinhos). Fh e Fv são a soma vetorial
   dos pedaços, cada pedaço com o φ da sua parte.
5. **Fechado com a < b:** as paredes saem do galpão com os eixos trocados (a′ = b, b′ = a, direção d′ = d + 90°). As colunas do
   pórtico do arco são sempre as paredes y = 0 e y = b do arco, seja qual for a superfície do galpão que corresponde a elas.
6. **Atrito do fechado:** `atrito()` do galpão (6.1.5) sobre a geometria das paredes, com cobertura `duas_aguas`. O Ct é entrada
   do fechado, como no galpão.
7. **Calculadora:** a aprovação grava `por` com o nome do usuário da sessão. A página passa esse nome ao formulário (prop
   `usuarioNome`).

## Review Focus

- **Geometria exatamente nas linhas da Tab. 15** (f/b = 1/10 ou 1/5; h/b = 1/8, 1/4, 1/2, 1): não gera leitura. Logo ao lado
  (h/b = 0,126), gera `interpolacao`. f/b = 0,1 com h/b = 0 dá `extrapolacao`, e f/b = 1/5 com h/b = 0 não gera leitura.
  Testes na Task 5.
- **Aprovação dada e depois a geometria ou o caso para baixo muda:** a aprovação caduca e o item volta a pendente, no estudo e
  na calculadora. Trocar só a justificativa não caduca. Testes nas Tasks 3, 4 e 11.
- **Lista de leituras vazia:** galpão com a/b = 1,5 e θ tabelado não ganha item nem pendência nenhuma, e a memória não traz a
  seção de leituras. Testes nas Tasks 1, 3 e 4.
- **f = b/2 (semicírculo), h = 0, a no limite 0,5·b ou 3·b:** o motor não quebra (R = b/2, α0 = 90°). A borda do campo dos
  ensaios é estrita, então gera `extrapolacao`. Testes nas Tasks 5 e 6.
- **Documento ou entradas adulterados** (assinatura certa e justificativa vazia com extrapolação): o servidor recusa a
  memória e o DXF. Testes nas Tasks 3 e 4.

---

### Task 1: Tipo comum das leituras e regras de aprovação

**Files:**
- Create: `src/modules/ferramentas/calc/vento/estruturas/leituras.ts`
- Create: `src/modules/ferramentas/calc/vento/estruturas/leituras-schema.ts` (Zod da aprovação na calculadora)
- Test: `estruturas/leituras.test.ts`

**Interfaces:**
- Produces:
  - `type TipoLeitura = "interpolacao" | "entre_linhas" | "extrapolacao" | "extensao"`;
  - `type Leitura = { chave: string; tabela: string; tipo: TipoLeitura; grandeza: string; entrada: string; base: string; resultado: string; texto?: string }`.
    `texto` é a frase por extenso das extensões.
  - `juntarLeituras(...listas: Leitura[][]): Leitura[]`: tira as repetidas pela `chave` e guarda a primeira.
  - `tipoMaisGrave(a: TipoLeitura, b: TipoLeitura): TipoLeitura`;
  - `exigeJustificativa(ls: Leitura[]): boolean`: alguma `extrapolacao` ou `extensao`;
  - `valorDasLeituras(ls: Leitura[]): unknown`: o valor que a assinatura cobre, `[{ chave, tipo, entrada, resultado }]`;
  - `type AprovacaoLeituras = { assinatura: string; por: string; em: string; justificativa?: string }`;
  - `assinaturaDasLeituras(ls: Leitura[]): string` = `assinaturaDoItem("leituras_tabela", valorDasLeituras(ls))`
    (`calc/vento/confirmacoes.ts`);
  - `motivoParaAprovarLeituras(ls: Leitura[], justificativa: string): string | null`:
    - null quando pode aprovar;
    - senão `"Escreva a justificativa (mínimo de 20 caracteres): há extrapolação ou extensão de norma."`;
  - `situacaoDasLeituras(ls: Leitura[], ap: AprovacaoLeituras | undefined): "sem_leituras" | "aprovado" | "pendente" | "mudou" | "sem_justificativa"`;
  - `PENDENCIA_LEITURAS = "Aprove as interpolações, extrapolações e extensões (responsável técnico)."`;
  - `pendenciaDasLeituras(ls, ap): Pendencia | null`: `codigo "nao_confirmado"`, `alvo "leituras_tabela"`, null só em
    `sem_leituras` e `aprovado`;
  - `aprovacaoLeiturasSchema` (em `leituras-schema.ts`):
    `z.object({ assinatura: z.string().max(200_000), por: z.string().max(200), em: z.string().max(40), justificativa: z.string().max(2000).optional() })`.
- Modify `calc/vento/confirmacoes.ts`:
  - `"leituras_tabela"` no fim de `ItemConfirmavel` e de `ITENS_CONFIRMAVEIS`;
  - `ROTULO_ITEM_CONFIRMAVEL.leituras_tabela` = o texto exato das Global Constraints;
  - `Confirmacao` ganha `justificativa?: string`.

- [ ] **Step 1: Testes que falham:**
  - `juntarLeituras` com duas `chave` iguais guarda uma;
  - `tipoMaisGrave("interpolacao", "extrapolacao")` = "extrapolacao";
  - `motivoParaAprovarLeituras` com uma `extensao`:
    - "  curta  " → a frase;
    - 20 caracteres → null;
  - com só `interpolacao` e justificativa vazia → null;
  - `situacaoDasLeituras([], undefined)` = "sem_leituras";
  - aprovação com a assinatura de outra lista → "mudou";
  - assinatura certa, extrapolação e justificativa vazia → "sem_justificativa";
  - mudar só o `texto` ou a `base` de uma leitura não muda a assinatura;
  - `ITENS_CONFIRMAVEIS.at(-1)` = "leituras_tabela", e os 12 itens anteriores seguem na mesma ordem.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/leituras.test.ts src/modules/ferramentas/calc/vento`
  → os novos FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** o mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): leituras de tabela e regra de aprovação do RT`.

---

### Task 2: Leituras do galpão e da cobertura isolada; atrito da cobertura pela largura de influência

**Files:**
- Create: `estruturas/galpao/leituras.ts`, `estruturas/cobertura-isolada/leituras.ts`
- Modify: `estruturas/cobertura-isolada/complementos.ts`, `calcular.ts`, `memoria.ts`, `src/components/ferramentas/vento/cobertura-resultado.tsx`
- Test: `galpao/leituras.test.ts`, `cobertura-isolada/leituras.test.ts`, `cobertura-isolada/complementos.test.ts`,
  `cobertura-isolada/calcular.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `leiturasTab6(hb: number, ab: number): Leitura[]`;
  - `leiturasCpi(c: CondicaoCpi): Leitura[]`;
  - `leiturasDoGalpao(e: EntradaGalpao, opcoes?: { semParedes?: boolean }): Leitura[]`, que junta Tab. 6 (sem `semParedes`),
    Tab. 7/8/9 conforme a cobertura, e o cpi;
  - `leiturasDaCobertura(e: EntradaCobertura): Leitura[]`:
    - método 1: lista vazia (Tab. 24/25 são fórmula);
    - método 2: `leiturasDoGalpao(paraGalpao(e), { semParedes: true })`, mais a leitura `extensao` `cob.tg007` quando o
      método vem de "θ fora da Tab. 25" (o `motivo` vai para o `texto`);
  - `atrito722(q: number, a: number, b: number, posicoes: PosicaoPortico[]): { ft: number; porPortico: { x: number; largura: number; ft: number }[] }`,
    em N, com `ft` do pórtico = Ft × largura ÷ a;
  - `AtritoCobertura = { direcao: 0 | 180; q: number; ft: number; porPortico: { x: number; largura: number; ft: number }[] }`.
- O que gera leitura, lido em `coeficientes.ts`:
  - Tab. 6: a/b entre 1,5 e 2 (`interpolacao`, `tab6.ab`); A3B3 com a/b entre 1 e 2 (`interpolacao`, `tab6.a3b3`);
    a/b > 4 (`extrapolacao`, `tab6.ab4`, no lugar do aviso `AVISO_TAB6_AB_ACIMA_DE_4`, que sai do resultado só quando a
    leitura existe — a frase do aviso vira o `texto`).
  - Tab. 7: Ce com θ fora das linhas (`interpolacao`, `tab7.ce`); IJ com a/b entre 1 e 2 (`tab7.ij`); cpe médio com θ fora
    das linhas (`entre_linhas`, `tab7.cpe`).
  - Tab. 8: o mesmo (`tab8.ce`, `tab8.ij`, `tab8.cpe`); uma água com θ < 5° pela Tab. 7 (`extensao`, `tab8.nota2`; o texto
    é o `AVISO_TAB8_ABAIXO_DE_5`).
  - Tab. 9: a/b entre 1 e 2 (`tab9.ab`); locais com a/b entre 1 e 2 pela figura de a/b = 2 (`extrapolacao`, `tab9.locais`,
    decisão 9 do galpão).
  - cpi de abertura dominante com a proporção fora de 1, 1,5, 2, 3 e 6 (`interpolacao`, `cpi.barlavento`).
- **Avisos:** os avisos que viram leitura saem da lista de avisos do resultado, para não aparecerem duas vezes. O
  `ResultadoGalpao` e o snapshot NÃO mudam: a troca é feita por quem mostra (memória e tela), com
  `avisosSemLeituras(avisos, leituras)`, exportada de `galpao/leituras.ts`.

- [ ] **Step 1: Testes que falham:**
  - `GALPAO_DE_TESTE` → as leituras esperadas pela geometria dele, com chave, tipo e base;
  - galpão de duas águas com a/b = 1,5, θ = 10° e cpi `quatro_faces` → lista vazia;
  - a/b = 5 → `tab6.ab4` `extrapolacao`;
  - uma água com θ = 3° → `tab8.nota2` `extensao`;
  - cpi `barlavento` proporção 2,5 → `cpi.barlavento` com resultado "0,55";
  - `COBERTURA_DE_TESTE` (método 2) → as leituras do galpão sem a Tab. 6;
  - cobertura de duas águas com i = 5% e h = 20 → contém `cob.tg007` `extensao`;
  - cobertura no método 1 → [];
  - `atrito722(526, 40, 30, posicoesDosPorticos(40, 5))`: ft = 315 600 N; pórticos das pontas Ft × 2,5/40, os outros
    Ft × 5/40; a soma de `porPortico` dá Ft;
  - espaçamento 6 em a = 40: a soma de `porPortico` dá Ft;
  - os testes do galpão, com o snapshot, seguem verdes sem regenerar.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas` → os novos FAIL, os antigos PASS (menos os
  testes do atrito da cobertura, que mudam aqui de propósito).
- [ ] **Step 3: Implementar.** A memória e a tela da cobertura mostram o atrito em duas linhas, "pórticos de extremidade" e
  "pórticos intermediários", agrupados pela largura.
- [ ] **Step 4:** o mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): leituras de tabela do galpão e da cobertura; atrito 7.2.2 pela largura de influência`.

---

### Task 3: Aprovação das leituras nos estudos de galpão e cobertura, e seção da memória

**Files:**
- Modify: `src/modules/estudos/vento/conteudo.ts` (`confirmacaoSchema` ganha `justificativa: z.string().max(2000).optional()`)
- Modify: `src/modules/estudos/vento-galpao/entrada-do-estudo.ts`, `src/modules/estudos/vento-cobertura-isolada/entrada-do-estudo.ts`
- Create: `src/modules/ferramentas/calc/vento/estruturas/memoria-leituras.ts`
- Modify: `estruturas/galpao/memoria.ts`, `estruturas/cobertura-isolada/memoria.ts`, `src/modules/estudos/memoria.ts`,
  `calc/vento/memoria.ts` (`ContextoMemoriaVento` ganha `leituras?: { lista: Leitura[]; aprovacao: { por: string; em: string; justificativa?: string } | null }`)
- Create: `src/components/ferramentas/vento/cartao-leituras.tsx`, compartilhado com a calculadora
- Modify: os editores `src/components/estudos/vento-galpao/editor.tsx` e `src/components/estudos/vento-cobertura-isolada/editor.tsx`
- Test: os `entrada-do-estudo.test.ts` dos dois estudos, `memoria-leituras.test.ts`, mais um caso em cada `memoria.test.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces, em cada `entrada-do-estudo.ts` (galpão e cobertura):
  - `leiturasDoEstudo(doc): Leitura[]`: [] enquanto a entrada tem problema, senão a função da Task 2;
  - `aprovarLeituras(doc, por: string, em: string, justificativa: string): ConteudoX`: lança `Error(motivo)` quando
    `motivoParaAprovarLeituras` recusa;
  - `entradaDoEstudo` acrescenta `pendenciaDasLeituras(leituras, doc.confirmacoes.leituras_tabela)`;
  - `confirmacoesValidas` acrescenta `leituras_tabela` quando aprovado;
  - `valoresConfirmaveis` NÃO recebe o item: ele tem regra própria.
- `secaoLeituras(lista: Leitura[], aprovacao: { por: string; em: string; justificativa?: string }): MemoriaSecao`:
  - título "Interpolações, extrapolações e extensões";
  - a tabela com tabela, tipo, grandeza, entrada, base e resultado;
  - a linha "Ciente e aprovado pelo responsável técnico: <nome>, em <data>";
  - a justificativa;
  - o `texto` das extensões por extenso.
  - Entra antes dos resultados, nas duas memórias.
  - Lista vazia: a seção não sai.
- `CartaoLeituras` (cliente, sem Zod):
  - props `{ leituras: Leitura[]; aprovacao?: AprovacaoLeituras; podeEditar: boolean; onAprovar(justificativa: string): void }`;
  - mostra a lista, a caixa e o campo de justificativa;
  - o botão fica desabilitado com a frase de `motivoParaAprovarLeituras`.
- No Resultado dos dois editores:
  - a faixa "Resultados preliminares…" enquanto a situação não é `aprovado` nem `sem_leituras`;
  - o `CartaoLeituras` ao lado da `ListaPendencias`.
- `etapaDoAlvo("leituras_tabela")` = "resultado".

- [ ] **Step 1: Testes que falham** (os dois estudos, com o estudo de teste de cada um):
  - documento completo sem aprovação → pendência `nao_confirmado` com `PENDENCIA_LEITURAS`;
  - `aprovarLeituras` com justificativa curta e extrapolação → lança a frase;
  - aprovado → pendência sai e `confirmacoesValidas` traz `leituras_tabela`;
  - mudar `a` depois de aprovar → a pendência volta;
  - mudar só a justificativa (gravar de novo a mesma assinatura) → segue aprovado;
  - documento com a assinatura certa e justificativa vazia, com extrapolação → a pendência segue (é o caso adulterado);
  - galpão sem leituras (a/b 1,5, θ 10°) → nenhuma pendência de leituras;
  - `memoriaGalpao` com leituras aprovadas contém "Ciente e aprovado pelo responsável técnico: Fulano, em";
  - sem leituras, não contém "Interpolações, extrapolações";
  - `confirmacaoSchema` aceita a justificativa e recusa 2001 caracteres.
- [ ] **Step 2:** `npx vitest run src/modules/estudos src/modules/ferramentas/calc/vento` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** o mesmo comando → PASS; `npm run lint`.
- [ ] **Step 5: Commit** `feat(estudos): aprovação do RT nas leituras de tabela do galpão e da cobertura isolada`.

---

### Task 4: Aprovação das leituras nas calculadoras de galpão e cobertura

**Files:**
- Modify: `src/modules/ferramentas/service.ts`:
  - os cases de memória `vento-galpao-nbr6123-2023` e `vento-cobertura-isolada-nbr6123-2023` leem
    `aprovacaoLeiturasSchema.optional().parse(entradas.aprovacaoLeituras)`;
  - recusam com `MemoriaBloqueadaError` quando `pendenciaDasLeituras` não é null, com a mesma frase das outras pendências;
  - passam a lista e a aprovação para a seção da Task 3.
- Modify: `src/modules/ferramentas/dxf/index.ts`, com a mesma recusa nos dois cases.
- Modify: `galpao-form.tsx`, `cobertura-form.tsx`, `galpao-resultado.tsx`, `cobertura-resultado.tsx` e o estado e montagem de
  entradas de cada um (`vento-galpao-tela.ts` e o da cobertura):
  - o estado guarda `aprovacaoLeituras`;
  - `entradas` leva `aprovacaoLeituras`, que entra no JSON salvo;
  - a pendência das leituras entra na `ListaPendencias` e no `motivoExportar`;
  - o `CartaoLeituras` fica no Resultado.
- Modify: `src/components/ferramentas/ferramenta-view.tsx` e `src/app/(dashboard)/ferramentas/[key]/page.tsx`, que passam
  `usuarioNome` (o nome do usuário da sessão) aos formulários de vento.
- Test: `src/modules/ferramentas/service.test.ts` ou o arquivo de teste de memória de vento já existente, e
  `dxf/vento-galpao.test.ts`.

**Interfaces:**
- Consumes: Tasks 1–3.
- O schema de entrada do galpão e da cobertura NÃO muda: `aprovacaoLeituras` é lida à parte, e o `z.object` já descarta a
  chave no parse.

- [ ] **Step 1: Testes que falham:**
  - `montarMemoria("vento-galpao-nbr6123-2023", entradas com leituras, sem aprovação)` → `MemoriaBloqueadaError` com
    `PENDENCIA_LEITURAS`;
  - com `aprovacaoLeituras` de assinatura certa (e justificativa, se exigida) → gera, e o doc contém a seção;
  - com a assinatura de outra geometria → recusa;
  - `documentoDxf` da cobertura no método 2 sem aprovação → recusa;
  - entradas sem leituras e sem aprovação → gera, como hoje.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** o mesmo comando → PASS; `npm run lint`.
- [ ] **Step 5: Em tela** (auditoria §13, dev server desta pasta na porta 3000, só se estiver livre):
  - na calculadora do galpão, um galpão com a/b = 1,8 mostra o cartão;
  - exportar fica bloqueado com a frase;
  - aprovar, salvar e baixar o PDF com a seção;
  - mudar a/b → pede de novo.
- [ ] **Step 6: Commit** `feat(ferramentas): aprovação do RT nas leituras nas calculadoras de galpão e cobertura`.

---

### Task 5: Arco — Tabelas 15, 16, 17 e geometria

**Files:**
- Create em `estruturas/arco/`: `tabelas.ts`, `geometria.ts`
- Test: `tabelas.test.ts`, `geometria.test.ts`

**Interfaces:**
- Produces:
  - `type Parte = 1 | 2 | 3 | 4 | 5 | 6`;
  - `tab15(fb: number, hb: number): { cpe: [number, number, number, number, number, number]; leituras: Leitura[] }`:
    - interpolação dupla: primeiro em h/b, linear, em cada linha de f/b; depois linear em f/b;
    - fora da região sem extrapolação (spec §4.3), usa a linha extrema mais próxima;
    - uma leitura por parte (`tab15.p1`…`p6`, decisão 3 deste plano), com a base em texto (ex.: "h/b 1/8 e 1/4; f/b = 1/10");
  - `TAB16 = { A: -0.8, B: -0.6, C: -0.3, D: -0.2 }` e `faixaTab16(x: number, a: number, barlaventoEmZero: boolean): "A" | "B" | "C" | "D"`;
  - `TAB17_LOCAL = -1.8`;
  - `type GeometriaArco = { a; b; h; f; R; alfa0: number; comprimentoArco: number; H: number; fb: number; hb: number; ab: number; partes: ParteGeo[] }`;
  - `type ParteGeo = { parte: Parte; s0: number; s1: number; corda: number; phi: number; y0: number; z0: number; y1: number; z1: number }`
    (φ em radianos, pela convenção das Global Constraints; s ao longo do arco a partir do arranque de y = 0);
  - `geometriaArco(a: number, b: number, h: number, f: number): GeometriaArco`, com R = (b²/4 + f²)/(2f),
    α0 = arcsen(b/(2R)) e seis partes iguais em ângulo;
  - `leituraCampoEnsaios(a: number, b: number): Leitura[]`: `extrapolacao` `campo.623` fora de 0,5·b < a < 3·b (estrito).

- [ ] **Step 1: Testes que falham:**
  - `tab15(0.1, 0.2).cpe` ≈ [−1.12, −0.46, −0.40, −0.40, −0.40, −0.30] (± 1e-9);
  - a leitura `tab15.p1` é `interpolacao`, com a base contendo "1/8" e "1/4";
  - `tab15(0.2, 0.25)` = a linha 1/5 – 1/4 exata, e `leituras` = [];
  - `tab15(0.2, 0)` = [+0,3, −0,3, −0,6, −0,7, −0,6, −0,2], sem leitura;
  - `tab15(0.1, 0)` = a linha 1/10 – 1/8, com todas as leituras `extrapolacao`;
  - `tab15(0.15, 2)`: a linha 1/10 usa h/b = 1 (extrapolação) e a 1/5 interpola entre 1 e 5. As leituras são `extrapolacao`.
    Valor da parte 1: média de −1,6 e (−1,4 + (1/4)·(−0,4)) = −1,55;
  - `tab15(0.3, 0.5)` = a linha 1/5 – 1/2, `extrapolacao`;
  - `tab15(0.05, 0.5)` = a linha 1/10 – 1/2, `extrapolacao`;
  - `tab15(0.1, 0.126)` → `interpolacao`;
  - `geometriaArco(40, 30, 6, 3)`: R = 39 ± 1e-9, H = 9, seis partes de ângulo 2α0/6, soma das cordas < comprimentoArco;
    φ da parte 1 < 0, φ da parte 6 = −φ da parte 1;
  - `geometriaArco(40, 30, 0, 15)` (semicírculo): R = 15, α0 = π/2, sem NaN;
  - `faixaTab16`: em a = 40 com o barlavento em x = 0, x = 9,99 → "A", x = 10 → "B", x = 39 → "D";
  - `leituraCampoEnsaios(15, 30)` → `extrapolacao` (a = 0,5·b); (40, 30) → []; (90, 30) → `extrapolacao`.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/arco` → FAIL.
- [ ] **Step 3: Implementar.** Fronteiras com tolerância 1e-9.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): tabelas 15 a 17 e geometria do arco`.

---

### Task 6: Arco — entrada, schema e regras

**Files:**
- Create em `estruturas/arco/`: `entrada.ts`, `entrada-schema.ts`, `regras.ts`, `arco-de-teste.ts`
- Test: `entrada-schema.test.ts`, `regras.test.ts`

**Interfaces:**
- Consumes: `EscolhasVento`, `CondicaoCpi` (`estruturas/tipos.ts`); `escolhasVentoForma`, `numero` (`galpao/entrada-schema.ts`).
- Produces:
  - `type CasoParaBaixo = { tipo: "tab25" } | { tipo: "informado"; partes1a3: number; partes4a6: number } | { tipo: "nenhum" }`;
  - `type EntradaArco = EscolhasVento & { condicao: "fechado" | "aberto"; a: number; b: number; h: number; f: number; espacamentoPorticos: number; tercasCobertura: number; tercasFechamento: number; cpi: CondicaoCpi; ct: 0.01 | 0.02 | 0.04; abas: { longitudinal: number; transversal: number }; casoParaBaixo: CasoParaBaixo }`.
    `tercasFechamento`, `cpi` e `ct` só são lidos no fechado; `abas` e `casoParaBaixo` só no aberto.
  - `entradaArcoSchema`, com defaults: `abas` 0/0, `casoParaBaixo { tipo: "tab25" }`, `ct` 0,01, `tercasFechamento` 0, `cpi`
    `quatro_faces`;
  - `problemasDoArco(e: EntradaArco): ProblemaDaEntrada[]`, no padrão de `problemasDoGalpao`:
    - a, b, f, espaçamento e terças da cobertura > 0;
    - h ≥ 0;
    - f ≤ b/2: "A flecha f não pode passar de b/2 (o arco seria mais que um semicírculo).";
    - informado: cada um de 0 a 3,0, pelo menos um > 0: "Informe um coeficiente maior que zero (ou escolha sem caso para baixo).";
    - fechado: terças de fechamento > 0;
    - categoria e o resto como no galpão;
    - NÃO exige a ≥ b;
  - `ARCO_DE_TESTE`: o `vento2` (fechado, a 40, b 30, h 6, f 3, pórticos 5, terças 2,5, fechamento 2, V0 30, S1 1, cat. II,
    S3 grupo "3", classe B, cpi `quatro_faces`, ct 0,01);
  - `ARCO_ABERTO_DE_TESTE` = o mesmo com `condicao: "aberto"` e `casoParaBaixo { tipo: "tab25" }`.

- [ ] **Step 1: Testes que falham:**
  - o schema aceita `ARCO_DE_TESTE`;
  - um documento sem `casoParaBaixo` vira `tab25`;
  - o schema recusa um tipo de caso desconhecido;
  - f = 16 com b = 30 → a frase da flecha; f = 15 passa;
  - h = 0 passa;
  - informado 0/0 → a frase; informado 3,1 → problema; informado 0,5/0 passa;
  - a = 20 com b = 30 passa.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run …/estruturas/arco` → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): entrada e regras do vento em arco`.

---

### Task 7: Arco — casos da cobertura, pórtico, panos, nós e terças

**Files:**
- Create em `estruturas/arco/`: `casos.ts`, `porticos.ts`, `tercas.ts`
- Test: `casos.test.ts`, `porticos.test.ts`, `tercas.test.ts`

**Interfaces:**
- Consumes: Task 5 e Task 6; `tab25` (`cobertura-isolada/tabelas.ts`); `casosDeCpi`; `qEstrutura`, `qVedacao`;
  `posicoesDosPorticos`.
- Produces:
  - `type PanoArco = { parte: Parte; x0: number; x1: number; c: number; pressao: number }` (decisão 2 deste plano);
  - `type CasoArco = { id: string; direcao: Direcao; tipo: "cpi" | "para_baixo"; cpi: number | null; rotulo: string; q: number; qVedacao: number; panos: PanoArco[] }`;
    - `id`: `${direcao}|${cpi}` (mesmo formato do galpão) ou `${direcao}|baixo`;
    - o caso para baixo existe só em 90° e 270°;
    - rótulos: "+0,8 — obstrução na borda de sotavento", "−0,3 — obstrução na borda de barlavento", "Para baixo — Tab. 25
      equivalente", "Para baixo — coeficientes informados"; no fechado, o rótulo de `casosDeCpi`;
  - `casosDaCobertura(e: EntradaArco, g: GeometriaArco): { casos: CasoArco[]; leituras: Leitura[]; pendencias: Pendencia[]; avisos: string[] }`:
    - aberto: cpi +0,8 e −0,3; leitura `ext.72` (`extensao`, com o texto do spec §5.1);
    - caso para baixo pela opção, com leitura `baixo` `extensao` e o texto do spec §5.2 que corresponde a ela;
    - `tab25` com tgθeq = 2f/b fora de 0,07–0,6 → pendência `entrada_incompleta`, `alvo "casoParaBaixo"`, com o texto do spec
      §5.2;
    - `tab25` → aviso do carregamento 2 por parte (D4).
  - `type BarraArco = Parte` (as seis cordas); `type CargaArco = { parte: Parte; w: number; fh: number; fv: number }` (kN/m
    por metro de corda);
  - `cargasDoPorticoArco(caso: CasoArco, p: PosicaoPortico, g: GeometriaArco): CargaArco[]`: a média ponderada das faixas de x
    na faixa [de, ate], × largura, ÷ 1000;
  - `gruposDePorticosArco(caso, posicoes, g): { porticos: number[]; largura: number; cargas: CargaArco[] }[]` (mesma regra de
    grupos do galpão, arredondada a 0,001);
  - `envoltoriaArco(casos, posicoes, g): { parte: Parte; max: number; min: number }[]`;
  - `type NoArco = { s: number; kN: number; fh: number; fv: number }`;
  - `nosDoArco(cargas: CargaArco[], g: GeometriaArco, espTercas: number): NoArco[]` (decisão 4 deste plano);
  - `type TercaArco = { s: number; parte: Parte | [Parte, Parte]; baixo: number; cima: number; baixoExtremo: number; cimaExtremo: number; governa: { baixo: string; cima: string } }`
    (kN/m, q classe A; "Extremo" = vão extremo com a ação local da Tab. 17 nos casos 0° e 180°, com o cpi do caso);
  - `tercasDoArco(casos, g, e): TercaArco[]`.

- [ ] **Step 1: Testes que falham** (`ARCO_DE_TESTE` e `ARCO_ABERTO_DE_TESTE`, com o q do motor ≈ 520 N/m² ± 5):
  - fechado, 90°, cpi 0: c da parte 1 = −1,12; a carga do pórtico interno na parte 1 = −1,12 × q × 5 ≈ −2,912 kN/m (± 0,03);
    com cpi −0,3, ≈ −2,132;
  - fechado, 0°, cpi 0: pórtico em x = 5 → c = −0,8 nas seis partes, ≈ −2,08 kN/m;
  - pórtico em x = 10 (de 7,5 a 12,5): c = média de A e B = −0,7;
  - 270° espelha 90°: a parte 1 de 270° = a parte 6 de 90°, com o Fh trocado de sinal;
  - aberto, 90°, cpi +0,8: c = [−1,92, −1,26, −1,20, −1,20, −1,20, −1,10]; cpi −0,3: [−0,82, −0,16, −0,10, −0,10, −0,10, 0];
  - aberto, caso para baixo `tab25`: c = +1,08 nas partes 1–3 e +0,10 nas 4–6; leitura `baixo` com "h < 0,5·ℓ2";
  - informado 0,5/0,2: pressão +0,26 / +0,104 kN/m² com q = 520, pórtico na parte 1 +1,30 kN/m;
  - `nenhum`: nenhum caso `para_baixo`, e a leitura diz "sem caso para baixo, por decisão do RT";
  - `tab25` com f = 0,9 (tg 0,06) → pendência com "a Tab. 25 não se aplica";
  - Fh/Fv: na parte 1 (φ < 0) com sucção (w < 0): Fh < 0 (para −Y, para fora) e Fv < 0 (para cima);
  - nós: a soma de `kN` dos nós = Σ w × corda de cada parte (± 1e-6); a soma de `fh` = Σ fh × corda;
  - terças: cada uma tem `baixo ≥ cima`; no aberto, a terça da parte 1 tem `cima` ≈ −1,92 × qVedacao × 2,5; nas terças de
    vão extremo, `cimaExtremo` ≤ (−1,8 − 0,8) × qVedacao × 2,5;
  - espaçamento 6 em a = 40: a soma das larguras dá 40.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run …/estruturas/arco` → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): casos, pórticos, nós e terças do arco`.

---

### Task 8: Paredes do fechado pelo galpão (`soParedes`), atrito, telhas e `calcularArco`

**Files:**
- Modify: `estruturas/galpao/casos.ts`, `zonas.ts`, `locais.ts`. Opção nova `soParedes` (4º parâmetro, padrão false), a
  contrária de `semParedes`: não lê as Tabelas 7/8/9 e deixa só as zonas e locais de parede e empena.
- Create em `estruturas/arco/`: `paredes.ts`, `complementos.ts`, `calcular.ts`
- Test: `galpao/so-paredes.test.ts`, `arco/paredes.test.ts`, `arco/calcular.test.ts`

**Interfaces:**
- Consumes: Tasks 5–7; `casosDeCarga`, `gruposDePorticos`, `envoltoriaDasBarras`, `nosDoPortico`, `tercasDoFechamento`,
  `atrito` (galpão); `abas`, `vedacoes`, `atrito722` (cobertura, Task 2); `leiturasTab6`, `leiturasCpi` (Task 2).
- Produces:
  - `paraGalpaoDasParedes(e: EntradaArco): { entrada: EntradaGalpao; trocouEixos: boolean }`:
    - `duas_aguas`, a′ = max(a, b), b′ = min(a, b), h;
    - inclinação `{ modo: "altura", valor: f }`;
    - `modoQ "topo"`, `cortes []`;
    - `cpi`, `ct` e as terças de fechamento do arco;
    - `altaTurbulencia: false`, `platibanda: 0`;
  - `paredesDoArco(e, g): { casos: CasoCarga[]; colunas: { caso: string; grupos: { porticos: number[]; cargas: CargaBarra[] }[] }[]; tercasFechamento: TercaDoFechamento[]; atrito: AtritoDaDirecao[]; leituras: Leitura[]; pendencias: Pendencia[]; avisos: string[] }`.
    Os ids dos casos e as direções já vêm nos eixos do ARCO (decisão 5 deste plano).
  - `type ResultadoArco = { condicao; geometria: GeometriaArco; q: Record<Direcao, { estrutura: FaixaQ; vedacao: FaixaQ }> | null; casos: CasoArco[]; paredes: ReturnType<typeof paredesDoArco> | null; porticos: { caso: string; grupos: … }[]; envoltoria; nos: { caso: string; grupo: number; nos: NoArco[] }[]; tercas: TercaArco[]; telhas: { geral: { pressao: number; succao: number }; extremo: { succao: number } }; atrito: …; abas: AbaDaDirecao[]; leituras: Leitura[]; pendencias: Pendencia[]; avisos: string[] }`;
  - `calcularArco(e: EntradaArco): ResultadoArco`:
    - entrada com problema → só pendências;
    - fechado: cobertura (Task 7) + paredes + atrito 6.1.5 + terças de fechamento; o pórtico junta as seis cordas e as duas
      colunas no mesmo caso (`id`);
    - aberto: atrito 7.2.2 por largura de influência (Task 2), abas, telhas pelo maior entre ±2,0·qVedacao e (−1,8 − 0,8)·qVedacao;
    - leituras: campo dos ensaios + Tab. 15 + (fechado) Tab. 6 e cpi + (aberto) extensão e caso para baixo, com
      `juntarLeituras`;
    - avisos fixos (spec §6): a orientação de 6.2.3, "só a seção circular está na norma", Tab. 18–20 fora; no aberto, as
      colunas fora e cada caso independente.

- [ ] **Step 1: Testes que falham:**
  - `calcularGalpao(GALPAO_DE_TESTE)` segue igual ao snapshot (a opção não mexe no padrão);
  - `casosDeCarga(e, g, false, true)` do `GALPAO_DE_TESTE`: zonas só `parede_*`/`empena_*`, pressões iguais às das mesmas
    zonas sem a opção;
  - `ARCO_DE_TESTE`:
    - paredes de 0° e 90° com os Ce de `ceParedes(0.2, 40/30)`;
    - leitura `tab6.a3b3`;
    - os casos de cpi −0,3 e 0;
  - arco fechado a = 20, b = 30 (`trocouEixos`):
    - os Ce das paredes são os de `ceParedes(6/20, 30/20)`;
    - a 90° do arco (vento perpendicular à geratriz) bate na parede y = 0, que é coluna do pórtico, com o Ce de barlavento
      (C da Tab. 6 do galpão girado);
    - os pórticos têm colunas;
  - `calcularArco(ARCO_ABERTO_DE_TESTE)`:
    - atrito Ft ≈ 312 kN (± 3, pelo q do motor), extremidades ≈ 19,5 kN e intermediários ≈ 39,0 kN;
    - telhas: sucção do vão extremo = −2,6 × qVedacao;
    - leituras contêm `ext.72`, `baixo` e `tab15.p1`;
    - `exigeJustificativa` = true;
  - `calcularArco(ARCO_DE_TESTE)`: leituras contêm `tab15.p1` e `tab6.a3b3`, sem `ext.72`;
  - entrada com f > b/2 → só a pendência, casos vazios.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas` → os novos FAIL, os antigos PASS.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** o mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): motor do vento em cobertura em arco`.

---

### Task 9: Memória de cálculo do arco

**Files:**
- Create: `estruturas/arco/memoria.ts`, `estruturas/arco/rotulos.ts`,
  `src/modules/ferramentas/memoria/diagramas/vento-arco-corte.ts` (corte com as seis partes e as setas do caso, como a página
  de validação)
- Test: `arco/memoria.test.ts`, `memoria/diagramas/vento-arco-corte.test.ts`

**Interfaces:**
- Consumes: `secaoVkQGalpao` (o modelo da seção de q), `montarMemoriaBase`, `ContextoMemoriaVento`, `secaoLeituras` (Task 3).
- Produces: `memoriaArco(e: EntradaArco, r: ResultadoArco, ctx: ContextoMemoriaVento, base: BaseMemoriaVento): MemoriaDoc`,
  com o subtítulo "Vento em cobertura em arco".
- Seções da spec-mãe §6.2, mais:
  - a seção de leituras;
  - o cartão "Método" (condição e, no aberto, o texto da extensão);
  - os casos com c por parte e o sentido escrito;
  - os pórticos por grupo (w, Fh, Fv por corda) e a envoltória;
  - os nós, as terças, as telhas, o atrito e as abas;
  - no fechado, as paredes e as terças de fechamento;
  - os avisos fixos.

- [ ] **Step 1: Testes que falham:**
  - a memória do `ARCO_DE_TESTE` aprovada contém "−1,12", "Tabela 15", "Ciente e aprovado pelo responsável técnico" e "R = 39";
  - a do aberto contém "Extensão interpretativa do item 7.2" e "Para baixo — Tab. 25 equivalente";
  - com `nenhum`, não contém "Para baixo —";
  - o corte tem seis valores escritos.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): memória do vento em cobertura em arco`.

---

### Task 10: DXF e calculadora do arco

**Files:**
- Create: `src/modules/ferramentas/dxf/vento-arco.ts`
- Modify: `src/modules/ferramentas/dxf/index.ts`. Case `"vento-arco-nbr6123-2023"`: parse por `entradaArcoSchema`, recusa
  com pendência ou sem aprovação das leituras (Task 4), `desenharArco(e, r)`.
- Modify: `src/modules/ferramentas/registry.ts`, com a entrada:
  - `key: "vento-arco-nbr6123-2023"`;
  - `nome: "Vento em cobertura em arco — NBR 6123:2023"`;
  - `disciplina: "Estrutural"`, `tipo: "completa"`;
  - `exportaveis: ["pdf","docx","xlsx","dxf"]`;
  - `versaoCalc: 1`, `exigeValidacao: true`, `assunto: "Vento"`.
- Modify: `service.ts` (cases de `resultado` e `montarMemoria`, com a aprovação como na Task 4), `ferramenta-view.tsx`,
  `guia-meta.ts`.
- Create:
  - `src/components/ferramentas/vento/arco-form.tsx`, no padrão de `cobertura-form.tsx`, com o campo "Caso para baixo" (três
    opções; no informado, dois números) só no aberto, e cpi, Ct e terças de fechamento só no fechado;
  - `arco-resultado.tsx`, com:
    - o cartão "Método";
    - o corte com as setas do caso escolhido;
    - pórticos, nós, terças, telhas, atrito, abas;
    - no fechado, paredes e terças de fechamento;
    - `ListaPendencias` e `CartaoLeituras`.
  - O estado da tela e a montagem das entradas ficam em `src/modules/ferramentas/vento-arco-tela.ts`, puro e sem Zod.
- Test: `dxf/vento-arco.test.ts`, `registry.test.ts`, `galeria.test.ts`, `vento-arco-tela.test.ts`

**Interfaces:**
- Produces: `desenharArco(e: EntradaArco, r: ResultadoArco): DxfDocumento`. Uma camada por caso (`CASO_90_0`, `CASO_90_BAIXO`
  …, pelo sanitizador de `nomeCamadaDoCaso`), com os panos de um vão e o texto "c sentido pressão".

- [ ] **Step 1: Testes que falham:**
  - DXF do aberto `tab25` → camadas `CASO_90_0_8`, `CASO_90_-0_3` (o sanitizador decide a grafia) e `CASO_90_BAIXO`;
  - DXF sem aprovação das leituras → `MemoriaBloqueadaError`;
  - registry com a chave e `assunto` Vento;
  - galeria com as quatro chaves de vento no mesmo grupo;
  - `vento-arco-tela`: estado vazio → entradas com `casoParaBaixo tab25`; a troca para fechado não manda as abas.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run src/modules/ferramentas` → PASS; `npm run lint`.
- [ ] **Step 5: Em tela** (dev server desta pasta na porta 3000, só se estiver livre):
  - o `vento2` fechado dá os números da Task 7;
  - trocar para aberto mostra o campo "Caso para baixo";
  - aprovar com justificativa, salvar, baixar PDF e DXF;
  - informado 0,5/0,2 muda o caso;
  - a 390×844 sem rolagem horizontal.
- [ ] **Step 6: Commit** `feat(ferramentas): calculadora de vento em cobertura em arco`.

---

### Task 11: Estudo `vento_arco`

**Files:**
- Create: `src/modules/estudos/vento-arco/`, com `constantes.ts`, `conteudo.ts`, `entrada-do-estudo.ts`, `salvar-memoria.ts`,
  `acoes.ts` e `lista.ts`, espelhando `estudos/vento-cobertura-isolada/`:
  - confirmáveis: v0, s1_*, escolhas (categoria, classe, S3, redução, condição e, no aberto, o caso para baixo com os
    coeficientes), cpi (só no fechado) e `leituras_tabela` (Task 3);
  - `alturaParaOTerreno` = h + f.
- Modify:
  - `estudos/acesso.ts` (`TIPOS_DE_ESTUDO`, `TIPOS_VENTO`, `FERRAMENTA_POR_TIPO`);
  - `estudos/tipos.ts` (rótulo "Vento — cobertura em arco", descrição "Abóbada cilíndrica (6.2.3), fechada ou aberta (7.2)");
  - `estudos/abas-novo-estudo.ts` (aba Estrutural, assunto Vento, `rotuloNoGrupo: "Cobertura em arco"`);
  - `estudos/memoria.ts`, `estudos/queries.ts`, a página do estudo.
- Create: `src/components/estudos/vento-arco/editor.tsx`, com as etapas Local, Terreno, Geometria, Escolhas e Resultado, o
  `ArcoResultado` da Task 10 e a faixa "Resultados preliminares…".
- Test: `conteudo.test.ts`, `entrada-do-estudo.test.ts`

- [ ] **Step 1: Testes que falham:**
  - vazio + categoria + classe + V0 + geometria → entrada válida;
  - documento sem `casoParaBaixo` → `tab25`;
  - trocar o informado de 0,5 para 0,6 depois de aprovar → `leituras_tabela` volta a pendente, e "escolhas" também;
  - fechado não confirma o caso para baixo;
  - `TIPOS_DE_ESTUDO` inclui `vento_arco`;
  - `abasDoNovoEstudo` põe "Cobertura em arco" no grupo Vento;
  - os testes do galpão, da cobertura e do edifício seguem verdes.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run src/modules/estudos src/modules/ferramentas` → PASS.
- [ ] **Step 5: Em tela:**
  - criar o estudo num projeto, confirmar os itens, aprovar as leituras, gerar a memória e salvar nos Documentos;
  - "Cobertura em arco" aparece no "Novo estudo" para quem tem `ferramentas:gerir`.
- [ ] **Step 6: Commit** `feat(estudos): estudo de vento em cobertura em arco`.

---

### Task 12: Smokes, fichas, documentação e auditoria

**Files:**
- Create: `scripts/smoke-vento-arco.ts` + `"smoke:vento-arco"` no `package.json` (modelo:
  `scripts/smoke-vento-cobertura-isolada.ts`). As checagens do spec §6:
  - o `vento2` fechado gravado e relido;
  - um caso aberto;
  - a recusa com a aprovação das leituras pendente;
  - a recusa de aprovação sem justificativa com extrapolação;
  - o informado gravado e relido;
  - a aprovação que caduca quando muda a geometria e quando muda um coeficiente;
  - o PDF nos arquivos;
  - limpa o que criou.
- Modify: `scripts/smoke-vento-galpao.ts` e `scripts/smoke-vento-cobertura-isolada.ts`: aprovam as leituras antes do PDF e
  conferem a recusa sem a aprovação.
- Create: `docs/engenharia/validacao/vento-arco-nbr6123-2023.md` (padrão das fichas anteriores):
  - Tab. 15–17 transcritas com a página;
  - D1–D14 do parecer e as decisões do dono (spec §9);
  - as decisões minhas do spec §9;
  - as decisões 1–7 deste plano;
  - o `vento2` com os números do motor ao lado;
  - linha de assinatura em branco.
- Modify: as fichas do galpão e da cobertura isolada, com a seção "Leituras de tabela e aprovação do RT" (lista do que gera
  leitura, Task 2) e, na da cobertura, o atrito por largura de influência (os números do `vento1` mudam: 19,73 kN nas
  extremidades e 39,45 kN nos intermediários).
- Modify:
  - `docs/manual/projetos/`: página "Estudo de vento — cobertura em arco", e a seção de aprovação das leituras nas páginas do
    galpão e da cobertura;
  - `docs/manual/novidades.md`;
  - `CLAUDE.md`: a linha de `estruturas/` cita `arco/` e `leituras.ts`, e o smoke entra na lista de comandos.
- [ ] **Step 1:** `npm run smoke:vento-arco`, `npm run smoke:vento-galpao` e `npm run smoke:vento-cobertura-isolada` → "OK" em
  todas as checagens.
- [ ] **Step 2:** `npm run lint`; `npx vitest run --maxWorkers=6` (PowerShell); `npm run build` (sem `next dev` desta pasta
  rodando).
- [ ] **Step 3:** ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` no nível 3: prints em `prints-auditoria/2026-12-25_vento-arco/`,
  com `LEIAME.md` e relatório em pt-BR.
- [ ] **Step 4: Commits** `test(ferramentas): smokes e fichas de validação do arco e das leituras` e
  `docs(ferramentas): manual do vento em arco e da aprovação das leituras`.

O tipo só vai à equipe quando o engenheiro assinar a ficha. Isso é com o dono, fora deste plano.
