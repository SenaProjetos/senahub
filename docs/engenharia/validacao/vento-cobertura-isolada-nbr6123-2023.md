# Ficha de validação — Vento em cobertura isolada (NBR 6123:2023)

Chave: `vento-cobertura-isolada-nbr6123-2023` · motor `src/modules/ferramentas/calc/vento/estruturas/cobertura-isolada/` (método
e Tabelas 24/25) sobre `estruturas/galpao/` (o método 2 é o galpão sem paredes) · versão do motor: **1**
Situação: **aguardando validação** (a calculadora **Vento em cobertura isolada** e o estudo **Vento — cobertura isolada** dos
projetos só aparecem para quem tem `ferramentas:gerir`, e a memória sai marcada "EM VALIDAÇÃO, não usar em projeto").

Engenheiro responsável pela validação: ______________________  CREA: ____________  Data: ___/___/______

A ficha vale para os dois lugares que usam este motor: a calculadora **Vento em cobertura isolada — NBR 6123:2023** (Ferramentas)
e o estudo **Vento — cobertura isolada** (aba Estudos do projeto). Os números abaixo saíram do motor, na versão 1. As colunas em
branco são para a conferência à mão.

O método 2 usa o motor do galpão da fase 1 com a opção `semParedes`: as Tabelas 7 e 8, as zonas, as ações locais do telhado, os
pórticos e as terças estão conferidos na ficha do galpão (`vento-galpao-nbr6123-2023.md`) e não se repetem aqui.

Plano e decisões: `docs/superpowers/plans/2026-12-23-vento-cobertura-isolada-fase2.md` · spec:
`docs/superpowers/specs/2026-12-23-vento-cobertura-isolada-design.md` (filha de `2026-12-22-vento-estruturas-metalicas-design.md`).

## O que conferir

### 1. Fórmulas

| Grandeza | No motor | Conferido |
|---|---|---|
| Velocidade característica e pressão dinâmica | Vk = V0 · S1 · S2 · S3; q = 0,613 · Vk² (N/m²) — as mesmas funções do vento em edifícios e do galpão | ☐ |
| Altura do q | sempre no topo da cobertura, z = H = h + c; h = altura livre até a aresta horizontal mais baixa (o beiral; na uma água, o beiral baixo) | ☐ |
| S2 da estrutura (panos, pórticos, atrito, abas) | classe escolhida, em z = H | ☐ |
| S2 da vedação e das terças | classe A, em z = H; opção 0,92 · S3 só aqui (nota da Tab. 4) | ☐ |
| Geometria | c = (b/2)·tgθ (duas águas), b·tgθ (uma água); θ, i e c ligados, como no galpão | ☐ |
| Escolha do método (7.2.1) | **método 1 (Tab. 24/25)** quando h ≥ 0,5·ℓ2 (ℓ2 = b; igual conta como dentro), tgθ no campo da tabela (uma água 0 ≤ tgθ ≤ 0,7; duas águas 0,07 ≤ tgθ ≤ 0,6) e sem obstrução marcada; **método 2 (edificação fechada com cpi de obstrução)** em qualquer outro caso. Com mais de um motivo vale um só, nesta ordem: obstrução, h < 0,5·ℓ2, θ fora da tabela. O motivo sai escrito na tela e na memória | ☐ |
| Método 1: pressão | p = cp · q, com o cp da tabela e o sinal da tabela (sem cpi: os coeficientes já englobam as duas faces). Positivo = ↓ comprime a cobertura, negativo = ↑ levanta (decisão do dono 2). A saída escreve o sentido em palavras | ☐ |
| Método 1: direções | 90° e 270° (perpendiculares à geratriz) usam as tabelas, cada direção × carregamento é um caso; 0° e 180° só têm atrito (7.2.2) | ☐ |
| Método 2: pressão | p = (Ce − cpi) · q (4.2.4), com cpi = +0,8 (obstrução na borda de sotavento) e −0,3 (obstrução na borda de barlavento), dois casos por direção | ☐ |
| Atrito (7.2.2) | Ft = 0,5 · q · a · b nos dois métodos, nas direções 0° e 180°, com o q da estrutura; cada pórtico recebe Ft × largura de influência ÷ a (o de extremidade leva meio vão; D11 do parecer do arco, 2026-12-24 — antes era Ft ÷ número de pórticos) | ☐ |
| Abas (7.2.5) | perpendicular ao vento: 1,3·q a barlavento e 0,8·q a sotavento; paralela: 0,05·q, a meia altura. Por metro de borda: coef · q · altura da aba (kN/m). q da estrutura da direção | ☐ |
| Vedações (7.2.6) | cp = ±2,0 com o q da vedação (classe A), numa tabela própria, nos dois métodos | ☐ |
| Pórticos, método 1 | carga linear em cada água = cp · q · largura de influência do pórtico; na uma água, trapezoidal (valor nas duas pontas da barra); grupos = pórticos de mesma largura | ☐ |
| Terças, método 1 | carga = cp com sentido na posição da terça · q da vedação · distância entre terças; envoltória com o maior ↓ e o maior ↑ por terça | ☐ |
| Unidades | entrada em m e graus; pressão interna do motor em N/m²; tela e memória em kN/m², kN/m e kN, com tf entre parênteses (tf = kN × 0,101972) | ☐ |

### 2. Tabelas (conferir na norma)

Páginas do arquivo `docs/engenharia/referencias/NBR 6123-2023.pdf` (fora do git): 7.2 começa na pág. 61 do arquivo (49
impressa), Tab. 24 = pág. 62 do arquivo (50 impressa), Tab. 25 = pág. 63 (51). Os valores abaixo são os de
`cobertura-isolada/tabelas.ts`. Confira na página renderizada: o texto extraído do PDF embaralha as colunas.

#### Tabela 25 — cobertura isolada de duas águas (pág. 63 do arquivo, 51 impressa)

cpb = água de barlavento, cps = água de sotavento. Transcrita da norma.

| | Carreg. 1, 0,07 ≤ tgθ ≤ 0,4 | Carreg. 1, 0,4 ≤ tgθ ≤ 0,6 | Carreg. 2, 0,07 ≤ tgθ ≤ 0,4 | Carreg. 2, 0,4 ≤ tgθ ≤ 0,6 | Conferido |
|---|---|---|---|---|---|
| cpb | 2,4·tgθ + 0,6 | 2,4·tgθ + 0,6 ≤ 2,0 | 0,6·tgθ − 0,74 | 6,5·tgθ − 3,1 | ☐ |
| cps | 3,0·tgθ − 0,5 | +0,7 | −1,0 | 5,0·tgθ − 3,0 | ☐ |

Leitura: na fronteira tgθ = 0,4 as duas faixas dão o mesmo valor (carregamento 1: cps = +0,7; carregamento 2: cpb = −0,50 e
cps = −1,0), o que o teste confere. Fora de 0,07 ≤ tgθ ≤ 0,6 a tabela não vale e o método passa a ser o 2 (decisão do dono 3).

#### Tabela 24 — cobertura isolada de uma água (pág. 62 do arquivo, 50 impressa)

**Leitura da figura, a conferir na norma.** A pressão varia linearmente ao longo de ℓ2, com um valor em cada borda; a borda de
barlavento leva sempre o valor maior. "2,0 / tgθ" é o par de valores das bordas, não uma divisão.

| Vento | Carreg. 1 (0 ≤ tgθ ≤ 0,7) | Carreg. 2 (0 ≤ tgθ ≤ 0,2) | Carreg. 2 (0,2 ≤ tgθ ≤ 0,3) | Conferido |
|---|---|---|---|---|
| vindo do lado alto | ↑ 2,0 na borda alta, tgθ na baixa | ↓ 2,0 na borda alta, tgθ na baixa | ↓ 6 − 20·tgθ na alta, 0,6 − 2·tgθ na baixa | ☐ |
| vindo do lado baixo | ↓ 2,0 na borda baixa, tgθ na alta | ↑ 2,0 na borda baixa, tgθ na alta | ↑ 6 − 20·tgθ na baixa, 0,6 − 2·tgθ na alta | ☐ |

Leitura: em tgθ = 0,3 as duas bordas do carregamento 2 valem zero (6 − 6 e 0,6 − 0,6); de 0,3 a 0,7 só existe o carregamento 1
(decisão M1). Nos eixos do motor o beiral alto fica em y = 0: o vento a 90° vem do lado alto, o de 270° do lado baixo.

### 3. Decisões (aceitar ou corrigir)

#### Decisões do dono (spec §10, 2026-12-23)

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| D1 | Atrito 7.2.2: coeficiente 0,5 | Ft = **0,5**·q·a·b, como impresso na edição 2023 (p. 49 impressa) e como o memorial `vento1` usa. **A edição de 1988 trazia, ao que consta, 0,05 — dez vezes menos.** Fica o 0,5, a favor da segurança; o engenheiro confere qual vale | |
| D2 | Sentido da Tab. 25 | positivo = ↓ comprime a cobertura, negativo = ↑ levanta, **nos dois carregamentos**, como o memorial `vento1` lê (carregamento 1: cpb 0,94 / cps −0,08 "↓ comprime"; carregamento 2: −0,66 / −1,0 "↑ levanta"). Assim o carregamento 1 é o caso para baixo e o 2 o de sucção. **Divergência com a figura:** nela, as setas do carregamento 1 apontam para baixo e as do carregamento 2 para cima; lida ao pé da letra, o carregamento 2 daria o contrário (negativo = ↓) e a cobertura ficaria sem caso de sucção. O motor guarda o cp com o sinal da tabela e o sentido numa constante só (`sentido` em `tabelas.ts`). A mesma regra vale na Tab. 24 | |
| D3 | Duas águas com tgθ < 0,07 e h dentro do campo | método 2, com o aviso "θ fora da Tab. 25: calculado como edificação fechada (7.2.1), extensão a favor da segurança — confira". A norma não diz o que fazer; a alternativa seria pendência (a memória não sai). Vale igual na uma água fora de 0 ≤ tgθ ≤ 0,7. Desde a fase 3 deixou de ser só aviso: é uma leitura de extensão de norma que pede a aprovação do RT com justificativa (§6) | |
| D4 | Panos da uma água no método 1 | a água é cortada nas linhas das terças; cada faixa leva o valor no meio dela, para lançar como pano uniforme no CYPE. A tabela da memória traz também os dois valores de borda | |

#### Decisões da spec aceitas pelo dono (spec §10)

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| M1 | Carregamento 2 da uma água para tgθ ≥ 0,3 | nulo: em tgθ = 0,3 as duas bordas zeram; de 0,3 a 0,7 só sai o carregamento 1, com o aviso "Carregamento 2 nulo para tgθ ≥ 0,3 (Tab. 24)". Não é pendência | |
| M2 | Terças | o maior valor ↓ e o maior ↑ por terça, entre os casos; o ±2,0 de 7.2.6 **não** entra na terça: é da telha e da fixação, numa tabela própria. No método 2 as terças são as do galpão (zonas + ações locais, decisão 21 da ficha do galpão) | |
| M3 | Zona de obstrução | a norma fala em "na zona de obstrução"; o motor aplica os dois cpi (+0,8 e −0,3) **na cobertura inteira**, como o memorial `vento1`. A favor da segurança e sem pedir ao engenheiro que desenhe a zona | |
| M4 | Atrito 7.2.2 também no método 2 | o atrito de 7.2.2 (regra própria da cobertura isolada, sem a condição de comprimento de 6.1.5) substitui o de 6.1.5 do galpão, nos dois métodos | |

#### Decisões do plano (plano, decisões 1–4)

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| P1 | a < b no método 2 | o galpão só aceita a ≥ b (cumeeira ao longo de a); trocar a e b mudaria a geratriz. É pendência: "a < b: o cálculo como edificação fechada (Tab. 7/8) pede a cumeeira ao longo da maior dimensão — confira a geometria". O texto do galpão ("troque os valores") não aparece. O método 1 aceita a < b | |
| P2 | Uma água no método 1: panos | faixas entre terças, cada uma com o valor no meio dela (D4); a primeira e a última vão da borda até a terça; sem terças (distância ≥ largura da água), um pano só, com o valor médio | |
| P3 | Pórtico no método 1 | cada pórtico recebe cp·q·largura de influência; os grupos são os pórticos de mesma largura, como no galpão; na uma água a barra tem carga trapezoidal (valor no início e no fim) | |
| P4 | Abas | carga por metro de borda (pressão × altura da aba). 90°/270°: a aba longitudinal de barlavento leva 1,3·q, a de sotavento 0,8·q, as transversais 0,05·q. 0°/180°: as transversais são as perpendiculares e as longitudinais as paralelas. q da estrutura em H | |

#### Decisões tomadas durante a implementação

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| I1 | q das vedações (7.2.6) | ±2,0 × o **maior** q da vedação entre as quatro direções, com S2 **classe A** (a telha e a fixação são as mesmas em qualquer direção). No `vento1`: ±1,096 kN/m². **O memorial dá ±1,05**, com o q classe B da estrutura (2 × 0,526). A spec-mãe manda classe A para vedação | |
| I2 | Abas: força por metro | porMetro = coef · q · altura da aba (kN/m de borda); na aba paralela, aplicada a meia altura (P4) | |
| I3 | Terças de borda (método 1) | a terça da borda (beiral e cumeeira) toma a distância inteira entre terças como largura de influência, como as internas, igual ao galpão. A favor da segurança (a largura real é metade) | |
| I4 | Uma água no método 2: direções de ±45° | o método 2 é a edificação fechada da norma, e a Tab. 8 da uma água tem ±45°: ficam a tabela de Ce e o aviso das direções de 45° do galpão (decisão 26 da ficha do galpão), fora dos casos e das envoltórias | |
| I5 | DXF: sentido em texto | o R12 é ASCII: o DXF escreve o sentido por extenso, "para baixo" / "para cima", no lugar das setas ↓/↑ da tela e da memória. Camadas do método 1 por direção e carregamento (ex.: `CASO_90_C1`) | |
| I6 | Valores da Tab. 24 | vêm da **leitura da figura** (pág. 62 do arquivo), não de uma tabela de números: o par de bordas, a variação linear e o sentido de cada carregamento **precisam ser conferidos na norma** | |

### 4. Caso de teste — memorial vento1 (método 2)

A cobertura do memorial de referência `vento1` (entrada em `cobertura-isolada/cobertura-de-teste.ts`, `COBERTURA_DE_TESTE`):
duas águas · a = 40 m, b = 30 m, h = 7,5 m, θ = 8° · pórticos a 5 m · terças a 2,5 m · V0 = 30 m/s · S1 = 1,00 (plano nas quatro
direções) · categoria II · S3 grupo 3 (1,00) · classe B · sem obstrução e sem abas.

Geometria no motor: c = 2,108 m · H = 9,608 m · i = 14,05 % · tgθ = 0,1405. **Método 2**: "h = 7,5 m < 0,5·ℓ2 = 15 m — fora do campo
das Tabelas 24 e 25 (7.2.1)". Oito casos (4 direções × cpi +0,8 e −0,3), zero pendências; avisos: colunas fora (7.2) e placas e
reticulados fora (7.2.3, 7.2.4). Nove pórticos.

| Grandeza | Memorial vento1 | Motor (v1) | À mão | Observação |
|---|---|---|---|---|
| q da estrutura (classe B, z = 9,61 m) | 0,526 kN/m² · S2 = 0,976 | 526,1 N/m² · S2 = 0,9765 | | |
| q da vedação (classe A, z = 9,61 m) | — | 548,0 N/m² · S2 = 0,9966 | | |
| 90°, cpi +0,8: água de barlavento (EFI, Ce −1,08) | −0,99 kN/m² · −4,945 kN/m | −0,989 kN/m² · −4,945 kN/m | | pórtico interno (7 pórticos, 5 m) |
| 90°, cpi +0,8: água de sotavento (GHJ, Ce −0,4) | −0,63 kN/m² · −3,156 kN/m | −0,631 kN/m² · −3,156 kN/m | | |
| 90°, cpi −0,3: barlavento / sotavento | — | −0,410 / −0,053 kN/m² · −2,052 / −0,263 kN/m | | |
| 0°, cpi −0,3: zona E/G (Ce −0,8) | −0,26 kN/m² · −1,315 kN/m | −0,263 kN/m² · −1,315 kN/m | | pórtico em x = 5 m |
| 0°, cpi −0,3: F/H (Ce −0,52) · I/J (Ce −0,413) | — | −0,116 · −0,060 kN/m² | | |
| 0°, cpi +0,8: E/G · F/H · I/J | — | −0,842 · −0,694 · −0,638 kN/m² | | |
| Atrito 7.2.2 (0° e 180°) | Ft = 315,63 kN | 315,63 kN · 19,73 kN nos pórticos de extremidade e 39,45 kN nos intermediários (9) | | 0,5 × 0,526 × 40 × 30; Ft × largura ÷ a (2,5 m e 5 m) |
| Vedações 7.2.6 | ±1,05 kN/m² | ±1,096 kN/m² | | decisão I1: o memorial usa o q classe B |
| Tab. 25 nesse θ (só de conferência) | cpb 0,94 / cps −0,08 (C1) · −0,66 / −1,0 (C2) | 0,937 / −0,078 · −0,656 / −1,000 | | vale a norma (D2) |

### 5. Caso de teste — dentro do campo (método 1)

**Duas águas, Tab. 25:** a mesma cobertura do `vento1` com h = 16 m (h ≥ 0,5·ℓ2 = 15 m). Motivo: "h = 16 m ≥ 0,5·ℓ2 = 15 m e tgθ =
0,141 dentro do campo da Tabela 25". q da estrutura 589,6 N/m² (z = 18,11 m, S2 = 1,0338), q da vedação 610,3 N/m². Quatro casos
(90° e 270° × carregamentos 1 e 2), zero pendências.

| Grandeza | Motor (v1) | À mão | Observação |
|---|---|---|---|
| 90°, carreg. 1: cpb / cps | +0,937 (↓ comprime) / −0,078 (↑ levanta) | | |
| 90°, carreg. 1: panos | +0,553 / −0,046 kN/m² | | cp × 589,6 |
| 90°, carreg. 1: pórtico interno (5 m) | água 1 +2,763 kN/m · água 2 −0,231 kN/m | | pórticos de borda (2,5 m): metade |
| 90°, carreg. 2: cpb / cps | −0,656 / −1,000 (↑ levanta) | | |
| 90°, carreg. 2: panos | −0,387 / −0,590 kN/m² | | |
| 90°, carreg. 2: pórtico interno | água 1 −1,933 kN/m · água 2 −2,948 kN/m | | |
| 270° | o espelho de 90° (água 2 a barlavento) | | |
| Envoltória das duas águas | ↓ +2,763 kN/m · ↑ −2,948 kN/m | | |
| Terças (15, todas iguais) | ↓ +1,430 kN/m · ↑ −1,526 kN/m; governam, na água 1, ↓ 90°/C1 e ↑ 270°/C2; na água 2, ↓ 270°/C1 e ↑ 90°/C2 | | 0,937 × 610,3 × 2,5 e 1,0 × 610,3 × 2,5; terça de borda com a largura inteira (I3) |
| Atrito 7.2.2 | 353,77 kN · 22,11 kN nos pórticos de extremidade e 44,22 kN nos intermediários | | 0,5 × 589,6 × 40 × 30; Ft × largura ÷ a |
| Vedações | ±1,221 kN/m² | | |

**Uma água, Tab. 24:** a = 20 m, b = 10 m, h = 6 m, θ = 10° (tgθ = 0,176), pórticos a 5 m, terças a 2,5 m, demais dados do `vento1`.
Motivo: "h = 6 m ≥ 0,5·ℓ2 = 5 m e tgθ = 0,176 dentro do campo da Tabela 24". q da estrutura 506,2 N/m². Panos em planta, nas
terças a cada 2,5·cos 10° = 2,462 m:

| Caso | Bordas (alta / baixa) | cp no meio de cada pano (de y = 0, borda alta, a y = 10) | À mão |
|---|---|---|---|
| 90° (do lado alto), carreg. 1 | −2,0 / −0,176 (↑ levanta) | −1,776 · −1,327 · −0,878 · −0,429 · −0,190 | |
| 90° (do lado alto), carreg. 2 | +2,0 / +0,176 (↓ comprime) | +1,776 · +1,327 · +0,878 · +0,429 · +0,190 | |
| 270° (do lado baixo), carreg. 1 | +0,176 / +2,0 (↓ comprime) | +0,401 · +0,850 · +1,299 · +1,748 · +1,986 | |
| 270° (do lado baixo), carreg. 2 | −0,176 / −2,0 (↑ levanta) | −0,401 · −0,850 · −1,299 · −1,748 · −1,986 | |

Onde cada caso roda:

- `npm run smoke:vento-cobertura-isolada` (estudos gravados no banco, memória pelo serviço): o `vento1` (§4) e a duas águas com
  h = 16 m; o PDF nos arquivos sai só do `vento1`. A uma água não passa pelo smoke.
- Testes de unidade em `cobertura-isolada/`: o `vento1` em `calcular.test.ts`; os números desta seção (duas águas h = 16 m e uma
  água h = 6 m), com o arredondamento da ficha, em `ficha.test.ts`.

### 6. Leituras de tabela e aprovação do RT

Regra do dono (2026-12-24, spec `docs/superpowers/specs/2026-12-24-vento-arco-design.md` §3), a mesma do galpão (§5 da ficha do
galpão): toda interpolação, leitura entre linhas, extrapolação ou extensão de norma é listada, e o responsável técnico dá ciência e
aprova — no cartão "Leituras de tabela" da calculadora (gravada no cálculo salvo) ou no item conferido "Interpolações,
extrapolações e extensões — ciência e aprovação do responsável técnico" do estudo. Com extrapolação ou extensão, a aprovação pede
justificativa de pelo menos 20 caracteres. Qualquer mudança na lista derruba a aprovação; sem ela, a memória e o DXF não saem, e o
Resultado mostra "Resultados preliminares: falta a aprovação do RT para as leituras de tabela". Os números da cobertura não mudam
(`versaoCalc` continua 1), salvo a repartição do atrito por pórtico (último parágrafo desta seção).

O que gera leitura na cobertura isolada:

| Chave | Tipo | Quando | Conferido |
|---|---|---|---|
| — | — | método 1 (Tabelas 24/25): nenhuma, as tabelas são fórmula contínua | ☐ |
| `tab7.ce`, `tab7.ij` / `tab7.cpe` | interpolação / entre linhas | método 2, duas águas: as leituras da Tab. 7 do galpão | ☐ |
| `tab8.ce`, `tab8.ij` / `tab8.cpe` | interpolação / entre linhas | método 2, uma água com θ ≥ 5°: as leituras da Tab. 8 do galpão | ☐ |
| `tab8.nota2` | extensão | método 2, uma água com θ < 5°: pela Tab. 7 (Nota 2), mais as leituras `tab7.*` acima | ☐ |
| `cob.tg007` / `cob.tg.acima` | extensão | método 2 escolhido porque tgθ está abaixo / acima do campo da Tab. 24/25 com h dentro do campo (D3; antes só aviso), com o motivo por extenso | ☐ |

A Tab. 6 (paredes), a Tab. 9 (a cobertura isolada não tem calha central) e `cpi.barlavento` (o cpi do método 2 é sempre o de
obstrução, +0,8 e −0,3, informado por `paraGalpao`) nunca aparecem.

No `vento1` (§4, método 2 por h < 0,5·ℓ2) a lista é a da Tab. 7: `tab7.ce` (EFI −1,08; FH −0,52, θ = 8°), `tab7.ij` (−0,41) e
`tab7.cpe` (canto do beiral −1,40; beiral −1,20; cumeeira −1,20), sem extensão: a aprovação não pede justificativa. A duas águas
com h = 16 m (§5, método 1) não tem leitura. O smoke confere a recusa da memória sem a aprovação e aprova antes do PDF.

**Atrito por largura de influência (mudança da fase 3, D11 do parecer do arco):** o Ft de 7.2.2 deixou de ser dividido igualmente
pelos pórticos. Cada pórtico recebe Ft × largura de influência ÷ a, então o de extremidade leva meio vão. Ft não muda. No
`vento1`: 19,73 kN nas extremidades e 39,45 kN nos intermediários (antes 35,07 kN em todos); na duas águas com h = 16 m: 22,11 e
44,22 kN (antes 39,31 kN).

## Limites conhecidos

| Limite | O que acontece | Aceito |
|---|---|---|
| **Placas e reticulados** | placas acima ou abaixo da cobertura (7.2.3) e reticulados expostos (7.2.4) não entram; aviso fixo na memória | ☐ |
| **Colunas** | a cobertura está "sobre suportes de reduzidas dimensões" (7.2): o vento nas colunas não entra; aviso fixo | ☐ |
| **Calha central, shed, arco** | não há cobertura isolada de calha central (a norma não tabela); shed e arco ficam para outras fases | ☐ |
| **Planta retangular** | a × b; no método 2, a ≥ b (decisão P1) | ☐ |
| **Abas** | valem para aba com até 30° da vertical (7.2.5.1); aviso quando há aba | ☐ |
| **DXF só na calculadora** | o estudo do projeto exporta a memória (PDF, Word, Excel) e salva o PDF nos arquivos, mas o DXF sai só pela calculadora (cálculo salvo), como no galpão | ☐ |
| **Método 2** | herda os limites do galpão: Tab. 7 e 8, θ da uma água de 5° a 30°, decisão 19 da ficha do galpão para θ < 5° | ☐ |
| **Terreno** | o S1 pelo terreno (ANADEM) é o mesmo do estudo de vento em edifícios, com os limites da ficha `vento-nbr6123-2023.md` | ☐ |

## Perguntas ao engenheiro

- [ ] O atrito de 7.2.2 é 0,5·q·a·b (2023, impresso) ou 0,05·q·a·b (1988)? (D1)
- [ ] O sentido dos dois carregamentos da Tab. 25 (D2) confere com a intenção da norma?
- [ ] A leitura da figura da Tab. 24 (I6) — par de bordas, variação linear e sentido — confere?
- [ ] As vedações com o q classe A (I1, ±1,096 kN/m² no `vento1`) ou com o q da estrutura, como o memorial (±1,05)?
- [ ] Os dois cpi de obstrução na cobertura inteira (M3) é o que o escritório quer?
- [ ] Qual diferença entre o SenaHub e a conta à mão o escritório aceita? Limite adotado: ______ %

## Resultado

☐ Validada sem ressalvas  ☐ Validada com os ajustes anotados acima  ☐ Reprovada

Ressalvas / ajustes pedidos: ________________________________________________________

Nome: ______________________  CREA: ____________  Data: ___/___/______  Assinatura: ______________________

## Como registrar (para quem faz o commit)

Com a ficha assinada e os ajustes feitos (se houver, incremente `versaoCalc` no registry e refaça os números dos casos), preencha
em `src/modules/ferramentas/registry.ts`, na entrada `vento-cobertura-isolada-nbr6123-2023`:

```ts
validacao: { por: "Nome — CREA", em: "AAAA-MM-DD", versaoCalc: 1, ficha: "docs/engenharia/validacao/vento-cobertura-isolada-nbr6123-2023.md" },
```

Isso libera a calculadora **e** o estudo de vento em cobertura isolada a todos que usam as ferramentas.
