# Mapa do OpenStreetMap na etapa Local do vento — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar a figura das isopletas da etapa Local do estudo de vento por um mapa do OpenStreetMap com as
isopletas, o contorno do prédio em escala real (arrastar move a obra, girar muda o norte) e as quatro direções; importar
a localização da Coordenação em estudo sem coordenadas; tolerância na leitura do terreno.

**Architecture:** Contas puras e testadas em `src/modules/estudos/vento/` (local × Coordenação, tolerância da
leitura, geometria do mapa); o mapa de ladrilhos feito à mão da Coordenação vira um componente genérico com camadas
(`components/mapa/mapa-ladrilhos.tsx`), usado pela Coordenação (sem mudança de comportamento) e pelo novo
`components/estudos/vento/mapa-vento.tsx`. Tudo grava o mesmo `doc.local`.

**Tech Stack:** Next 15 / React 19, TypeScript, vitest (ambiente node, sem DOM), Tailwind, shadcn sobre base-ui.

**Spec:** `docs/superpowers/specs/2026-12-21-mapa-osm-vento-design.md`

## Global Constraints

- Ladrilhos só de `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, atribuição "© OpenStreetMap" visível; nenhuma outra requisição ao OpenStreetMap.
- Sem dependência nova. Projeção pelas funções de `src/modules/coordenacao/viewer/sol.ts` (`ladrilhoDe`, `latLonDoLadrilho`, `LADO_LADRILHO`).
- Módulos puros (sem React, sem Zod, sem `server-only`): tudo em `src/modules/estudos/vento/local.ts` e `src/modules/estudos/vento/mapa/geometria.ts` (regra do CLAUDE.md "No Zod in the browser").
- Convenção do norte: `norteGraus` = ângulo do +Y do modelo até o norte verdadeiro, horário (`calc/vento/direcoes.ts`). Azimute de um vetor do modelo = (ângulo horário do vetor a partir do +Y) − `norteGraus`.
- Tolerância da leitura do terreno: **100 m** e **2°**; `anguloEixoUGraus` segue exato.
- Tolerância do aviso de diferença com a Coordenação: **50 m** e **1°**.
- Importação: só com `latitude` E `longitude` nulas, só para quem edita; norte importado só se o do estudo é `0`; `deOndeVeio: "projeto"`; conta como alteração não salva. Nunca escrever em `LocalizacaoCoordenacao`.
- Ponto da obra = centroide de área do contorno (média dos vértices se a área ≈ 0).
- Clique, arraste e alça gravam `deOndeVeio: "digitado"`; latitude/longitude com 6 casas (como a Coordenação); alça arredonda o norte a 0,5°.
- Só `podeEditar` marca, arrasta ou gira; quem só lê navega no mapa.
- Textos da tela em pt-BR; código em inglês só nos identificadores já em português do módulo (seguir o arquivo).
- A memória NÃO muda de figura (continua `svgMapa` e `svgPlanta`).
- Rodar vitest pelo PowerShell (`npx vitest run …`); Git Bash quebra o vitest.
- Commits em pt-BR, Conventional, só os arquivos da tarefa (nunca `git add -A`), terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Norte digitado negativo ou acima de 360 (o campo aceita −360..360): contorno, setas e alça têm de sair iguais aos do ângulo normalizado — teste em Task 3 (`-90` ≡ `270`).
2. Contorno do IFC em coordenadas grandes (origem do levantamento, x ≈ 300 000 m) ou com o último vértice repetindo o primeiro: o prédio tem de aparecer centrado no ponto, sem deslocamento — testes em Task 3.
3. Arraste pequeno do contorno depois de ler o terreno: a leitura tem de continuar valendo até 100 m / 2° — testes de limite em Task 1.
4. Estudo antigo com coordenadas e o projeto com localização diferente: nada importa sozinho; aparece o aviso e "Usar a do projeto" — teste em Task 2.
5. Ponto fora do Brasil (clique no mar ou fora das isopletas): marca o ponto, V0 sugerido nulo e a frase "fora do mapa de isopletas" — teste em Task 2 (`comLocal`).

---

### Task 0: Base — commitar o trabalho pendente da sessão

**Files:** os já modificados no `git status` (clique na figura, "Usar borda", timbrado da memória, perfil do terreno com exagero e recorte) + `docs/superpowers/specs/2026-12-21-mapa-osm-vento-design.md` + este plano.

- [ ] **Step 1:** `npx vitest run src/modules/ferramentas src/modules/estudos src/lib` — Expected: tudo passa.
- [ ] **Step 2:** `npx eslint` nos arquivos do `git status` — Expected: sem erro.
- [ ] **Step 3:** Commits separados por assunto, arquivos nomeados:
  - `feat(estudos): clique no mapa das isopletas marca a obra` (`etapa-local.tsx`, `vento-mapa.ts`, `vento-mapa.test.ts`)
  - `feat(ferramentas): Ca lido na borda do ábaco quando o ponto cai fora` (`abaco-ca.ts`, `abaco-ca.test.ts`, `painel-ca.tsx`)
  - `fix(estudos): memória do vento com o timbrado da empresa` (`route.ts`, `salvar-memoria.ts`, os dois `render-docx.ts`)
  - `feat(estudos): perfil do terreno com exagero vertical limitado e aproximar no prédio` (`vento-perfil.ts`, `vento-perfil.test.ts`, `etapa-terreno.tsx`)
  - `docs(estudos): design e plano do mapa do OpenStreetMap no vento` (spec + plano)
- [ ] **Step 4:** `git status` — Expected: árvore limpa (fora arquivos de outras sessões, que não se tocam).

---

### Task 1: Tolerância na leitura do terreno

**Files:**
- Modify: `src/modules/estudos/vento/entrada-do-estudo.ts` (`perfisValidos`, ~linha 652)
- Modify: `src/modules/estudos/memoria.ts:64` (frase da origem do S1)
- Modify: `src/components/estudos/vento/etapa-terreno.tsx` (linha "Lido em …")
- Test: `src/modules/estudos/vento/entrada-do-estudo.test.ts`

**Interfaces:**
- Produces (em `entrada-do-estudo.ts`):
  - `export const TOLERANCIA_LEITURA_TERRENO = { metros: 100, graus: 2 } as const;`
  - `export function distanciaNoChao(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number` — metros, haversine com raio 6371008.8.
  - `export function diferencaDeAngulo(a: number, b: number): number` — em [0, 180].
  - `export function desvioDaLeitura(doc: ConteudoVento): { metros: number; graus: number } | null` — nulo sem leitura válida; `{0,0}` no mesmo ponto.
  - `perfisValidos(doc)` mantém a assinatura.

- [ ] **Step 1: Testes que falham** em `entrada-do-estudo.test.ts`, `describe("tolerância da leitura do terreno")`:
  - `distanciaNoChao` de (−8, −35) a (−8, −35 + 0,001) ≈ 110,1 m (± 0,5).
  - `diferencaDeAngulo(359, 1) === 2`, `diferencaDeAngulo(-90, 270) === 0`.
  - Perfis lidos em (−9.65, −35.73, norte 0): ponto movido 99 m → `perfisValidos` não nulo; 101 m → nulo.
  - Norte 1,9° → vale; 2,1° → nulo; norte −1 lido como 359 → vale.
  - `anguloEixoUGraus` mudado em 0,1° → nulo.
  - Latitude nula → nulo.
  - `desvioDaLeitura` com ponto movido 50 m e norte +1° → `{ metros ≈ 50, graus: 1 }`.
- [ ] **Step 2:** `npx vitest run src/modules/estudos/vento/entrada-do-estudo.test.ts` — Expected: FAIL (funções não exportadas).
- [ ] **Step 3:** Implementar as funções e trocar a igualdade exata de `perfisValidos` pela tolerância (eixo U exato; latitude/longitude nulas em qualquer lado = inválido).
- [ ] **Step 4:** Memória: em `estudos/memoria.ts`, com `desvioDaLeitura(doc)` não nulo e diferente de zero, a origem do S1 vira `Perfil do terreno (ANADEM) lido a ${fmtNum(metros, 0)} m e ${fmtNum(graus, 1)}° do ponto e do norte atuais, conferido`; zero = frase atual. Tela do Terreno: depois de "Lido em …", a mesma informação em texto curto: `Lido a N m do ponto atual (norte com X° de diferença); vale até 100 m e 2°.` — só quando o desvio não é zero.
- [ ] **Step 5:** `npx vitest run src/modules/estudos` — Expected: PASS (inclui os testes de memória).
- [ ] **Step 6:** Commit `feat(estudos): leitura do terreno vale até 100 m e 2° do ponto lido`.

---

### Task 2: Local × Coordenação (importar e avisar a diferença)

**Files:**
- Create: `src/modules/estudos/vento/local.ts`
- Test: `src/modules/estudos/vento/local.test.ts`
- Modify: `src/components/estudos/vento/etapa-local.tsx` (tirar `v0Sugerido`/`comLocal`/`igual` locais; aviso)
- Modify: `src/components/estudos/vento/editor.tsx:75-77` (estado inicial)

**Interfaces:**
- Consumes: `distanciaNoChao`, `diferencaDeAngulo` (Task 1).
- Produces (em `local.ts`):
  - `export type LocalizacaoDoProjeto = { latitude: number; longitude: number; norteGraus: number } | null;` (sai de `etapa-local.tsx`; quem importava de lá passa a importar daqui — `editor.tsx`, `page.tsx` se usar).
  - `export const TOLERANCIA_AVISO_PROJETO = { metros: 50, graus: 1 } as const;`
  - `export function v0Sugerido(lat: number | null, lon: number | null): number | null` (movida, mesma regra).
  - `export function comLocal(d: ConteudoVento, local: ConteudoVento["local"]): ConteudoVento` (movida).
  - `export function importarDoProjeto(d: ConteudoVento, proj: LocalizacaoDoProjeto): ConteudoVento | null` — nulo quando não importa.
  - `export function diferencaDoProjeto(local: ConteudoVento["local"], proj: LocalizacaoDoProjeto): { ponto: boolean; norte: boolean } | null` — nulo sem projeto, sem coordenadas no estudo ou dentro das duas tolerâncias.

- [ ] **Step 1: Testes que falham** em `local.test.ts`:
  - `importarDoProjeto(vazio, proj)` → latitude/longitude do projeto, `norteGraus` do projeto, `deOndeVeio: "projeto"`, `v0.sugerido` = `v0Sugerido(proj…)`.
  - Estudo com latitude/longitude nulas e `norteGraus: 30` → importa o ponto e mantém 30.
  - Estudo com coordenadas → `null`. Projeto nulo → `null`.
  - `diferencaDoProjeto`: ponto a 49 m e norte igual → `null`; 51 m → `{ ponto: true, norte: false }`; norte 1,1° → `{ ponto: false, norte: true }`; norte −1 vs 359 → `null`; estudo sem coordenadas → `null`.
  - `comLocal` em ponto fora do Brasil (0, −20) → `v0.sugerido === null`.
- [ ] **Step 2:** `npx vitest run src/modules/estudos/vento/local.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implementar `local.ts`.
- [ ] **Step 4:** `editor.tsx`: com `podeEditar` e `props.localizacaoProjeto`, o `estado` inicial usa `importarDoProjeto(base, proj) ?? base`; o `salvo` continua a assinatura de `base` (a importação fica como alteração não salva). Quem só lê: sem importação.
- [ ] **Step 5:** `etapa-local.tsx`: usar `comLocal`/`diferencaDoProjeto` de `local.ts`. Aviso quando `diferencaDoProjeto` não é nulo (independe de `deOndeVeio`), com o botão "Usar a do projeto". Textos:
  - ponto: `O ponto da obra está a N m da localização do projeto (Coordenação).`
  - norte: `O norte do estudo difere X° do norte do projeto (Coordenação).`
  - os dois: as duas frases.
  - final fixo: `O estudo não altera a Coordenação. Use a do projeto ou mantenha o ajuste.`
- [ ] **Step 6:** `npx vitest run src/modules/estudos` e `npx eslint` nos três arquivos — Expected: PASS / sem erro.
- [ ] **Step 7:** Commit `feat(estudos): estudo sem coordenadas abre com a localização da Coordenação`.

---

### Task 3: Geometria do mapa (pura)

**Files:**
- Create: `src/modules/estudos/vento/mapa/geometria.ts`
- Test: `src/modules/estudos/vento/mapa/geometria.test.ts`

**Interfaces:**
- Consumes: `ladrilhoDe`, `latLonDoLadrilho`, `LADO_LADRILHO` (`coordenacao/viewer/sol.ts`); `ISOPLETAS` (`ferramentas/calc/vento/isopletas.ts`, `Curva = { valor: number; pontos: [lat, lon][] }`); `azimuteDaDirecao` (`calc/vento/direcoes.ts`); `Ponto2` (`calc/vento/geometria`).
- Produces:
  - `export type Vista = { centro: { latitude: number; longitude: number }; zoom: number; largura: number; altura: number };`
  - `export const ZOOM_CONTORNO = 15;` (contorno, alça e setas só a partir dele)
  - `export function telaDe(lat: number, lon: number, v: Vista): [number, number]` — px a partir do canto superior esquerdo do quadro.
  - `export function latLonDaTela(x: number, y: number, v: Vista): { latitude: number; longitude: number }`
  - `export function metrosPorPixel(lat: number, zoom: number): number` — `156543.03392 * cos(lat) / 2^zoom`.
  - `export function centroDoContorno(contorno: Ponto2[]): Ponto2 | null` — centroide de área; área ≈ 0 → média dos vértices (sem repetir o último igual ao primeiro); vazio → `null`.
  - `export function azimuteDoVetor(v: Ponto2, norteGraus: number): number` — [0, 360).
  - `export function contornoNaTela(contorno: Ponto2[], obra: { latitude: number; longitude: number }, norteGraus: number, v: Vista): [number, number][]` — vértices relativos ao centro, girados, em escala real.
  - `export function norteDaAlca(obraTela: [number, number], ponteiro: [number, number]): number` — a alça fica no +Y do modelo; devolve o `norteGraus` em [0, 360) arredondado a 0,5.
  - `export function posicaoDaAlca(obraTela: [number, number], norteGraus: number, raioPx: number): [number, number]`
  - `export function isopletasNaTela(v: Vista): { valor: number; caminho: string; rotulo: [number, number] | null }[]` — `caminho` = atributo `d` de `<path>`; `rotulo` = primeiro vértice dentro do quadro (com 12 px de margem), senão `null`; curva sem nenhum vértice a até um quadro de distância fica de fora.
  - `export function zoomDeAbertura(contorno: Ponto2[], lat: number, largura: number, altura: number): number` — maior zoom em [15, 18] em que a maior dimensão do contorno ocupa no máximo 1/3 do menor lado; sem contorno, 16.

- [ ] **Step 1: Testes que falham** em `geometria.test.ts`:
  - `latLonDaTela(...telaDe(lat, lon, v), v)` volta a (lat, lon) com erro < 1e-9 (três vistas, zoom 4, 12, 18).
  - `metrosPorPixel(0, 0)` ≈ 156543,03; `metrosPorPixel(60, 1)` ≈ 39135,76.
  - `centroDoContorno` do quadrado 0–10 = [5, 5]; com o último vértice repetido = [5, 5]; quadrado deslocado para x ≈ 300 000 = [300 005, 5]; vazio = `null`; três pontos colineares = média.
  - `azimuteDoVetor([0, 1], 90) === 270`; `azimuteDoVetor([0, 1], -90) === azimuteDoVetor([0, 1], 270)`.
  - Coerência com o cálculo: para cada `d` de `DIRECOES`, eixo U a 30° e norte 20°, `azimuteDoVetor(−sentidoDoVento(d, 30), 20)` = `azimuteDaDirecao(d, 30, 20)` (± 1e-9).
  - `contornoNaTela` de um quadrado 20 × 20 m, norte 0: largura em px = 20 / `metrosPorPixel` (± 1e-6) e centrado no `telaDe` da obra; com norte 90, o vértice do +Y do modelo fica a oeste (x menor que o centro).
  - `norteDaAlca` com o ponteiro exatamente acima da obra → 0; à direita → 270 (o +Y do modelo apontando a leste ⇒ norte a 270); resultado múltiplo de 0,5.
  - `posicaoDaAlca` seguido de `norteDaAlca` volta ao norte (múltiplos de 0,5).
  - `isopletasNaTela` com a vista no Brasil inteiro (zoom 4) devolve todas as curvas com `caminho` começando em `M`; com a vista em zoom 18 no meio do oceano (0, −20) devolve lista vazia.
  - `zoomDeAbertura` de um prédio de 30 m em −8° num quadro 600 × 400 = 18; de 2 km = 15; sem contorno = 16.
- [ ] **Step 2:** `npx vitest run src/modules/estudos/vento/mapa/geometria.test.ts` — Expected: FAIL.
- [ ] **Step 3:** Implementar. Fórmula do giro (vetor do modelo → leste/norte em metros): azimute `a = azimuteDoVetor(v, norte)`, `leste = |v| sin a`, `norte = |v| cos a`; tela: `x = cx + leste / mpp`, `y = cy − norte / mpp`.
- [ ] **Step 4:** `npx vitest run src/modules/estudos/vento/mapa` — Expected: PASS.
- [ ] **Step 5:** Commit `feat(estudos): geometria do mapa do vento (projeção, contorno, alça e isopletas)`.

---

### Task 4: Mapa de ladrilhos genérico (extraído da Coordenação)

**Files:**
- Create: `src/components/mapa/mapa-ladrilhos.tsx`
- Modify: `src/components/coordenacao/mapa-localizacao.tsx` (vira um invólucro do novo componente)

**Interfaces:**
- Consumes: `Vista` (Task 3).
- Produces:
  ```ts
  export function MapaLadrilhos(p: {
    altura: number;                // px
    largura?: number;              // px; ausente = largura do pai (ResizeObserver)
    vistaInicial: { latitude: number; longitude: number; zoom: number };
    onClicar?: (latitude: number, longitude: number) => void;   // clique sem arraste; Enter = centro
    camadas?: (v: Vista) => React.ReactNode;                     // desenhado sobre os ladrilhos, em px do quadro
    rotulo: string;                // aria-label do mapa
    dica: string;                  // texto abaixo, ligado por aria-describedby
  }): JSX.Element
  ```
  Uma camada que precisa do próprio arraste chama `e.stopPropagation()` no `onPointerDown` (o mapa não arrasta nem marca).

- [ ] **Step 1:** Mover para `MapaLadrilhos` o que é genérico em `MapaLocalizacao`: ladrilhos, arraste com limiar de 4 px e captura do ponteiro, botões + e −, teclado (setas, + e −, Enter), zoom 3–18, atribuição, `role="application"`. Sem mudança de comportamento.
- [ ] **Step 2:** `MapaLocalizacao` passa `largura={288}`, `altura={180}`, a vista inicial atual (ponto → zoom 16; sem ponto → Brasil −14.5/−51.9 zoom 4), o marcador como camada e `onClicar` com `toFixed(6)`; mesma dica.
- [ ] **Step 3:** `npx eslint src/components/mapa src/components/coordenacao/mapa-localizacao.tsx` e `npx tsc --noEmit` (NODE_OPTIONS 8192) — Expected: sem erro.
- [ ] **Step 4:** Conferência em tela (Coordenação → aba 3D → Localização, editar): arrastar, aproximar, clicar e Enter marcam como antes; screenshot em `prints-auditoria/2026-12-22_mapa-osm-vento/`.
- [ ] **Step 5:** Commit `refactor(coordenacao): mapa de ladrilhos genérico com camadas`.

---

### Task 5: Mapa do vento na etapa Local

**Files:**
- Create: `src/components/estudos/vento/mapa-vento.tsx`
- Modify: `src/components/estudos/vento/etapa-local.tsx` (troca o cartão "Mapa das isopletas (Figura 1)")
- Modify: `src/modules/ferramentas/memoria/diagramas/vento-mapa.ts` + `.test.ts` (tirar `pontoDoMapa` e o seu `describe`, que ficam sem uso; `svgMapa(null, …)` fica)

**Interfaces:**
- Consumes: `MapaLadrilhos` (Task 4); tudo de `mapa/geometria.ts` (Task 3); `comLocal` (Task 2); `contornoDosEixos` (`entrada-do-estudo.ts`); `azimuteDaDirecao`.
- Produces:
  ```ts
  export function MapaVento(p: {
    doc: ConteudoVento;
    podeEditar: boolean;
    onMudarLocal: (mudar: (l: ConteudoVento["local"]) => ConteudoVento["local"]) => void;
  }): JSX.Element
  ```

- [ ] **Step 1:** Camadas, num `<svg>` do tamanho do quadro, na ordem: isopletas sempre (traço fino com o valor no `rotulo`; a partir de `ZOOM_CONTORNO`, traço mais claro para não brigar com o prédio); com ponto: a partir de `ZOOM_CONTORNO` o contorno (`contornoNaTela`) preenchido semitransparente, a alça (`posicaoDaAlca`, raio = maior distância do contorno ao centro + 24 px) e as quatro setas (de onde o vento vem até a borda do prédio, rótulo 0°/90°/180°/270°, cores da planta `svgPlanta`); abaixo do zoom, só o marcador. Sem contorno: marcador + seta do +Y do modelo girada pelo norte, e o texto `Leia os modelos para ver o prédio no mapa.` abaixo do mapa.
- [ ] **Step 2:** Interação (só `podeEditar`): clique fora do contorno → `onMudarLocal` com latitude/longitude do clique (6 casas), `deOndeVeio: "digitado"`; arrastar o contorno move a obra pelo delta em px (`latLonDaTela`); arrastar a alça → `norteDaAlca`. Contorno e alça param a propagação no `onPointerDown`. Quem só lê: sem cursor de mão, sem alça.
- [ ] **Step 3:** `etapa-local.tsx`: o cartão vira `Mapa da obra` com `MapaVento` (altura 420 px; largura do cartão; no celular altura 320 px). Vista inicial: com ponto, `zoomDeAbertura(contornoDosEixos(doc), lat, …)` centrado na obra; sem ponto, Brasil zoom 4. `onMudarLocal` chama `atualizar(d => comLocal(d, mudar(d.local)))`. Dica: `Arraste para mover o mapa. Clique para marcar a obra; arraste o prédio para ajustar o ponto e gire pela alça para ajustar o norte. No teclado: setas, + e −, Enter marca o centro; o norte se ajusta no campo.` Tirar `marcarNoMapa`, `pontoDoMapa`, `svgMapa` e `cn` se ficarem sem uso.
- [ ] **Step 4:** `npx vitest run src/modules/ferramentas src/modules/estudos`, `npx eslint` nos arquivos e `npx tsc --noEmit` — Expected: PASS / sem erro.
- [ ] **Step 5:** Conferência em tela (`npm run dev:server` nesta pasta, porta 3000): estudo com IFC lido — contorno em escala sobre o lote, girar pela alça muda o campo do norte e as setas, arrastar muda latitude/longitude e o V0; abrir a etapa Terreno: leitura continua até 100 m/2°. Estudo sem coordenadas num projeto com localização: abre importado e "alterações não salvas". Usuário só leitura: navega, não marca. 390×844 sem rolagem horizontal; 1366×768 com menu aberto. Screenshots + `LEIAME.md` em `prints-auditoria/2026-12-22_mapa-osm-vento/`.
- [ ] **Step 6:** Commit `feat(estudos): mapa do OpenStreetMap com o prédio e as isopletas na etapa Local`.

---

### Task 6: Manual e auditoria final

**Files:**
- Modify: `docs/manual/projetos/estudo-de-vento.md` (etapa Local: o mapa, arrastar/girar, importação da Coordenação, tolerâncias; etapa Terreno: exagero escrito e "Aproximar no prédio")
- Modify: `docs/manual/novidades.md` (uma entrada em linguagem de usuário)

- [ ] **Step 1:** Atualizar os dois textos.
- [ ] **Step 2:** Ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md` (nível pelo risco real; tela já conferida na Task 5), corrigir o que estiver no escopo.
- [ ] **Step 3:** Commit `docs(manual): mapa da obra no estudo de vento`.
