# Calculadora de vento — etapa 1 (torres, NBR 6123:2023) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Calcular as forças de vento por pavimento de torres (com ou sem embasamento) pela NBR 6123:2023 — numa calculadora avulsa nova e num estudo "Vento" dentro do projeto que lê os IFCs, a localização e o terreno — e gerar a memória de cálculo completa (PDF/DOCX/XLSX).

**Architecture:** Um motor puro em `src/modules/ferramentas/calc/vento/` (fatores, S1, ábaco de Ca, geometria, edifício, memória) usado pelas duas telas. A calculadora avulsa é uma ferramenta nova (`vento-nbr6123-2023`) no padrão de Ferramentas; o estudo é o tipo `vento` do módulo Estudos (documento JSON só de entradas, trava por `versao`). A geometria vem de um child process com web-ifc (padrão de `scripts/georref-ifc.ts`); o terreno, de folhas ANADEM guardadas no servidor e lidas com `geotiff`.

**Tech Stack:** Next.js 15, React 19, TypeScript, Prisma 7, Zod, vitest (ambiente node), web-ifc 0.0.77, `geotiff` (dependência nova), renderizadores de memória de `modules/ferramentas/memoria/`.

**Spec:** `docs/superpowers/specs/2026-12-15-calculadora-vento-torres-design.md` (ler inteira antes de cada task; ela vence este plano onde divergirem).

## Global Constraints

- Norma: **NBR 6123:2023**. O PDF da norma está em `C:\Users\Admin\.claude-vscode\uploads\70fdb363-8290-4d7f-80f5-c5726191af28\c9768ae4-NBR 6123 - 2023.pdf` — **nunca** copiar para o repositório. Página do PDF = página impressa + 12 (Figura 1 = PDF 23, Figura 4 = PDF 40, Figura 5 = PDF 41). Para ver uma página como imagem, renderize com `pdfjs-dist/legacy/build/pdf.mjs` + `@napi-rs/canvas` (já instalados) num script do scratchpad e abra o PNG.
- UI e mensagens em pt-BR; código em inglês só onde o módulo já usa inglês — os módulos de cálculo e estudos usam identificadores em português, siga o vizinho.
- Chave nova `vento-nbr6123-2023`; a chave `acao-vento` **nunca** é reaproveitada.
- Motor puro: `calc/vento/*.ts` não importa Prisma, `server-only`, Next nem `node:`. Zod só em `calc/vento/entrada.ts` (o editor do estudo importa os outros arquivos no navegador).
- Toda escrita por `defineAction`; erro de negócio com `ActionError` (frase para a pessoa).
- Unidades internas: m, m/s, N/m² (q), kN (forças), kN·m (momentos). Arredondamento só na apresentação (`fmtNum`).
- Coordenadas de projeto **nunca** saem do servidor: o download do terreno pede só o nome da folha e baixa o arquivo inteiro (nunca `Range`).
- Rodar vitest pelo **PowerShell** (no Git Bash o vitest quebra com o drive minúsculo): `npx vitest run <arquivo>`.
- Nunca `next build` com `next dev` ativo na mesma pasta.
- Commits semânticos em pt-BR, só os arquivos da task (`git add <arquivos>`), terminando com a linha `Co-Authored-By` da sessão.

## Review Focus

1. **IFC em milímetros:** cotas de pavimento lidas de `IfcBuildingStorey.Elevation` vêm na unidade do arquivo; a geometria do web-ifc vem em metros. Um prédio em mm deve dar as mesmas cotas que o mesmo prédio em m (teste na Task 9).
2. **Térreo acima do zero e subsolos:** `cotaTerreno` ≠ 0 (térreo em +3,00) e pavimentos abaixo do terreno: z sempre relativo ao terreno, subsolos fora da tabela (teste na Task 5).
3. **Embasamento baixo e largo:** h/ℓ1 < 0,5 fica fora do ábaco (Figura 4 começa em 0,5) — tem de virar pendência "Ca fora do ábaco" com caminho para o Ca manual, não erro nem Ca extrapolado (teste na Task 3 e na Task 6).
4. **Norte e direções:** `norteGraus` = ângulo do eixo Y do modelo até o norte verdadeiro, horário (mesma convenção de `coordenacao/viewer/sol.ts`). Um erro de sinal faz o S1 olhar o morro errado (teste na Task 11).
5. **Confirmação que caduca:** item confirmado (V0, S1, pareamento, faixas, eixos, cota do terreno) cujo valor mudou depois volta a pendente (teste na Task 8).

---

### Task 1: Remover a calculadora `acao-vento` (NBR 6123:1988)

**Files:**
- Modify: `src/modules/ferramentas/registry.ts` (tirar a entrada `acao-vento`; criar `FERRAMENTAS_REMOVIDAS`)
- Modify: `src/modules/ferramentas/service.ts` (tirar o import de `./calc/wind-force`, os `case "acao-vento"` de `calcular` e `montarMemoria`, `memoriaAcaoVento`)
- Modify: `src/modules/ferramentas/savefile.ts` (tirar `"acao-vento": windForceSchema`)
- Modify: `src/modules/ferramentas/guia-meta.ts` (tirar a entrada)
- Modify: `src/components/ferramentas/ferramenta-view.tsx` (tirar `WindForceForm` e o case)
- Modify: `src/modules/ferramentas/queries.ts` (`abrirCalculo`, `listarCalculos`), `src/modules/ferramentas/actions.ts` (`buscarCalculo`)
- Modify: `docs/manual/engenharia/ferramentas.md` (tirar a calculadora de 1988)
- Delete: `src/modules/ferramentas/calc/wind-force.ts`, `wind-force.test.ts`, `src/components/ferramentas/wind-force-form.tsx`
- Test: `src/modules/ferramentas/registry.test.ts`

**Interfaces:**
- Produces: `FERRAMENTAS_REMOVIDAS: { key: string; nome: string; norma?: string }[]` e `ferramentaRemovida(key: string): { key; nome; norma? } | undefined` em `registry.ts`; `MOTIVO_CALCULADORA_REMOVIDA = "Esta calculadora foi removida do SenaHub. O cálculo continua guardado, mas não abre mais."`.

- [ ] **Step 1: Teste que falha** em `registry.test.ts`:
  - `getFerramenta("acao-vento")` é `undefined`;
  - `ferramentaRemovida("acao-vento")` traz `{ key: "acao-vento", nome: "Ação do Vento", norma: "NBR 6123:1988" }`;
  - nenhuma chave de `FERRAMENTAS` aparece em `FERRAMENTAS_REMOVIDAS`.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/registry.test.ts` → FAIL.
- [ ] **Step 3:** Fazer a remoção listada em Files. Cálculo salvo com chave removida: `abrirCalculo` devolve `null`; `buscarCalculo` lança `ActionError(MOTIVO_CALCULADORA_REMOVIDA)`; `listarCalculos` continua listando a linha e a tela da lista mostra "Calculadora removida — NBR 6123:1988" no lugar do nome, sem link de abrir nem de exportar. As rotas `/api/ferramentas/calculos/[id]/*` já respondem 404 porque usam `memoriaDoCalculo` → `abrirCalculo`. `grep -rn "acao-vento\|wind-force\|WindForce" src` só pode achar `FERRAMENTAS_REMOVIDAS`.
- [ ] **Step 4:** `npx vitest run src/modules/ferramentas` → PASS; `npx tsc --noEmit -p tsconfig.json` sem erro novo.
- [ ] **Step 5:** Commit `refactor(ferramentas): remove a calculadora de vento da NBR 6123:1988`.

### Task 2: Fatores de velocidade (S2, S3, Vk, q, T1)

**Files:**
- Create: `src/modules/ferramentas/calc/vento/tipos.ts`, `tabelas.ts`, `fatores.ts`
- Test: `src/modules/ferramentas/calc/vento/fatores.test.ts`

**Interfaces:**
- Produces (`tipos.ts`):
  - `type Categoria = "I" | "II" | "III" | "IV" | "V"`, `type Classe = "A" | "B" | "C"`, `type GrupoS3 = "1" | "2" | "3" | "4" | "5"`
  - `type Direcao = 0 | 90 | 180 | 270`, `const DIRECOES: readonly Direcao[]`
  - `type SistemaEstrutural = "concreto_sem_cortinas" | "concreto_com_cortinas" | "aco_soldada"`
- Produces (`fatores.ts`):
  - `s2(z: number, categoria: Categoria, classe: Classe): number`
  - `classePelaDimensao(maiorDimensao: number): Classe` (A ≤ 20, B ≤ 50, C > 50)
  - `s3(grupo: GrupoS3): number`
  - `vk(v0: number, s1: number, s2: number, s3: number): number`
  - `pressaoDinamica(vk: number): number` (N/m², 0,613·Vk²)
  - `periodoFundamental(sistema: SistemaEstrutural, h: number): number`
- Produces (`tabelas.ts`): `PARAMS_S2`, `FR`, `ZG`, `S3_POR_GRUPO`, `ROTULO_CATEGORIA`, `ROTULO_GRUPO_S3` (texto da Tabela 4 de 2023), `ROTULO_SISTEMA`.

Valores da norma (copiar exatamente):
- Tabela 1 (bm, p) por categoria × classe: I A 1,10/0,06 · B 1,11/0,065 · C 1,12/0,07; II 1,00/0,085 · 1,00/0,09 · 1,00/0,10; III 0,94/0,10 · 0,94/0,105 · 0,93/0,115; IV 0,86/0,12 · 0,85/0,125 · 0,84/0,135; V 0,74/0,15 · 0,73/0,16 · 0,71/0,175. Fr (Tabela 2): A 1,00 · B 0,98 · C 0,95. zg (Tabela 1): 250/300/350/420/500 m.
- S2 = bm·Fr·(z/10)^p, com z mínimo 5 m (Tabela 3 começa em "< 5"); categoria V constante até 10 m (z efetivo = max(z, 10)); z > zg usa zg.
- S3 (Tabela 4 de 2023): 1 → 1,11 · 2 → 1,06 · 3 → 1,00 · 4 → 0,95 · 5 → 0,83.
- T1 (Tabela 31): sem cortinas 0,05 + 0,015h; com cortinas 0,05 + 0,012h; aço soldada 0,29·√h − 0,4.

- [ ] **Step 1: Testes que falham** (`toBeCloseTo(x, 2)`) contra a Tabela 3 da norma:
  - `s2(30, "IV", "B")` = 0,96; `s2(10, "II", "B")` = 0,98; `s2(60, "III", "C")` = 1,09; `s2(3, "I", "A")` = 1,06; `s2(8, "V", "A")` = 0,74; `s2(4, "IV", "A")` = 0,79; `s2(500, "II", "A")` = `s2(300, "II", "A")`.
  - `classePelaDimensao(20)` = "A", `(20.01)` = "B", `(50)` = "B", `(50.1)` = "C".
  - `s3("2")` = 1,06; `s3("3")` = 1,00.
  - `pressaoDinamica(40)` = 980,8.
  - `periodoFundamental("concreto_sem_cortinas", 60)` = 0,95; `("concreto_com_cortinas", 60)` = 0,77; `("aco_soldada", 60)` ≈ 1,846.
- [ ] **Step 2:** `npx vitest run src/modules/ferramentas/calc/vento/fatores.test.ts` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar de novo → PASS.
- [ ] **Step 5:** Commit `feat(vento): fatores S2, S3, Vk, q e T1 da NBR 6123:2023`.

### Task 3: Interpolação entre curvas e ábaco de Ca (Figuras 4 e 5)

**Files:**
- Create: `src/modules/ferramentas/calc/vento/curvas.ts` (interpolação genérica, reaproveitada pelas isopletas da Task 7)
- Create: `src/modules/ferramentas/calc/vento/abaco-ca-dados.ts` (curvas digitalizadas)
- Create: `src/modules/ferramentas/calc/vento/abaco-ca.ts`
- Test: `curvas.test.ts`, `abaco-ca.test.ts`

**Interfaces:**
- Produces (`curvas.ts`):
  - `type Curva = { valor: number; pontos: [number, number][] }` (uma polilinha; um mesmo `valor` pode ter várias curvas)
  - `valorEntreCurvas(p: [number, number], curvas: Curva[], passo: number): { valor: number; curvaMaisProxima: number; vizinha: number } | null`
- Produces (`abaco-ca.ts`):
  - `type Turbulencia = "baixa" | "alta"`
  - `caDoAbaco(turbulencia: Turbulencia, hSobreL1: number, l1SobreL2: number): { ok: true; ca: number } | { ok: false; motivo: string }`
  - `MOTIVO_CA_FORA_DO_ABACO(hSobreL1, l1SobreL2): string` — "h/ℓ1 = 0,25 e ℓ1/ℓ2 = 2,00 ficam fora do ábaco da Figura 4 (h/ℓ1 de 0,5 a 40; ℓ1/ℓ2 de 0,2 a 4). Informe o Ca manual com a justificativa."
  - `CURVAS_CA: Record<Turbulencia, Curva[]>` (para o desenho na memória)

Algoritmo de `valorEntreCurvas` (as curvas são de nível; vale para o ábaco e para as isopletas): para cada nível, d = menor distância de `p` às polilinhas daquele nível; c* = nível de menor d; vizinho n = o nível c* ± `passo` com menor distância; valor = c* + (n − c*)·d(c*)/(d(c*) + d(n)). Sem vizinho existente (nível extremo e o outro lado não existe) → devolve c*. Quem chama decide o que fazer fora do domínio.

Ábaco: digitalizar as Figuras 4 e 5 em coordenadas (log10 de ℓ1/ℓ2, log10 de h/ℓ1), um ponto a cada cruzamento de linha da grade que a curva atravessa (no mínimo 8 pontos por curva), níveis de 0,1 em 0,1 (Figura 4: 0,7 a 2,2). Domínio: ℓ1/ℓ2 ∈ [0,2; 4,0] e h/ℓ1 ∈ [0,5; 40] (confirmar os limites da Figura 5 na página 41). Fora do domínio → `{ ok: false }`. Dentro: `valorEntreCurvas` com `passo = 0.1`, resultado arredondado a 0,01.

- [ ] **Step 1: Testes que falham:**
  - `curvas.test.ts`: duas retas horizontais y=0 (valor 1) e y=1 (valor 2): `valorEntreCurvas([0.5, 0.25], …, 1)` → 1,25; ponto sobre y=1 → 2; ponto em y=3 → 2 (nível extremo).
  - `abaco-ca.test.ts`: para cada curva digitalizada, o ponto do meio dela devolve o próprio nível (±0,02); `caDoAbaco("baixa", 2.0, 1.0)` ∈ [1,15; 1,25]; a função cresce com h/ℓ1 em ℓ1/ℓ2 = 1 (0,5 → 1 → 2 → 5 → 10 → 20); `caDoAbaco("baixa", 0.25, 2)` e `caDoAbaco("baixa", 5, 5)` → `ok: false` com a frase; `caDoAbaco("alta", x, y) ≤ caDoAbaco("baixa", x, y)` em 5 pontos internos.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `curvas.ts`; renderizar as páginas 40 e 41 do PDF, digitalizar as curvas em `abaco-ca-dados.ts` (comentário no topo: fonte, página, método, data).
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(vento): ábaco de Ca das Figuras 4 e 5 com interpolação entre curvas`.

### Task 4: Fator topográfico S1(z)

**Files:**
- Create: `src/modules/ferramentas/calc/vento/s1.ts`
- Test: `s1.test.ts`

**Interfaces:**
- Produces:
  - `type ParametrosS1 = { tipo: "plano" } | { tipo: "vale" } | { tipo: "direto"; valor: number } | { tipo: "talude" | "morro"; dt: number; thetaGraus: number; distanciaAB: number; distanciaDeB: number }` — `distanciaDeB` em m, negativa a barlavento (entre A e B), positiva a sotavento.
  - `s1NoPonto(p: ParametrosS1, z: number): number`
  - `s1NoTopo(p, z)` não existe — o S1 é sempre por cota.

Regras (5.2): plano 1,0; vale 0,9; direto = valor. Em B: θ ≤ 3° → 1,0; 6° ≤ θ ≤ 17° → 1 + (2,5 − z/dt)·tg(θ − 3°); θ ≥ 45° → 1 + (2,5 − z/dt)·0,31; interpolar linear em θ entre 3–6° e 17–45°; nunca abaixo de 1,0. Fora de B: a barlavento (−distanciaAB ≤ x < 0) interpola linear entre A (1,0) e B; a sotavento de talude, entre B e C, com C a 4·dt de B; além de C ou antes de A = 1,0. Morro a sotavento de B: usa o valor de B (a favor da segurança; a memória diz isso).

- [ ] **Step 1: Testes que falham** (`toBeCloseTo(x, 3)`), dt = 20, em B:
  - θ = 10°, z = 10 → 1,2456; θ = 45°, z = 10 → 1,62; θ = 30°, z = 10 → 1,5550; θ = 4,5°, z = 10 → 1,0524; θ = 2°, z = 10 → 1,0; θ = 10°, z = 60 → 1,0.
  - talude θ = 10°, z = 10, distanciaAB = 100: x = −50 → 1,1228; x = +40 (meio de B–C, C a 80 m) → 1,1228; x = +100 → 1,0.
  - morro, x = +40 → 1,2456. `vale` → 0,9; `direto` 1,15 → 1,15.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(vento): fator topográfico S1(z) para talude, morro, vale e plano`.

### Task 5: Geometria do prédio (eixos, faixas, alturas de influência)

**Files:**
- Create: `src/modules/ferramentas/calc/vento/geometria.ts`
- Test: `geometria.test.ts`

**Interfaces:**
- Produces:
  - `type Ponto2 = [number, number]`
  - `retanguloMinimo(pontos: Ponto2[]): { anguloGraus: number; larguraU: number; larguraV: number; centro: Ponto2 }` (rotating calipers sobre o fecho convexo; ângulo do eixo U em relação ao +X do modelo, em [0, 90))
  - `type PavimentoGeo = { nome: string; cota: number; contorno: Ponto2[] }`
  - `type Faixa = { nome: string; primeiro: number; ultimo: number; larguraU: number; larguraV: number }` (índices em `pavimentos` acima do terreno, inclusive)
  - `propostaDeFaixas(pavs: PavimentoGeo[], anguloGraus: number): Faixa[]` — nova faixa quando larguraU ou larguraV muda mais de 10% em relação ao pavimento anterior; nomes "Embasamento", "Torre" (com 3+ faixas: "Faixa 1", "Faixa 2", …, a de cima "Torre").
  - `type Influencia = { pavimento: number; z: number; abaixo: { faixa: number; altura: number } | null; acima: { faixa: number; altura: number } | null }`
  - `influencias(cotas: number[], cotaTerreno: number, topo: number, faixas: Faixa[]): Influencia[]`
  - `aproveitamentoDoRetangulo(contorno: Ponto2[], ret: ReturnType<typeof retanguloMinimo>): number` (área do fecho ÷ área do retângulo; abaixo de 0,85 a tela e a memória avisam "planta não retangular: usado o retângulo envolvente")
  - `alturaDaFaixa(faixaIndex: number, faixas: Faixa[], cotas: number[], cotaTerreno: number, topo: number): number` — faixa de cima: topo − cotaTerreno; as outras: cota do primeiro pavimento da faixa seguinte − cotaTerreno.

Regra da influência (spec 5.5 + 5.7): a fachada de `cotaTerreno` a `topo` é dividida nos pontos médios entre pavimentos consecutivos; o primeiro pavimento acima do terreno leva do terreno até o meio; o último leva do meio até o topo. A parte de baixo de um pavimento pertence à faixa da laje de baixo do vão; a de cima, à faixa do próprio pavimento (o vão entre o último pavimento do embasamento e o primeiro da torre é do embasamento até o meio e da torre do meio para cima). Pavimentos com cota < cotaTerreno ficam fora (subsolos).

- [ ] **Step 1: Testes que falham:**
  - retângulo 30×12 girado 25°: `retanguloMinimo` → ângulo 25 (±0,5), larguras 30 e 12 (±0,01); `aproveitamentoDoRetangulo` = 1; um L (dois retângulos 20×10 em L) < 0,85.
  - 3 pavimentos de embasamento 40×30 e 10 de torre 20×15 (pé-direito 3 m, térreo em 0) → 2 faixas, "Embasamento" (0–2) e "Torre" (3–12).
  - `influencias` com cotas [3, 6, 9], cotaTerreno 3, topo 10,5: pavimento em z = 0 leva 0 (abaixo null, acima 1,5); z = 3 leva 1,5 + 1,5; z = 6 leva 1,5 + 1,5 (topo − cota). Soma das alturas = 7,5 = topo − terreno.
  - subsolos: cotas [−6, −3, 0, 3], cotaTerreno 0 → só os índices de 0 e 3 aparecem.
  - `alturaDaFaixa` do embasamento acima = cota do 1º pavimento da torre − terreno.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(vento): eixos do prédio, faixas de embasamento e torre e alturas de influência`.

### Task 6: Cálculo do edifício e da pressão numa altura

**Files:**
- Create: `src/modules/ferramentas/calc/vento/edificio.ts`, `pressao.ts`, `pendencias.ts`
- Create: `src/modules/ferramentas/calc/vento/entrada.ts` (Zod — único arquivo do motor com Zod)
- Test: `edificio.test.ts`, `pressao.test.ts`

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces (`pendencias.ts`): `type Pendencia = { codigo: "ca_fora_do_abaco" | "t1_acima_de_1s" | "altura_acima_de_80m" | "alta_turbulencia_invalida" | "nao_confirmado" | "cotas_nao_batem" | "sem_terreno"; mensagem: string; alvo?: string }`
- Produces (`edificio.ts`):
  - `type CaManual = { valor: number; justificativa: string }`
  - `type EntradaEdificio = { v0: number; categoria: Categoria; grupoS3: GrupoS3; turbulencia: Turbulencia; vizinhanca: boolean; fv: number; ct: 0.01 | 0.02 | 0.04; sistema: SistemaEstrutural; cotaTerreno: number; topo: number; pavimentos: { nome: string; cota: number }[]; faixas: Faixa[]; s1: Record<Direcao, ParametrosS1>; caManual: Record<string, CaManual> }` — chave de `caManual` = `` `${faixaIndex}:${0 | 90}` ``.
  - `type CaDaFaixa = { faixa: number; direcao: 0 | 90; l1: number; l2: number; h: number; hSobreL1: number; l1SobreL2: number; abaco: number | null; ca: number | null; manual: CaManual | null }`
  - `type LinhaPavimento = { pavimento: number; nome: string; cota: number; z: number; s1: number; s2: number; vk: number; q: number; area: number; forca: number; excentricidade: number; momento: number }` (forca kN, momento = forca·e em kN·m, sempre com os dois sinais na tela)
  - `type AtritoDaFaixa = { faixa: number; direcao: Direcao; forca: number; cota: number }`
  - `type ResultadoEdificio = { h: number; t1: number; classe: Record<Direcao, Classe>; s3: number; ca: CaDaFaixa[]; porDirecao: Record<Direcao, LinhaPavimento[] | null>; atrito: AtritoDaFaixa[]; avisos: string[]; pendencias: Pendencia[] }`
  - `calcularEdificio(e: EntradaEdificio): ResultadoEdificio`
- Produces (`pressao.ts`): `type EntradaPressao = { v0; categoria; classe: Classe; grupoS3; z; s1: ParametrosS1; forca?: { l1; l2; h; turbulencia: Turbulencia; caManual?: CaManual } }`, `calcularPressao(e): { s1; s2; s3; vk; q; forca: { ca: CaDaFaixa; f: number } | null; pendencias: Pendencia[] }`
- Produces (`entrada.ts`): `entradaEdificioSchema`, `entradaPressaoSchema`, `entradaFerramentaSchema = z.discriminatedUnion("modo", [{ modo: "pressao", … }, { modo: "edificio", … }])` — usado pelo savefile e pela calculadora avulsa.

Regras (spec 5.4–5.7):
- Direções: 0 vem de +V, 90 de +U, 180 de −V, 270 de −U. Para 0/180 a face exposta tem largura `larguraU` (ℓ1 = larguraU, ℓ2 = larguraV); para 90/270, o contrário. Ca é o mesmo em 0/180 e em 90/270.
- h do Ca de cada faixa = `alturaDaFaixa`. Ca = manual se houver, senão o do ábaco; sem nenhum → pendência `ca_fora_do_abaco` e `porDirecao[d] = null` para as direções afetadas.
- Classe por direção = `classePelaDimensao(max(maior largura frontal entre as faixas, h total))`. (Onda final, Ruling 42: aviso quando a largura de outra faixa sobe a classe de uma faixa acima da que as dimensões dela dão; as forças não mudam.)
- Linha do pavimento: z = cota − cotaTerreno; S1 = `s1NoPonto(s1[d], z)`; S2(z); Vk; q; forca = q·fv·[Ca_abaixo·ℓ1_abaixo·altura_abaixo + Ca_acima·ℓ1_acima·altura_acima]/1000; e = (0,075 ou 0,15 com vizinhança)·ℓ1 da faixa de cada parte; momento = soma das parcelas força·e.
- Atrito (6.1.5) por faixa e direção quando ℓ2/h > 4 ou ℓ2/ℓ1 > 4: h ≤ ℓ1 → Ft = Ct·q·ℓ1·(ℓ2 − 4h) + Ct·q·2h·(ℓ2 − 4h); h > ℓ1 → Ft = Ct·q·ℓ1·(ℓ2 − 4ℓ1) + Ct·q·2h·(ℓ2 − 4ℓ1), q no topo da faixa; listado à parte, aplicado na cota do topo da faixa.
- Bloqueios (pendências que só somem mudando a entrada): T1 > 1 s; h > 80 m; turbulência alta com ℓ2/ℓ1 ≤ 1/3 em alguma direção.
- Avisos (não bloqueiam): h/d0 ≥ 6 em alguma direção (d0 = ℓ1 da torre) — "investigar desprendimento de vórtices (10.2)"; planta não retangular (vem da tela); S1 é primeira aproximação (sempre que o tipo for talude/morro).

- [ ] **Step 1: Testes que falham** em `edificio.test.ts` (prédio de referência: V0 30, categoria IV, grupo 3, baixa turbulência, sem vizinhança, fv 1, terreno plano, sem cortinas, cotaTerreno 0, 10 pavimentos de 3 m (cotas 0…27), topo 30, uma faixa 20×10):
  - h = 30; t1 = 0,5; classe 0° = "B" (max(20, 30) = 30).
  - Ca 0° vem do ábaco com h/ℓ1 = 1,5 e ℓ1/ℓ2 = 2; Ca 90° com h/ℓ1 = 3 e ℓ1/ℓ2 = 0,5.
  - pavimento de cota 15 (z = 15), direção 0: s2 = s2(15, "IV", "B"); q = 0,613·(30·1·s2·1)²; área = 20·3; forca = q·Ca0·60/1000; excentricidade = 1,5; momento = forca·1,5.
  - soma das áreas da direção 0 = 20·30; da direção 90 = 10·30.
  - `caManual["0:0"] = { valor: 1.4, justificativa: "x" }` → todas as linhas de 0° usam 1,4 e `ca[…].abaco` continua com o valor lido.
  - mesmo prédio com 25 pavimentos (h = 75): `t1_acima_de_1s` (0,05 + 0,015·75 = 1,175) e `porDirecao` ainda calculado (bloqueio não apaga a tabela; quem bloqueia é a exportação).
  - atrito: faixa única larguraU 10 × larguraV 60, h 6, Ct 0,01 → na direção 0 (ℓ1 10, ℓ2 60) Ft = 0,01·q·10·(60 − 24) + 0,01·q·12·(60 − 24), q na cota 6; na direção 90 (ℓ1 60, ℓ2 10) nenhum atrito; o prédio de referência não tem atrito.
  - embasamento 40×30 (3 pav.) + torre 20×15: na linha do pavimento de transição a força soma as duas parcelas, cada uma com o Ca e a largura da sua faixa.
  - embasamento 60×40 com h 9: h/ℓ1 = 0,15 → pendência `ca_fora_do_abaco` com alvo "0:0" e `porDirecao[0]` null.
- [ ] **Step 2:** `pressao.test.ts`: V0 35, S1 plano, categoria II, classe B, grupo 3, z 10 → s2 0,98, vk 34,3, q 721,2 (±0,5); com forca l1 20, l2 10, h 30 → `forca.f` = Ca·q·20·30/1000.
- [ ] **Step 3:** Rodar os dois → FAIL. **Step 4:** Implementar. **Step 5:** Rodar → PASS.
- [ ] **Step 6:** Commit `feat(vento): forças por pavimento, excentricidade, atrito e pendências`.

### Task 7: Isopletas (V0 sugerido no ponto)

**Files:**
- Create: `src/modules/ferramentas/calc/vento/isopletas-dados.ts`, `isopletas.ts`
- Test: `isopletas.test.ts`

**Interfaces:**
- Consumes: `valorEntreCurvas` (Task 3).
- Produces: `v0NoPonto(lat: number, lon: number): { v0: number; arredondado: number; foraDoBrasil: boolean }` — `arredondado` ao 1 m/s; `ISOPLETAS: Curva[]` (pontos em [lat, lon]).

Digitalização: renderizar a página 23 do PDF (Figura 1); georreferenciar pelas interseções da graticula (meridianos 70°…35° W, paralelos 0°…35° S) com interpolação bilinear por quadrícula; traçar cada isopleta (inclusive os laços fechados em torno das estações 6 e 12) com pontos a cada ~0,5°. Distância em km local (equiretangular, cos da latitude média). Área hachurada e além da isopleta de 30 → 30; além da de 50 → 50 (clamp nos extremos). `foraDoBrasil` quando o ponto sai do retângulo lat [−34, 6], lon [−74, −34].

- [ ] **Step 1: Testes que falham:** Recife (−8,05; −34,90), Salvador (−12,97; −38,50), Manaus (−3,10; −60,02) → 30 (±0,5); Brasília (−15,79; −47,88) ∈ [33; 37]; Porto Alegre (−30,03; −51,23) ∈ [45; 50]; São Paulo (−23,55; −46,63) ∈ [38; 45]; Lisboa (38,7; −9,1) → `foraDoBrasil`.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Digitalizar e implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(vento): V0 sugerido pelas isopletas da Figura 1`.

### Task 8: Memória de cálculo do vento

**Files:**
- Create: `src/modules/ferramentas/calc/vento/memoria.ts` (monta `MemoriaDoc`)
- Create: `src/modules/ferramentas/memoria/diagramas/vento-abaco.ts`, `vento-perfil.ts`, `vento-planta.ts`, `vento-elevacao.ts`, `vento-mapa.ts`, `brasil-contorno.ts` (contorno simplificado do Brasil, Natural Earth 1:50m, domínio público, ~300 pontos, fonte no cabeçalho)
- Create: `src/modules/ferramentas/calc/vento/esforcos.ts` (puro: cortante e momento acumulados) e `tqs.ts` (puro: bloco "Lançar no TQS", spec §5.7)
- Create: `src/modules/ferramentas/memoria/vento-xlsx.ts` (aba "Forças" — `import type` do exceljs, como `render-xlsx.ts`)
- Create: `src/modules/ferramentas/calc/vento/confirmacoes.ts`
- Test: `memoria.test.ts`, `confirmacoes.test.ts`, `esforcos.test.ts`, `tqs.test.ts`, `src/modules/ferramentas/memoria/diagramas/vento-abaco.test.ts`, `vento-elevacao.test.ts`, `vento-mapa.test.ts`

**Interfaces:**
- Consumes: `ResultadoEdificio`, `EntradaEdificio`, `calcularPressao` (Task 6); `CURVAS_CA` (Task 3); `MemoriaDoc`, `montarMemoriaBase`, `fmtNum` de `modules/ferramentas/memoria`.
- Produces:
  - `type ContextoMemoriaVento = { origem: Record<string, string>; confirmacoes: { item: string; por: string; em: string }[]; perfis?: Record<Direcao, { distancia: number; cota: number }[]>; planta?: { contorno: Ponto2[]; anguloGraus: number; norteGraus: number } }` — `origem` diz de onde veio cada entrada ("IFC estrutural EST-01 v3", "Isopleta da Figura 1, conferido", "Digitado").
  - `memoriaEdificio(e: EntradaEdificio, r: ResultadoEdificio, ctx: ContextoMemoriaVento, base: Pick<MemoriaDoc, "ferramenta" | "titulo" | "geradoEm" | "autor" | "projeto" | "identificacao">): MemoriaDoc`
  - `memoriaPressao(e: EntradaPressao, base): MemoriaDoc`
  - `svgAbaco(turbulencia: Turbulencia, pontos: { hSobreL1: number; l1SobreL2: number; rotulo: string }[]): string`, `svgPerfil(perfil, dt, theta, posicaoX): string`, `svgPlanta(contorno, anguloGraus, norteGraus): string`
  - `preencherAbaForcas(wb: ExcelJS.Workbook, e: EntradaEdificio, r: ResultadoEdificio): void` (aba "Forças": uma linha por pavimento com cota, z, e para cada direção força e momento ±; aba "Resumo": V0, categoria, grupo e S3, Ca por faixa e direção; aba "TQS": o bloco de `blocoTqs`)
  - `esforcosAcumulados(linhas: LinhaPavimento[]): { pavimento: number; cota: number; cortante: number; momento: number }[]` — cortante no pavimento = soma das forças dele e dos de cima; momento na cota do pavimento = Σ F_i·(cota_i − cota) dos de cima; a última linha (mais baixa) dá a cortante e o momento na base (em relação à cota do terreno).
  - `type BlocoTqs = { v0: number; s1: number; s1VariaComAltura: boolean; categoria: Categoria; classe: Classe; s3: number; fv: number; excentricidadePercent: 7.5 | 15; turbulencia: Turbulencia; linhas: { angulo: 90 | 270 | 0 | 180; ca: number | null; defCot: boolean; cotIni: number }[]; avisos: string[] }`; `blocoTqs(e: EntradaEdificio, r: ResultadoEdificio, anguloEixoUGraus = 0): BlocoTqs` — S1 = o maior entre direções e pavimentos; classe = a MENOR das direções (S2 maior; corrigido na onda final, Ruling 41 — "a maior" dava ao TQS menos vento que a tabela), com aviso da classe de cada direção quando diferem; o atrito, quando há, vai em aviso com cada F'; linhas na ordem 90, 270, 0, 180, uma por faixa (a de baixo com `defCot: false, cotIni: 0`; as de cima `defCot: true`, `cotIni` = `alturaDaFaixa` da faixa de baixo, ou seja, o topo do embasamento acima do terreno — Ruling 9); `anguloEixoUGraus ≠ 0` → aviso "Os eixos usados (U/V) estão girados X° em relação ao X/Y do modelo: no TQS, o 0° é o +X do modelo." Semântica de Def Cot/Cot ini e 0° = +X confirmadas pelo dono em 2026-12-16 (ledger Ruling 17); fica isolada nesta função.
  - `svgElevacao(e: EntradaEdificio, r: ResultadoEdificio, direcao: Direcao, opcoes?: { destacar?: number }): string` — silhueta lateral (largura = ℓ1 de cada faixa na direção, escala única), linhas dos pavimentos com nome e cota, faixas em cores distintas pelos tokens `--color-chart-*` (nunca cor fixa), seta horizontal por laje com comprimento proporcional à força e o valor em kN; à direita, três gráficos pequenos lado a lado em z: q(z), cortante acumulada e momento acumulado (valores da base escritos). Cada seta é um `<g data-pavimento="i">` para a tela destacar a linha. Direção sem tabela (`porDirecao[d] = null`) → SVG com a silhueta e a frase do motivo.
  - `svgMapa(ponto: { lat: number; lon: number }, azimutes: Record<Direcao, number> | null): string` — contorno do Brasil, graticula de 5°, isopletas (`ISOPLETAS`, Task 7) com o valor, ponto da obra e, com azimutes, as 4 linhas de perfil (comprimento fixo na tela) com o rótulo da direção.
  - `type ItemConfirmavel = "v0" | "s1_0" | "s1_90" | "s1_180" | "s1_270" | "pareamento" | "faixas" | "eixos" | "cota_terreno"`
  - `type Confirmacao = { assinatura: string; por: string; em: string }`
  - `assinaturaDoItem(item: ItemConfirmavel, valor: unknown): string` (JSON estável com chaves ordenadas)
  - `pendentesDeConfirmacao(atuais: Partial<Record<ItemConfirmavel, unknown>>, confirmados: Partial<Record<ItemConfirmavel, Confirmacao>>): ItemConfirmavel[]`

Seções da memória (nesta ordem, cada valor com fórmula e substituição; título da seção com a referência da norma): 1 Identificação e dados de entrada (com a origem); 2 Velocidade básica V0 (5.1); 3 Fator topográfico S1 por direção (5.2) com o perfil e a frase "primeira aproximação" quando talude/morro; 4 Rugosidade, classe e S2 (5.3) — tabela por pavimento; 5 Fator estatístico S3 (5.4, Tabela 4 de 2023); 6 Coeficiente de arrasto (6.1.2) — ábaco com o ponto de cada faixa/direção, Ca manual com justificativa ao lado do valor do ábaco; 7 Forças por pavimento e direção (tabela) e excentricidade (6.1.4); 8 Atrito (6.1.5), quando houver; 9 Verificações (T1/Tabela 31, 80 m, 10.2); 10 Itens confirmados pelo engenheiro (quem e quando). Nenhum trecho do texto da norma copiado além do nome da seção e dos valores.

- [ ] **Step 1: Testes que falham:**
  - `memoria.test.ts`: para o prédio de referência da Task 6, as seções saem na ordem acima; a tabela da seção 7 tem 10 linhas por direção; com `caManual` a seção 6 mostra o valor manual, o do ábaco e a justificativa; sem atrito não há seção 8; com faixa de atrito há.
  - `confirmacoes.test.ts`: confirmar V0 30 e depois mudar para 35 → "v0" volta em `pendentesDeConfirmacao`; reordenar chaves de um objeto não muda a assinatura.
  - `vento-abaco.test.ts`: o SVG começa com `<svg`, tem um `<path` por curva e um círculo por ponto; um rótulo com `<` sai escapado.
  - `esforcos.test.ts`: três pavimentos em 3, 6, 9 com forças 10, 10, 5 → cortantes 25, 15, 5; momento na cota 3 = 10·3 + 5·6 = 60; base (terreno 0) = 10·3 + 10·6 + 5·9 = 135.
  - `tqs.test.ts`: prédio de referência da Task 6 → uma linha por ângulo na ordem 90, 270, 0, 180, `excentricidadePercent` 7,5 (15 com vizinhança); com embasamento + torre → duas linhas por ângulo, a da torre com `defCot: true` e `cotIni` = topo do embasamento; S1 de talude que varia → `s1` = o maior e `s1VariaComAltura` true; `anguloEixoUGraus = 20` → aviso.
  - `vento-elevacao.test.ts`: um `<g data-pavimento=` por linha da direção; a maior seta é a da maior força; sem tabela na direção → contém a frase do motivo; nenhuma cor `#` fixa fora de `var(--color-chart-`.
  - `vento-mapa.test.ts`: contém o ponto; com azimutes, 4 linhas rotuladas 0°, 90°, 180° e 270°; sem azimutes, nenhuma.
  - `memoria.test.ts` também: a seção 7 traz a elevação de cada direção e a seção "Lançar no TQS" vem logo depois dela.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat(vento): memória de cálculo com ábaco, perfis, planta e aba de forças`.

### Task 9: Calculadora avulsa `vento-nbr6123-2023`

**Files:**
- Modify: `src/modules/ferramentas/registry.ts` (entrada nova), `service.ts` (`calcular` e `montarMemoria`), `savefile.ts` (`entradaFerramentaSchema`), `guia-meta.ts`
- Modify: `src/components/ferramentas/ferramenta-view.tsx`
- Modify: `src/app/api/ferramentas/calculos/[id]/xlsx/route.ts` (chamar `preencherAbaForcas` quando a ferramenta for a nova e o modo for edifício)
- Create: `src/components/ferramentas/vento/vento-form.tsx`, `campos-s1.tsx`, `tabela-forcas.tsx`, `painel-ca.tsx`, `lista-pendencias.tsx`
- Modify: `docs/manual/engenharia/ferramentas.md`
- Test: `src/modules/ferramentas/registry.test.ts`, `src/modules/ferramentas/savefile.test.ts`

**Interfaces:**
- Consumes: `entradaFerramentaSchema`, `calcularEdificio`, `calcularPressao`, `memoriaEdificio`, `memoriaPressao`.
- Produces: registro `{ key: "vento-nbr6123-2023", nome: "Ação do Vento — NBR 6123:2023", disciplina: "Estrutural", tipo: "completa", norma: "NBR 6123:2023", exportaveis: ["pdf", "docx", "xlsx"], versaoCalc: 1, exigeValidacao: true, icon: Wind }` (sem `validacao` até a ficha); componentes `TabelaForcas`, `PainelCa`, `CamposS1`, `ListaPendencias` reaproveitados pela Task 12.

Tela (prévia aprovada pelo dono: https://claude.ai/artifact/CKsZZnh554gTYtkBbznsBp): dois modos ("Pressão numa altura" e "Edifício por pavimento", `Segmentado` já existente). Edifício: pavimentos digitados (lista) ou gerador "n pavimentos × pé-direito"; faixas editáveis; ℓ por faixa; S1 por direção com `CamposS1` (plano / talude / morro / vale / valor direto); Ca do ábaco mostrado em `PainelCa` com o campo "Ca manual" + justificativa obrigatória e o ábaco com o ponto (`svgAbaco`); cartão "Lançar no TQS" (`blocoTqs`, com "Copiar valores"); cartão de verificações; elevação (`svgElevacao`) ao lado da `TabelaForcas`, com as mesmas abas de direção — clicar numa seta destaca a linha da tabela e vice-versa. Os SVG vêm dos builders puros (um só código com a memória). Pendências listadas acima do resultado; exportar desabilitado com a frase "Resolva as pendências para exportar a memória." enquanto houver alguma. O gate de validação já existente esconde a ferramenta de quem não gere Ferramentas.

- [ ] **Step 1: Testes que falham:** registro existe, `situacaoValidacao` = "em_validacao", `exportaveis` = pdf/docx/xlsx; `serializar` + `parse` de uma entrada do modo edifício volta igual; uma entrada sem `modo` é recusada com mensagem.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar registro, service, savefile, guia e tela. **Step 4:** Rodar `npx vitest run src/modules/ferramentas` → PASS.
- [ ] **Step 5:** Verificação em tela (`npm run dev`, logado como superusuário): calcular o prédio de referência da Task 6 nos dois modos, salvar, exportar PDF/DOCX/XLSX; a 390×844 `document.documentElement.scrollWidth` = 390.
- [ ] **Step 6:** Commit `feat(ferramentas): calculadora de vento pela NBR 6123:2023`.

### Task 10: Extração da geometria dos IFCs (child process)

**Files:**
- Create: `scripts/extrair-geometria-vento.ts` (web-ifc; uso: `npx tsx --tsconfig tsconfig.server.json scripts/extrair-geometria-vento.ts <caminhoRelativo>`; stdout última linha `{"ok":true,"geometria":…}` ou `{"ok":false,"erro":"…"}`)
- Create: `src/modules/estudos/vento/extracao.ts` (orquestrador, spawn injetável, tempo-limite 10 min, mesmo parser de `georreferenciamento.ts`)
- Create: `src/modules/estudos/vento/geometria-ifc.ts` (puro: pareamento e checagens)
- Create: `src/modules/estudos/vento/fixture-predio.ts` (IFC de teste: N pavimentos-caixa, unidade MILLI ou METRE, 1 ou 2 `IfcBuilding`; base em `coordenacao/federado/fixture-ifc.ts`)
- Test: `src/modules/estudos/vento/geometria-ifc.test.ts`, `extracao.test.ts`

**Interfaces:**
- Produces:
  - `type PavimentoIfc = { globalId: string; nome: string; cota: number; contorno: Ponto2[]; zMin: number; zMax: number }`
  - `type PredioIfc = { globalId: string; nome: string; pavimentos: PavimentoIfc[]; topo: number }`
  - `type GeometriaIfc = { uploadId: string; predios: PredioIfc[] }`
  - `extrairGeometria(uploadId: string, spawn?: SpawnExtracao): Promise<GeometriaIfc>` (lança `ActionError` com a frase do child)
  - `type Pareamento = { estrutural: number; arquitetura: number | null; diferenca: number | null }[]`
  - `parearPorCota(est: PavimentoIfc[], arq: PavimentoIfc[], tolerancia = 0.2): Pareamento`
  - `origensDiferentes(p: Pareamento): boolean` — true quando menos da metade dos pavimentos estruturais parear
  - `MOTIVO_ORIGENS_DIFERENTES = "As cotas dos pavimentos da arquitetura e da estrutura não batem. Os modelos parecem estar em origens diferentes: alinhe-os na Coordenação (realinhamento) e leia de novo."`
  - `geometriaDoEstudo(est: PredioIfc, arq: PredioIfc | null, pareamento: Pareamento): { pavimentos: PavimentoGeo[]; topo: number; avisos: string[] }` — cota da estrutura (laje), contorno da arquitetura do pavimento pareado (sem par ou sem arquitetura: contorno da estrutura + aviso "platibanda e reservatório podem faltar"); topo = maior `zMax` dos dois modelos.

No script: `COORDINATE_TO_ORIGIN: false`; cota do pavimento = `Elevation` × fator da unidade de comprimento do projeto (MILLI → 0,001; FOOT → 0,3048; sem prefixo → 1), na falta do atributo o menor `zMin` dos seus elementos; contorno = fecho convexo dos cantos XY das caixas dos elementos do pavimento (geometria do `StreamAllMeshes`, já em metros); elementos considerados: IfcWall*, IfcCurtainWall, IfcSlab, IfcRoof, IfcRailing, IfcColumn, IfcBeam, IfcPlate, IfcMember, IfcWindow, IfcDoor, IfcCovering, IfcBuildingElementProxy; fora: IfcSpace, IfcOpeningElement, IfcFurnishingElement, IfcSite, IfcGeographicElement, anotações. Pavimentos agrupados por `IfcBuilding` (via `IfcRelAggregates`).

- [ ] **Step 1: Testes que falham:**
  - `geometria-ifc.test.ts`: estrutura [0; 3; 6] × arquitetura [0,05; 3,05; 6,05] → três pares; arquitetura [100; 103] → `origensDiferentes` true; pavimento estrutural sem par mantém o contorno da estrutura e gera o aviso; topo = máximo dos dois.
  - `extracao.test.ts` (spawn falso): saída `{"ok":false,"erro":"X"}` vira `ActionError("X")`; saída sem JSON vira a frase genérica "Não foi possível ler o modelo IFC."; tempo esgotado também.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar puro, orquestrador, fixture e script.
- [ ] **Step 4:** Rodar → PASS. Rodar o script contra a fixture em MILLI e em METRE (gravar a fixture no scratchpad e passar o caminho absoluto num modo de teste `--absoluto`) e conferir que as cotas e contornos são iguais nos dois.
- [ ] **Step 5:** Commit `feat(estudos): extração de pavimentos e contornos dos IFCs para o estudo de vento`.

### Task 11: Terreno (ANADEM) e S1 automático

**Files:**
- Modify: `package.json` (dependência `geotiff`)
- Create: `src/modules/estudos/vento/terreno/folhas.ts` (puro: MGRS e caminhos), `perfil.ts` (puro: amostragem e classificação), `leitor.ts` (server-only: abre GeoTIFF local, lê janela), `service.ts` (server-only: perfis das 4 direções)
- Create: `scripts/terreno-baixar.ts` (`npm run terreno:baixar -- --folhas=24L,25L` ou `--ponto=-8.05,-34.9`; baixa a folha inteira para `<STORAGE_BASE_PATH>/terreno/anadem/anadem_v1_<folha>.tif` via `.parcial` + rename; já existe → pula)
- Modify: `src/lib/jobs.ts`, `src/lib/jobs-handlers.ts` (fila `baixar-folha-terreno`, mesmo código do script, idempotente pela existência do arquivo)
- Test: `folhas.test.ts`, `perfil.test.ts`

**Interfaces:**
- Produces (`folhas.ts`): `folhaDoPonto(lat: number, lon: number): string` (zona = floor((lon + 180)/6) + 1; faixa = "CDEFGHJKLMNPQRSTUVWX"[floor((lat + 80)/8)]); `urlDaFolha(folha)` = `https://metadados.snirh.gov.br/files/anadem_v1_tiles/anadem_v1_${folha}.tif`; `caminhoDaFolha(folha)` = `terreno/anadem/anadem_v1_${folha}.tif`; `pontoNaDirecao(lat, lon, azimuteGraus, distanciaM): [number, number]`; `azimuteDaDirecao(direcao: Direcao, anguloEixoUGraus: number, norteGraus: number): number`.
- Produces (`perfil.ts`): `type AmostraPerfil = { distancia: number; cota: number }` (distância negativa a barlavento); `classificarPerfil(perfil: AmostraPerfil[]): { params: ParametrosS1; descricao: string }`.
- Produces (`service.ts`): `perfisDoTerreno(lat, lon, anguloEixoUGraus, norteGraus): Promise<{ ok: true; perfis: Record<Direcao, AmostraPerfil[]> } | { ok: false; faltam: string[] }>`; `pedirFolhas(folhas: string[]): Promise<void>` (enfileira o job).

Direção → azimute: o vento da direção d vem do lado cuja normal externa, no plano do modelo, faz o ângulo φ (horário a partir de +Y) = 90 − anguloEixoU para +U, e φ(+V) = φ(+U) − 90; azimute = φ − norteGraus, normalizado em [0, 360) (mesma convenção de `direcaoDoSol`).

Amostragem: de −3000 m (barlavento) a +1000 m a cada 30 m; média móvel de 90 m; sem dado (−9999) → `ok: false`. Classificação (sugestão; o engenheiro confirma):
1. cota do prédio = amostra em 0; base = menor cota a barlavento até −2000 m; dt = cota do prédio − base; se dt < 10 m ou θ ≤ 3° → `plano`.
2. Crista B = primeiro ponto, vindo da base, que chega a 0,5 m da maior cota entre a base e 0; θ = atan(dt / distância horizontal da base até B), em graus.
3. Se a sotavento do prédio o terreno cai mais de dt/2 em até 4·dt (medidos a partir do prédio) → `morro`; senão `talude`. `distanciaAB` = distância da base a B; `distanciaDeB` = posição do prédio em relação a B.
4. Prédio no fundo (cota em 0 menor que as duas vizinhanças por mais de 20 m em 500 m) → descrição sugere conferir "vale profundo" e devolve `plano` (o vale só é escolhido à mão).

- [ ] **Step 1: Testes que falham:**
  - `folhas.test.ts`: Recife (−8,05; −34,90) → "25L"; São Paulo (−23,55; −46,63) → "23K"; Porto Alegre (−30,03; −51,23) → "22J"; `azimuteDaDirecao` já existe em `calc/vento/direcoes.ts` (Task 8, convenção do TQS: 0° sopra para +U, logo VEM de −U) — reaproveitar, não reescrever; o perfil de cada direção sai no azimute de onde o vento vem: com eixo U = +X e norte 0, dir 0 → 270 (oeste), dir 90 → 180 (sul); com norte 30: dir 0 → 240.
  - `perfil.test.ts`: perfil plano → `plano`; rampa de 0 a 40 m entre −400 e −173 (θ ≈ 10°) com platô até +1000 e prédio em 0 → `talude`, dt 40 ± 2, θ 10 ± 1, `distanciaDeB` ≈ +173; o mesmo com queda de 40 m depois de +100 → `morro`; perfil com −9999 → leitor devolve `ok: false`.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar puro, leitor (`geotiff` `fromFile` + `readRasters({ window })`), service, script e job. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Rodar `npm run terreno:baixar -- --folhas=25L` no dev; registrar no commit o tamanho da folha e o tempo; abrir uma amostra em Recife e conferir que a cota é plausível (0–80 m).
- [ ] **Step 6:** Commit `feat(estudos): terreno ANADEM e sugestão de S1 por direção`.

### Task 11B: S1 pela envoltória das elevações (ledger Ruling 30)

Escolher UMA elevação nunca é seguro em todas as alturas (re-revisões 4–5 da Task 11): o degrau junto ao prédio governa os andares baixos e a elevação maior os altos. E o pé da encosta lido em janela de 90 m atravessa terraço de até ~100 m, fundindo degrau e encosta sem aviso (−0,30 a −0,59 em z 0).

**Files:**
- Modify: `src/modules/ferramentas/calc/vento/s1.ts` (+ teste), `entrada.ts` (schema do S1), `memoria.ts` (texto do S1), `memoria/diagramas/vento-perfil.ts` (desenho)
- Modify: `src/modules/estudos/vento/terreno/perfil.ts`, `perfil.test.ts`, `perfil-aleatorio.test.ts`

**Interfaces:**
- `ParametrosS1` ganha `{ tipo: "envoltoria"; feicoes: ParametrosS1Feicao[] }` (feição = talude | morro); `s1NoPonto` devolve o MÁXIMO por z entre as feições (nunca < 1,0). Os demais leitores de `s1NoPonto` não mudam.
- `classificarPerfil(perfil, alturaRef = 90)`: com 2 ou mais feições cuja zona contém o prédio → `envoltoria` com todas elas (ordem: a de maior S1 médio primeiro); com uma → ela, como hoje. A descrição nomeia cada feição (dt, θ, distância). `alturaRef` não finita ou ≤ 0 → 90.
- Segunda leitura junto ao prédio: além do pé pela janela de 90 m, ler a encosta imediatamente a barlavento do prédio com pé por janela curta (30 m) que não atravessa terraço; se der feição diferente (dt ≥ 10 m), ela entra na envoltória.
- Memória e desenho do perfil: envoltória mostra cada feição (A/B/C de cada uma) e a frase "S1 de cada altura = o maior entre as elevações".

- [ ] **Step 1: Testes que falham:** `s1NoPonto` da envoltória = máximo por z dos membros, em z 0/30/60/90; trava aleatória dos degraus (terraços 30–200 m, sementes fixas, referência da 5.2 no teste): S1 sugerido ≥ máximo por z da norma − 0,005, exceto encosta curta (AB < 100 m, com aviso); casos da `probe-dois` e da `probe-r4-borda` dentro de 0,005 em todo z; terraço de 65 m e de 92 m com degrau íngreme: o degrau aparece na envoltória; schema aceita e recusa a envoltória; memória cita as feições.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar `npx vitest run src/modules/estudos src/modules/ferramentas` → PASS.
- [ ] **Step 5:** Commit `feat(vento): S1 pela envoltória das elevações do terreno`.

### Task 12: Estudo do tipo "Vento" no projeto

**Files:**
- Create: `src/modules/estudos/vento/conteudo.ts` (puro: esquema Zod do documento, `conteudoVazio`, `lerConteudo`), `entrada-do-estudo.ts` (puro: documento → `EntradaEdificio` + pendências de confirmação), `acoes-vento.ts` (actions específicas), `salvar-memoria.ts` (server-only)
- Modify: `src/modules/estudos/acesso.ts`, `tipos.ts`, `queries.ts`, `memoria.ts`, `pureza.test.ts` (listar os puros novos)
- Modify: `src/app/api/estudos/[id]/memoria/route.ts` (ramo `vento`, com `preencherAbaForcas` no xlsx)
- Modify: `src/app/(dashboard)/projetos/[id]/estudos/[estudoId]/page.tsx`, `src/components/estudos/estudos-view.tsx`
- Create: `src/components/estudos/vento/editor.tsx`, `etapa-local.tsx`, `etapa-modelos.tsx`, `etapa-terreno.tsx`, `etapa-escolhas.tsx`, `etapa-resultado.tsx`
- Test: `src/modules/estudos/vento/conteudo.test.ts`, `entrada-do-estudo.test.ts`, `src/modules/estudos/tipos.test.ts`

**Interfaces:**
- Consumes: Tasks 6, 7, 8, 10, 11 (`calcularEdificio`, `v0NoPonto`, `memoriaEdificio`, `pendentesDeConfirmacao`, `extrairGeometria`, `parearPorCota`, `geometriaDoEstudo`, `perfisDoTerreno`, `classificarPerfil`), `localizacaoDoProjeto` (`coordenacao/queries.ts`), `modelosCoordenacao`.
- Produces:
  - `TIPO_ESTUDO_VENTO = "vento"`; `FERRAMENTA_POR_TIPO.vento = "vento-nbr6123-2023"`; rótulo "Vento (NBR 6123:2023)" e descrição "Forças de vento por pavimento de torres, a partir dos IFCs, da localização e do terreno do projeto."
  - Documento (`conteudo.ts`, todas as chaves em português e nunca renomeadas): `{ local: { latitude, longitude, norteGraus, deOndeVeio: "projeto" | "digitado" }, v0: { sugerido: number | null; valor: number }, modelos: { estruturalUploadId: string | null; arquiteturaUploadId: string | null; predioGlobalId: string | null; lidoEm: string | null; geometria: GeometriaIfc[] }, eixos: { anguloGraus: number }, cotaTerreno: number, faixas: Faixa[], terreno: { perfis: Record<Direcao, AmostraPerfil[]> | null; lidoEm: string | null }, s1: Record<Direcao, ParametrosS1>, categoria: Categoria | null (sem padrão: nula = pendência "Escolha a categoria de rugosidade."), grupoS3, turbulencia, vizinhanca, fv, ct, sistema, caManual: Record<string, CaManual>, confirmacoes: Partial<Record<ItemConfirmavel, Confirmacao>>, observacoes?: string }`
  - `entradaDoEstudo(doc): { entrada: EntradaEdificio | null; pendencias: Pendencia[] }` (pendências de confirmação incluídas; `null` sem geometria)
  - Actions (`defineAction`, `modulo: "estudos"`, mesmas permissões de escrita do Estudos, cada uma chama `exigirAcesso(user, projetoId, true, "vento")`): `lerModelosVentoAction({ estudoId, estruturalUploadId, arquiteturaUploadId })` → `{ geometrias: GeometriaIfc[] }` (não grava; a tela guarda no documento e salva pelo `salvarEstudoAction`); `lerTerrenoVentoAction({ estudoId, latitude, longitude, anguloEixoUGraus, norteGraus })` → perfis ou `{ faltam, pedido: boolean }` (quem tem `ferramentas:gerir` dispara `pedirFolhas`); `salvarMemoriaVentoNosArquivosAction({ estudoId })` → cria o `Documento` (Geral do projeto, `origem: "interno"`, `categoria: "Memórias de cálculo"`, nome "Memória de vento — <nome do estudo>", versão 1 com o PDF) e recusa com `MOTIVO_PENDENCIAS_NA_MEMORIA = "Resolva as pendências do estudo antes de gerar a memória."` se houver pendência.
  - `modeloMudou(doc, vigentes: { estrutural: string | null; arquitetura: string | null }): boolean` (o upload lido não é mais o vigente da série) — a tela mostra "O modelo mudou desde a leitura" com o botão "Ler de novo".

Tela (etapas na mesma página, uma seção cada, no padrão do editor de cargas e demanda): Local (coordenadas do projeto ou digitadas, mapa `svgMapa` com as isopletas e as 4 linhas de perfil, V0 sugerido + confirmar) → Modelos (escolha do IFC estrutural e de arquitetura pré-selecionados pela disciplina do arquivo; prédio, se houver vários; tabela do pareamento; desenho da planta com os eixos e o giro; faixas editáveis; cota do terreno; confirmar cada um) → Terreno (perfil desenhado por direção, parâmetros sugeridos editáveis, confirmar por direção) → Escolhas (categoria, S3, turbulência com a lista de 6.1.3.1, vizinhança, fv, Ct, sistema) → Resultado (`PainelCa`, `TabelaForcas`, `ListaPendencias`, exportar e "Salvar nos arquivos do projeto"). Confirmar grava `{ assinatura, por, em }` do valor atual.

- [ ] **Step 1: Testes que falham:**
  - `conteudo.test.ts`: `conteudoVazio()` passa no esquema; documento de outro tipo (com `ambientes`) é recusado por `validarConteudoDoTipo("vento", …)` com `MOTIVO_CONTEUDO_DE_OUTRO_TIPO`.
  - `entrada-do-estudo.test.ts`: documento com geometria e tudo confirmado → zero pendências; mudar `v0.valor` depois de confirmar → pendência `nao_confirmado` com alvo "v0"; sem geometria → `entrada` null e pendência "Leia os modelos IFC do projeto."; `modeloMudou` com upload diferente → true.
  - `tipos.test.ts`: `tipoDaLinha("vento")` = "vento"; `conteudoVazioDoTipo("vento")` é o do vento.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar módulo, actions, rota e telas. **Step 4:** Rodar `npx vitest run src/modules/estudos` → PASS (inclui `pureza.test.ts`).
- [ ] **Step 5:** Commit `feat(estudos): estudo de vento do projeto lendo IFCs, localização e terreno`.

### Task 12B: Vista 3D do estudo de vento

**Files:**
- Modify: `src/modules/coordenacao/viewer/engine.ts` (camada de sobreposição: `desenharSobreposicaoVento(s: SobreposicaoVento)` e `limparSobreposicaoVento()`; tudo three.js fica no engine, como manda a contenção)
- Create: `src/modules/coordenacao/viewer/vento-sobreposicao.ts` (puro: monta as primitivas no espaço IFC Z-up — caixas das faixas, setas por laje, eixos U/V, Norte, rosa — a partir da entrada e do resultado; converte para a cena com `viewer/coords.ts`)
- Create: `src/components/estudos/vento/vista-3d.tsx` (`next/dynamic({ ssr: false })`, mesmo padrão de `viewer-3d.tsx`)
- Modify: `src/components/estudos/vento/etapa-resultado.tsx` (aba "3D" ao lado da elevação)
- Test: `src/modules/coordenacao/viewer/vento-sobreposicao.test.ts`

**Interfaces:**
- Consumes: `EntradaEdificio`, `ResultadoEdificio` (Task 6), `Faixa`, `retanguloMinimo` (Task 5), os uploads lidos do documento do estudo (Task 12) e a conversão `.frag` existente (`ConversaoModelo`, rota `/api/coordenacao/frag/[uploadId]`).
- Produces: `type SobreposicaoVento = { caixas: { min: [number, number, number]; max: [number, number, number]; anguloGraus: number; cor: string; rotulo: string }[]; setas: { origem: [number, number, number]; direcao: [number, number, number]; comprimento: number; rotulo: string; pavimento: number }[]; eixos: { origem: [number, number, number]; u: [number, number, number]; v: [number, number, number] }; norte: [number, number, number] }`; `sobreposicaoVento(e, r, direcao, geometria: { centro: Ponto2; anguloGraus: number }): SobreposicaoVento`.

Regras: setas na cota de cada laje, saindo da face de barlavento para dentro, comprimento proporcional à força (a maior = 30% da maior dimensão do prédio); modelo em modo fantasma (o existente); a vista abre na direção perpendicular ao vento; sem `.frag` convertido → a vista mostra só as caixas e as setas, com a frase "O modelo ainda não foi convertido para o visualizador." ; "Baixar imagem" exporta o canvas em PNG (com `preserveDrawingBuffer` só no quadro da captura, como `fotoDoConflito`). A vista 3D não entra no PDF.

- [ ] **Step 1: Testes que falham** (`vento-sobreposicao.test.ts`): prédio de referência da Task 6, direção 0 → 10 setas com direção ±U (no espaço IFC), comprimentos proporcionais às forças, a maior = 0,3·30; uma caixa por faixa com min/max nas cotas certas; direção 90 → setas em +V.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar puro, engine e componente. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Verificação em tela com um IFC de teste convertido (`npm run dev:server`): setas nas lajes, troca de direção, imagem baixada.
- [ ] **Step 6:** Commit `feat(estudos): vista 3D do estudo de vento com as forças por laje`.

### Task 13: Smoke, documentação e ficha de validação

**Files:**
- Create: `scripts/smoke-vento.ts`; Modify: `package.json` (`"smoke:vento"`, `"terreno:baixar"`)
- Create: `docs/engenharia/validacao/vento-nbr6123-2023.md` (ficha a assinar: casos — torre simples, torre com embasamento, terreno em talude — com os valores do SenaHub, a cortante e o momento na base de cada direção (para conferir com o TQS) e colunas em branco para a conta à mão, quem validou, data, `versaoCalc` 1)
- Modify: `docs/manual/engenharia/ferramentas.md`, criar a seção do estudo de vento no manual dos Estudos (`docs/manual/**`, ao lado da de cargas), `docs/manual/novidades.md`, `CLAUDE.md` (linhas dos dois comandos novos, no bloco de comandos)

`smoke-vento.ts` (dev DB, dentro de uma transação desfeita no fim, padrão dos outros smokes): cria projeto + estudo de vento; grava a fixture IFC (Task 10) como upload estrutural e de arquitetura; roda `extrairGeometria` de verdade; monta o documento com terreno plano, confirma tudo e confere: forças batem com `calcularEdificio`; mudar V0 depois de confirmar bloqueia `salvarMemoriaVentoNosArquivos`; `salvarEstudo` com versão velha recusa com `MOTIVO_ALTERADO_POR_OUTRA_PESSOA`; um usuário sem responsabilidade de disciplina não grava; cálculo salvo com a chave `acao-vento` não abre (`abrirCalculo` = null).

- [ ] **Step 1:** Escrever o smoke; `npm run smoke:vento` → falha onde faltar algo; corrigir até passar.
- [ ] **Step 2:** `npm run lint`, `npm test`, `npm run build` (com o dev parado) → verdes.
- [ ] **Step 3:** Auditoria final pelo `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível 3: motor de engenharia usado em projeto), com verificação em tela e prints em `prints-auditoria/2026-12-15_vento/`.
- [ ] **Step 4:** Commit `docs(vento): smoke, manual e ficha de validação do motor de vento`.

---

## Depois do plano (fora do código)

- O engenheiro preenche e assina a ficha; só então entra `validacao: { por, em, versaoCalc: 1, ficha }` no registro (libera a calculadora e o estudo para todos).
- Confirmar a licença do dado ANADEM com a UFRGS/HGE antes de usar em produção (spec §8).
- Produção: rodar `npm run terreno:baixar` com as folhas das regiões de trabalho.
