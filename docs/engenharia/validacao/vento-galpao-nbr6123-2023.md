# Ficha de validação — Vento em galpão (NBR 6123:2023)

Chave: `vento-galpao-nbr6123-2023` · motor `src/modules/ferramentas/calc/vento/estruturas/` (tabelas e regras comuns) e
`estruturas/galpao/` (o galpão) · versão do motor: **1**
Situação: **aguardando validação** (a calculadora **Vento em galpão** e o estudo **Vento — galpão** dos projetos só aparecem para
quem tem `ferramentas:gerir`, e a memória sai marcada "EM VALIDAÇÃO, não usar em projeto").

Engenheiro responsável pela validação: ______________________  CREA: ____________  Data: ___/___/______

A ficha vale para os dois lugares que usam este motor: a calculadora **Vento em galpão — NBR 6123:2023** (Ferramentas) e o
estudo **Vento — galpão** (aba Estudos do projeto). Os números abaixo saíram do motor, na versão 1. As colunas em branco são para
a conferência à mão.

Plano e decisões: `docs/superpowers/plans/2026-12-22-vento-galpao-fase1.md` · spec:
`docs/superpowers/specs/2026-12-22-vento-estruturas-metalicas-design.md`.

## O que conferir

### 1. Fórmulas

| Grandeza | No motor | Conferido |
|---|---|---|
| Velocidade característica e pressão dinâmica | Vk = V0 · S1 · S2 · S3; q = 0,613 · Vk² (N/m²) — as mesmas funções do vento em edifícios (`fatores.ts`, `s1.ts`) | ☐ |
| Pressão numa superfície (4.2.4) | p = (Ce − cpi) · q. Positivo = sobrepressão (empurra a superfície), negativo = sucção | ☐ |
| Casos de carga | um caso por direção (0°, 90°, 180°, 270°) × hipótese de cpi. As hipóteses nunca se misturam entre zonas e não se faz envoltória dos coeficientes: a envoltória sai só nos esforços (pórtico e terças), entre casos | ☐ |
| S2 da estrutura principal (panos, pórticos) | classe escolhida; paredes por faixa de altura (cada faixa com o q do topo dela, decisão 11) ou no topo; cobertura sempre em z = H (na calha central, z = h, ver §3) | ☐ |
| S2 da vedação, telha, terça e fixação | classe A, na altura da cobertura: z = H (recomendação de 5.3; na calha central, z = h); opção 0,92 · S3 só aqui (nota da Tab. 4) | ☐ |
| Ação local (cpe médio) | p = (cpe médio − cpi) · q da vedação, um valor por caso (decisão 2) | ☐ |
| Geometria | c = (b/2)·tgθ (duas águas), b·tgθ (uma água), (b/2)·tg\|θ\| abaixo do beiral (calha); H = h + c (duas e uma água) ou h + h'p (calha); x1 = min(max(b/3, a/4), 2h); y = min(h, 0,15·b); faixa de cpe médio das paredes = min(0,2·b, h) | ☐ |
| Pórticos | carga linear por barra = integral da pressão na largura de influência do pórtico (média ponderada quando o pórtico fica entre duas zonas); último vão menor quando o espaçamento não divide a | ☐ |
| Grupos de pórticos | pórticos com a mesma carga em todas as barras, arredondada a 0,001 kN/m (decisão 4) | ☐ |
| Terças | envoltória entre casos: maior sobrepressão e maior sucção, com a q da vedação; terça no limite de duas zonas pega a mais nociva, nunca a média | ☐ |
| Atrito (6.1.5, só se ℓ2/h > 4 ou ℓ2/ℓ1 > 4) | telhado Ct · q · ℓ1 · (ℓ2 − 4 · min(h, ℓ1)) + paredes Ct · q · 2h · (ℓ2 − 4 · min(h, ℓ1)); ℓ1 perpendicular ao vento, ℓ2 paralela; q da estrutura (classe escolhida) na altura da cobertura da direção. Qual h vale em cada cobertura está em §3 (decisão 12) | ☐ |
| Unidades | entrada em m e graus; pressão interna do motor em N/m²; tela e memória em kN/m² e kN/m, com tf entre parênteses (tf = kN × 0,101972) | ☐ |

### 2. Tabelas (conferir na norma)

Páginas do arquivo `docs/engenharia/referencias/NBR 6123-2023.pdf` (fora do git): Tab. 6 = pág. 32 do arquivo (20 impressa),
Tab. 7 = 33 (21), Tab. 8 = 34 (22), Tab. 9 = 35 (23), cpi 6.3.2 = págs. impressas 43–44. Os valores abaixo são os de
`estruturas/coeficientes.ts`. Confira na página renderizada: o texto extraído do PDF embaralha as colunas.

#### Tabela 6 — paredes (pág. 32 do arquivo)

Ce para α = 0° (A1B1, A2B2, C, D) e α = 90° (A, B, C1D1, C2D2), e o cpe médio.

| h/b | a/b | A1B1 | A2B2 | C | D | A | B | C1D1 | C2D2 | cpe médio | Conferido |
|---|---|---|---|---|---|---|---|---|---|---|---|
| ≤ 1/2 | 1 a 3/2 | −0,8 | −0,5 | +0,7 | −0,4 | +0,7 | −0,4 | −0,8 | −0,4 | −0,9 | ☐ |
| ≤ 1/2 | 2 a 4 | −0,8 | −0,4 | +0,7 | −0,3 | +0,7 | −0,5 | −0,9 | −0,5 | −1,0 | ☐ |
| 1/2 a 3/2 | 1 a 3/2 | −0,9 | −0,5 | +0,7 | −0,5 | +0,7 | −0,5 | −0,9 | −0,5 | −1,1 | ☐ |
| 1/2 a 3/2 | 2 a 4 | −0,9 | −0,4 | +0,7 | −0,3 | +0,7 | −0,6 | −0,9 | −0,5 | −1,1 | ☐ |
| 3/2 a 6 | 1 a 3/2 | −1,0 | −0,6 | +0,8 | −0,6 | +0,8 | −0,6 | −1,0 | −0,6 | −1,2 | ☐ |
| 3/2 a 6 | 2 a 4 | −1,0 | −0,5 | +0,8 | −0,3 | +0,8 | −0,6 | −1,0 | −0,6 | −1,2 | ☐ |

Leitura: a/b de 3/2 a 2 interpola entre as duas linhas (Nota 2); A3B3 pela Nota 3, de A2B2 (a/b = 1) a −0,2 (a/b ≥ 2); a/b > 4
usa a linha 2 a 4, com aviso; h/b > 6 é pendência.

#### Tabela 7 — telhados de duas águas (pág. 33 do arquivo)

Ce para α = 90° (EFI, GHJ) e α = 0° (EG, FH) e os cpe médios das faixas (oitão, canto do beiral, beiral, cumeeira). "—" = célula
vazia na norma.

| h/b | θ | EFI | GHJ | EG | FH | oitão | canto | beiral | cumeeira | Conferido |
|---|---|---|---|---|---|---|---|---|---|---|
| ≤ 1/2 | 0° | −0,8 | −0,4 | −0,8 | −0,4 | −2,0 | −2,0 | −2,0 | — | ☐ |
| ≤ 1/2 | 5° | −0,9 | −0,4 | −0,8 | −0,4 | −1,4 | −1,2 | −1,2 | −1,0 | ☐ |
| ≤ 1/2 | 10° | −1,2 | −0,4 | −0,8 | −0,6 | −1,4 | −1,4 | — | −1,2 | ☐ |
| ≤ 1/2 | 15° | −1,0 | −0,4 | −0,8 | −0,6 | −1,4 | −1,2 | — | −1,2 | ☐ |
| ≤ 1/2 | 20° | −0,4 | −0,4 | −0,7 | −0,6 | −1,0 | — | — | −1,2 | ☐ |
| ≤ 1/2 | 30° | 0 | −0,4 | −0,7 | −0,6 | −0,8 | — | — | −1,1 | ☐ |
| ≤ 1/2 | 45° | +0,3 | −0,5 | −0,7 | −0,6 | — | — | — | −1,1 | ☐ |
| ≤ 1/2 | 60° | +0,7 | −0,6 | −0,7 | −0,6 | — | — | — | −1,1 | ☐ |
| 1/2 a 3/2 | 0° | −0,8 | −0,6 | −1,0 | −0,6 | −2,0 | −2,0 | −2,0 | — | ☐ |
| 1/2 a 3/2 | 5° | −0,9 | −0,6 | −0,9 | −0,6 | −2,0 | −2,0 | −1,5 | −1,0 | ☐ |
| 1/2 a 3/2 | 10° | −1,1 | −0,6 | −0,8 | −0,6 | −2,0 | −2,0 | −1,5 | −1,2 | ☐ |
| 1/2 a 3/2 | 15° | −1,0 | −0,6 | −0,8 | −0,6 | −1,8 | −1,5 | −1,5 | −1,2 | ☐ |
| 1/2 a 3/2 | 20° | −0,7 | −0,5 | −0,8 | −0,6 | −1,5 | −1,5 | −1,5 | −1,0 | ☐ |
| 1/2 a 3/2 | 30° | −0,2 | −0,5 | −0,8 | −0,8 | −1,0 | — | — | −1,0 | ☐ |
| 1/2 a 3/2 | 45° | +0,2 | −0,5 | −0,8 | −0,8 | — | — | — | — | ☐ |
| 1/2 a 3/2 | 60° | +0,6 | −0,5 | −0,8 | −0,8 | — | — | — | — | ☐ |
| 3/2 a 6 | 0° | −0,8 | −0,6 | −0,9 | −0,7 | −2,0 | −2,0 | −2,0 | — | ☐ |
| 3/2 a 6 | 5° | −0,8 | −0,6 | −0,8 | −0,8 | −2,0 | −2,0 | −1,5 | −1,0 | ☐ |
| 3/2 a 6 | 10° | −0,8 | −0,6 | −0,8 | −0,8 | −2,0 | −2,0 | −1,5 | −1,2 | ☐ |
| 3/2 a 6 | 15° | −0,8 | −0,6 | −0,8 | −0,8 | −1,8 | −1,8 | −1,5 | −1,2 | ☐ |
| 3/2 a 6 | 20° | −0,8 | −0,6 | −0,8 | −0,8 | −1,5 | −1,5 | −1,5 | −1,2 | ☐ |
| 3/2 a 6 | 30° | −1,0 | −0,5 | −0,8 | −0,7 | −1,5 | — | — | — | ☐ |
| 3/2 a 6 | 40° | −0,2 | −0,5 | −0,8 | −0,7 | −1,0 | — | — | — | ☐ |
| 3/2 a 6 | 50° | +0,2 | −0,5 | −0,8 | −0,7 | — | — | — | — | ☐ |
| 3/2 a 6 | 60° | +0,5 | −0,5 | −0,8 | −0,7 | — | — | — | — | ☐ |

Leitura: os Ce interpolam em θ; o cpe médio é o pior dos dois θ vizinhos (decisão 1); IJ pela Nota 3, de FH (a/b = 1) a −0,2
(a/b ≥ 2). θ fora de 0° a 60° ou h/b > 6 é pendência.

#### Tabela 8 — telhados de uma água (pág. 34 do arquivo)

Ce por α (90°, 45°, 0°, −45°, −90°). "H e L ᵃ" e "H e L ᵇ" são as duas colunas de α = 0° da norma.

| θ | 90° HI | 90° LJ | 45° H | 45° L | 0° H e L ᵃ | 0° H e L ᵇ | −45° H | −45° L | −90° HI | −90° LJ | Conferido |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 5° | −1,0 | −0,5 | −1,0 | −0,9 | −1,0 | −0,5 | −0,9 | −1,0 | −0,5 | −1,0 | ☐ |
| 10° | −1,0 | −0,5 | −1,0 | −0,8 | −1,0 | −0,5 | −0,8 | −1,0 | −0,4 | −1,0 | ☐ |
| 15° | −0,9 | −0,5 | −1,0 | −0,7 | −1,0 | −0,5 | −0,6 | −1,0 | −0,3 | −1,0 | ☐ |
| 20° | −0,8 | −0,5 | −1,0 | −0,6 | −0,9 | −0,5 | −0,5 | −1,0 | −0,2 | −1,0 | ☐ |
| 25° | −0,7 | −0,5 | −1,0 | −0,6 | −0,8 | −0,5 | −0,3 | −0,9 | −0,1 | −0,9 | ☐ |
| 30° | −0,5 | −0,5 | −1,0 | −0,6 | −0,8 | −0,5 | −0,1 | −0,6 | 0 | −0,6 | ☐ |

cpe médio:

| θ | H1 | H2 | L1 | L2 | He | Le | Conferido |
|---|---|---|---|---|---|---|---|
| 5° | −2,0 | −1,5 | −2,0 | −1,5 | −2,0 | −2,0 | ☐ |
| 10° | −2,0 | −1,5 | −2,0 | −1,5 | −2,0 | −2,0 | ☐ |
| 15° | −1,8 | −0,9 | −1,8 | −1,4 | −2,0 | −2,0 | ☐ |
| 20° | −1,8 | −0,8 | −1,8 | −1,4 | −2,0 | −2,0 | ☐ |
| 25° | −1,8 | −0,7 | −0,9 | −0,9 | −2,0 | −2,0 | ☐ |
| 30° | −1,8 | −0,5 | −0,5 | −0,5 | −2,0 | −2,0 | ☐ |

Leitura: θ de 5° a 30° (Ce interpola, cpe médio pelo pior vizinho); IJ pela Nota 1, de "H e L ᵃ" (a/b = 1) a −0,2 (a/b ≥ 2);
θ < 5° vai à Tabela 7 (Nota 2), com aviso; h/b ≥ 2 ou θ > 30° é pendência.

#### Tabela 9 — calha central, h/b = 0,5 (pág. 35 do arquivo)

Ce por zona:

| a/b | h'p/h | EF (α = 90°) | GH (α = 90°) | EG (α = 0°) | FH (α = 0°) | Conferido |
|---|---|---|---|---|---|---|
| 1 | até 0,05 | −0,6 | −0,2 | −0,7 | −0,1 | ☐ |
| 1 | 0,1 a 0,2 | −0,7 | −0,4 | −0,7 | −0,3 | ☐ |
| 2 | até 0,05 | −0,8 | −0,3 | −0,4 | +0,2 | ☐ |
| 2 | 0,1 a 0,2 | −0,8 | −0,5 | −0,5 | +0,2 | ☐ |

a/b de 1 a 2 interpola; h'p/h de 0,05 a 0,1 usa a linha "0,1 a 0,2"; fora disso, pendência.

Ações locais (cpe médio, figuras da tabela). Trechos ao longo do beiral contados a partir da empena; faixa de empena de largura y.
As combinações que não estão aqui (até h'p/h = 0,2) são "sem ações locais" na figura.

| a/b | θ | h'p/h até | Beiral: 0 a y | Beiral: até a/4 | Beiral: até a/2 | Faixa de empena | Conferido |
|---|---|---|---|---|---|---|---|
| 1 | −10° | 0,10 | — | — | −1,4 (0 a a/2) | −1,2 | ☐ |
| 1 | −15° | 0,05 | — | — | −1,2 (0 a a/2) | −1,0 | ☐ |
| 1 | −15° | 0,10 | — | — | −1,0 (0 a a/2) | −0,8 | ☐ |
| 2 | −10° | 0,10 | −1,8 | −1,5 | −1,0 | −1,2 | ☐ |
| 2 | −10° | 0,20 | — | −1,2 (0 a a/4) | −0,8 | −1,2 | ☐ |
| 2 | −15° | 0,10 | −1,8 | −1,5 | −0,8 | −1,2 | ☐ |
| 2 | −15° | 0,20 | — | −1,2 (0 a a/4) | −0,8 | −1,0 | ☐ |

O "1,2" sem sinal da figura (a/b = 2, θ = −15°, h'p/h = 0,20) foi lido como **−1,2**. θ entre −10° e −15° usa a figura do θ mais
próximo (empate: −15°), com aviso; θ fora de −10° a −15° é pendência para as ações locais.

#### cpi — 6.3.2 (págs. impressas 43–44)

| Condição | Casos no motor | Conferido |
|---|---|---|
| a) duas faces opostas permeáveis, duas impermeáveis | um caso por direção: +0,2 com o vento perpendicular à face permeável, −0,3 com o vento perpendicular à impermeável (decisão 5) | ☐ |
| b) quatro faces igualmente permeáveis | dois casos: −0,3 e 0 | ☐ |
| Edificação efetivamente estanque (6.3.2.2) | dois casos: −0,2 e 0 | ☐ |
| c) abertura dominante a barlavento | um caso, interpolado na proporção área da abertura / área das demais: 1 → +0,1 · 1,5 → +0,3 · 2 → +0,5 · 3 → +0,6 · 6 ou mais → +0,8 (decisão 6). Proporção < 1 é pendência | ☐ |
| c) demais situações (sotavento, face paralela, alta sucção) | cpi informado, com justificativa obrigatória, valendo para todas as direções | ☐ |

### 3. Decisões (aceitar ou corrigir)

As decisões 1 a 11 são do plano. As outras foram tomadas durante a implementação, quando o plano não bastava; cada uma diz por quê.

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| 1 | cpe médio entre dois θ tabelados | o mais desfavorável (o mais negativo) das duas linhas vizinhas, sem interpolar; célula vazia de um lado = vale o outro; as duas vazias = a faixa não existe nesse θ. Os Ce interpolam. O memorial vento0 faz igual (θ = 8°: oitão −1,4, canto −1,4, beiral −1,2, cumeeira −1,2) | |
| 2 | Ação local com cpi | p = (cpe médio − cpi)·q da vedação, um valor por caso, na parede **e** no telhado. O memorial vento0 aplica o cpi só na parede | |
| 3 | Fora do campo de uma tabela | h/b, θ ou a/b sem valor na norma é pendência e a memória não sai; nunca se extrapola. Só viram aviso: Tab. 6 com a/b > 4 (usa a linha 2 a 4) e uma água com θ < 5° (Tab. 7, Nota 2 da Tab. 8). Desde a fase 3 esses dois casos são leituras de tabela que pedem a aprovação do RT com justificativa (§5) | |
| 4 | Grupo de pórticos | pórticos com a mesma carga em todas as barras (0,001 kN/m); um pórtico entre duas zonas recebe a média ponderada na largura de influência | |
| 5 | cpi da condição a) | depende da direção: um caso por direção (+0,2 ou −0,3), não dois | |
| 6 | Abertura dominante a barlavento | interpolação linear na proporção; < 1 é pendência; as outras situações de c) são cpi informado com justificativa | |
| 7 | Uma água: zonas | H/I = metade do lado alto, L/J = metade do lado baixo; na Nota 1 com a/b = 1 vale "H e L ᵃ" (o mais severo) | |
| 8 | Faixas da Tab. 8 | H1/L1 do canto até a distância b ao longo do beiral (com a < 2b, até a/2), cada uma uma faixa de profundidade y junto ao seu beiral; H2/L2 o miolo; He/Le faixas de oitão de largura y, cada uma na sua metade | |
| 9 | Ações locais da Tab. 9 | faixa ao longo do beiral a partir da empena (a/b = 1: um trecho até a/2; a/b = 2: 0–y, y–a/4, a/4–a/2 quando a figura dá três valores, 0–a/4 e a/4–a/2 quando dá dois); faixa ao longo da empena, largura y, do canto até b/2; a/b entre 1 e 2 usa a/b = 2 (mais severo), com aviso | |
| 10 | DXF | um arquivo só, uma camada por caso, as plantas dos casos empilhadas com 20 m de folga, pela rota `/api/ferramentas/calculos/[id]/dxf` | |
| 11 | Pressão interna em faixa | no modo "q por faixa", cada faixa de parede usa o q do topo da faixa no cpe e no cpi | |
| 12 | Atrito: qual h | duas águas: h (beiral); calha central: H = h + h'p (a norma tem um h só para a calha, até o topo da platibanda); uma água: os dois beirais (h e H) são candidatos e cada parcela (telhado, paredes) usa o que dá a maior força; o "exige" (ℓ2/h > 4) é decidido com h (o menor, mais exigente), e na calha com H. A favor da segurança | |
| 13 | F/H da Tab. 7 em θ = 8° | **−0,52**, por interpolação linear entre 5° (−0,4) e 10° (−0,6). O plano dizia −0,4: era erro do plano, a regra da norma é interpolar o Ce | |
| 14 | Calha central: as alturas (figura da Tab. 9) | h'p é a **platibanda acima do beiral**, não a subida do V; h = beiral (topo das paredes); a calha fica em h − c; o q da cobertura da calha é tomado em z = h (título da Tab. 9). O memorial vento0 lia h'p como a subida do V, o que torna impossíveis as linhas "até 0,05" | |
| 15 | Calha central: h/b | a Tab. 9 vale para h/b = 0,5; aceito como 0,5 quando \|h/b − 0,5\| ≤ 0,05, com aviso impresso; além disso, pendência. Sem essa folga quase nenhuma calha real sairia. Desde a fase 3 essa folga é a leitura `tab9.hb` (extrapolação), que pede a aprovação do RT com justificativa (§5) | |
| 16 | Calha central: platibanda | a platibanda acima de h não é zona de parede; com h'p > 0 sai o aviso "calcule-a como platibanda (7.1)" — o motor não a calcula | |
| 17 | Altura das paredes por cobertura | duas águas: as duas paredes longas até h; uma água: parede de y = 0 (lado alto) até H, parede de y = b (lado baixo) até h; calha: as duas paredes longas até h. As zonas das empenas são recortadas pelo perfil do telhado (área real do oitão) | |
| 17a | Uma água, q por faixa: a parede baixa | as faixas de altura das paredes são cortadas até H; o pedaço de cima da parede baixa (que termina em h) usa o q do topo da sua faixa, que pode ficar acima de h. Segue a decisão 11, a favor da segurança (q um pouco maior) | |
| 18 | Uma água: α = 90° | o vento a 90° (vindo do lado alto, y = 0, para +Y) usa a coluna α = **+90°** da Tab. 8; 270° usa −90°. **Conferir na figura da Tab. 8** | |
| 19 | Uma água com θ < 5° | Tab. 7 completa, **incluindo a faixa de cumeeira em b/2**, que não existe no telhado de uma água. A favor da segurança; **o engenheiro confirma** | |
| 20 | Calha: ações locais nas duas pontas | as faixas locais da Tab. 9 são espelhadas para as duas empenas e os dois beirais em todo caso (a decisão 9 dizia "a partir da empena de barlavento"). A favor da segurança | |
| 21 | Terças: ações locais | a envoltória de cada terça inclui toda faixa local que ela atravessa (toda terça de cobertura recebe a do oitão, −1,4·q no memorial); um valor só por terça, a favor da segurança | |
| 22 | Modo "q por faixa": empena | a parte da empena acima de h recebe o q do topo (o da cobertura), nunca o q(h), que daria menos que o modo topo | |
| 23 | Pórticos: o que entra | só as colunas das paredes longas e as águas da cobertura, pelas pressões das zonas. As empenas (vão para o contraventamento do oitão) e as ações locais (só vedação, terça e fixação) nunca carregam o pórtico transversal | |
| 24 | Nome das camadas do DXF | o separador decimal é "_" (CASO_0_CPI-0_3), porque o R12 tira a vírgula do nome da camada (CASO_0_CPI-0,3 viraria CASO_0_CPI-03) | |
| 25 | a < b digitado | pendência "a é o comprimento (a ≥ b): troque os valores"; o motor não troca a e b por dentro (mudaria as zonas de lugar em relação ao desenho) | |
| 26 | Uma água: direções de ±45° (Tab. 8) | saem só como Ce, numa tabela na tela e na memória (spec 5.2), com o aviso "Direções de ±45° (Tab. 8): Ce na tabela, fora dos casos, pórticos e terças — confira". Não são casos de carga: as envoltórias das barras e das terças cobrem só 0°/90°/180°/270° e o título diz isso. Uma sucção a 45° num pórtico interno pode passar da envoltória: **o engenheiro confere à parte** | |

### 4. Caso de teste — memorial vento0

O galpão do memorial de referência `vento0` (entrada em `estruturas/galpao/galpao-de-teste.ts`, `GALPAO_DE_TESTE`): V0 = 30 m/s ·
S1 = 1,00 (plano nas quatro direções) · categoria II · classe B · S3 grupo 3 (1,00) · quatro faces permeáveis (cpi −0,3 e 0) ·
duas águas · a = 40 m, b = 30 m, h = 6 m, θ = 8° · pórticos a 5 m · terças de cobertura e de fechamento a 2,5 m · q no topo ·
Ct = 0,02.

Geometria no motor: c = 2,108 m · H = 8,108 m · i = 14,05 % · h/b = 0,20 · a/b = 1,33 · x1 = 10,00 m · y = 4,50 m · faixa de cpe
médio das paredes = 6,00 m. Oito casos (4 direções × 2 cpi), zero pendências, zero avisos.

| Grandeza | Memorial vento0 | Motor (v1) | À mão | Observação |
|---|---|---|---|---|
| q da estrutura (classe B, z = H) | 510,3 N/m² | 510,2 N/m² | | arredondamento (S2 = 0,9617, Vk = 28,85 m/s) |
| q da vedação (classe A, z = H) | — | 532,4 N/m² | | |
| Ce EFI, 90° | −1,08 | −1,08 | | |
| Pórtico em x = 5 m (zona A1), 0°, cpi −0,3, todas as barras | −1,276 kN/m | −1,276 kN/m | | |
| O mesmo pórtico, 0°, cpi 0 | −2,041 kN/m | −2,041 kN/m | | |
| Água de barlavento (EF), 90°, cpi 0 | −2,755 kN/m | −2,755 kN/m | | |
| Coluna de barlavento (A, Ce +0,7), 90°, cpi 0 | +1,786 kN/m | +1,786 kN/m | | |
| Atrito a 0° (ℓ1 = 30, ℓ2 = 40): telhado + paredes | 6,86 kN | 4,898 + 1,959 = 6,857 kN | | |
| Atrito a 90° (ℓ1 = 40, ℓ2 = 30) | — | 2,449 + 0,735 = 3,184 kN | | |
| cpe médio na cobertura, θ = 8° (decisão 1) | oitão −1,4 · canto −1,4 · beiral −1,2 · cumeeira −1,2 | iguais | | |
| Ação local no oitão, 0°, cpi −0,3 | (−1,4)·q, sem cpi (decisão 2) | (−1,4 + 0,3)·532,4 = −586 N/m² | | o motor aplica o cpi |
| Ação local no oitão, 90°, cpi 0 | — | −1,4·532,4 = −745 N/m² | | |

Pressões por zona do caso 0° com cpi −0,3 (q = 510,2 N/m²), para conferir as zonas na planta:

| Superfície | Zona | Ce | p (N/m²) | À mão |
|---|---|---|---|---|
| Paredes longas | A1 / B1 | −0,8 | −255 | |
| Paredes longas | A2 / B2 | −0,5 | −102 | |
| Paredes longas | A3 / B3 | −0,4 | −51 | |
| Empena de barlavento | C | +0,7 | +510 | |
| Empena de sotavento | D | −0,4 | −51 | |
| Cobertura | E / G | −0,8 | −255 | |
| Cobertura | F / H | −0,52 | −112 | |
| Cobertura | I / J | −0,41 | −58 | |

O mesmo caso roda no `npm run smoke:vento-galpao` (estudo gravado no banco, memória pelo serviço) e no
`estruturas/galpao/calcular.test.ts`.

### 5. Leituras de tabela e aprovação do RT

Regra do dono (2026-12-24, spec `docs/superpowers/specs/2026-12-24-vento-arco-design.md` §3): toda interpolação, leitura entre
linhas, extrapolação ou extensão de norma que o motor faz é listada, e o responsável técnico dá ciência e aprova. Os números do
galpão não mudam (`versaoCalc` continua 1): a lista é calculada à parte (`estruturas/galpao/leituras.ts`), da mesma entrada que o
motor lê.

- **Na calculadora:** cartão "Leituras de tabela" no Resultado, com a caixa "Ciente e aprovo como responsável técnico" e a
  justificativa; a aprovação fica gravada no cálculo salvo, com o nome de quem salvou.
- **No estudo:** item conferido "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico", no fim
  da lista; aprova quem pode escrever no estudo.
- **Justificativa:** obrigatória, com pelo menos 20 caracteres (até 2000), quando a lista tem extrapolação ou extensão.
- **Caduca:** qualquer mudança na lista (chave, tipo, entrada ou resultado) derruba a aprovação.
- **Sem aprovação:** a memória e o DXF não saem (também no servidor), e o Resultado mostra a faixa "Resultados preliminares:
  falta a aprovação do RT para as leituras de tabela". Estudos já gravados ganham a pendência quando forem abertos; memórias já
  exportadas ficam como estão.
- **Na memória:** seção "Interpolações, extrapolações e extensões", com a tabela das leituras, "Ciente e aprovado pelo
  responsável técnico: <nome>, em <data>" e a justificativa.

O que gera leitura no galpão (uma entrada em linha tabelada não gera; numa interpolação só entram as colunas cujas duas linhas
vizinhas diferem):

| Chave | Tabela | Tipo | Quando | Conferido |
|---|---|---|---|---|
| `tab6.ab` | Tab. 6 | interpolação | 3/2 < a/b < 2 (Nota 2) | ☐ |
| `tab6.a3b3` | Tab. 6 | interpolação | A3 e B3 pela Nota 3, com 1 < a/b < 2 | ☐ |
| `tab6.ab4` | Tab. 6 | extrapolação | a/b > 4: usa a linha 2 ≤ a/b ≤ 4 (antes só aviso, decisão 3) | ☐ |
| `tab7.ce` | Tab. 7 | interpolação | Ce com θ entre duas linhas | ☐ |
| `tab7.ij` | Tab. 7 | interpolação | I e J pela Nota 3, com 1 < a/b < 2 | ☐ |
| `tab7.cpe` | Tab. 7 | entre linhas | cpe médio pelo pior das duas linhas (decisão 1) | ☐ |
| `tab8.nota2` | Tab. 8 | extensão | uma água com θ < 5°, pela Tab. 7 (Nota 2; antes só aviso, decisões 3 e 19), mais as leituras da Tab. 7 | ☐ |
| `tab8.ce`, `tab8.ij`, `tab8.cpe` | Tab. 8 | interpolação / entre linhas | como na Tab. 7 (IJ pela Nota 1) | ☐ |
| `tab9.hb` | Tab. 9 | extrapolação | calha com h/b ≠ 0,5 dentro da folga de 0,05 (decisão 15) | ☐ |
| `tab9.hp` | Tab. 9 | entre linhas | 0,05 < h'p/h < 0,1: vale a linha "0,1 a 0,2" | ☐ |
| `tab9.ab` | Tab. 9 | interpolação | 1 < a/b < 2 | ☐ |
| `tab9.locais` | Tab. 9 | extrapolação | ações locais com 1 < a/b < 2: figura de a/b = 2 (decisão 9) | ☐ |
| `tab9.locais.theta` | Tab. 9 | entre linhas | θ entre −10° e −15°: figura do θ mais próximo | ☐ |
| `cpi.barlavento` | 6.3.2 | interpolação | abertura dominante a barlavento com a proporção entre duas linhas (decisão 6) | ☐ |

No `vento0` (§4) a lista é: `tab6.a3b3` (−0,40, a/b = 1,33), `tab7.ce` (EFI −1,08; FH −0,52, θ = 8°), `tab7.ij` (−0,41) e
`tab7.cpe` (canto do beiral −1,40; beiral −1,20; cumeeira −1,20), todas interpolação ou entre linhas: a aprovação não pede
justificativa. O smoke confere a recusa da memória sem a aprovação e aprova antes do PDF.

## Limites conhecidos

| Limite | O que acontece | Aceito |
|---|---|---|
| **Fase 1: três coberturas** | só duas águas (Tab. 7), uma água (Tab. 8) e calha central (Tab. 9); cobertura isolada, marquise e outras formas ficam para as próximas fases | ☐ |
| **Platibanda** | não é calculada (aviso: calcular como platibanda, 7.1) | ☐ |
| **Planta retangular** | a × b, com a ≥ b; outra forma não é aceita | ☐ |
| **Nós dos pórticos** | as forças nos nós saem do primeiro pórtico de cada grupo | ☐ |
| **DXF só na calculadora** | fase 1: o estudo do projeto exporta a memória (PDF, Word, Excel) e salva o PDF nos arquivos, mas o DXF sai só pela calculadora (cálculo salvo) | ☐ |
| **Direções de ±45° na uma água** | só o Ce, fora dos casos e das envoltórias (decisão 26) | ☐ |
| **Terreno** | o S1 pelo terreno (ANADEM) é o mesmo do estudo de vento em edifícios, com os limites da ficha `vento-nbr6123-2023.md` | ☐ |

## Perguntas ao engenheiro

- [ ] A decisão 18 (90° da uma água = α +90° da Tab. 8) confere com a figura?
- [ ] A faixa de cumeeira na uma água com θ < 5° (decisão 19) fica, ou sai?
- [ ] Aplicar o cpi também nas ações locais do telhado (decisão 2) é o que o escritório quer?
- [ ] Qual diferença entre o SenaHub e a conta à mão o escritório aceita? Limite adotado: ______ %

## Resultado

☐ Validada sem ressalvas  ☐ Validada com os ajustes anotados acima  ☐ Reprovada

Ressalvas / ajustes pedidos: ________________________________________________________

Nome: ______________________  CREA: ____________  Data: ___/___/______  Assinatura: ______________________

## Como registrar (para quem faz o commit)

Com a ficha assinada e os ajustes feitos (se houver, incremente `versaoCalc` no registry e refaça os números do caso), preencha
em `src/modules/ferramentas/registry.ts`, na entrada `vento-galpao-nbr6123-2023`:

```ts
validacao: { por: "Nome — CREA", em: "AAAA-MM-DD", versaoCalc: 1, ficha: "docs/engenharia/validacao/vento-galpao-nbr6123-2023.md" },
```

Isso libera a calculadora **e** o estudo de vento em galpão a todos que usam as ferramentas.
