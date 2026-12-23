# Vento em cobertura isolada (fase 2) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Calculadora e tipo de estudo "Vento — cobertura isolada" (NBR 6123:2023, 7.2). Dentro do campo, o cálculo usa as
Tabelas 24/25. Fora do campo, ou com obstrução, usa o galpão da fase 1 sem paredes, com cpi +0,8 / −0,3. As duas saídas
trazem atrito 7.2.2, abas 7.2.5, vedações ±2,0, memória e DXF.

**Architecture:**
- Motor puro novo em `src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/`. Ele decide o método e:
  - no método 1, calcula as tabelas;
  - no método 2, monta uma `EntradaGalpao` e chama `calcularGalpao(entrada, { semParedes: true })`.
- O galpão ganha a opção `semParedes`, que tira paredes, colunas, terças de fechamento e o atrito 6.1.5. O resultado do
  galpão com a opção desligada não muda.
- A chave nova é `vento-cobertura-isolada-nbr6123-2023` e o estudo novo é `vento_cobertura_isolada`. Os dois copiam a
  estrutura do galpão e reaproveitam os componentes dele.

**Tech Stack:** TypeScript, Next 15, Zod (só em `*-schema.ts`), vitest, `lib/dxf.ts` (R12), memória `MemoriaDoc` (PDF/DOCX/XLSX).

**Spec:** [docs/superpowers/specs/2026-12-23-vento-cobertura-isolada-design.md](../specs/2026-12-23-vento-cobertura-isolada-design.md),
filha de [2026-12-22-vento-estruturas-metalicas-design.md](../specs/2026-12-22-vento-estruturas-metalicas-design.md).
- Fonte das contas: a norma em `docs/engenharia/referencias/NBR 6123-2023.pdf` (fora do git).
- 7.2 está na pág. 61 do arquivo (49 impressa); Tab. 24 na pág. 62 (50); Tab. 25 na pág. 63 (51).
- As tabelas estão transcritas no spec §5.
- Para ver a página: extrair com `pdf-lib` e abrir com Read. O `pdftotext` embaralha as colunas.
- Modelo do trabalho: o galpão da fase 1 (plano `2026-12-22-vento-galpao-fase1.md`), com os arquivos que este plano cita.

## Global Constraints

- **Chaves persistidas nunca mudam:** `vento-cobertura-isolada-nbr6123-2023` (registry) e `vento_cobertura_isolada`
  (`EstudoProjeto.tipo`). Os campos do documento do estudo são em português. Campo novo entra com `.default(...)`.
- **Motor puro:** sem Prisma, sem `server-only`, sem Next e sem Zod fora de `*-schema.ts`. O guarda `zod-fora-do-cliente`
  vale.
- **Unidades:** entrada em m e graus, pressão no motor em N/m². Tela e memória mostram kN/m², kN/m e kN, com tf entre
  parênteses (`tf = kN × 0,101972`).
- **Sinais:**
  - Método 2: `p = (Ce − cpi)·q` (4.2.4).
  - Método 1: positivo = ↓ comprime a cobertura, negativo = ↑ levanta, nos dois carregamentos (decisão do dono 2).
  - A saída sempre escreve o sentido em palavras.
- **Casos independentes:** cada carregamento (método 1) e cada cpi (método 2) é um caso independente. A envoltória sai só nos
  esforços (pórtico e terças).
- **q:** sempre no topo, z = H = h + c.
  - Estrutura (panos, pórticos, atrito, abas): classe escolhida.
  - Vedação e terças: classe A, com o 0,92·S3 opcional.
- **Eixos:** os do galpão.
  - X ao longo de a (geratriz/cumeeira), Y ao longo de b = ℓ2.
  - 0° = +X (paralelo à geratriz), 90° = +Y (perpendicular).
  - Uma água: beiral alto em y = 0, h no beiral baixo (y = b).
- **h** = altura livre até a aresta horizontal mais baixa (7.2.1).
  - Campo da uma água: 0 ≤ tgθ ≤ 0,7.
  - Campo da duas águas: 0,07 ≤ tgθ ≤ 0,6.
  - Nos dois: `h ≥ 0,5·b` (igual conta como dentro).
- **Atrito 7.2.2:** `Ft = 0,5·q·a·b` nos dois métodos (decisão do dono 1).
- **Pendências:** toda pendência bloqueia memória e DXF, também no servidor (`MemoriaBloqueadaError`).
- **vitest:** rodar pelo PowerShell (`Set-Location C:\SENA_ADM\SENAHUB\SENAHub-remake; npx vitest run <arquivo>`). Pelo Git
  Bash o vitest quebra.
- **Commits:** Conventional em pt-BR, `git add` arquivo por arquivo, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Trabalho no branch `dev`, na pasta principal. Outra sessão
  trabalha na mesma pasta: nunca pare o dev server dela, nunca faça stage dos arquivos dela.

## Decisões deste plano (registrar na ficha de validação, Task 10)

1. **Cobertura com a < b no método 2:** o galpão só aceita a ≥ b, com a cumeeira ao longo de a. Trocar a e b mudaria a
   geratriz.
   - É pendência com o texto "a < b: o cálculo como edificação fechada (Tab. 7/8) pede a cumeeira ao longo da maior
     dimensão — confira a geometria".
   - O texto do galpão ("troque os valores") não aparece.
   - O método 1 aceita a < b.
2. **Uma água no método 1:** a pressão varia de uma borda à outra.
   - Os panos são as faixas entre terças, cada uma com o valor no meio dela (decisão do dono 4).
   - A primeira e a última faixa vão da borda até a terça.
   - Sem terças (distância ≥ largura da água), sai um pano só, com o valor médio.
3. **Pórtico no método 1:** cada pórtico recebe cp·q·largura de influência (`posicoesDosPorticos`). Os grupos são os pórticos
   de mesma largura, como no galpão. Na uma água, a barra tem carga trapezoidal (valor no início e no fim).
4. **Abas:** a carga é por metro de borda (pressão × altura da aba).
   - 90°/270°: a aba longitudinal de barlavento leva 1,3·q, a de sotavento 0,8·q, e as transversais 0,05·q.
   - 0°/180°: as transversais são as perpendiculares e as longitudinais as paralelas.
   - O q é o da estrutura em H.

## Review Focus

- **h exatamente igual a 0,5·b, e tgθ nas fronteiras** 0,07, 0,3, 0,4, 0,6, 0,7: dentro do campo (≥/≤). Em 0,4, os
  coeficientes das duas faixas coincidem. Testes nas Tasks 1 e 3.
- **Marcar ou desmarcar "pode haver obstrução" com a tela aberta:** o método troca, e a confirmação "obstrução" caduca.
  Testes na Task 3 (método) e na Task 9 (confirmação).
- **Terça exatamente na borda entre duas faixas da uma água, ou distância de terças maior que a água:** fica uma faixa só,
  sem faixa de largura zero. Teste na Task 4.
- **Espaçamento de pórticos que não divide a** (a = 40, s = 6): a soma das larguras dá a, e os grupos separam os pórticos
  das pontas. Teste na Task 4.
- **Galpão com `semParedes: false`:** o resultado é idêntico ao de hoje, inclusive memória e DXF. Teste na Task 2, comparando o
  `GALPAO_DE_TESTE` inteiro.

---

### Task 1: Tabelas 24 e 25

**Files:**
- Create: `src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/tabelas.ts`
- Test: `.../cobertura-isolada/tabelas.test.ts`

**Interfaces:**
- Produces:
  - `type Carregamento = 1 | 2`;
  - `type Bordas = { barlavento: number; sotavento: number }`: valor de cp com sinal, positivo = ↓;
  - `tab25(tg: number, c: Carregamento): { cpb: number; cps: number } | null`: null fora de 0,07 ≤ tg ≤ 0,6;
  - `tab24(tg: number, c: Carregamento, ventoDo: "alto" | "baixo"): Bordas | null`: null fora de 0 ≤ tg ≤ 0,7, e também no
    carregamento 2 com tg ≥ 0,3;
  - `const AVISO_TAB24_CARREG2_NULO = "Carregamento 2 nulo para tgθ ≥ 0,3 (Tab. 24)"`;
  - `sentido(cp: number): "↓ comprime a cobertura" | "↑ levanta a cobertura"`.
- Tab. 24 com sinal: ↓ é positivo e ↑ é negativo, pela tabela do spec §5.
  - Exemplo: carregamento 1, vento do lado alto → `{ barlavento: −2,0 (borda alta), sotavento: −tgθ }`.
  - "barlavento" é a borda por onde o vento entra.

- [ ] **Step 1: Testes que falham**
  - `tab25(0.141, 1)` ≈ `{ cpb: 0.938, cps: −0.077 }`, que o memorial imprime como 0,94 e −0,08.
  - `tab25(0.141, 2)` ≈ `{ cpb: −0.655, cps: −1.0 }`.
  - Teto: `tab25(0.6, 1).cpb` = 2,0 (2,4·0,6 + 0,6 = 2,04 → 2,0).
  - `tab25(0.5, 1).cps` = +0,7.
  - Continuidade em 0,4, nos dois carregamentos: `tab25(0.4 − 1e-9, c)` ≈ `tab25(0.4, c)`.
  - `tab25(0.06, 1)` = null e `tab25(0.61, 1)` = null.
  - `tab24(0.1, 1, "alto")` = `{ barlavento: −2.0, sotavento: −0.1 }`.
  - `tab24(0.1, 1, "baixo")` = `{ barlavento: +2.0, sotavento: +0.1 }`.
  - `tab24(0.1, 2, "alto")` = `{ barlavento: +2.0, sotavento: +0.1 }`.
  - `tab24(0.25, 2, "alto")` = `{ barlavento: +1.0, sotavento: +0.1 }` (6 − 5 e 0,6 − 0,5).
  - `tab24(0.25, 2, "baixo")` = `{ barlavento: −1.0, sotavento: −0.1 }`.
  - `tab24(0.3, 2, "alto")` = null.
  - `tab24(0.7, 1, "alto")` não é null; `tab24(0.71, 1, "alto")` = null.
  - `sentido(0.94)` = "↓ comprime a cobertura".
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/tabelas.test.ts` → FAIL
  (módulo inexistente).
- [ ] **Step 3: Implementar `tabelas.ts`.** Comparações de fronteira com tolerância 1e-9.
- [ ] **Step 4:** o mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): tabelas 24 e 25 da cobertura isolada`.

---

### Task 2: Galpão com a opção `semParedes`

**Files:**
- Modify: `estruturas/galpao/calcular.ts`, `casos.ts` (ou o filtro em `calcular.ts`), `porticos.ts`, `memoria.ts`,
  `src/modules/ferramentas/dxf/vento-galpao.ts`, `src/components/ferramentas/vento/galpao-resultado.tsx`.
- Test: `estruturas/galpao/sem-paredes.test.ts`, mais os testes atuais do galpão sem mudança.

**Interfaces:**
- Produces:
  - `calcularGalpao(entrada: EntradaGalpao, opcoes?: { semParedes?: boolean }): ResultadoGalpao`;
  - `ResultadoGalpao` ganha `semParedes: boolean`;
  - de `galpao/memoria.ts`, exportar `secaoVkQGalpao(e, r)` e `secaoEsforcosGalpao(e, r): MemoriaSecao` (as `secaoVkQ` e
    `secaoEsforcos` de hoje). As duas leem `r.semParedes`.
- Com `semParedes`:
  - os casos ficam só com zonas e locais de `agua_1`/`agua_2`;
  - o cpe médio de parede sai;
  - as barras `coluna_y0`/`coluna_yb` não aparecem em grupos, envoltória e nós;
  - `tercasFechamento = []` e `atrito = []`;
  - a memória e o DXF não desenham parede;
  - a tela (`galpao-resultado.tsx`) esconde as tabelas de parede, colunas e fechamento.

- [ ] **Step 1: Testes que falham** (`sem-paredes.test.ts`, com `GALPAO_DE_TESTE`):
  - `calcularGalpao(GALPAO_DE_TESTE)` deep-equal ao resultado de hoje mais `semParedes: false`. Guardar um snapshot vitest
    gerado ANTES da mudança: gerar, commitar o snapshot junto com este teste e só então mudar o código.
  - Com `{ semParedes: true }`:
    - nenhuma zona com `superficie` começando em `parede`/`empena`;
    - nenhuma barra `coluna_*` em `porticos`, `envoltoria` e `nos`;
    - `tercasFechamento` e `atrito` vazios;
    - pressões das zonas `agua_*` iguais às do cálculo sem a opção, caso a caso.
  - `memoriaGalpao` com `semParedes` não contém o texto "Parede".
  - `desenharGalpaoVento` com `semParedes` não tem entidade nas superfícies de parede.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/galpao src/modules/ferramentas/dxf` → os
  novos FAIL, os antigos PASS.
- [ ] **Step 3: Implementar** o filtro, as barras, a memória, o DXF e a tela.
- [ ] **Step 4:** o mesmo comando → tudo PASS, inclusive o snapshot.
- [ ] **Step 5: Commit** `feat(ferramentas): galpão sem paredes para a cobertura isolada`.

---

### Task 3: Entrada, geometria e escolha do método

**Files:**
- Create em `estruturas/cobertura-isolada/`:
  - `entrada.ts` (tipos);
  - `entrada-schema.ts` (Zod);
  - `regras.ts` (`problemasDaCobertura`);
  - `metodo.ts`;
  - `para-galpao.ts`;
  - `cobertura-de-teste.ts` (a entrada do `vento1`).
- Test: `metodo.test.ts`, `para-galpao.test.ts`, `entrada-schema.test.ts`.

**Interfaces:**
- Consumes:
  - `EscolhasVento`, `ModoInclinacao` (`estruturas/tipos.ts`, `galpao/entrada.ts`);
  - `thetaDaInclinacao`, `geometriaGalpao` (`galpao/geometria.ts`).
- Produces:
  - `type EntradaCobertura = EscolhasVento & { cobertura: "uma_agua" | "duas_aguas"; a; b; h; inclinacao; espacamentoPorticos; tercas: number; obstrucao: boolean; abas: { longitudinal: number; transversal: number } }`;
  - `type Metodo = { tipo: "tabelas" | "galpao"; motivo: string; avisos: string[] }`;
  - `metodoDaCobertura(e: EntradaCobertura): Metodo`;
  - `paraGalpao(e: EntradaCobertura): EntradaGalpao`, com:
    - `cpi: { tipo: "informado", valores: [0.8, -0.3], justificativa: "7.2.1 — obstrução a sotavento (+0,8) / a barlavento (−0,3)" }`;
    - `modoQ: "topo"`, `cortes: []`;
    - `tercasCobertura` e `tercasFechamento` = `e.tercas`;
    - `ct: 0.01`, `altaTurbulencia: false`, `platibanda: 0`;
  - `entradaCoberturaSchema`;
  - `COBERTURA_DE_TESTE`: o `vento1` (duas águas, a 40, b 30, h 7,5, θ 8°, pórticos 5, terças 2,5, V0 30, S1 1, cat. II,
    S3 grupo "3", classe B, sem obstrução, sem abas).
- Textos exatos do `motivo`:
  - `h = 7,5 m < 0,5·ℓ2 = 15 m — fora do campo das Tabelas 24 e 25 (7.2.1)`;
  - `pode haver obstrução sob ou junto à cobertura (7.2.1)`;
  - `θ fora da Tab. 25: calculado como edificação fechada (7.2.1), extensão a favor da segurança — confira`;
  - dentro do campo: `h = … ≥ 0,5·ℓ2 = … e tgθ = … dentro do campo da Tabela 24|25`.

- [ ] **Step 1: Testes que falham:**
  - `COBERTURA_DE_TESTE` → `galpao`, motivo com "7,5 m < 0,5·ℓ2 = 15 m".
  - h = 15, b = 30, θ 8° → `tabelas`; h = 14,99 → `galpao`.
  - `obstrucao: true` com h = 20 → `galpao`, motivo "obstrução".
  - Duas águas, i = 5% (tgθ 0,05), h = 20 → `galpao`, motivo "θ fora da Tab. 25".
  - Uma água, tgθ 0,5, h = 20 → `tabelas`.
  - Uma água, tgθ 0,75, h = 20 → `galpao`, motivo "θ fora da Tab. 24".
  - `paraGalpao(COBERTURA_DE_TESTE)` tem o cpi informado [0,8, −0,3] e `modoQ "topo"`.
  - O schema recusa h ≤ 0 e aceita abas 0.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada` → FAIL.
- [ ] **Step 3: Implementar.** `problemasDaCobertura` segue o padrão de `problemasDoGalpao` (números positivos, a e b,
  categoria), mas sem a regra a ≥ b.
- [ ] **Step 4:** o mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): entrada e método da cobertura isolada`.

---

### Task 4: Método 1 — panos, pórticos e terças pelas tabelas

**Files:**
- Create: `estruturas/cobertura-isolada/metodo-tabelas.ts`
- Test: `metodo-tabelas.test.ts`

**Interfaces:**
- Consumes:
  - `tab24`, `tab25`, `sentido` (Task 1);
  - `posicoesDosPorticos` (`galpao/porticos.ts`);
  - `qEstrutura`, `qVedacao` (`estruturas/q.ts`).
- Produces:
  - `type PanoTabela = { agua: "agua_1" | "agua_2"; v0: number; v1: number; cp: number; pressao: number }`
    (v ao longo de b, pressão em N/m², com sinal);
  - `type CasoTabela = { id: string; direcao: 90 | 270; carregamento: Carregamento; q: number; panos: PanoTabela[]; bordas: { agua: string; barlavento: number; sotavento: number }[] }`
    - `id` = `"${direcao}|C${carregamento}"`;
  - `type CargaAguaTabela = { barra: "agua_1" | "agua_2"; inicio: number; fim: number }` (kN/m nas pontas da barra; na duas
    águas, `inicio = fim`);
  - `casosTabela(e, g): { casos: CasoTabela[]; avisos: string[] }`;
  - `porticosTabela(casos, e): { caso: string; grupos: { porticos: number[]; largura: number; cargas: CargaAguaTabela[] }[] }[]`;
  - `envoltoriaTabela(...)`: maior ↓ e maior ↑ por barra;
  - `tercasTabela(casos, e, g): { posicao: number; baixo: number; cima: number; governa: { baixo: string; cima: string } }[]`
    (kN/m com q classe A).
- Panos da duas águas: um por água, com cpb na água de barlavento e cps na outra. A água de barlavento é `agua_1` (y < b/2)
  em 90° e `agua_2` em 270°.

- [ ] **Step 1: Testes que falham** (duas águas, a 40, b 30, h 16, θ 8°, demais do `vento1`):
  - 4 casos (90|C1, 90|C2, 270|C1, 270|C2).
  - Em 90|C1: `agua_1` cp 0,938 e `agua_2` cp −0,077.
  - A carga linear de um pórtico interno = cp·q·5.
  - Os pórticos das pontas têm largura 2,5 e formam outro grupo.
  - Espaçamento 6 em a = 40: soma das larguras = 40.
  - Uma água, b 10, θ 10° (tg 0,176), terças a 2,5 (água ≈ 10,15 m):
    - os panos têm as bordas nas terças;
    - cp do pano = interpolação linear no meio dele;
    - a carga do pórtico é trapezoidal, com `inicio` = 2,0·q·s na borda alta em 90|C1.
  - Terça a 2,5 com água de 2,0 → um pano só.
  - Terças: cada uma tem `baixo ≥ 0` e `cima ≤ 0`, com o caso que governa.
- [ ] **Step 2:** `npx vitest run …/cobertura-isolada/metodo-tabelas.test.ts` → FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): método das tabelas 24 e 25`.

---

### Task 5: `calcularCoberturaIsolada`, atrito, abas e vedações

**Files:**
- Create: `estruturas/cobertura-isolada/complementos.ts` (atrito 7.2.2, abas, vedações) e `calcular.ts`
- Test: `complementos.test.ts`, `calcular.test.ts`

**Interfaces:**
- Produces:
  - `atrito722(q, a, b, nPorticos): { ft: number; porPortico: number }` (N);
  - `abas(e, qPorDirecao): { direcao; borda; tipo: "perpendicular_barlavento" | "perpendicular_sotavento" | "paralela"; coef: 1.3 | 0.8 | 0.05; pressao; porMetro }[]`;
  - `vedacoes(qVedacao): { pressao: number; succao: number }`;
  - `type ResultadoCobertura = { metodo: Metodo; geometria: GeometriaGalpao; q: { estrutura: FaixaQ; vedacao: FaixaQ }; galpao: ResultadoGalpao | null; tabelas: { casos; porticos; envoltoria; tercas } | null; atrito: …; abas: …; vedacoes: …; pendencias: Pendencia[]; avisos: string[] }`;
  - `calcularCoberturaIsolada(e: EntradaCobertura): ResultadoCobertura`.
- No método 2, as pendências e avisos do galpão sobem para o resultado. Com a < b, sobe a pendência da decisão 1 no lugar
  da pendência do galpão.
- Avisos fixos:
  - "Colunas fora: a cobertura está sobre suportes de dimensões reduzidas (7.2)";
  - "Placas acima ou abaixo da cobertura (7.2.3) e reticulados expostos (7.2.4) não entram neste cálculo";
  - "Abas: valem para até 30° com a vertical (7.2.5.1)", só com aba > 0.

- [ ] **Step 1: Testes que falham** (`COBERTURA_DE_TESTE`, memorial `vento1`):
  - `metodo.tipo` = "galpao";
  - q estrutura = 526 N/m² ± 0,5, z = 9,61, S2 0,976;
  - caso 90° cpi +0,8: água de barlavento −0,99 kN/m² e carga −4,945 kN/m (± 0,005); a outra água −0,63 e −3,156;
  - caso 0° cpi −0,3: zona E/G −0,26 kN/m² e −1,315 kN/m;
  - atrito Ft = 315,63 kN ± 0,1 e 35,07 kN por pórtico (9 pórticos);
  - vedações = ±2,0 × `qVedacao` (classe A em H, ≈ ±1,10 kN/m²). O memorial dá ±1,05 porque usa o q da estrutura
    (classe B); a ficha registra a diferença, e a spec-mãe manda classe A para vedação;
  - abas longitudinais 0,5 m em 90° → barlavento 1,3·q·0,5 e sotavento 0,8·q·0,5;
  - a < b no método 2 → só a pendência da decisão 1;
  - entrada no método 1 → `galpao` null e `tabelas` com 4 casos.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run …/cobertura-isolada` → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): motor da cobertura isolada`.

---

### Task 6: Memória de cálculo

**Files:**
- Create: `estruturas/cobertura-isolada/memoria.ts`, `src/modules/ferramentas/memoria/diagramas/vento-cobertura-corte.ts`
  (corte com as setas do método 1: trapézio na uma água, uniforme por água na duas águas)
- Test: `memoria.test.ts`, `vento-cobertura-corte.test.ts`

**Interfaces:**
- Consumes:
  - `secaoVkQGalpao`, `secaoEsforcosGalpao` (Task 2);
  - `montarMemoriaBase`, `ContextoMemoriaVento`, `BaseMemoriaVento` (os mesmos de `galpao/memoria.ts`).
- Produces: `memoriaCoberturaIsolada(e, r, ctx, base): MemoriaDoc`, com subtítulo "Vento em cobertura isolada".
- Seções da spec-mãe §6.2. A 5 abre com o cartão "Método" (método e motivo). Depois:
  - método 2: as seções de esforços do galpão sem paredes;
  - método 1: panos por caso, com o sentido escrito, os pórticos por grupo, a envoltória ↓/↑ e as terças.
- Depois, nos dois métodos: atrito, abas, vedações. A seção 6 traz os limites e os avisos fixos.
- O método 1 **nunca** aparece quando o método é o 2, e o contrário também.

- [ ] **Step 1: Testes que falham:**
  - a memória do `COBERTURA_DE_TESTE` contém "7,5 m < 0,5·ℓ2 = 15 m", "−4,945" e "315,63";
  - não contém "Tabela 25" fora da seção de limites;
  - a memória de um caso do método 1 contém "↑ levanta a cobertura" e não contém "cpi";
  - o corte da uma água tem os dois valores de borda escritos.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): memória do vento em cobertura isolada`.

---

### Task 7: DXF

**Files:**
- Create: `src/modules/ferramentas/dxf/vento-cobertura-isolada.ts`
- Modify: `src/modules/ferramentas/dxf/index.ts`. Novo case `"vento-cobertura-isolada-nbr6123-2023"`, que:
  - faz o parse por `entradaCoberturaSchema`;
  - devolve `MemoriaBloqueadaError` com pendência;
  - funciona como o case do galpão.
- Test: `vento-cobertura-isolada.test.ts`

**Interfaces:**
- Produces: `desenharCoberturaIsolada(e: EntradaCobertura, r: ResultadoCobertura): DxfDocumento`.
  - Método 2: `desenharGalpaoVento(paraGalpao(e), r.galpao)`.
  - Método 1: uma camada por caso (`CASO_90_C1` …, pelo mesmo sanitizador de `nomeCamadaDoCaso`). Cada pano é um retângulo
    com o texto "cp ↓/↑ pressão", empilhados como no galpão (decisão 10 da fase 1).

- [ ] **Step 1:** testes que falham:
  - método 1 → 4 camadas `CASO_90_C1`, `CASO_90_C2`, `CASO_270_C1`, `CASO_270_C2`;
  - método 2 → as camadas do galpão sem parede.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** `npx vitest run src/modules/ferramentas/dxf` → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): DXF do vento em cobertura isolada`.

---

### Task 8: Calculadora avulsa

**Files:**
- Modify: `src/modules/ferramentas/registry.ts`. Entrada nova:
  - `key: "vento-cobertura-isolada-nbr6123-2023"`;
  - `nome: "Vento em cobertura isolada — NBR 6123:2023"`;
  - `disciplina: "Estrutural"`, `tipo: "completa"`;
  - `exportaveis: ["pdf","docx","xlsx","dxf"]`;
  - `versaoCalc: 1`, `exigeValidacao: true`, `assunto: "Vento"`.
- Modify: `src/modules/ferramentas/service.ts` (os cases de `resultado` e `montarMemoria`, como os do galpão nas linhas ~414
  e ~640), `src/components/ferramentas/ferramenta-view.tsx` (dispatch) e `src/modules/ferramentas/guia-meta.ts` (guia).
- Create:
  - `src/components/ferramentas/vento/cobertura-form.tsx`, no padrão de `galpao-form.tsx`, com V0 e S1 digitados;
  - `cobertura-resultado.tsx`:
    - cartão "Método" no topo (spec §8);
    - método 2 → `GalpaoResultado` (já sem paredes, Task 2);
    - método 1 → seletor de caso, panos, pórticos, terças;
    - atrito, abas, vedações e `ListaPendencias`.
  - Sem Zod no componente: a validação na tela é por `problemasDaCobertura`.
- Test: `src/modules/ferramentas/registry.test.ts` (chave nova, `assunto` Vento) e `galeria.test.ts` (as três chaves de vento
  no mesmo grupo).

- [ ] **Step 1:** testes → FAIL. **Step 2:** implementar. **Step 3:** `npx vitest run src/modules/ferramentas` → PASS; `npm run lint`.
- [ ] **Step 4: Em tela** (auditoria §13, dev server desta pasta na porta 3000, só se estiver livre):
  - `/ferramentas` mostra as três de vento sob "Vento";
  - o `vento1` dá o método 2 e as cargas da Task 5;
  - h = 16 troca para o método 1;
  - PDF e DXF baixam;
  - a 390×844 sem rolagem horizontal.
- [ ] **Step 5: Commit** `feat(ferramentas): calculadora de vento em cobertura isolada`.

---

### Task 9: Estudo `vento_cobertura_isolada`

**Files:**
- Modify: `src/modules/ferramentas/calc/vento/confirmacoes.ts`:
  - item `"obstrucao"` no FIM de `ITENS_CONFIRMAVEIS`, com rótulo "Obstrução sob ou junto à cobertura (decide o método)";
  - `ROTULO_ITEM_CONFIRMAVEL_COBERTURA` = o do galpão.
- Create: `src/modules/estudos/vento-cobertura-isolada/`, com `constantes.ts`, `conteudo.ts`, `entrada-do-estudo.ts`,
  `salvar-memoria.ts`, `acoes.ts` e `lista.ts`, espelhando `estudos/vento-galpao/`.
  - Confirmáveis: v0, s1_*, escolhas (categoria, classe, S3, redução) e obstrução.
  - `alturaParaOTerreno` = H.
- Modify:
  - `estudos/acesso.ts` (`TIPOS_DE_ESTUDO`, `TIPOS_VENTO`, `FERRAMENTA_POR_TIPO`);
  - `estudos/tipos.ts` (rótulo "Vento — cobertura isolada", descrição "Tabelas 24 e 25 ou edificação fechada (7.2.1)");
  - `estudos/abas-novo-estudo.ts` (aba Estrutural, assunto Vento, `rotuloNoGrupo: "Cobertura isolada"`);
  - `estudos/memoria.ts` (dispatch);
  - `estudos/queries.ts`;
  - a página do estudo (`src/app/(dashboard)/projetos/[id]/estudos/[estudoId]/page.tsx`).
- Create: `src/components/estudos/vento-cobertura-isolada/editor.tsx`. Etapas Local, Terreno, Geometria, Escolhas e
  Resultado, com as etapas Local/Terreno genéricas da fase 1 e o `CoberturaResultado` da Task 8.
- Test: `conteudo.test.ts` e `entrada-do-estudo.test.ts`:
  - vazio + categoria + V0 → entrada válida;
  - mudar `obstrucao` depois de confirmar → "obstrucao" volta a pendente;
  - `TIPOS_DE_ESTUDO` inclui o tipo;
  - `abasDoNovoEstudo` põe "Cobertura isolada" no grupo Vento;
  - os testes do galpão e do edifício seguem verdes.

- [ ] **Step 1:** FAIL. **Step 2:** implementar. **Step 3:** `npx vitest run src/modules/estudos src/modules/ferramentas` → PASS.
- [ ] **Step 4: Em tela:**
  - criar o estudo num projeto, confirmar os itens, gerar a memória e salvar nos Documentos;
  - o "Novo estudo" mostra "Cobertura isolada" para quem tem `ferramentas:gerir`.
- [ ] **Step 5: Commit** `feat(estudos): estudo de vento em cobertura isolada`.

---

### Task 10: Smoke, ficha, documentação e auditoria

**Files:**
- Create: `scripts/smoke-vento-cobertura-isolada.ts` + `"smoke:vento-cobertura-isolada"` no `package.json` (modelo:
  `scripts/smoke-vento-galpao.ts`):
  - grava o `vento1` (método 2) e um caso do método 1, e relê os dois;
  - memória pelo serviço;
  - recusa com pendência e com confirmação de obstrução caducada;
  - tipo invisível sem `ferramentas:gerir`;
  - PDF salvo nos arquivos;
  - limpa o que criou.
- Create: `docs/engenharia/validacao/vento-cobertura-isolada-nbr6123-2023.md` (padrão da ficha do galpão):
  - Tab. 24/25 transcritas com a página de cada uma;
  - as decisões do dono 1–4 do spec §10 (o atrito com a nota sobre a edição de 1988; o sentido da Tab. 25 com a divergência
    da figura);
  - as decisões minhas do spec §10;
  - as decisões 1–4 deste plano;
  - o `vento1` com os números do motor ao lado;
  - linha de assinatura em branco.
- Modify:
  - `docs/manual/projetos/` (página "Estudo de vento — cobertura isolada", no molde da do galpão);
  - `docs/manual/novidades.md`;
  - `CLAUDE.md`: a linha de `estruturas/` na seção de ferramentas cita `cobertura-isolada/`, mais o smoke na lista de
    comandos.
- [ ] **Step 1:** `npm run smoke:vento-cobertura-isolada` → "OK" em todas as checagens.
- [ ] **Step 2:** `npm run lint`; `npx vitest run --maxWorkers=6` (PowerShell); `npm run build` (sem `next dev` desta pasta
  rodando).
- [ ] **Step 3:** ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` no nível 3: prints em
  `prints-auditoria/2026-12-23_vento-cobertura-isolada/` com `LEIAME.md` e relatório em pt-BR.
- [ ] **Step 4: Commits** `test(ferramentas): smoke e ficha de validação da cobertura isolada` e
  `docs(ferramentas): manual do vento em cobertura isolada`.

O tipo só vai à equipe quando o engenheiro assinar a ficha. Isso é com o dono, fora deste plano.
