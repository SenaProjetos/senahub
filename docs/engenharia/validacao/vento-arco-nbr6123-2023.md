# Ficha de validação — Vento em cobertura em arco (NBR 6123:2023)

Chave: `vento-arco-nbr6123-2023` · motor `src/modules/ferramentas/calc/vento/estruturas/arco/` (Tabelas 15 a 17, caso para
baixo, pórticos curvos, nós e terças) sobre `estruturas/galpao/` (paredes, cpi, posições e grupos dos pórticos) e
`estruturas/leituras.ts` (leituras de tabela e aprovação do RT) · versão do motor: **1**
Situação: **aguardando validação** (a calculadora **Vento em cobertura em arco** e o estudo **Vento — cobertura em arco** dos
projetos só aparecem para quem tem `ferramentas:gerir`, e a memória sai marcada "EM VALIDAÇÃO, não usar em projeto").

Engenheiro responsável pela validação: ______________________  CREA: ____________  Data: ___/___/______

A ficha vale para os dois lugares que usam este motor: a calculadora **Vento em cobertura em arco — NBR 6123:2023** (Ferramentas)
e o estudo **Vento — cobertura em arco** (aba Estudos do projeto). Os números abaixo saíram do motor, na versão 1. As colunas em
branco são para a conferência à mão.

As paredes do arco fechado usam o motor do galpão da fase 1: a Tabela 6, as zonas das paredes, as ações locais de parede, o cpi de
6.3.2, o atrito de 6.1.5 e as terças de fechamento estão conferidos na ficha do galpão (`vento-galpao-nbr6123-2023.md`) e não se
repetem aqui. A Tabela 25 (usada no caso para baixo do aberto) está transcrita na ficha da cobertura isolada
(`vento-cobertura-isolada-nbr6123-2023.md`).

Plano e decisões: `docs/superpowers/plans/2026-12-25-vento-arco-fase3.md` · spec:
`docs/superpowers/specs/2026-12-24-vento-arco-design.md` (filha de `2026-12-22-vento-estruturas-metalicas-design.md`).

## O que conferir

### 1. Fórmulas

| Grandeza | No motor | Conferido |
|---|---|---|
| Velocidade característica e pressão dinâmica | Vk = V0 · S1 · S2 · S3; q = 0,613 · Vk² (N/m²) — as mesmas funções do galpão e da cobertura isolada | ☐ |
| Altura do q | sempre no topo do arco, z = h + f (D8); h = altura do apoio até o arranque (paredes no fechado, pilares no aberto) | ☐ |
| S2 da estrutura (panos, pórticos, atrito, abas) | classe escolhida, em z = h + f | ☐ |
| S2 das telhas e terças | classe A, em z = h + f; opção 0,92 · S3 só aqui (nota da Tab. 4) | ☐ |
| Geometria do arco | R = (b²/4 + f²) / (2f); semiângulo α0 = arcsen(b / 2R); comprimento do arco = 2·R·α0; seis partes iguais em ângulo (6.2.3), cada uma com a corda e o ângulo φ da normal externa no meio dela (φ < 0 na metade de y = 0) | ☐ |
| Pressão (4.2.4) | c = cpe − cpi; p = c · q. Positivo = sobrepressão (empurra a superfície), negativo = sucção. A saída escreve o sentido em palavras | ☐ |
| Casos | um caso por direção × cpi; 180° e 270° espelham 0° e 90°. Fechado: Tab. 15 (90°/270°) e Tab. 16 (0°/180°) menos cada cpi de 6.3.2, paredes pela Tab. 6. Aberto: cpi +0,8 e −0,3 como casos independentes (D1, D2), mais o caso para baixo. Os casos nunca se somam; a envoltória sai só nos esforços | ☐ |
| Leitura da Tab. 15 (D5, D6) | interpolação dupla: em h/b dentro de cada linha de f/b (1/10 e 1/5), depois linear em f/b. Sem extrapolação só em f/b de 1/10 a 1/5 com h/b de 1/8 a 1, ou f/b = 1/5 com h/b de 0 a 5; fora disso vale a linha extrema mais próxima, como estimativa, e a leitura é extrapolação | ☐ |
| Campo dos ensaios (D7) | 0,5·b < a < 3·b (desigualdade estrita, Fig. 7-a); fora dele, leitura de extrapolação | ☐ |
| Tab. 16 (vento paralelo à geratriz) | quatro faixas iguais de a/4 a partir do barlavento; o pórtico entre duas faixas recebe a média ponderada pela largura de influência | ☐ |
| Tab. 17 (ações locais, D9) | A1 e D1 = −1,8, com o cpi de cada caso, em faixas de 0,1·b nas duas extremidades do comprimento a, nos casos de 0° e 180°. Só telhas e terças dos vãos extremos, nunca o pórtico | ☐ |
| Pórtico (D12) | seis barras do arco, como cordas (mais as duas colunas no fechado). Em cada corda, w = c · q · largura de influência (kN/m, constante); componentes por metro de corda: Fh = −w · sen φ (positivo no sentido do vento a 90°) e Fv = w · cos φ (positivo para baixo) | ☐ |
| Panos (D12) | retângulos parte × trecho de x: seis a 90°/270°, 24 a 0°/180° (quatro faixas da Tab. 16 × seis partes), com a pressão uniforme normal | ☐ |
| Nós das terças | nós em s = 0, e, 2e, … e no outro arranque, ao longo do arco; cada nó leva a integral da carga normal na sua faixa (meio caminho até os vizinhos), com Fh e Fv somados pedaço a pedaço, cada um com o φ da sua parte | ☐ |
| Terças da cobertura | carga = c com sentido da parte onde a terça está × q classe A × distância entre terças; envoltória com o maior ↓ e o maior ↑ por terça; nos vãos extremos, com a ação local da Tab. 17 | ☐ |
| Telhas (D10) | aberto: o maior entre ±2,0 (7.2.6) e a ação local + cpi, com q classe A; fechado: as ações locais, como no galpão | ☐ |
| Atrito (D11) | aberto: 7.2.2, Ft = 0,5 · q · a · b no vento 0°/180°, e cada pórtico recebe Ft × largura de influência ÷ a (o de extremidade leva meio vão); fechado: 6.1.5 do galpão, com o Ct escolhido | ☐ |
| Caso para baixo do aberto (D3) | `tab25`: Tab. 25, carregamento 1, numa duas águas equivalente com tgθeq = 2f/b — partes 1–3 com cpb = 2,4·tgθ + 0,6 (≤ 2,0), partes 4–6 com cps (3,0·tgθ − 0,5 até 0,4; +0,7 acima). `informado`: um coeficiente para as partes 1–3 e outro para as 4–6, de 0 a 3,0, pelo menos um maior que zero. `nenhum`: sem caso para baixo. Positivo = ↓ comprime a cobertura | ☐ |
| Abas (7.2.5, só no aberto) | como na cobertura isolada: perpendicular ao vento 1,3·q a barlavento e 0,8·q a sotavento; paralela 0,05·q; por metro de borda, coef · q · altura da aba | ☐ |
| Unidades | entrada em m; pressão interna do motor em N/m²; tela e memória em kN/m², kN/m e kN, com tf entre parênteses (tf = kN × 0,101972) | ☐ |

### 2. Tabelas (conferir na norma)

Páginas do arquivo `docs/engenharia/referencias/NBR 6123-2023.pdf` (fora do git), conferidas no PDF em 2026-12-25: 6.2.3
começa na pág. 47 do arquivo (35 impressa); Fig. 7 e Tab. 15 = pág. 48 (36); Tab. 16 e 17 = pág. 49 (37); 7.2 e Tab. 25 =
págs. 61–63 (49–51). Os valores abaixo são os de `arco/tabelas.ts`. Confira na página renderizada: o texto extraído do PDF
embaralha as colunas.

#### Tabela 15 — abóbada, vento perpendicular à geratriz (pág. 48 do arquivo)

cpe das seis partes iguais em ângulo, contadas a partir do barlavento.

| f/ℓ2 | h/ℓ2 | 1 | 2 | 3 | 4 | 5 | 6 | Conferido |
|---|---|---|---|---|---|---|---|---|
| 1/5 | 0 | +0,3 | −0,3 | −0,6 | −0,7 | −0,6 | −0,2 | ☐ |
| 1/5 | 1/8 | −0,5 | −0,5 | −0,7 | −0,7 | −0,5 | −0,2 | ☐ |
| 1/5 | 1/4 | −0,9 | −0,6 | −0,8 | −0,8 | −0,4 | −0,2 | ☐ |
| 1/5 | 1/2 | −1,2 | −0,7 | −0,9 | −0,8 | −0,3 | −0,2 | ☐ |
| 1/5 | 1 | −1,4 | −0,8 | −0,9 | −0,9 | −0,4 | −0,4 | ☐ |
| 1/5 | 5 | −1,8 | −1,0 | −1,1 | −1,2 | −0,8 | −0,7 | ☐ |
| 1/10 | 1/8 | −1,0 | −0,4 | −0,4 | −0,4 | −0,4 | −0,3 | ☐ |
| 1/10 | 1/4 | −1,2 | −0,5 | −0,4 | −0,4 | −0,4 | −0,3 | ☐ |
| 1/10 | 1/2 | −1,5 | −1,0 | −0,7 | −0,5 | −0,4 | −0,3 | ☐ |
| 1/10 | 1 | −1,6 | −1,0 | −0,8 | −0,6 | −0,4 | −0,3 | ☐ |

Leitura: ℓ2 = b (vão); f/ℓ2 entre 1/10 e 1/5 interpola; h/ℓ2 interpola dentro de cada linha de f/ℓ2 (D5). Fora da região
tabelada vale a linha extrema mais próxima, com leitura de extrapolação (D6).

#### Tabela 16 — abóbada, vento paralelo à geratriz (pág. 49 do arquivo)

| Faixa (de a/4, a partir do barlavento) | A1 + A2 | B | C | D1 + D2 | Conferido |
|---|---|---|---|---|---|
| cpe | −0,8 | −0,6 | −0,3 | −0,2 | ☐ |

#### Tabela 17 — ações locais (pág. 49 do arquivo)

| Zona | cpe médio | Faixa | Conferido |
|---|---|---|---|
| A1 e D1 | −1,8 | 0,1·b nas duas extremidades do comprimento a (decisão M3 abaixo) | ☐ |

### 3. Leituras de tabela e aprovação do RT

Regra do dono (2026-12-24): toda interpolação, leitura entre linhas, extrapolação ou extensão de norma que a ferramenta faz é
listada, e o responsável técnico dá ciência e aprova. Na calculadora a aprovação fica gravada no cálculo salvo; no estudo é o item
conferido "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico". Com extrapolação ou extensão a
aprovação pede justificativa de pelo menos 20 caracteres (até 2000). Qualquer mudança na lista (chave, tipo, entrada ou resultado)
derruba a aprovação. Sem aprovação válida, a memória e o DXF não saem (também no servidor), e o Resultado mostra a faixa
"Resultados preliminares: falta a aprovação do RT para as leituras de tabela". Os valores continuam na tela, para o RT decidir.

O que gera leitura no arco:

| Chave | Tipo | Quando | Conferido |
|---|---|---|---|
| `tab15.p1` … `tab15.p6` | interpolação ou extrapolação (o mais grave das duas direções, h/b e f/b) | uma por parte, quando a Tab. 15 foi interpolada ou lida na linha extrema; pulada quando os valores vizinhos são iguais em toda direção interpolada (decisão I5) | ☐ |
| `campo.623` | extrapolação | a fora de 0,5·b < a < 3·b (campo dos ensaios, D7) | ☐ |
| `tab6.*`, `cpi.barlavento` | as do galpão | só no fechado: as leituras da Tab. 6 das paredes e do cpi de abertura dominante (ver a ficha do galpão) | ☐ |
| `ext.72` | extensão | sempre no aberto, com o texto da extensão de 7.2 por extenso (D1) | ☐ |
| `baixo` | extensão | sempre no aberto, com o critério do caso para baixo: "arco tratado como duas águas equivalente" (dentro do campo da Tab. 25), "fora do campo da Tab. 25 (h < 0,5·ℓ2): critério alternativo justificado pelo RT", "coeficientes informados pelo RT: partes 1–3 = x, partes 4–6 = y" ou "sem caso para baixo, por decisão do RT" | ☐ |

Uma entrada que cai exatamente numa linha tabelada não gera leitura. As pendências duras continuam bloqueando, sem aprovação
possível (ex.: `tab25` com tgθeq fora de 0,07–0,6, decisão M4).

### 4. Decisões (aceitar ou corrigir)

#### Parecer do engenheiro (2026-12-24, D1–D14)

| # | Parecer | No motor | Aceito / corrigir |
|---|---|---|---|
| D1 | Ajustar | extensão de 7.2 aceita para o arco aberto: a abóbada de 6.2.3 é a "edificação fechada de mesma cobertura" de 7.2.1, com cpi +0,8 e −0,3 como casos independentes. A memória e o cartão "Método" escrevem: "Extensão interpretativa do item 7.2 da NBR 6123:2023: a norma não apresenta coeficientes para cobertura em arco sem fechamento lateral. Adotou-se a abóbada de 6.2.3 (Tab. 15 a 17) como a 'edificação fechada de mesma cobertura' de 7.2.1, com cpi = +0,8 e cpi = −0,3 como casos independentes." Gera a leitura `ext.72` | |
| D2 | Aceito | o cpi vale na cobertura inteira | |
| D3 | Ajustar | a Tab. 25 respeita o campo dela; fora dele, só com critério justificado e aprovado pelo RT. O dono escolheu três opções para o caso para baixo: Tab. 25 equivalente (padrão), coeficientes informados ou nenhum; todas geram leitura de extensão | |
| D4 | Aceito | carregamento 2 da Tab. 25 fora, com aviso por parte quando o caso cpi +0,8 não o envolve (só na opção `tab25`; ver I1) | |
| D5 | Aceito | interpolação dupla na Tab. 15 | |
| D6 | Ajustar | a linha extrema é só estimativa: extrapolação identificada, sem validação automática, com aprovação e justificativa | |
| D7 | Aceito | campo dos ensaios 0,5·b < a < 3·b | |
| D8 | Aceito | q no topo (z = h + f), classes separadas: estrutura com a escolhida, telhas e terças com a A | |
| D9 | Aceito | ações locais da Tab. 17 com o cpi de cada caso | |
| D10 | Aceito | telhas pelo maior entre ±2,0 (7.2.6) e local + cpi | |
| D11 | Ajustar (resposta escrita no campo da D13) | atrito pela área em planta, repartido pela largura de influência de cada pórtico; vale também na cobertura isolada | |
| D12 | Aceito | seis panos planos por vão | |
| D13 | Sem resposta própria | vale a proposta: só seção circular, com aviso fixo "Só a seção circular está na norma: arco parabólico, ogival ou de outra forma fica fora deste cálculo" | |
| D14 | Aceito | fechado e aberto no mesmo estudo; Tabelas 18 a 20 (escoamento turbulento) e as faixas da Fig. 8 fora, com aviso fixo | |

#### Decisões do dono (2026-12-24)

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| O1 | Aprovação do RT nas leituras | toda interpolação ou extrapolação de tabela pede ciência e aprovação do RT | |
| O2 | Alcance | vale também para galpão e cobertura isolada (seção nas fichas deles) | |
| O3 | Quem aprova | quem pode escrever no estudo (como nos outros itens conferidos); na calculadora, quem salva o cálculo | |
| O4 | Justificativa | obrigatória só com extrapolação ou extensão | |
| O5 | S2 | fica fora da aprovação (é fórmula, não tabela) | |

#### Decisões da spec (§9, "decisões minhas")

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| M1 | `entre_linhas` | o pior dos vizinhos sem interpolar (decisão 1 do galpão) também conta como leitura | |
| M2 | Cobertura isolada com tgθ fora da Tab. 24/25 | a extensão (decisão D3 da ficha da cobertura) passa de aviso a leitura aprovada | |
| M3 | Faixa da Tab. 17 | **0,1·b**. A Fig. 7-b chama de ℓ1 a dimensão em planta sob o corte do arco, isto é, o vão b; a Fig. 7-a usa ℓ1 para o comprimento, e o memorial `vento2` não resolve a dúvida. **O engenheiro confirma** | |
| M4 | `tab25` com tgθeq fora de 0,07–0,6 | pendência dura: "a Tab. 25 não se aplica com tgθeq = x: escolha coeficientes informados ou sem caso para baixo". Não há valor para aprovar | |
| M5 | Coeficientes informados | de 0 a 3,0, pelo menos um maior que zero (zero nos dois é a opção `nenhum`) | |
| M6 | `versaoCalc` | o do galpão e o da cobertura não sobem: os números não mudam (a única mudança é a repartição do atrito na cobertura) | |
| M7 | Justificativa mínima | 20 caracteres sem os espaços das pontas | |

#### Decisões do plano (1–7)

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| P1 | Terças e telhas com q classe A (D8) | o spec §7 dá a terça do `vento2` com o q da estrutura (0,52, classe B), −1,456 kN/m; o motor usa o q classe A (541,9 N/m²), −1,517 kN/m. Os dois números estão na tabela do §5 | |
| P2 | Panos | cada pano é um retângulo parte × trecho de x: a 90°/270° um trecho (seis panos); a 0°/180° as quatro faixas da Tab. 16 (24 panos, o mesmo valor nas seis partes de uma faixa). Os panos da Tab. 17 são das telhas e terças, nunca do pórtico, e saem à parte | |
| P3 | Leituras da Tab. 15 | uma por parte; o tipo é o mais grave das duas direções (h/b e f/b), na ordem extensão > extrapolação > interpolação > entre linhas | |
| P4 | Nós das terças | em s = 0, e, 2e, … e no outro arranque; cada nó leva a integral da carga normal na sua faixa de influência (meio caminho até os vizinhos); Fh e Fv são a soma dos pedaços, cada um com o φ da sua parte | |
| P5 | Fechado com a < b | as paredes saem do galpão com os eixos trocados (a′ = b, b′ = a, direção d′ = d + 90°). As colunas do pórtico do arco são sempre as paredes y = 0 e y = b do arco | |
| P6 | Atrito do fechado | `atrito()` do galpão (6.1.5) sobre a geometria das paredes, com cobertura duas águas; o Ct é entrada do fechado | |
| P7 | Calculadora | a aprovação grava o nome do usuário da sessão | |

#### Decisões da implementação

| # | Decisão | No motor | Aceito / corrigir |
|---|---|---|---|
| I1 | Aviso do carregamento 2 (D4) | está implementado, mas nunca aparece no domínio do arco: com a Tab. 15 e tgθeq = 2f/b, o caso cpi +0,8 sempre envolve o carregamento 2. O único contato é um empate exato em f/b = 1/5 e h = 0 (partes 1 e 6), onde não se dá aviso. Conferido numericamente na revisão | |
| I2 | Terças nos arranques | as terças em s = 0 e s = comprimento do arco, e a anterior a um último vão curto, tomam a distância inteira entre terças como largura de influência (a favor da segurança, "× distância entre terças" ao pé da letra); os nós usam as faixas reais, de meio caminho | |
| I3 | DXF | 24 panos a 0°/180° (quatro faixas da Tab. 16 × seis partes) e 6 a 90°/270° (P2); paredes e empenas não são desenhadas no DXF ("ver a memória") | |
| I4 | Grupos de pórticos | chave do grupo = a chave de carga do galpão + a largura de influência | |
| I5 | Leitura da Tab. 15 pulada | a parte cujos valores vizinhos são iguais em toda direção interpolada não gera leitura (é o valor da tabela), salvo quando extrapolada (convenção do galpão) | |
| I6 | Coeficientes informados na assinatura | entram na assinatura da lista de leituras com a precisão inteira, então qualquer mudança derruba a aprovação; a opção também | |
| I7 | Fechado com a < b: zonas | as paredes são calculadas como um galpão com a′ = max(a, b), b′ = min(a, b) (P5); as letras das zonas da Tab. 6 são as desse galpão girado | |
| I8 | Empenas | as zonas das empenas sobem até o topo do arco; a memória mostra só o retângulo que as envolve "(recortado pelo perfil do arco)", nunca uma área | |
| I9 | Ct no estudo | no fechado, o Ct faz parte da confirmação das "escolhas" | |
| I10 | Memória com pendência | a memória continua mostrando as leituras de tabela mesmo quando a entrada tem pendência (a exportação é bloqueada no servidor de qualquer forma) | |
| I11 | q das terças e telhas | classe A (P1): a terça −1,456 kN/m do spec §7 (q classe B) difere da do motor; os dois números estão na tabela do §5. O mesmo vale para a ação local do aberto (−1,35 kN/m² no spec, com o q do exemplo, −1,409 kN/m² no motor) | |

### 5. Caso de teste — memorial vento2 (fechado)

A abóbada do memorial de referência `vento2` (entrada em `arco/arco-de-teste.ts`, `ARCO_DE_TESTE`): fechado · a = 40 m, b = 30 m,
h = 6 m, f = 3 m · pórticos a 5 m · terças de cobertura a 2,5 m e de fechamento a 2 m · V0 = 30 m/s · S1 = 1,00 (plano nas quatro
direções) · categoria II · S3 grupo 3 (1,00) · classe B · quatro faces permeáveis (cpi −0,3 e 0) · Ct = 0,01.

Geometria no motor: R = 39,000 m · comprimento do arco = 30,794 m · corda de cada parte = 5,129 m · φ = ∓18,85°, ∓11,31°, ∓3,77° ·
H = h + f = 9 m · f/b = 0,100 · h/b = 0,200 · a/b = 1,33 (dentro do campo dos ensaios). Oito casos (4 direções × 2 cpi), zero
pendências; avisos fixos: orientação de 6.2.3, seção circular, Tabelas 18 a 20. Nove pórticos (dois de extremidade com 2,5 m).

| Grandeza | Memorial vento2 / spec §7 | Motor (v1) | À mão | Observação |
|---|---|---|---|---|
| q da estrutura (classe B, z = 9 m) | 0,52 kN/m² | 519,9 N/m² · S2 = 0,9708 · Vk = 29,12 m/s | | |
| q das telhas e terças (classe A, z = 9 m) | — | 541,9 N/m² | | P1 |
| Tab. 15 em f/b = 0,1 e h/b = 0,2 (partes 1 a 6) | −1,12 · −0,46 · −0,40 · −0,40 · −0,40 · −0,30 | iguais | | interpolação entre h/b 1/8 e 1/4 na linha f/b = 1/10 |
| Leituras | parte 1 interpolação, base "h/b 1/8 e 1/4" | `tab15.p1` (−1,12) e `tab15.p2` (−0,46), interpolação; `tab6.a3b3` (−0,40, a/b = 1,33), interpolação. Sem justificativa exigida | | partes 3 a 6 iguais nas duas linhas: sem leitura (I5) |
| Terça da parte 1, cpi 0 | −1,12 × 0,52 × 2,5 = −1,456 kN/m | −1,12 × 541,9 × 2,5 = **−1,517 kN/m** | | P1 / I11: q classe A |
| Pórtico interno, parte 1, 90°, cpi 0 | −2,912 kN/m | −2,911 kN/m · Fh −0,941 · Fv −2,755 kN/m | | arredondamento do q |
| Pórtico interno, parte 1, 90°, cpi −0,3 | −2,132 kN/m | −2,132 kN/m · Fh −0,689 · Fv −2,017 kN/m | | |
| Pórtico interno, partes 2 a 6, 90°, cpi 0 | — | −1,196 · −1,040 · −1,040 · −1,040 · −0,780 kN/m | | |
| 0°, cpi 0, faixa A1+A2 | −0,8 × 0,52 = −0,416 kN/m² · −2,08 kN/m | −0,416 kN/m² · −2,080 kN/m (pórtico em x = 5 m) | | |
| 0°, cpi 0: faixas A1+A2 · B · C · D1+D2 | — | −0,416 · −0,312 · −0,156 · −0,104 kN/m² | | Tab. 16, faixas de 10 m |
| 0°, cpi −0,3: as mesmas faixas | — | −0,260 · −0,156 · 0 · +0,052 kN/m² | | |
| Colunas (Tab. 6), 90°, cpi 0 | — | barlavento (A, +0,7) +1,820 kN/m · sotavento (B, −0,4) −1,040 kN/m | | pórtico interno |
| Colunas, 90°, cpi −0,3 | — | +2,599 · −0,260 kN/m | | |
| Envoltória das cordas | — | partes 1 e 6: +0,260 / −2,911 kN/m · partes 2 a 5: +0,260 / −2,080 kN/m | | |
| Envoltória das colunas | — | +2,599 / −2,080 kN/m | | |
| Terças (14, em s = 0; 2,5; …; 30; 30,794 m) | — | ↓ +0,135 kN/m em todas · ↑ −1,517 (partes 1 e 6) e −1,084 kN/m (partes 2 a 5) · vãos extremos ↑ −2,439 kN/m | | −1,8 × 541,9 × 2,5 nos vãos extremos (Tab. 17) |
| Telhas | — | geral +0,054 / −0,607 kN/m² · vão extremo −0,975 kN/m² | | fechado: ações locais, −1,8 × 541,9 |
| Atrito 6.1.5 | — | 0°/180°: 2,496 + 0,998 = 3,494 kN · 90°/270°: 1,248 + 0,374 = 1,622 kN | | Ct = 0,01 |

### 6. Caso de teste — mesma geometria, aberto

O `vento2` com a condição aberto (`ARCO_ABERTO_DE_TESTE`): cpi fixos +0,8 e −0,3, sem abas, caso para baixo pela Tab. 25
equivalente (o padrão). Doze casos (4 direções × 2 cpi, mais o caso para baixo a 90° e 270°), zero pendências; avisos fixos, mais
"colunas fora" (7.2) e "cada caso é independente".

| Grandeza | Spec §7 (página de validação) | Motor (v1) | À mão | Observação |
|---|---|---|---|---|
| 90°, cpi +0,8 (partes 1 a 6) | −1,92 · −1,26 · −1,20 · −1,20 · −1,20 · −1,10 | iguais | | |
| Parte 1, cpi +0,8 | −0,998 kN/m² · −4,99 kN/m | −0,998 kN/m² · −4,991 kN/m · Fh −1,613 · Fv −4,723 kN/m | | pórtico interno |
| 90°, cpi −0,3 (partes 1 a 6) | −0,82 · −0,16 · −0,10 · −0,10 · −0,10 · 0 | iguais | | |
| 0°, cpi +0,8: faixas A1+A2 · B · C · D1+D2 | — | −1,6 · −1,4 · −1,1 · −1,0 (−0,832 · −0,728 · −0,572 · −0,520 kN/m²) | | |
| Caso ↓ `tab25` (tgθeq = 0,2; h = 6 < 15 m, fora do campo da Tab. 25) | +1,08 nas partes 1–3 e +0,10 nas 4–6 | iguais · +0,561 / +0,052 kN/m² · pórtico +2,807 / +0,260 kN/m | | leitura `baixo`: "fora do campo da Tab. 25 (h < 0,5·ℓ2): critério alternativo justificado pelo RT" |
| Caso ↓ `informado` 0,5 e 0,2 | +0,26 e +0,104 kN/m² · parte 1 no pórtico +1,30 kN/m | +0,260 e +0,104 kN/m² · +1,300 kN/m | | |
| Atrito 7.2.2 (0° e 180°) | Ft = 312 kN · 9 pórticos · extremidades 19,5 kN · intermediários 39,0 kN | Ft = 311,94 kN · 19,50 kN · 38,99 kN | | 0,5 × 519,9 × 40 × 30; Ft × largura ÷ a (D11) |
| Ação local, cpi +0,8 | c = −2,6 · −1,35 kN/m² com o q do exemplo | c = −2,6 · −1,409 kN/m² | | I11: q classe A (541,9) |
| Telhas | — | geral ±1,084 kN/m² (±2,0) · vão extremo −1,409 kN/m² | | D10 |
| Envoltória das cordas (`tab25`) | — | partes 1 e 6: +2,807 / −4,991 kN/m · partes 2 a 5: +2,807 / −4,159 kN/m | | |
| Terças (`tab25`) | — | ↓ +1,463 kN/m (1,08 × 541,9 × 2,5) · ↑ −2,601 (partes 1 e 6) e −2,168 kN/m (partes 2 a 5) · vãos extremos ↑ −3,522 kN/m | | com `informado` 0,5/0,2: ↓ +0,677 kN/m |
| Leituras | Tab. 15 interpolação, extensão de 7.2 e extensão da Tab. 25 fora do campo; aprovação com justificativa | `tab15.p1`, `tab15.p2` (interpolação), `ext.72` e `baixo` (extensão): justificativa exigida | | |

**Extrapolação** (o smoke usa): o `vento2` fechado com f = 1,5 m (f/b = 0,05 < 1/10) lê a linha f/b = 1/10, e as seis partes viram
extrapolação (−1,12 · −0,46 · −0,40 · −0,40 · −0,40 · −0,30, "f/b = 1/10 (extremo da tabela)"): a aprovação só sai com
justificativa.

Onde cada caso roda:

- `npm run smoke:vento-arco` (estudos gravados no banco, memória pelo serviço): o `vento2` fechado (§5), a extrapolação com
  f = 1,5 m, o aberto com a Tab. 25 equivalente e com coeficientes informados (§6); o PDF nos arquivos sai do `vento2`.
- Testes de unidade em `arco/`: `calcular.test.ts` (fechado e aberto), `tabelas.test.ts` (Tab. 15 a 17 e as leituras),
  `porticos.test.ts`, `tercas.test.ts`, `paredes.test.ts` e `memoria.test.ts`.

## Limites conhecidos

| Limite | O que acontece | Aceito |
|---|---|---|
| **Só seção circular** | arco parabólico, ogival ou de outra forma não tem entrada; aviso fixo (D13) | ☐ |
| **Orientação de projeto** | a norma diz que os valores de 6.2.3 são orientação e que edificações grandes ou fora da forma simples pedem estudo especial; aviso fixo | ☐ |
| **Tabelas 18 a 20 e Fig. 8** | escoamento turbulento fora (D14); aviso fixo | ☐ |
| **Cúpulas** | 6.2.4 não entra | ☐ |
| **Arco aberto** | não está em tabela nenhuma da norma: extensão de 7.2 (D1), com aprovação do RT | ☐ |
| **Colunas no aberto** | a cobertura está sobre suportes de dimensões reduzidas (7.2): o vento nas colunas não entra; aviso fixo | ☐ |
| **Carregamento 2 da Tab. 25** | não entra (D4) | ☐ |
| **DXF só na calculadora** | o estudo do projeto exporta a memória (PDF, Word, Excel) e salva o PDF nos arquivos, mas o DXF sai só pela calculadora (cálculo salvo), como no galpão e na cobertura isolada | ☐ |
| **Paredes do fechado** | herdam os limites do galpão (Tab. 6, ficha do galpão); com a < b, o galpão girado (P5, I7) | ☐ |
| **Terreno** | o S1 pelo terreno (ANADEM) é o mesmo do estudo de vento em edifícios, com os limites da ficha `vento-nbr6123-2023.md` | ☐ |

## Perguntas ao engenheiro

- [ ] A faixa da Tab. 17 é 0,1·b (vão, Fig. 7-b) ou 0,1·a (comprimento, Fig. 7-a)? (M3)
- [ ] Terças e telhas com o q classe A (P1, −1,517 kN/m no `vento2`) ou com o q da estrutura, como o memorial (−1,456)?
- [ ] O critério padrão do caso para baixo no aberto (Tab. 25 equivalente fora do campo dela) é aceitável, ou o padrão deve ser
  outro? (D3)
- [ ] As terças dos arranques com a distância inteira entre terças (I2) ficam assim?
- [ ] Qual diferença entre o SenaHub e a conta à mão o escritório aceita? Limite adotado: ______ %

## Resultado

☐ Validada sem ressalvas  ☐ Validada com os ajustes anotados acima  ☐ Reprovada

Ressalvas / ajustes pedidos: ________________________________________________________

Nome: ______________________  CREA: ____________  Data: ___/___/______  Assinatura: ______________________

## Como registrar (para quem faz o commit)

Com a ficha assinada e os ajustes feitos (se houver, incremente `versaoCalc` no registry e refaça os números dos casos), preencha
em `src/modules/ferramentas/registry.ts`, na entrada `vento-arco-nbr6123-2023`:

```ts
validacao: { por: "Nome — CREA", em: "AAAA-MM-DD", versaoCalc: 1, ficha: "docs/engenharia/validacao/vento-arco-nbr6123-2023.md" },
```

Isso libera a calculadora **e** o estudo de vento em cobertura em arco a todos que usam as ferramentas.
