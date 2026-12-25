# Vento em cobertura em arco (NBR 6123:2023) — fase 3, e aprovação do RT nas leituras de tabela

Data: 2026-12-24 · Situação: aprovada pelo dono (2026-12-25)

Esta spec detalha a **fase 3** da spec-mãe `2026-12-22-vento-estruturas-metalicas-design.md` (§5.5). Tudo o que a spec-mãe e a
spec da fase 2 (`2026-12-23-vento-cobertura-isolada-design.md`) decidiram continua valendo, salvo o que esta spec diz de outro
jeito. Exemplos: um caso de carga por direção × cpi, q classe A para vedação, unidades kN e tf, itens conferidos com assinatura
que caduca, pendência que bloqueia a saída.

Ela também traz uma regra nova, que vale para **galpão, cobertura isolada e arco** (§3).

Proposta validada pelo engenheiro na página "Arco aberto para validar" (parecer de 2026-12-24, decisões D1–D14, §9).

## 1. Intenção e porquê

O arco é o terceiro tipo de estrutura metálica mais comum no escritório. Os dois usos são:
- **galpão em arco**, com paredes até o arranque;
- **arco aberto** sobre pilares, como cobertura de quadra.

Hoje o vento do arco é calculado fora do SenaHub, como no memorial modelo `vento2`. O resultado vai para o CYPE 3D como pano
na cobertura ou como carga linear nas barras do pórtico.

**Fato que muda o desenho:** a norma só tabela a abóbada **fechada** (6.2.3, Tab. 15–17, paredes até o arranque). Para
cobertura isolada, o 7.2 só traz **águas planas**. O arco aberto não está em tabela nenhuma. A solução aceita pelo engenheiro
segue o último parágrafo de 7.2.1: calcular "como edificação fechada de mesma cobertura" com cpi +0,8 e −0,3. Para o arco,
essa cobertura é a abóbada de 6.2.3. É uma **extensão interpretativa** do 7.2, e a memória diz isso em texto (D1).

**Regra nova do dono (2026-12-24):** sempre que a ferramenta interpola ou extrapola dados de tabela, o responsável técnico do
projeto precisa dar ciência e aprovar. Extrapolação e extensão de norma pedem também justificativa escrita. O memorial `vento2`
interpolava e cortava valores fora da tabela sem avisar; a ferramenta não pode repetir isso.

## 2. Metas, não-metas, anti-metas

### Metas

- Calculadora `vento-arco-nbr6123-2023` e estudo `vento_arco`, com ficha de validação própria
  (`docs/engenharia/validacao/vento-arco-nbr6123-2023.md`). Mesmo esquema das fases 1 e 2: registry com
  `exigeValidacao: true`, `versaoCalc: 1`, disciplina Estrutural, assunto "Vento".
- **Um estudo, duas condições:** `fechado` (6.2.3 puro: cobertura pelas Tab. 15–17, paredes pela Tab. 6, cpi por 6.3.2) e
  `aberto` (extensão de 7.2, §5).
- Saídas, por direção e caso:
  - pressão em cada uma das seis partes do arco (vento perpendicular) e em cada faixa (vento paralelo);
  - seis panos planos por vão, para o CYPE;
  - carga linear normal em cada barra do pórtico, com as componentes horizontal e vertical, por grupo de pórticos, e a
    envoltória por barra;
  - terças da cobertura (envoltória ↑ e ↓) e, no fechado, terças de fechamento;
  - ações locais, atrito, telhas e abas;
  - memória PDF/DOCX/XLSX;
  - DXF pela calculadora.
- **Aprovação do RT nas leituras de tabela** (§3) no galpão, na cobertura isolada e no arco, na calculadora e no estudo.
- **Atrito de 7.2.2 repartido pela largura de influência** de cada pórtico (D11). Vale para o arco aberto e passa a valer
  também na cobertura isolada.

### Não-metas

- Tabelas 18–20 (escoamento turbulento) e as faixas da Fig. 8 (D14).
- Arco não circular (parabólico, ogival). Não há entrada de forma. A memória diz, em aviso fixo, que só a seção circular está
  na norma (D13).
- Cúpulas (6.2.4).
- DXF no estudo: mesma limitação das fases 1 e 2.
- Aprovação do RT nas outras ferramentas de vento (edifício, torres). V0 e S1 já têm confirmação própria e ficam como estão.
  O S2 é fórmula, não tabela, e fica fora.

### Anti-metas

- Mostrar valor extrapolado como se fosse da norma. Todo valor fora da tabela é marcado e pede aprovação com justificativa.
- Usar a Tab. 25 como norma fora do campo dela (D3).
- Motor paralelo para paredes, cpi, pórticos e terças: o arco reaproveita as peças do galpão.
- Liberar o tipo sem a ficha assinada.

## 3. Aprovação do RT nas leituras de tabela (galpão, cobertura isolada, arco)

### 3.1 O que é uma leitura

Cada motor devolve, junto do resultado, a lista `leituras` (tipo comum em `calc/vento/estruturas/leituras.ts`, puro). Cada
leitura tem:
- `chave` estável (ex.: `tab7.ce.H`, `tab15.parte3`), usada para tirar repetidos;
- `tabela` (ex.: "Tab. 15");
- `tipo`:
  - `interpolacao`: valor linear entre linhas ou colunas tabeladas;
  - `entre_linhas`: valor lido entre linhas sem interpolar (a decisão 1 do galpão: o pior dos vizinhos para o cpe médio);
  - `extrapolacao`: entrada fora do intervalo tabelado, com valor tomado da linha extrema ou de uma faixa vizinha;
  - `extensao`: método aplicado fora do que a norma prevê;
- `grandeza`, a entrada usada (ex.: "h/b = 0,200; f/b = 0,100"), as linhas de base (ex.: "h/b 1/8 e 1/4") e o resultado com
  as casas da tela.

Uma entrada que cai exatamente numa linha tabelada não gera leitura. Tabela com fórmula contínua (Tab. 24/25) também não
gera; usar a Tab. 25 fora da regra dela gera uma `extensao`.

### 3.2 O que entra em cada motor (lista inicial; o construtor completa lendo o código)

- **Galpão:**
  - interpolações da Tab. 6 (a/b entre 3/2 e 2; A3B3 entre a/b 1 e 2), da Tab. 7 e da Tab. 8 (Ce em θ; Nota 3, IJ entre a/b 1
    e 2), da Tab. 9 (a/b de 1 a 2) e do cpi de abertura dominante (6.3.2);
  - leituras `entre_linhas` do cpe médio (decisão 1 da ficha do galpão);
  - `extrapolacao`: Tab. 6 com a/b > 4 (usa a linha de 2 a 4), que hoje é só aviso.
- **Cobertura isolada:**
  - no método 2, as leituras do galpão;
  - `extensao`: duas águas com tgθ < 0,07 e h dentro do campo, calculada pelo método 2 (decisão 3 da fase 2, que era só aviso).
- **Arco:** §4.3, §5.2 e §5.3.

As pendências duras do galpão continuam como estão: entrada sem valor na norma (decisão 3 da ficha do galpão) segue bloqueando,
sem aprovação possível.

### 3.3 No estudo

- Item conferido novo **`leituras_tabela`**, no fim de `ITENS_CONFIRMAVEIS` (a ordem dos itens antigos não muda). Rótulo:
  "Interpolações, extrapolações e extensões — ciência e aprovação do responsável técnico".
- O item só existe quando a lista tem alguma leitura. O valor da assinatura é a lista inteira (chave, tipo, entrada, resultado
  arredondado). Qualquer mudança na lista derruba a aprovação, como nos outros itens.
- `confirmacaoSchema` ganha `justificativa` opcional (até 2000 caracteres). Quando a lista tem `extrapolacao` ou `extensao`, a
  aprovação exige justificativa com pelo menos 20 caracteres. A regra é pura (`motivoParaAprovarLeituras`), a mesma na tela e
  no servidor.
- Quem aprova: qualquer pessoa que pode escrever no estudo, como nos outros itens. O nome e a data ficam gravados.
- Sem aprovação, o item é pendência `nao_confirmado`, e a memória não sai, como hoje.
- Enquanto o item está pendente, o Resultado mostra a faixa "Resultados preliminares: falta a aprovação do RT para as leituras
  de tabela". Os valores aparecem, porque o RT precisa vê-los para decidir.
- **Retroativo:** estudos de galpão e cobertura já gravados ganham a pendência quando forem abertos. Nada é migrado, porque a
  lista é calculada. Memórias já exportadas ficam como estão.

### 3.4 Na calculadora

- Cartão "Leituras de tabela" no Resultado, com a lista, a caixa "Ciente e aprovo como responsável técnico" e o campo de
  justificativa, obrigatório nas mesmas condições.
- A aprovação é gravada no cálculo salvo (`entradasJson.aprovacaoLeituras = { assinatura, por, em, justificativa }`), com o
  nome de quem salvou.
- Sem aprovação válida para a lista atual, exportar fica bloqueado com a pendência na `ListaPendencias`, como as outras.

### 3.5 Na memória

Seção nova "Interpolações, extrapolações e extensões", antes dos resultados:
- a tabela das leituras;
- "Ciente e aprovado pelo responsável técnico: <nome>, em <data>";
- a justificativa.

O texto das extensões fica escrito por extenso (ex.: §5.1).

### 3.6 Versão do cálculo

Os números do galpão e da cobertura não mudam, então `versaoCalc` não sobe. Exceção: o atrito por pórtico da cobertura muda
(§5.4) e é só repartição; também não sobe (decisão minha). As fichas do galpão e da cobertura ganham uma seção sobre as
leituras, para o engenheiro assinar junto.

## 4. Arco — geometria e entradas

### 4.1 Entradas

- **Local e vento:** iguais ao galpão (V0, S1 ou terreno no estudo, rugosidade, S3, classe), com os mesmos itens conferidos.
- **Geometria** (Fig. 7):
  - a = comprimento ao longo da geratriz (ℓ1);
  - b = vão do arco (ℓ2);
  - h = altura do apoio até o arranque do arco (paredes no fechado, pilares no aberto); h = 0 é aceito;
  - f = flecha, com 0 < f ≤ b/2;
  - espaçamento entre pórticos;
  - distância entre terças, medida ao longo do arco a partir do arranque.
- **Condição:** `fechado` ou `aberto`. Entra no item conferido "escolhas".
- **Fechado:** cpi por 6.3.2, com as mesmas opções e o mesmo item "cpi" do galpão.
- **Aberto:** cpi fixos +0,8 e −0,3. Abas opcionais (7.2.5) nas bordas longitudinais e nos oitões (tímpano parcial), como na
  cobertura isolada.
- **Aberto, caso para baixo** (§5.2): três opções, dentro do item "escolhas":
  - `tab25`: Tab. 25 equivalente (padrão);
  - `informado`: o RT digita um coeficiente para as partes 1–3 e outro para as partes 4–6;
  - `nenhum`: sem caso para baixo.

### 4.2 Geometria derivada

- R = (b²/4 + f²)/(2f); semiângulo α0 = arcsen(b/(2R)); comprimento do arco = 2·R·α0.
- Seis partes iguais em ângulo (6.2.3), cada uma com a corda, o ângulo φ da normal no meio dela e as cotas.
- q no topo, z = h + f (D8). Estrutura com a classe da maior dimensão; telhas e terças com classe A, lado a lado.

### 4.3 Leitura da Tab. 15 (D5, D6) e campo dos ensaios (D7)

- **Interpolação dupla:** primeiro em h/b dentro de cada linha de f/b (1/5 e 1/10), depois linear em f/b. Gera
  `interpolacao`.
- **Região sem extrapolação:**
  - f/b entre 1/10 e 1/5 com h/b entre 1/8 e 1;
  - ou f/b = 1/5 com h/b de 0 a 5.
- **Fora dela** vale o valor da linha extrema mais próxima, e a leitura é `extrapolacao`:
  - f/b < 1/10 (usa 1/10);
  - f/b > 1/5 (usa 1/5);
  - h/b abaixo ou acima das linhas de cada f/b (ex.: f/b 0,15 com h/b 2 usa h/b = 1 na linha de 1/10).

  O valor é só estimativa até o RT aprovar com justificativa.
- **Campo dos ensaios:** 0,5·b < a < 3·b (desigualdade estrita, Fig. 7-a). Fora dele, leitura `extrapolacao` "fora do campo
  dos ensaios de 6.2.3".
- **Aviso fixo** nas duas condições: a norma diz que os valores de 6.2.3 são orientação de projeto e que edificações grandes ou
  fora da forma simples pedem estudo especial.

## 5. Arco — casos e saídas

### 5.1 Casos

| Condição | Vento 90°/270° (perpendicular) | Vento 0°/180° (paralelo) |
|---|---|---|
| Fechado | Tab. 15 − cpi, para cada cpi de 6.3.2; paredes Tab. 6 | Tab. 16 − cpi; paredes Tab. 6 |
| Aberto | Tab. 15 com cpi +0,8 e com cpi −0,3, independentes (D1, D2); caso ↓ (§5.2) | Tab. 16 com cpi +0,8 e −0,3 |

- 180° e 270° espelham 0° e 90°.
- O cpi vale na cobertura inteira (D2).
- **Rótulos do aberto:** "+0,8 — obstrução na borda de sotavento" e "−0,3 — obstrução na borda de barlavento".
- **Tab. 16:** quatro faixas iguais de a/4 na direção do vento: A1+A2 −0,8, B −0,6, C −0,3, D1+D2 −0,2. Um pórtico entre duas
  faixas recebe a média ponderada pela largura de influência, como no galpão.
- **Texto da extensão no aberto, na memória e no cartão "Método":** "Extensão interpretativa do item 7.2 da NBR 6123:2023: a
  norma não apresenta coeficientes para cobertura em arco sem fechamento lateral. Adotou-se a abóbada de 6.2.3 (Tab. 15 a 17)
  como a 'edificação fechada de mesma cobertura' de 7.2.1, com cpi = +0,8 e cpi = −0,3 como casos independentes." Gera uma
  leitura `extensao` sempre que a condição é `aberto`.

### 5.2 Caso para baixo no aberto (D3, D4, escolha do dono)

Com h/b ≥ 1/8, os dois cpi nunca dão carga para baixo. Fora do campo da Tab. 25, o parecer pede "estudo específico ou critério
alternativo devidamente justificado e aprovado pelo responsável técnico". Por isso o RT escolhe o critério (§4.1).

Regras comuns às três opções:
- sentido: positivo comprime (↓), a convenção da fase 2;
- toda opção gera uma leitura `extensao`, então a aprovação sempre pede justificativa;
- a opção e os coeficientes entram na assinatura da lista de leituras: trocar um dos dois derruba a aprovação.

**`tab25` (padrão):** Tab. 25, carregamento 1, numa cobertura de duas águas equivalente, com tgθeq = 2f/b.
- Partes 1–3 levam cpb = 2,4·tgθ + 0,6 (≤ 2,0).
- Partes 4–6 levam cps (3,0·tgθ − 0,5 até 0,4; +0,7 acima).
- Texto da leitura, conforme o caso:
  - dentro do campo da Tab. 25 (h ≥ 0,5·b e 0,07 ≤ tgθeq ≤ 0,6): "arco tratado como duas águas equivalente";
  - com h < 0,5·b, o caso comum: "fora do campo da Tab. 25 (h < 0,5·ℓ2): critério alternativo justificado pelo RT".
- Com tgθeq fora de 0,07–0,6, a fórmula não vale. Isso é **pendência dura**: "a Tab. 25 não se aplica com tgθeq = x: escolha
  coeficientes informados ou sem caso para baixo". Não há valor para aprovar (decisão minha).
- **Carregamento 2 não entra (D4).** Aviso, por parte, quando o caso cpi +0,8 não envolve a sucção do carregamento 2 (cpb nas
  partes 1–3, cps nas 4–6). Esse aviso só existe nesta opção.

**`informado`:** o RT digita dois coeficientes, um para as partes 1–3 e outro para as partes 4–6.
- Cada um vai de 0 a 3,0, e pelo menos um é maior que zero (decisão minha: zero nos dois é a opção `nenhum`).
- Texto da leitura: "coeficientes informados pelo RT: partes 1–3 = x, partes 4–6 = y".
- A justificativa diz de onde vieram os valores (estudo, ensaio, critério).

**`nenhum`:** a ferramenta não gera caso ↓. Texto da leitura: "sem caso para baixo, por decisão do RT".

O caso ↓ de `tab25` ou `informado` vai para pórticos, panos, terças e envoltória como os outros casos. O rótulo diz a opção:
"Para baixo — Tab. 25 equivalente" ou "Para baixo — coeficientes informados".

No fechado não há caso ↓ extra, e o campo não aparece.

### 5.3 Ações locais, telhas e terças (D9, D10)

- **Tab. 17:** A1 e D1 = −1,8, com o cpi de cada caso. Faixas de 0,1·ℓ1 nas duas extremidades do comprimento a, valendo nos
  casos 0° e 180°.
  - **Decisão minha, vai para a ficha:** a Fig. 7-b chama de ℓ1 a dimensão em planta sob o corte do arco, isto é, o vão b.
    Então a faixa é 0,1·b. A Fig. 7-a usa ℓ1 para o comprimento, e o memorial `vento2` não resolve a dúvida.
  - As ações locais valem só para telhas e terças dos vãos extremos, nunca para o pórtico.
- **Telhas:**
  - aberto: o maior entre ±2,0 (7.2.6) e local + cpi, com q classe A;
  - fechado: as ações locais, como no galpão.
- **Terças da cobertura:** posições ao longo do arco a partir do arranque, na distância dada. Carga = c com sentido da parte
  onde a terça está × q (classe A) × distância entre terças. Envoltória com o maior ↑ e o maior ↓ por terça, e as terças dos
  vãos extremos com a ação local.
- **Fechado:** terças de fechamento e ações locais de parede, como no galpão.

### 5.4 Atrito (D11)

- **Aberto:** 7.2.2, Ft = 0,5·q·a·b com a e b em planta, no vento 0°/180°.
  - Cada pórtico recebe Ft × largura de influência ÷ a (`posicoesDosPorticos`), então o pórtico de extremidade leva meio vão.
  - A mesma regra passa a valer na cobertura isolada, no lugar de Ft ÷ nPorticos (`atrito722`).
- **Fechado:** 6.1.5, como no galpão.

### 5.5 Pórtico e panos (D12)

- O pórtico tem as seis barras do arco, como cordas, mais as colunas no fechado.
- Em cada barra do arco:
  - carga linear normal w = c·q·largura de influência (kN/m), constante;
  - componentes por metro de corda: Fh = −w·sen φ (positivo no sentido do vento 90°) e Fv = w·cos φ (positivo para baixo).
- Grupos de pórticos e envoltória por barra, como no galpão.
- **Panos:** seis panos planos por vão, nas cordas, com a pressão uniforme normal (kN/m² e tf/m²).
- **Forças nos nós das terças** (spec-mãe §5.4, como `nosDoPortico` do galpão): para quem modela barras sem panos. Cada nó de
  terça no arco recebe a força normal da faixa de influência dele ao longo do arco, com as componentes horizontal e vertical.
- **a < b:** o campo dos ensaios aceita a até 0,5·b, mas as paredes do galpão (Tab. 6) supõem a ≥ b. No fechado, o arco troca
  os eixos ao chamar as peças de parede do galpão, e há teste para esse caso (decisão minha).

## 6. Tela, estudo, memória, DXF, smoke

- **Calculadora e estudo:** mesmas etapas do galpão (Local, Geometria, Escolhas, Resultado). No topo do Resultado vai o cartão
  "Método", com a condição e, no aberto, o texto da extensão. O corte do arco mostra as seis partes com as setas de pressão do
  caso escolhido, como na página de validação. Ao lado, os componentes compartilhados: pórticos, terças, `ListaPendencias` e
  o cartão de leituras de tabela (§3).
- **"Novo estudo":** "Cobertura em arco" na aba Estrutural, sob "Vento — NBR 6123:2023". Enquanto a ficha não for assinada, só
  aparece para quem tem `ferramentas:gerir`.
- **Memória:** as seções da spec-mãe §6.2, mais:
  - a seção de leituras (§3.5);
  - a condição e, no aberto, a extensão por extenso;
  - os avisos fixos: orientação de 6.2.3, seção circular, Tab. 18–20 fora, colunas fora no aberto, cada caso independente.
- **DXF:** só pela calculadora, uma camada por caso, com os seis panos de um vão e o texto do coeficiente e da pressão.
- **Smoke `smoke:vento-arco`**, nos moldes dos anteriores:
  - `vento2` fechado gravado e relido;
  - um caso aberto;
  - recusa com a aprovação das leituras pendente;
  - recusa de aprovação sem justificativa quando há extrapolação;
  - caso para baixo `informado` gravado e relido, e a aprovação que caduca quando um coeficiente muda;
  - aprovação que caduca quando a geometria muda;
  - PDF nos arquivos.
- **Smokes antigos:** `smoke:vento-galpao` e `smoke:vento-cobertura-isolada` passam a aprovar as leituras antes do PDF e
  conferem a recusa sem a aprovação.
- **Manual** (`docs/manual/`) e a linha de ferramentas do `CLAUDE.md` atualizados.

## 7. Conferência cruzada (só para teste)

**Memorial `vento2`, fechado:** a 40, b 30, h 6, f 3 (R 39 m), V0 30, categoria II, classe B, q = 0,52 kN/m² em z = 9 m,
pórticos a 5 m, terças a 2,5 m, cpi −0,3 e 0.
- Tab. 15 em f/b 0,1 e h/b 0,2 (interpolação): −1,12, −0,46, −0,40, −0,40, −0,40, −0,30. A leitura da parte 1 é
  `interpolacao`, base "h/b 1/8 e 1/4".
- Terça da parte 1, cpi 0: −1,12 × 0,52 × 2,5 = −1,456 kN/m.
- Pórtico, parte 1: cpi 0 dá −2,912 kN/m; cpi −0,3 dá −2,132 kN/m.
- Vento 0°, A1+A2, cpi 0: −0,8 × 0,52 = −0,416 kN/m², −2,08 kN/m no pórtico.

**Mesma geometria, aberto** (números da página de validação):
- Cpi +0,8, 90°: −1,92, −1,26, −1,20, −1,20, −1,20, −1,10. Parte 1: −0,998 kN/m² e −4,99 kN/m.
- Cpi −0,3, 90°: −0,82, −0,16, −0,10, −0,10, −0,10, 0.
- Caso ↓ `tab25` (tgθeq = 0,2, fora do campo da Tab. 25 porque h = 6 < 15): +1,08 nas partes 1–3 e +0,10 nas 4–6.
- Caso ↓ `informado` 0,5 e 0,2: +0,26 e +0,104 kN/m²; parte 1 no pórtico, +1,30 kN/m.
- Atrito: Ft = 312 kN; 9 pórticos; extremidades 19,5 kN e intermediários 39,0 kN.
- Local cpi +0,8: c = −2,6, ou −1,35 kN/m² com o q do exemplo.
- Leituras: `interpolacao` da Tab. 15, `extensao` de 7.2 e `extensao` da Tab. 25 fora do campo. A aprovação exige
  justificativa.

Se norma e memorial divergirem, a divergência vai para a ficha e vale a norma.

## 8. Abordagens consideradas

- **A. Chave própria `estruturas/arco/`, compondo as peças do galpão (escolhida, a recomendação já da spec-mãe).**
  - O motor do arco faz a cobertura (Tab. 15–17, Tab. 25 equivalente, seis barras).
  - Usa do galpão as paredes (Tab. 6, zonas, locais de parede, terças de fechamento), o cpi de 6.3.2, as posições, os grupos e a
    envoltória dos pórticos, e o q.
  - Custo: algumas funções do galpão podem precisar ser expostas em pedaços. Os testes do galpão garantem que o resultado dele
    não muda.
- **B. "Arco" como mais um tipo de cobertura dentro do galpão.** Recusada: o pórtico curvo de seis barras e as Tab. 15–17
  atravessariam todo o motor do galpão, e a spec-mãe pede uma chave por tipo.
- **C. Duas chaves (arco fechado e arco aberto).** Recusada: a geometria e as saídas são as mesmas, e o parecer (D14) aceitou
  um estudo só.

Para a aprovação do RT, a escolhida é **um item único com a lista** (§3). Foram recusados um item por tabela (cliques e
memória demais) e travar o resultado até aprovar (esconde os números que o RT precisa ver).

## 9. Decisões do parecer (engenheiro, 2026-12-24) e do dono

- **D1 Ajustar:** extensão de 7.2 aceita, identificada por extenso na memória, com os dois cpi independentes (§5.1).
- **D2 Aceito:** cpi na cobertura inteira.
- **D3 Ajustar:** a Tab. 25 respeita o campo dela; fora dele, só com critério justificado e aprovado pelo RT. O dono escolheu
  três opções para o caso para baixo: Tab. 25 equivalente, coeficientes informados ou nenhum (§5.2).
- **D4 Aceito:** carregamento 2 fora, com aviso.
- **D5 Aceito:** interpolação dupla.
- **D6 Ajustar:** a linha extrema é só estimativa; extrapolação identificada, sem validação automática, com aprovação e
  justificativa (§4.3, §3).
- **D7 Aceito:** campo dos ensaios 0,5·b < a < 3·b.
- **D8 Aceito:** q no topo, classes separadas.
- **D9 Aceito:** ações locais da Tab. 17 com cpi.
- **D10 Aceito:** telhas pelo maior entre ±2,0 e local + cpi.
- **D11 Ajustar** (resposta escrita no campo da D13): atrito pela área em planta, repartido pela área de influência (§5.4).
- **D12 Aceito:** seis panos planos por vão.
- **D13** ficou sem resposta própria; vale a proposta (só seção circular, com aviso fixo).
- **D14 Aceito:** fechado e aberto no mesmo estudo; Tab. 18–20 fora.
- **Dono (2026-12-24):**
  - toda interpolação ou extrapolação de tabela pede ciência e aprovação do RT;
  - vale também para galpão e cobertura isolada;
  - aprova quem pode escrever no estudo;
  - justificativa obrigatória só com extrapolação ou extensão;
  - S2 fica fora.

**Decisões minhas, que vão para a ficha:**
- `entre_linhas` também conta como leitura;
- a extensão da cobertura isolada (tgθ < 0,07) passa de aviso a leitura aprovada;
- faixa da Tab. 17 = 0,1·b;
- tgθeq fora de 0,07–0,6 com `tab25` é pendência dura, e o RT escolhe outra opção;
- coeficientes informados de 0 a 3,0, com pelo menos um maior que zero;
- `versaoCalc` do galpão e da cobertura não sobe;
- justificativa mínima de 20 caracteres.

## 10. Deixado para o construtor

- Como expor as peças do galpão (paredes, cpi, pórticos, terças) para o arco sem mudar o resultado do galpão.
- Os tipos do resultado do arco (comum às duas condições ou união).
- A forma exata da `chave` de cada leitura e a lista completa das leituras do galpão, lida no código (`interpolarLinear` e
  `piorEntreVizinhos` são os pontos de partida).
- Como os componentes de tela do galpão aceitam o pórtico curvo.
- A divisão em tarefas e commits.
