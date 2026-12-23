# Vento em galpão (fase 1) — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Calculadora e tipo de estudo "Vento — galpão" (NBR 6123:2023: duas águas, uma água, calha central). Saída por caso de
carga (direção × cpi): panos por zona, carga nos pórticos por grupo, nós, terças, ações locais, atrito, memória e DXF. Mais o
"Novo estudo" por disciplina.

**Architecture:** O motor é puro, em `src/modules/ferramentas/calc/vento/estruturas/` (tabelas da norma e regras comuns) e em
`estruturas/galpao/` (o galpão). O motor reaproveita `fatores.ts`, `s1.ts`, `isopletas.ts` e `confirmacoes.ts`. A calculadora
avulsa usa a chave nova `vento-galpao-nbr6123-2023`. O estudo `vento_galpao` grava só entradas. Ele reaproveita as etapas Local
e Terreno do estudo do edifício, que passam a aceitar a parte comum do documento.

**Tech Stack:** TypeScript, Next 15, Zod (fora do navegador), vitest, `lib/dxf.ts` (R12), memória `MemoriaDoc` (PDF/DOCX/XLSX).

**Spec:** [docs/superpowers/specs/2026-12-22-vento-estruturas-metalicas-design.md](../specs/2026-12-22-vento-estruturas-metalicas-design.md)
— a fonte das contas é a norma em `docs/engenharia/referencias/NBR 6123-2023.pdf` (fora do git). As páginas das tabelas no
PDF: Tab. 6 = pág. 32 do arquivo (20 impressa), Tab. 7 = 33, Tab. 8 = 34, Tab. 9 = 35, cpi 6.3.2 = pág. impressa 43–44.
As tabelas abaixo foram transcritas das páginas renderizadas. Na dúvida, confira na página e não no texto extraído, porque
o `pdftotext` embaralha as colunas.

## Global Constraints

- Chaves persistidas nunca mudam: `vento-galpao-nbr6123-2023` (registry) e `vento_galpao` (`EstudoProjeto.tipo`). Campos do
  documento do estudo em português. Campo novo entra com `.default(...)`.
- Motor puro: sem Prisma, sem `server-only`, sem Next e sem Zod fora de `*-schema.ts`. O guarda `zod-fora-do-cliente` vale.
- Unidades: entrada em m e graus, pressão interna do motor em N/m². A tela e a memória mostram kN/m² e kN/m com tf entre
  parênteses: `tf = kN × 0,101972`.
- Convenção de sinais (4.2.4): `p = (Ce − cpi)·q`. Positivo = sobrepressão (empurra a superfície), negativo = sucção.
- Cada hipótese de cpi é um caso de carga independente. Nunca misture cpi entre zonas e nunca faça a envoltória dos
  coeficientes. A envoltória sai só nos esforços (pórtico e terças), entre casos.
- Classe e altura do S2 (6.1.1 e 5.3):
  - Estrutura principal (panos, pórticos): classe escolhida; paredes por faixa de altura ou no topo; cobertura sempre em H.
  - Vedação, telha, terça e fixação: classe A, sempre em z = H (recomendação de 5.3).
  - Opção 0,92·S3 só para a vedação (nota da Tab. 4).
  - Calha central: S2 em z = h, com h = beiral (topo das paredes); a calha fica em h − c e a platibanda h'p acima de h
    (figura da Tab. 9).
- Sistema de eixos do galpão: X ao longo de a (cumeeira), Y ao longo de b, origem num canto, z a partir do chão. Direção 0° =
  vento +X (bate na empena x = 0), 90° = +Y (bate na parede y = 0), 180° e 270° os opostos. Mesma convenção do edifício
  (0° = +X).
- Uma água: beiral alto em y = 0, h medido no beiral baixo (y = b), caimento ao longo de b.
- Toda pendência bloqueia memória e DXF, também no servidor (`MemoriaBloqueadaError`), como o edifício faz hoje.
- Rodar vitest pelo PowerShell (`Set-Location C:\SENA_ADM\SENAHUB\SENAHub-remake; npx vitest run <arquivo>`); pelo Git Bash o
  vitest quebra.
- Commits: Conventional em pt-BR, `git add` arquivo por arquivo, terminando com
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Trabalho no branch `dev`.

## Decisões minhas tomadas neste plano (mostrar ao dono e registrar na ficha de validação)

1. **cpe médio entre dois θ tabelados:** usar o mais desfavorável (o mais negativo) das duas linhas vizinhas, sem interpolar.
   Se a célula de um dos lados está vazia, vale o outro lado. Se as duas estão vazias, a faixa não existe nesse θ. Os Ce
   interpolam linearmente (as tabelas mandam). O memorial `vento0` faz igual: oitão −1,4, canto −1,4, beiral −1,2 e
   cumeeira −1,2 em θ = 8°.
2. **Ação local com cpi:** `p = (cpe médio − cpi)·q_vedação`, um valor por caso. O memorial `vento0` aplica o cpi na parede e
   não aplica no telhado. Nós aplicamos nos dois.
3. **Fora do campo de uma tabela** (h/b, θ ou a/b sem valor na norma): é pendência, e a memória não sai. Nunca extrapolar.
   Exceções que viram só aviso:
   - Tab. 6 com a/b > 4 usa a linha 2–4.
   - Uma água com θ < 5° usa a Tab. 7 pela Nota 2.
4. **Grupo de pórticos** = pórticos com a mesma carga em todas as barras (arredondada a 0,001 kN/m). Isso equivale aos
   pórticos que caem na mesma faixa de zona e não exige regra de faixa. Um pórtico entre duas zonas recebe a integral da
   pressão na largura de influência (média ponderada).
5. **cpi da condição a)** (duas faces opostas permeáveis) depende da direção: +0,2 com vento perpendicular à face permeável,
   −0,3 com vento perpendicular à impermeável. Dá UM caso por direção, não dois.
6. **Abertura dominante a barlavento:** cpi interpolado linearmente na proporção (1 → +0,1 … 6 → +0,8). Proporção < 1 é
   pendência. As demais situações de c) (sotavento, face paralela, alta sucção) entram como **cpi informado** com
   justificativa obrigatória, valendo para todas as direções.
7. **Uma água:** H/I = metade do lado alto, L/J = metade do lado baixo. α = 90° é o vento vindo do lado alto (corte A-A da
   Tab. 8). Na Nota 1 da Tab. 8, com a/b = 1, vale o valor de "H e L ᵃ" (o mais severo).
8. **Faixas da Tab. 8 (cpe médio):**
   - H1/L1: do canto até a distância b ao longo do beiral (com a < 2b, até a/2);
   - H2/L2: o miolo;
   - He/Le: faixas de oitão de largura y, cada uma na sua metade.
9. **Ações locais da Tab. 9** (calha central), pela figura:
   - Faixa ao longo do beiral (lado y = 0 e y = b), a partir da empena de barlavento:
     - a/b = 1: um trecho até a/2;
     - a/b = 2: trechos de 0 a y, de y a a/4 e de a/4 a a/2 quando a figura dá três valores; de 0 a a/4 e de a/4 a a/2 quando
       dá dois.
   - Faixa ao longo da empena de barlavento (largura y), do canto até b/2.
   - Entre a/b = 1 e 2: usar a/b = 2 (mais severo), com aviso.
   - Os valores estão na Task 1. O "1,2" sem sinal da figura (a/b = 2, θ = −15°, h'p/h = 0,20) é lido como −1,2.
10. **DXF:** um arquivo só, com uma camada por caso (`CASO_0_CPI-0.3` …) e as plantas dos casos empilhadas com 20 m de
    folga. Usa a rota `/api/ferramentas/calculos/[id]/dxf` existente, sem rota nova.
11. **Pressão interna em faixa:** no modo "q por faixa", cada faixa de parede usa o q do topo da faixa no cpe e no cpi.

## Review Focus

- **Galpão com a < b digitado** (largura maior que o comprimento). A norma chama b a menor dimensão. Trocar a e b por dentro mudaria as
  zonas de lugar em relação ao que o engenheiro desenhou. Decisão: pendência
  "a é o comprimento (a ≥ b): troque os valores". Teste na Task 3.
- **Espaçamento que não divide a** (a = 40, s = 6). O último vão fica menor. Os pórticos de extremidade e o penúltimo têm
  larguras de influência próprias, e a soma das larguras tem de dar a. Teste na Task 7.
- **Faixas de altura acima de h:** um corte maior que a altura da parede é ignorado. Corte 0 ou negativo, ou lista fora de
  ordem, é normalizado (ordena, tira repetidos e o que estiver fora de 0 < z < h). Teste na Task 2.
- **Terça que cai exatamente no limite de duas zonas** (x = x₁ da Tab. 7): pega a zona mais nociva das duas, nunca a média.
  Teste na Task 7.
- **Mudar uma escolha depois de confirmar:** a confirmação de "escolhas" e a de "cpi" caducam (assinatura) e a memória volta
  a bloquear. Teste na Task 11.

---

### Task 1: Tabelas 6 a 9 e o cpi da norma, com a leitura delas

**Files:**
- Create: `src/modules/ferramentas/calc/vento/estruturas/coeficientes.ts`
- Create: `src/modules/ferramentas/calc/vento/estruturas/interpolar.ts`
- Test: `src/modules/ferramentas/calc/vento/estruturas/coeficientes.test.ts`

**Interfaces:**
- Produces:
  - `interpolarLinear(x: number, pontos: readonly (readonly [number, number])[]): number` — os pontos estão ordenados por x;
    x fora da faixa lança `RangeError`.
  - `piorEntreVizinhos(x: number, pontos: readonly (readonly [number, number | null])[]): number | null` — regra da
    decisão 1.
  - `type FaixaHb = "ate_meio" | "ate_1_5" | "ate_6"`. `faixaHb(hb: number): FaixaHb | null` — null se hb > 6.
  - `ceParedes(hb: number, ab: number): { a0: { A1B1, A2B2, A3B3, C, D }; a90: { A, B, C1D1, C2D2 }; cpeMedio: number } | null`
    (números; A3B3 pela Nota 3; a/b entre 3/2 e 2 interpolado pela Nota 2; a/b > 4 usa 2–4).
  - `ceDuasAguas(hb: number, thetaGraus: number, ab: number): { a90: { EFI, GHJ }; a0: { EG, FH, IJ }; cpeMedio: { oitao, cantoBeiral, beiral, cumeeira } } | null`
    — cada cpeMedio é `number | null` (faixa ausente).
  - `ceUmaAgua(thetaGraus: number, ab: number): { a90: { HI, LJ }; a45: { H, L }; a0: { HLa, HLb, IJ }; am45: { H, L }; am90: { HI, LJ }; cpeMedio: { H1, H2, L1, L2, He, Le } } | null`
  - `ceCalhaCentral(ab: number, hpSobreH: number): { a90: { EF, GH }; a0: { EG, FH } } | null` e
    `locaisCalhaCentral(ab: number, thetaGraus: number, hpSobreH: number): { beiral: { ate: "y" | "a/4" | "a/2"; cpe: number }[]; empena: number } | null`
  - `cpiAberturaBarlavento(proporcao: number): number | null` (null se < 1).

- [ ] **Step 1: Escrever os testes**, com os números da norma (cada um aponta a tabela):

```ts
expect(ceParedes(0.2, 1.33)).toMatchObject({ a0: { A1B1: -0.8, A2B2: -0.5, C: 0.7, D: -0.4 }, a90: { A: 0.7, B: -0.4, C1D1: -0.8, C2D2: -0.4 }, cpeMedio: -0.9 });
expect(ceParedes(0.2, 1.33)!.a0.A3B3).toBeCloseTo(-0.5 + (1.33 - 1) * (-0.2 + 0.5), 6); // Nota 3
expect(ceParedes(1, 1.75)!.a0.A2B2).toBeCloseTo(-0.45, 6); // Nota 2: entre -0,5 e -0,4
expect(ceParedes(7, 1)).toBeNull();
expect(ceDuasAguas(0.2, 8, 1.33)!.a90.EFI).toBeCloseTo(-1.08, 6); // memorial vento0
expect(ceDuasAguas(0.2, 8, 1.33)!.cpeMedio).toEqual({ oitao: -1.4, cantoBeiral: -1.4, beiral: -1.2, cumeeira: -1.2 });
expect(ceDuasAguas(1, 0, 1)!.cpeMedio.cumeeira).toBeNull(); // "—" na tabela
expect(ceDuasAguas(0.2, 61, 1)).toBeNull();
expect(ceUmaAgua(12.5, 1)!.a90).toEqual({ HI: -0.95, LJ: -0.5 });
expect(ceUmaAgua(25, 1)!.cpeMedio).toEqual({ H1: -1.8, H2: -0.7, L1: -0.9, L2: -0.9, He: -2.0, Le: -2.0 });
expect(ceUmaAgua(31, 1)).toBeNull();
expect(ceCalhaCentral(1, 0.05)).toEqual({ a90: { EF: -0.6, GH: -0.2 }, a0: { EG: -0.7, FH: -0.1 } });
expect(cpiAberturaBarlavento(2.5)).toBeCloseTo(0.55, 6);
expect(cpiAberturaBarlavento(0.8)).toBeNull();
expect(piorEntreVizinhos(8, [[5, -1.2], [10, null]])).toBe(-1.2);
```

- [ ] **Step 2: Rodar e ver falhar.** `npx vitest run src/modules/ferramentas/calc/vento/estruturas/coeficientes.test.ts`
  → FAIL (módulo não existe).

- [ ] **Step 3: Implementar.** Os dados entram como constantes, cópia exata das tabelas:

```ts
// Tabela 6 — [A1B1, A2B2, C, D, A, B, C1D1, C2D2, cpeMedio]; linhas: faixa h/b × (a/b 1–3/2 | 2–4)
const TAB6 = {
  ate_meio: { curta: [-0.8, -0.5, 0.7, -0.4, 0.7, -0.4, -0.8, -0.4, -0.9], longa: [-0.8, -0.4, 0.7, -0.3, 0.7, -0.5, -0.9, -0.5, -1.0] },
  ate_1_5:  { curta: [-0.9, -0.5, 0.7, -0.5, 0.7, -0.5, -0.9, -0.5, -1.1], longa: [-0.9, -0.4, 0.7, -0.3, 0.7, -0.6, -0.9, -0.5, -1.1] },
  ate_6:    { curta: [-1.0, -0.6, 0.8, -0.6, 0.8, -0.6, -1.0, -0.6, -1.2], longa: [-1.0, -0.5, 0.8, -0.3, 0.8, -0.6, -1.0, -0.6, -1.2] },
};
// Tabela 7 — θ: [EFI, GHJ, EG, FH, oitão(///), cantoBeiral(\\\), beiral(≡), cumeeira(pontilhado)]; null = célula vazia ou "—"
const TAB7 = {
  ate_meio: { 0: [-0.8,-0.4,-0.8,-0.4,-2.0,-2.0,-2.0,null], 5: [-0.9,-0.4,-0.8,-0.4,-1.4,-1.2,-1.2,-1.0], 10: [-1.2,-0.4,-0.8,-0.6,-1.4,-1.4,null,-1.2],
    15: [-1.0,-0.4,-0.8,-0.6,-1.4,-1.2,null,-1.2], 20: [-0.4,-0.4,-0.7,-0.6,-1.0,null,null,-1.2], 30: [0,-0.4,-0.7,-0.6,-0.8,null,null,-1.1],
    45: [0.3,-0.5,-0.7,-0.6,null,null,null,-1.1], 60: [0.7,-0.6,-0.7,-0.6,null,null,null,-1.1] },
  ate_1_5: { 0: [-0.8,-0.6,-1.0,-0.6,-2.0,-2.0,-2.0,null], 5: [-0.9,-0.6,-0.9,-0.6,-2.0,-2.0,-1.5,-1.0], 10: [-1.1,-0.6,-0.8,-0.6,-2.0,-2.0,-1.5,-1.2],
    15: [-1.0,-0.6,-0.8,-0.6,-1.8,-1.5,-1.5,-1.2], 20: [-0.7,-0.5,-0.8,-0.6,-1.5,-1.5,-1.5,-1.0], 30: [-0.2,-0.5,-0.8,-0.8,-1.0,null,null,-1.0],
    45: [0.2,-0.5,-0.8,-0.8,null,null,null,null], 60: [0.6,-0.5,-0.8,-0.8,null,null,null,null] },
  ate_6: { 0: [-0.8,-0.6,-0.9,-0.7,-2.0,-2.0,-2.0,null], 5: [-0.8,-0.6,-0.8,-0.8,-2.0,-2.0,-1.5,-1.0], 10: [-0.8,-0.6,-0.8,-0.8,-2.0,-2.0,-1.5,-1.2],
    15: [-0.8,-0.6,-0.8,-0.8,-1.8,-1.8,-1.5,-1.2], 20: [-0.8,-0.6,-0.8,-0.8,-1.5,-1.5,-1.5,-1.2], 30: [-1.0,-0.5,-0.8,-0.7,-1.5,null,null,null],
    40: [-0.2,-0.5,-0.8,-0.7,-1.0,null,null,null], 50: [0.2,-0.5,-0.8,-0.7,null,null,null,null], 60: [0.5,-0.5,-0.8,-0.7,null,null,null,null] },
};
// Tabela 8 — θ: [90 HI, 90 LJ, 45 H, 45 L, 0 HLa, 0 HLb, -45 H, -45 L, -90 HI, -90 LJ] e cpe médio [H1, H2, L1, L2, He, Le]
const TAB8_CE = { 5: [-1.0,-0.5,-1.0,-0.9,-1.0,-0.5,-0.9,-1.0,-0.5,-1.0], 10: [-1.0,-0.5,-1.0,-0.8,-1.0,-0.5,-0.8,-1.0,-0.4,-1.0],
  15: [-0.9,-0.5,-1.0,-0.7,-1.0,-0.5,-0.6,-1.0,-0.3,-1.0], 20: [-0.8,-0.5,-1.0,-0.6,-0.9,-0.5,-0.5,-1.0,-0.2,-1.0],
  25: [-0.7,-0.5,-1.0,-0.6,-0.8,-0.5,-0.3,-0.9,-0.1,-0.9], 30: [-0.5,-0.5,-1.0,-0.6,-0.8,-0.5,-0.1,-0.6,0,-0.6] };
const TAB8_CPE = { 5: [-2.0,-1.5,-2.0,-1.5,-2.0,-2.0], 10: [-2.0,-1.5,-2.0,-1.5,-2.0,-2.0], 15: [-1.8,-0.9,-1.8,-1.4,-2.0,-2.0],
  20: [-1.8,-0.8,-1.8,-1.4,-2.0,-2.0], 25: [-1.8,-0.7,-0.9,-0.9,-2.0,-2.0], 30: [-1.8,-0.5,-0.5,-0.5,-2.0,-2.0] };
// Tabela 9 (h/b = 0,5) — a/b: { "ate_0_05" | "0_1_a_0_2": [EF, GH, EG, FH] }
const TAB9 = { 1: { ate_0_05: [-0.6,-0.2,-0.7,-0.1], "0_1_a_0_2": [-0.7,-0.4,-0.7,-0.3] },
               2: { ate_0_05: [-0.8,-0.3,-0.4,0.2],  "0_1_a_0_2": [-0.8,-0.5,-0.5,0.2] } };
// Tabela 9, cpe médio (figuras): chave `${a/b}|${θ}|${h'p/h}` → beiral (trechos a partir da empena de barlavento) + empena
const TAB9_LOCAIS = {
  "1|-10|<=0.10": { beiral: [{ ate: "a/2", cpe: -1.4 }], empena: -1.2 },
  "1|-10a-15|0.20": null, // "sem ações locais"
  "1|-15|<=0.05": { beiral: [{ ate: "a/2", cpe: -1.2 }], empena: -1.0 },
  "1|-15|0.10": { beiral: [{ ate: "a/2", cpe: -1.0 }], empena: -0.8 },
  "2|-10|<=0.10": { beiral: [{ ate: "y", cpe: -1.8 }, { ate: "a/4", cpe: -1.5 }, { ate: "a/2", cpe: -1.0 }], empena: -1.2 },
  "2|-10|0.20": { beiral: [{ ate: "a/4", cpe: -1.2 }, { ate: "a/2", cpe: -0.8 }], empena: -1.2 },
  "2|-15|<=0.10": { beiral: [{ ate: "y", cpe: -1.8 }, { ate: "a/4", cpe: -1.5 }, { ate: "a/2", cpe: -0.8 }], empena: -1.2 },
  "2|-15|0.20": { beiral: [{ ate: "a/4", cpe: -1.2 }, { ate: "a/2", cpe: -0.8 }], empena: -1.0 },
};
const CPI_BARLAVENTO: [number, number][] = [[1, 0.1], [1.5, 0.3], [2, 0.5], [3, 0.6], [6, 0.8]]; // ≥ 6 → 0,8
```

  Regras de leitura:
  - Ce interpolam em θ e, nas Notas 2 e 3 (Tab. 6) e na Nota 1 (Tab. 8), em a/b. A Nota 3 da Tab. 7 (I e J, vento 0°)
    interpola entre FH em a/b = 1 e −0,2 em a/b ≥ 2. Com isso, `a0.IJ` da Tab. 7 é calculado, não tabelado.
  - cpe médio segue a decisão 1 (`piorEntreVizinhos`).
  - Tab. 9:
    - a/b entre 1 e 2: Ce interpolado;
    - h'p/h entre 0,05 e 0,1: usar a linha "0,1 a 0,2";
    - h'p/h > 0,2 ou a/b fora de 1–2: null;
    - θ entre −10° e −15°: nos locais, a figura do θ mais próximo (empate: −15°); h'p/h entre as colunas da figura: a
      coluna de cima;
    - a/b intermediário nos locais: usar a/b = 2 (decisão 9).
  - Cada função devolve null fora do campo, nunca extrapola.

- [ ] **Step 4: Rodar.** O mesmo comando → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): tabelas 6 a 9 e cpi da NBR 6123:2023 para estruturas`.

---

### Task 2: Base comum — q por faixa, casos de cpi, unidades, confirmações

**Files:**
- Create: `src/modules/ferramentas/calc/vento/estruturas/tipos.ts`, `q.ts`, `casos.ts`, `unidades.ts`
- Modify: `src/modules/ferramentas/calc/vento/confirmacoes.ts` (acrescentar o item `"cpi"` no FIM de `ITENS_CONFIRMAVEIS`, com
  o rótulo "Pressão interna (cpi)"; ampliar o rótulo de `escolhas` para não citar só o edifício)
- Test: `q.test.ts`, `casos.test.ts`, `unidades.test.ts` na mesma pasta

**Interfaces:**
- Produces (`tipos.ts`):
  - `type CondicaoCpi = { tipo: "duas_faces"; facesPermeaveis: "empenas" | "laterais" } | { tipo: "quatro_faces" } | { tipo: "estanque" } | { tipo: "barlavento"; proporcao: number } | { tipo: "informado"; valores: number[]; justificativa: string }`
    — "empenas" = as faces x = 0 e x = a; "laterais" = y = 0 e y = b.
  - `type CasoCpi = { cpi: number; rotulo: string }`
  - `type FaixaQ = { z0: number; z1: number; s2: number; vk: number; q: number }` (q em N/m²).
  - `type EscolhasVento = { v0: number; s1: Record<Direcao, ParametrosS1>; categoria: Categoria; classe: Classe; grupoS3: GrupoS3; reduzirS3Vedacao: boolean }`.
- Produces (funções):
  - `faixasDeAltura(cortes: number[], h: number): number[]` — normaliza: ordena, tira repetidos e o que está fora de 0 < z < h.
  - `qEstrutura(e: EscolhasVento, d: Direcao, modo: "faixas" | "topo", cortes: number[], h: number, H: number): { paredes: FaixaQ[]; cobertura: FaixaQ }`
    — S1 de cada faixa via `s1NoPonto(e.s1[d], z1)`, S2 via `s2(z1, categoria, classe)`.
  - `qVedacao(e: EscolhasVento, d: Direcao, H: number): FaixaQ` — classe A, z = H, S3 × 0,92 se `reduzirS3Vedacao`.
  - `casosDeCpi(c: CondicaoCpi, d: Direcao): CasoCpi[]`:
    - duas_faces: um caso; +0,2 se o vento é perpendicular a uma face permeável (empenas: 0/180; laterais: 90/270), senão −0,3;
    - quatro_faces: `[−0,3, 0]`;
    - estanque: `[−0,2, 0]`;
    - barlavento: `[cpiAberturaBarlavento(p)]`;
    - informado: os valores.
  - `kNParaTf(v: number): number` (× 0,101972); `fmtKnTf(kN: number, casas: number, unidade: "kN/m²" | "kN/m" | "kN"): string`
    → `"−0,26 kN/m² (−0,026 tf/m²)"`.

- [ ] **Step 1: Testes.**
  - `qEstrutura` do memorial vento0 (V0 30, S1 plano, II, B, S3 grupo 3, h 6, H 8,11, modo topo): `cobertura.s2 ≈ 0,9617`,
    `vk ≈ 28,85`, `q ≈ 510,3` (±0,5).
  - Modo faixas com `cortes = [5]`, h = 6: duas faixas de parede, [0–5] com S2(5) e [5–6] com S2(6).
  - `faixasDeAltura([7, 5, 0, 5, -1], 6)` → `[5]`.
  - `qVedacao` com classe B escolhida: usa S2 classe A. Com `reduzirS3Vedacao`, Vk × 0,92.
  - `casosDeCpi({tipo:"duas_faces",facesPermeaveis:"empenas"}, 0)` → `[{cpi:0.2}]`, e com 90 → `[{cpi:-0.3}]`.
  - `fmtKnTf(-0.255, 2, "kN/m²")` → `"−0,26 kN/m² (−0,026 tf/m²)"`.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** rodar → PASS, e também
  `npx vitest run src/modules/ferramentas/calc/vento` inteiro (o edifício não pode mudar).
- [ ] **Step 5: Commit** `feat(ferramentas): base comum de vento para estruturas (q por faixa e casos de cpi)`.

---

### Task 3: Entrada e geometria do galpão

**Files:**
- Create: `src/modules/ferramentas/calc/vento/estruturas/galpao/entrada.ts` (tipos), `geometria.ts`, `regras.ts` (problemas puros),
  `entrada-schema.ts` (Zod, só servidor e savefile)
- Test: `geometria.test.ts`, `regras.test.ts`

**Interfaces:**
- Produces:
  - Tipos de entrada:
    - `type Cobertura = "duas_aguas" | "uma_agua" | "calha_central"`.
    - `type EntradaGalpao = EscolhasVento & { cobertura: Cobertura; a: number; b: number; h: number; inclinacao: { modo: "graus" | "porcento" | "altura"; valor: number }; espacamentoPorticos: number; tercasCobertura: number; tercasFechamento: number; cpi: CondicaoCpi; modoQ: "faixas" | "topo"; cortes: number[]; ct: 0.01 | 0.02 | 0.04; altaTurbulencia: boolean }`.
  - `type GeometriaGalpao = { a; b; h; theta; i; c; H; hb; ab; x1: number; y: number; faixaCpeParede: number; comprimentoAgua: number; hp?: number }`:
    - duas águas: c = (b/2)·tgθ, H = h + c;
    - uma água: c = b·tgθ, H = h + c (h no beiral baixo);
    - calha: θ negativo na entrada, c = h'p = (b/2)·tg|θ|, h na calha, H = h + h'p;
    - `x1 = min(max(b/3, a/4), 2h)`, `y = min(h, 0,15·b)`, `faixaCpeParede = min(0,2·b, h)`.
  - `geometriaGalpao(e): GeometriaGalpao` — θ, i e c ligados: `inclinacao` guarda o que a pessoa digitou e o resto é
    derivado (i = 100·tgθ). Na calha, θ e i são negativos.
  - `problemasDoGalpao(e): ProblemaDaEntrada[]` — mesmas mensagens na tela e no Zod:
    - "a é o comprimento (a ≥ b): troque os valores.";
    - a, b, h e espaçamentos > 0;
    - espaçamento ≤ a;
    - calha com θ fora de −10°…−15° → "A Tabela 9 vale para inclinação de −10° a −15°.";
    - justificativa do cpi informado com pelo menos 10 caracteres;
    - valores do cpi informado entre −1,5 e +1,0.
  - `entradaGalpaoSchema` (Zod sobre a forma + `superRefine` com `problemasDoGalpao`, padrão de `calc/vento/entrada.ts`).
- [ ] **Step 1: Testes.**
  - Duas águas a 40, b 30, h 6, θ 8° → c ≈ 2,108, H ≈ 8,108, i ≈ 14,05, x1 = 10, y = 4,5, faixaCpeParede = 6 (o memorial dá
    2,11, 8,11, 14,1, 10, 4,5 e 6).
  - i = 14,05% dá θ ≈ 8°.
  - a = 20, b = 30 → problema no campo `a`.
  - Calha com θ = −8° → problema.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): entrada e geometria do galpão (vento)`.

---

### Task 4: Zonas de parede e de cobertura por direção (duas águas, uma água, calha)

**Files:**
- Create: `estruturas/galpao/zonas.ts`
- Test: `estruturas/galpao/zonas.test.ts`

**Interfaces:**
- Consumes: Task 1 (`ceParedes`, `ceDuasAguas`, `ceUmaAgua`, `ceCalhaCentral`), Task 3 (`GeometriaGalpao`).
- Produces:
  - `type Superficie = "parede_y0" | "parede_yb" | "empena_x0" | "empena_xa" | "agua_1" | "agua_2"`.
    - Duas águas: água 1 vai de y = 0 a b/2, água 2 de b/2 a b.
    - Uma água: só `agua_1`, de 0 a b.
    - Calha: água 1 de 0 a b/2, água 2 de b/2 a b.
  - `type Ret = { u0: number; u1: number; v0: number; v1: number }`:
    - parede: u ao longo da parede (x nas `parede_y*`, y nas `empena_*`), v = z;
    - cobertura: u = x, v = y.
  - `type Zona = { nome: string; superficie: Superficie; ret: Ret; ce: number; origem: string }` — `nome` é o da norma (A1,
    C, EFI…), `origem` como "Tab. 7 — θ = 8°, h/b = 0,20".
  - `zonasDaDirecao(g: GeometriaGalpao, cobertura: Cobertura, d: Direcao, altaTurbulencia: boolean): { zonas: Zona[]; pendencias: Pendencia[]; avisos: string[] }`:
    - Recortes da Tab. 6: A1/B1 de 0 a x1 a partir da empena de barlavento; A2/B2 de x1 a a/2; A3/B3 de a/2 a a. C1/D1
      vai até min(2h, b/2) a partir da parede de barlavento.
    - Recortes da Tab. 7: E/G de 0 a x1; F/H de x1 a a/2; I/J de a/2 a a.
    - Tab. 8 a 0°: "H e L ᵃ" de 0 a b/2; "ᵇ" de b/2 a a/2; I e J de a/2 a a.
    - Tab. 9: E/G de 0 a a/2, F/H o resto.
    - 180° e 270° espelham 0° e 90°.
    - Uma água: 90° = α 90 (vento do lado alto, y = 0, para +Y) e 270° = α −90.
    - Alta turbulência: Ce × 2/3 na parede de sotavento (D a 0°, B a 90°, 6.1.3.2).
  - `zonasDiagonaisUmaAgua(g): { direcao: 45 | -45; H: number; L: number }[]` (tabela à parte).
- [ ] **Step 1: Testes** (galpão do memorial, duas águas):
  - a 0°, `parede_y0` tem A1 (−0,8, u 0–10), A2 (−0,5, u 10–20) e A3 com −0,5 + 0,33·0,3;
  - `empena_x0` = C (+0,7); `empena_xa` = D (−0,4);
  - cobertura E/G (−0,8, u 0–10), F/H (−0,4), I/J pela Nota 3;
  - a 90°, `agua_1` = EF (−1,08), `agua_2` = GH (−0,4), `parede_y0` = A (+0,7), C1 no `empena_x0` com u (= y)
    de 0 a 12 = −0,8;
  - 180° espelha 0° (A1 em u 30–40);
  - a soma das áreas das zonas de cada superfície = área da superfície;
  - uma água θ 15°, a 90°: `agua_1` H/I de y 0–15 com −0,9 e L/J de 15–30 com −0,5;
  - uma água θ 35° → pendência; uma água θ 3° → aviso "Nota 2: Tabela 7" e Ce da Tab. 7;
  - calha a/b = 1,5, h/b = 0,5, h'p/h = 0,05 → EF −0,7 (média de −0,6 e −0,8);
  - alta turbulência a 0°: D = −0,4 × 2/3.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): zonas de vento do galpão pelas Tabelas 6 a 9`.

---

### Task 5: Ações locais (cpe médio)

**Files:**
- Create: `estruturas/galpao/locais.ts`
- Test: `estruturas/galpao/locais.test.ts`

**Interfaces:**
- Produces:
  - `type AcaoLocal = { faixa: string; superficie: Superficie; rets: Ret[]; cpe: number; origem: string }`.
  - `acoesLocais(g, cobertura, d): AcaoLocal[]`, com as faixas por cobertura:
    - paredes (Nota 4 da Tab. 6): faixa de barlavento das paredes paralelas ao vento, largura `faixaCpeParede`;
    - duas águas, as 4 faixas da figura da Tab. 7 (decisão de mapeamento lida na página 33):
      - oitão `///`: largura y nas duas empenas, b inteiro;
      - canto do beiral `\\\`: x1 × y nos 4 cantos, sem o oitão;
      - beiral `≡`: largura y entre os cantos;
      - cumeeira (pontilhado): y de cada lado da cumeeira, entre os oitões;
    - uma água, Tab. 8: H1/H2/L1/L2/He/Le (decisão 8);
    - calha: Tab. 9 (decisão 9).
  - Faixa com cpe `null` não sai. A lista é a mesma nas quatro direções; só as paredes mudam com a direção.
- [ ] **Step 1: Testes.**
  - Memorial: parede −0,9 com faixa de 6 m.
  - θ 8°: oitão −1,4 (rets em u 0–4,5 e 35,5–40), canto −1,4, beiral −1,2, cumeeira −1,2.
  - Duas águas θ 45° h/b 0,2: só cumeeira (−1,1).
  - Uma água θ 25°: L1 = L2 = −0,9.
  - Calha a/b = 2, θ −10°, h'p/h 0,08: beiral `[−1,8 até y, −1,5 até a/4, −1,0 até a/2]`, empena −1,2.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): ações locais (cpe médio) do galpão`.

---

### Task 6: Casos de carga com pressão por zona

**Files:**
- Create: `estruturas/galpao/casos.ts`
- Test: `estruturas/galpao/casos.test.ts`

**Interfaces:**
- Consumes: Tasks 2, 4, 5.
- Produces:
  - `type ZonaComPressao = Zona & { q: number; pressao: number }` (N/m²). Uma zona de parede cortada pelas faixas de altura
    vira uma zona por faixa (o `ret.v` recortado), com o q da faixa.
  - `type CasoCarga = { id: string; direcao: Direcao; cpi: number; rotuloCpi: string; zonas: ZonaComPressao[]; locais: (AcaoLocal & { q: number; pressao: number })[] }`
    — `id` = `${d}|${cpi}`, por exemplo `"0|-0.3"`.
  - `casosDeCarga(e: EntradaGalpao, g: GeometriaGalpao): { casos: CasoCarga[]; pendencias: Pendencia[]; avisos: string[] }`
    — ordem: direção (0, 90, 180, 270) e, dentro dela, a ordem do `casosDeCpi`. Os locais usam `qVedacao` (decisão 2).
- [ ] **Step 1: Testes.**
  - Memorial, modo topo, quatro faces: 8 casos.
  - Caso `"0|-0.3"`: zona A1 com pressão ≈ −0,5·510,3; local de parede (−0,9 + 0,3)·q_vedação. q_vedação aqui = classe A
    em H: S2 A cat II z 8,11 = 1·1·0,811^0,085.
  - Caso `"90|0"`: EF = −1,08·q.
  - Modo faixas com corte em 5 m: a zona A1 vira duas, com q diferentes.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): casos de carga do galpão (direção × cpi)`.

---

### Task 7: Pórticos, nós, terças e atrito

**Files:**
- Create: `estruturas/galpao/porticos.ts`, `tercas.ts`, `atrito.ts`
- Test: um `*.test.ts` para cada

**Interfaces:**
- Produces:
  - `posicoesDosPorticos(a: number, s: number): { x: number; largura: number }[]`:
    - pórticos em 0, s, 2s… e um em a se o último vão sobrar;
    - largura de influência = metade do vão de cada lado;
    - a soma das larguras = a.
  - `type Barra = "coluna_y0" | "coluna_yb" | "agua_1" | "agua_2"`.
  - `type CargaBarra = { barra: Barra; trechos: { de: number; ate: number; kNm: number }[] }`:
    - coluna: trechos em z;
    - água: trechos ao longo da projeção em y, um só quando a zona é uniforme.
  - `cargasDoPortico(caso: CasoCarga, x: number, largura: number, g, cobertura): CargaBarra[]` — kN/m = ∫ pressão na faixa
    [x − largura/2, x + largura/2] ÷ 1000. Na extremidade, a faixa é recortada em [0, a].
  - `gruposDePorticos(caso, posicoes, g, cobertura): { porticos: number[]; cargas: CargaBarra[] }[]` — decisão 4.
  - `envoltoriaDasBarras(casos, posicoes, g, cobertura): { barra: Barra; max: number; min: number }[]` — o pior de todos os
    pórticos e casos (a linha à parte da spec).
  - `nosDoPortico(cargas: CargaBarra[], g, espTercaCob: number, espTercaFech: number): { barra: Barra; posicao: number; kN: number }[]`
    — nós nas terças, ao longo da água no comprimento inclinado, e nas longarinas da coluna (z = e, 2e… até h, sem a base).
    Força = kN/m × comprimento de influência, perpendicular à superfície.
  - `tercasDaCobertura(casos, g, esp: number): { y: number; tipo: "comum" | "borda" | "cumeeira"; pressaoMax: number; succaoMax: number; kNmMax: number; kNmMin: number }[]`
    e `tercasDoFechamento(...)` — por terça, a envoltória nos casos:
    - terça comum: zona mais nociva ao longo dela, com q_vedação (decisão "terças" da spec);
    - terça dentro de uma faixa local: a ação local com cpi;
    - terça no limite de duas zonas: a mais nociva das duas.
  - `atrito(g, q: number, ct): { direcao: Direcao; l1: number; l2: number; exige: boolean; telhado: number; paredes: number; total: number }[]`
    — `exige` quando ℓ2/h > 4 ou ℓ2/ℓ1 > 4. Fórmulas de 6.1.5 (h ≤ ℓ1 usa 4h; h > ℓ1 usa 4ℓ1). Força em kN.
- [ ] **Step 1: Testes.**
  - `posicoesDosPorticos(40, 5)`: 9 pórticos, larguras 2,5 / 5 … / 2,5.
  - `posicoesDosPorticos(40, 6)`: 8 pórticos, último vão 4, soma 40.
  - Memorial, caso `"0|-0.3"`, pórtico em x = 5 (largura 5, dentro de A1): coluna_y0 = −1,276 kN/m (±0,005).
  - Caso `"90|0"`, `agua_1` = −2,755 kN/m.
  - Pórtico em x = 10 (metade em A1 e metade em A2) = média ponderada.
  - Grupos a 90°: 2 grupos (extremidade e intermediário).
  - Atrito a 0° com Ct 0,02: telhado 4,90, paredes 1,96, total 6,86. A 90°: 2,45 / 0,73 / 3,18.
  - Terça em y = x1 exato: pega a mais nociva.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): pórticos, nós, terças e atrito do galpão`.

---

### Task 8: Motor completo `calcularGalpao` e conferência com o memorial

**Files:**
- Create: `estruturas/galpao/calcular.ts`, `estruturas/galpao/galpao-de-teste.ts` (a entrada do memorial vento0)
- Test: `estruturas/galpao/calcular.test.ts`

**Interfaces:**
- Produces:
  - `type ResultadoGalpao = { geometria: GeometriaGalpao; qVedacao: Record<Direcao, FaixaQ>; casos: CasoCarga[]; porticos: { caso: string; grupos: ReturnType<typeof gruposDePorticos> }[]; envoltoria: ReturnType<typeof envoltoriaDasBarras>; nos: { caso: string; grupo: number; nos: ReturnType<typeof nosDoPortico> }[]; tercasCobertura; tercasFechamento; diagonais: ReturnType<typeof zonasDiagonaisUmaAgua> | null; atrito; pendencias: Pendencia[]; avisos: string[] }`.
  - `calcularGalpao(e: EntradaGalpao): ResultadoGalpao` — sem pendência de entrada (`problemasDoGalpao`).
  - `GALPAO_DE_TESTE: EntradaGalpao`, a entrada do memorial:
    - V0 30, S1 plano, categoria II, classe B, S3 grupo 3, quatro faces;
    - duas águas, a 40, b 30, h 6, θ 8°;
    - pórticos a 5 m, terças 2,5 e 2,5;
    - modo topo, Ct 0,02.
- [ ] **Step 1: Teste de conferência** (os números do memorial vento0 que esta entrada reproduz; diferença na 3ª casa é
  arredondamento):
  - q ≈ 0,51 kN/m²;
  - 8 casos;
  - pórtico zona A a 0° com cpi −0,3 = −1,276 kN/m;
  - 0° com cpi 0 = −2,041;
  - EF a 90° com cpi 0 = −2,755;
  - a 90° com cpi 0, a coluna da parede de barlavento (A, Ce +0,7) = +1,786 kN/m;
  - atrito 6,86 kN;
  - zero pendências.

  Onde o motor divergir do memorial por decisão deste plano (decisões 1–2), o teste usa o valor do motor com um comentário
  citando a decisão.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): motor do vento em galpão`.

---

### Task 9: Memória de cálculo e desenhos

**Files:**
- Create: `estruturas/galpao/memoria.ts`
- Create: `src/modules/ferramentas/memoria/diagramas/vento-galpao-planta.ts` (planta das zonas de um caso: cobertura + paredes
  rebatidas, cotas, pressão em cada zona) e `vento-galpao-corte.ts` (corte com as cargas do pórtico)
- Test: `memoria.test.ts`, `vento-galpao-planta.test.ts` (cores só da `PALETA_VENTO` — `coresForaDaPaleta(svg)` vazio)

**Interfaces:**
- Produces: `memoriaGalpao(e: EntradaGalpao, r: ResultadoGalpao, ctx: ContextoMemoriaVento, base: BaseMemoriaVento): MemoriaDoc`.
  Seções, da spec 6.2:
  1. Objetivo.
  2. Base normativa e convenção de sinais.
  3. Dados de entrada (com origem e conferidos).
  4. Vk e q (estrutura por faixa e vedação).
  5. Coeficientes, pressões e esforços: por caso, a planta, o corte e a tabela de zonas (zona, superfície, retângulo em m,
     q, Ce, cpi, Ce − cpi, kN/m² (tf/m²)); por caso, os grupos de pórticos e os nós; a envoltória por barra; terças; ações
     locais; atrito; ±45° da uma água.
  6. Limites de validade.
  7. Notas e responsabilidade técnica, com a frase "a envoltória é tomada nos esforços do modelo, nunca nos coeficientes".

  Sem texto da norma além do nome das seções e dos valores (regra da memória do edifício).
- [ ] **Step 1: Testes.**
  - Sete seções numeradas.
  - A tabela de zonas do caso `0|-0.3` tem a linha A1 com "−0,26 kN/m² (−0,026 tf/m²)".
  - Os itens confirmados aparecem.
  - Os avisos aparecem na seção 6.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): memória de cálculo do vento em galpão`.

---

### Task 10: DXF por caso

**Files:**
- Create: `src/modules/ferramentas/dxf/vento-galpao.ts`
- Modify: `src/modules/ferramentas/dxf/index.ts` (case `"vento-galpao-nbr6123-2023"`: parse por `entradaGalpaoSchema`, com
  pendência → lança `MemoriaBloqueadaError` com a mesma frase da memória)
- Test: `src/modules/ferramentas/dxf/vento-galpao.test.ts`

**Interfaces:**
- Produces: `desenharGalpaoVento(e: EntradaGalpao, r: ResultadoGalpao): DxfDocumento`:
  - decisão 10: uma camada por caso (`CASO_<d>_CPI<cpi>`, com o ponto trocado por vírgula, por exemplo `CASO_0_CPI-0,3`);
  - camadas comuns `CONTORNO`, `COTAS` e `TEXTO`;
  - plantas empilhadas em Y, com 20 m de folga;
  - cada zona com retângulo, nome, Ce, cpi e pressão em kN/m²;
  - título do caso e a convenção de sinais;
  - unidades em mm, como em `lib/dxf.ts`.
- [ ] **Step 1: Testes.**
  - O DXF do galpão de teste tem 8 camadas `CASO_`.
  - O texto "A1" aparece no caso 0.
  - A string começa com `0\nSECTION`.
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5: Commit** `feat(ferramentas): DXF das zonas de vento do galpão`.

---

### Task 11: Calculadora avulsa (registry, serviço, tela, guia, agrupamento "Vento")

**Files:**
- Modify: `src/modules/ferramentas/registry.ts`:
  - `FerramentaMeta` ganha `assunto?: string`;
  - a entrada nova tem `key: "vento-galpao-nbr6123-2023"`, `nome: "Vento em galpão — NBR 6123:2023"`,
    `disciplina: "Estrutural"`, `tipo: "completa"`, `exportaveis: ["pdf","docx","xlsx","dxf"]`, `versaoCalc: 1`,
    `exigeValidacao: true` e `assunto: "Vento"`;
  - a do edifício ganha `assunto: "Vento"` e o nome "Vento em edifício (torre) — NBR 6123:2023" (a chave não muda).
- Modify: `src/modules/ferramentas/service.ts`: `resultado` (campos q, casos e pendências), `montarMemoria` (com pendência →
  `MemoriaBloqueadaError`) e o snapshot.
- Modify: `src/components/ferramentas/galeria-view.tsx`: dentro da disciplina, ferramentas com o mesmo `assunto` ficam sob um
  subtítulo.
- Modify: `src/components/ferramentas/ferramenta-view.tsx`: dispatch para `GalpaoVentoForm`.
- Create: `src/components/ferramentas/vento/galpao-form.tsx`:
  - padrão do `VentoForm`: V0 e S1 digitados, geometria com θ/i/c ligados, escolhas e cpi;
  - resultado com seletor direção × cpi, planta, tabelas e grupos;
  - exportar PDF/DOCX/XLSX/DXF;
  - sem Zod no componente: validação na tela por `problemasDoGalpao`.
- Modify: `src/modules/ferramentas/guia-meta.ts`: guia da chave nova.
- Test: `src/modules/ferramentas/registry.test.ts` (se já existir) com "chave nova presente, `assunto` Vento nas duas", e
  `galeria` por teste puro do agrupamento (extrair `agruparPorAssunto(metas)` para `src/modules/ferramentas/galeria.ts`).
- [ ] **Step 1:** teste puro de `agruparPorAssunto` (Vento junta as duas; sem assunto fica na lista solta) → FAIL.
- [ ] **Step 2:** implementar registry, serviço, galeria, form e guia.
- [ ] **Step 3:** `npx vitest run src/modules/ferramentas` → PASS; `npm run lint`.
- [ ] **Step 4: Verificação em tela** (protocolo de auditoria §13):
  - `/ferramentas` mostra "Vento" com as duas;
  - o galpão de teste dá q 0,51 e os pórticos da Task 8;
  - PDF e DXF baixam;
  - a 390×844 sem rolagem horizontal.
- [ ] **Step 5: Commit** `feat(ferramentas): calculadora de vento em galpão`.

---

### Task 12: Estudo `vento_galpao` e as etapas Local/Terreno compartilhadas

**Files:**
- Create: `src/modules/estudos/vento-galpao/conteudo.ts`:
  - `TIPO_ESTUDO_VENTO_GALPAO = "vento_galpao"`;
  - `conteudoSchema`, `conteudoVazio()` e `lerConteudo()`;
  - reaproveita os sub-esquemas `local`, `v0`, `terreno`, `s1` e `confirmacoes` exportados de `estudos/vento/conteudo.ts`
    (exportar, sem mudar a forma);
  - mais: geometria (`EntradaGalpao` sem as escolhas), `categoria` (nula = pendência), `classe`, `grupoS3`,
    `reduzirS3Vedacao`, `cpi`, `modoQ`, `cortes`, `ct`, `altaTurbulencia`, `observacoes`;
  - `eixos: { anguloGraus: 0 }` fixo, para a leitura do terreno (o X do galpão é o eixo U).
- Create: `src/modules/estudos/vento-galpao/entrada-do-estudo.ts`:
  - `entradaDoEstudo(doc): { entrada: EntradaGalpao | null; pendencias: Pendencia[] }`;
  - `valoresConfirmaveis(doc)`: v0, s1_*, escolhas, cpi;
  - `alturaDeReferencia = H`.
- Create: `src/modules/estudos/vento-galpao/salvar-memoria.ts` e a ação (mesmo caminho do edifício: documento "Memória de
  vento — <estudo>").
- Modify:
  - `src/modules/estudos/acesso.ts`: `TIPOS_DE_ESTUDO` e `FERRAMENTA_POR_TIPO`.
  - `src/modules/estudos/tipos.ts`: rótulo "Vento — galpão", descrição e schema/vazio.
  - `queries.ts`: leitura do tipo.
  - `memoria.ts`: dispatch para `memoriaGalpao`.
  - `src/modules/estudos/vento/leitura.ts`: `lerTerrenoDoEstudo` aceita os tipos da família vento, por
    `TIPOS_VENTO = [TIPO_ESTUDO_VENTO, TIPO_ESTUDO_VENTO_GALPAO]`, e grava os perfis no documento de qualquer um.
  - `src/components/estudos/vento/comum.tsx`, `etapa-local.tsx` e `etapa-terreno.tsx`: `PropsEtapa` passa a ser genérica
    sobre `DocLocal = Pick<ConteudoVento, "local" | "v0" | "terreno" | "eixos" | "s1" | "confirmacoes">`. As funções de
    `entrada-do-estudo.ts` que essas etapas usam passam a receber `DocLocal`.
  - `src/app/(dashboard)/projetos/[id]/estudos/[estudoId]/page.tsx`: o tipo `vento_galpao` abre `EstudoVentoGalpaoEditor`.
- Create: `src/components/estudos/vento-galpao/editor.tsx` (etapas Local, Terreno, Geometria, Escolhas e Resultado; o
  Resultado reusa as peças do `galpao-form.tsx` da Task 11).
- Test: `src/modules/estudos/vento-galpao/conteudo.test.ts` e `entrada-do-estudo.test.ts`.
  - Vazio + categoria + V0 → entrada válida.
  - Mudar `cpi` depois de confirmar → `cpi` volta a pendente.
  - Mudar a categoria → `escolhas` volta a pendente.
  - `TIPOS_DE_ESTUDO` inclui `vento_galpao` e `situacaoDoMotor("vento_galpao")` lê a chave nova.
  - Os testes do estudo do edifício seguem verdes.
- [ ] **Step 1:** testes → FAIL. **Step 2:** implementar. **Step 3:** `npx vitest run src/modules/estudos` → PASS.
- [ ] **Step 4: Em tela:**
  - criar um estudo de galpão num projeto com localização, ler o terreno e confirmar os itens;
  - a memória sai e é salva nos Documentos;
  - o estudo do edifício abre igual a antes.
- [ ] **Step 5: Commit** `feat(estudos): estudo de vento em galpão`.

---

### Task 13: "Novo estudo" por disciplina

**Files:**
- Create: `src/modules/estudos/abas-novo-estudo.ts` (puro):
  - `ABA_DO_TIPO: Record<TipoDeEstudo, { aba: "Elétrica" | "Estrutural"; assunto?: string }>`:
    - cargas → Elétrica;
    - vento e vento_galpao → Estrutural, assunto "Vento — NBR 6123:2023";
  - `CODIGOS_DA_ABA = { "Elétrica": ["ELE","LOG","SEG","SPD","SUB"], "Estrutural": ["EST","FUN"] }`;
  - `abasDoNovoEstudo(tipos: TipoDeEstudo[], codigosDaPessoa: string[]): { abas: { nome; grupos: { assunto: string | null; tipos: TipoDeEstudo[] }[] }[]; abaInicial: string }`
    — só abas com tipo liberado. A aba inicial é a primeira que contém um código de disciplina de que a pessoa é responsável
    no projeto; sem nenhuma, a primeira.
- Modify: `src/modules/estudos/queries.ts`: `codigosDasDisciplinasDaPessoa(userId, projetoId)` (disciplinas em que a pessoa é
  responsável, `DisciplinaCatalogo.codigo`).
- Modify: `src/app/(dashboard)/projetos/[id]/estudos/page.tsx` (passa os códigos) e
  `src/components/estudos/estudos-view.tsx` (`NovoEstudoDialog` com abas e a lista compacta agrupada, conforme o mock da spec
  6; `abrirNovoDoTipo` abre na aba do tipo).
- Test: `src/modules/estudos/abas-novo-estudo.test.ts`.
  - Responsável EST abre em Estrutural.
  - Sem disciplina, abre na primeira aba.
  - Só tipos de cargas → uma aba só.
  - Edifício e galpão ficam no mesmo grupo "Vento — NBR 6123:2023".
- [ ] **Step 1–3:** FAIL → implementar → PASS.
- [ ] **Step 4: Em tela:** o diálogo a 390×844 e a 1366×768, por teclado (abas e rádio) e por toque.
- [ ] **Step 5: Commit** `feat(estudos): novo estudo com abas por disciplina`.

---

### Task 14: Smoke, ficha de validação, documentação e auditoria final

**Files:**
- Create: `scripts/smoke-vento-galpao.ts` + `"smoke:vento-galpao"` no `package.json` (modelo: `scripts/smoke-vento.ts`):
  - cria um estudo `vento_galpao` no banco de dev, grava o conteúdo do galpão de teste e confere a memória pelo serviço;
  - confere a recusa com pendência e com confirmação caducada;
  - confere que o tipo em validação fica invisível para quem não tem `ferramentas:gerir`.
- Create: `docs/engenharia/validacao/vento-galpao-nbr6123-2023.md` (padrão de `vento-nbr6123-2023.md`):
  - as tabelas transcritas, com a página de cada uma;
  - as decisões 1–11 deste plano;
  - o caso do memorial vento0 com os números do motor ao lado;
  - linha de assinatura em branco.
- Modify:
  - `docs/manual/` (seção de ferramentas/estudos: o galpão e o novo diálogo);
  - `docs/manual/novidades.md`;
  - `CLAUDE.md`, na seção de ferramentas (a chave nova, `smoke:vento-galpao` e uma linha sobre `estruturas/`).
- [ ] **Step 1:** `npm run smoke:vento-galpao` com o dev server parado → saída "OK" em todas as checagens.
- [ ] **Step 2:** `npm run lint`; `npx vitest run --maxWorkers=6` (PowerShell); `npm run build` (sem `next dev` rodando nesta
  pasta).
- [ ] **Step 3:** ler e rodar `docs/PROTOCOLO_AUDITORIA_FINAL.md`, nível 3 (motor de cálculo usado em projeto): revisores, prints
  em `prints-auditoria/2026-12-22_vento-galpao/` com `LEIAME.md` e relatório em pt-BR.
- [ ] **Step 4: Commit** `test(ferramentas): smoke e ficha de validação do vento em galpão` e `docs(ferramentas): manual do vento
  em galpão`.

O tipo só vai à equipe quando o engenheiro assinar a ficha (registry `validacao`). Isso é com o dono, fora deste plano.
