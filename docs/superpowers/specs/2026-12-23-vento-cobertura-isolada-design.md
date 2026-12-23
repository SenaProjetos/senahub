# Vento em cobertura isolada (NBR 6123:2023) — fase 2

Data: 2026-12-23 · Situação: aprovada pelo dono em 2026-12-23

Esta spec detalha a **fase 2** da spec-mãe `2026-12-22-vento-estruturas-metalicas-design.md` (§5.1, §5.3 e §6). Tudo o que a
spec-mãe decidiu para o galpão continua valendo aqui, salvo o que esta spec diz de outro jeito. Exemplos: um caso de carga por
direção × cpi, q classe A para vedação, unidades kN e tf, itens conferidos com assinatura que caduca, e pendência que bloqueia a
saída.

## 1. Intenção e porquê

A cobertura isolada é o segundo tipo mais frequente no escritório: postos, estacionamentos, quadras, passarelas cobertas. Hoje
o vento dela é calculado fora do SenaHub. O resultado vai para o CYPE 3D como pano na cobertura ou como carga linear nas barras
do pórtico.

**Fato que muda o desenho (dono, 2026-12-23):** a norma só aceita as Tabelas 24 e 25 quando a altura livre é h ≥ 0,5·ℓ2. Quase
toda cobertura real é larga e baixa (30 m de largura com 7,5 m de altura pediria h ≥ 15 m), então quase sempre sai do campo.
Para esse caso, o último parágrafo de 7.2.1 manda calcular a cobertura como **edificação fechada de mesma cobertura**, com
cpi = +0,8 (obstrução a sotavento) e −0,3 (obstrução a barlavento). É assim que o escritório calcula hoje. Por isso o
caminho comum desta fase é o **motor do galpão da fase 1, sem paredes**. As Tabelas 24 e 25 ficam para as coberturas altas e
estreitas.

## 2. Metas, não-metas, anti-metas

### Metas

- Calculadora `vento-cobertura-isolada-nbr6123-2023` e estudo `vento_cobertura_isolada`, com a ficha de validação própria
  (`docs/engenharia/validacao/vento-cobertura-isolada-nbr6123-2023.md`). Mesmo esquema do galpão: registry com
  `exigeValidacao: true`, `versaoCalc: 1`, disciplina Estrutural, assunto "Vento".
- **Escolha automática do método**, escrita na tela e na memória com o motivo:
  - **Tabelas 24/25 (7.2.1):** dentro do campo e sem obstrução possível;
  - **edificação fechada com cpi de obstrução (7.2.1, último parágrafo):** em qualquer outro caso.
- Saídas, por direção e caso (carregamento 1/2 nas tabelas; cpi +0,8 e −0,3 no caminho do galpão):
  - pressão por pano da cobertura, com cotas;
  - carga linear nas águas do pórtico, por grupo de pórticos, com a envoltória por barra;
  - forças nos nós das terças;
  - terças da cobertura (envoltória);
  - atrito (7.2.2), abas (7.2.5) e vedações (7.2.6);
  - memória PDF/DOCX/XLSX;
  - DXF pela calculadora.

### Não-metas

- Placas acima/abaixo da cobertura (7.2.3) e reticulados expostos (7.2.4). Vão para os limites da memória, como na spec-mãe.
- Calha central de cobertura isolada: a norma não tabela.
- Shed, arco: o arco é outra fase.
- DXF no estudo: mesma limitação da fase 1, registrada na ficha.
- Colunas: a cobertura está "sobre suportes de reduzidas dimensões" (7.2). O vento nas colunas não entra; isso sai num aviso.

### Anti-metas

- Mostrar os coeficientes das Tabelas 24/25 quando a cobertura está fora do campo. O memorial modelo `vento1` faz isso e
  confunde: só aparece o método que vale.
- Duplicar regra do galpão (zonas, casos, pórticos, terças, memória, DXF) num motor paralelo.
- Liberar o tipo sem a ficha assinada.

## 3. Abordagens consideradas (escolhida com o dono: A)

- **A. Chave própria, reaproveitando o motor do galpão (escolhida).** O motor `estruturas/cobertura-isolada/` decide o método.
  - Dentro do campo, um motor pequeno faz as Tabelas 24/25.
  - Fora do campo, monta uma `EntradaGalpao` com `cpi: informado [+0,8, −0,3]` e chama `calcularGalpao` com a opção nova
    **`semParedes`**.
  - Custo: o galpão ganha uma opção que atravessa zonas, casos, pórticos, terças, atrito, memória e DXF. Os testes do galpão
    garantem que o resultado dele não muda.
- **B. Filtrar o resultado do galpão depois.** Recusada: envoltória, atrito e memória já viriam calculados com as paredes, e seria
  preciso refazer tudo fora do galpão.
- **C. Opção "aberto" dentro do galpão.** Recusada: contraria "uma chave por tipo" da spec-mãe e mistura dois métodos da norma
  numa ficha só.

## 4. Entradas

- **Local e vento:** iguais ao galpão (V0, S1 ou terreno no estudo, rugosidade, S3, classe), com os mesmos itens conferidos.
- **Geometria:**
  - tipo: uma água ou duas águas (simétricas);
  - a (comprimento, ao longo da geratriz);
  - b (largura = ℓ2, a profundidade de 7.2.1);
  - h = **altura livre até a aresta horizontal mais baixa** (beiral; na uma água, o beiral baixo);
  - θ / i / c vinculados, como no galpão;
  - espaçamento entre pórticos;
  - distância entre terças;
  - beiral incluído em b (não há parede para ele passar).
- **Obstrução:** caixa "Pode haver obstrução sob ou junto à cobertura" (ex.: caminhões, depósito, fechamento parcial). Marcada,
  força o método do galpão mesmo dentro do campo (7.2.1). Sem marcar, o método vem só da geometria. É **item conferido**:
  a escolha de método depende dela.
- **Abas (opcional):** altura da aba (m) nas bordas longitudinais (ao longo de a) e nas transversais (ao longo de b); zero = sem
  aba.
- **q:** sempre no topo da cobertura (z = H = h + c), como no telhado do galpão. Não há paredes, então não há faixas.

## 5. Método 1 — Tabelas 24 e 25 (dentro do campo)

- **Campo:**
  - uma água: 0 ≤ tgθ ≤ 0,7;
  - duas águas: 0,07 ≤ tgθ ≤ 0,6;
  - nos dois tipos: h ≥ 0,5·ℓ2 (ℓ2 = b) e sem obstrução marcada.
- **Direções:**
  - 90° e 270° (perpendiculares à geratriz) usam as tabelas;
  - 0° e 180° (paralelas) só têm atrito (7.2.2).
- **Tab. 25 (duas águas), transcrita da norma (p. 51):** cpb = água de barlavento, cps = água de sotavento.

  | | Carreg. 1, 0,07 ≤ tgθ ≤ 0,4 | Carreg. 1, 0,4 ≤ tgθ ≤ 0,6 | Carreg. 2, 0,07 ≤ tgθ ≤ 0,4 | Carreg. 2, 0,4 ≤ tgθ ≤ 0,6 |
  |---|---|---|---|---|
  | cpb | 2,4·tgθ + 0,6 | 2,4·tgθ + 0,6 ≤ 2,0 | 0,6·tgθ − 0,74 | 6,5·tgθ − 3,1 |
  | cps | 3,0·tgθ − 0,5 | +0,7 | −1,0 | 5,0·tgθ − 3,0 |

  - Sentido positivo, pela figura: no carregamento 1 as setas apontam para baixo sobre as duas águas; no carregamento 2
    apontam para cima.
  - Conferência com `vento1` (tgθ 0,141):
    - carregamento 1: cpb 0,94 e cps −0,08, que o memorial lê como "↓ comprime";
    - carregamento 2: cpb −0,66 e cps −1,0, que o memorial lê como "↑ levanta".
  - **Decidido com o dono (2026-12-23): vale a leitura do memorial.**
    - No carregamento 1, positivo comprime a cobertura (↓) e negativo levanta (↑).
    - No carregamento 2, negativo levanta (↑) e positivo comprime (↓).
    - Assim o carregamento 1 é o caso para baixo e o carregamento 2 o de sucção.
    - Na prática, os dois seguem uma regra só: positivo = ↓ e negativo = ↑.
    - A figura, lida ao pé da letra, daria o contrário no carregamento 2 e deixaria a cobertura sem caso de sucção. Essa
      divergência vai para a ficha.
    - O motor guarda o coeficiente com o sinal da tabela e o sentido numa constante só, conferida na ficha.
  - Na fronteira tgθ = 0,4 as duas faixas dão o mesmo valor nos dois carregamentos:
    - carregamento 1: cps 3,0·0,4 − 0,5 = +0,7;
    - carregamento 2: cpb −0,50 nas duas faixas, cps −1,0 nas duas.
    - O teste confere essa continuidade.
  - Os coeficientes já englobam as duas faces: **não há cpi**.
- **Tab. 24 (uma água), leitura minha da figura (p. 50), a conferir na ficha:** a pressão **varia linearmente** ao longo de
  ℓ2, com um valor em cada borda. A borda de barlavento leva sempre o valor maior.

  | Vento | Carreg. 1 (0 ≤ tgθ ≤ 0,7) | Carreg. 2 (0 ≤ tgθ ≤ 0,2) | Carreg. 2 (0,2 ≤ tgθ ≤ 0,3) |
  |---|---|---|---|
  | vindo do lado alto | ↑ 2,0 na borda alta, tgθ na baixa | ↓ 2,0 na borda alta, tgθ na baixa | ↓ 6 − 20·tgθ na alta, 0,6 − 2·tgθ na baixa |
  | vindo do lado baixo | ↓ 2,0 na borda baixa, tgθ na alta | ↑ 2,0 na borda baixa, tgθ na alta | ↑ 6 − 20·tgθ na baixa, 0,6 − 2·tgθ na alta |

  - "2,0 / tgθ" é o **par de valores das bordas**, não uma divisão.
  - **Carregamento 2 acima de tgθ 0,3 (decisão minha, vai para a ficha):** em tgθ = 0,3 as duas bordas valem zero
    (6 − 6 e 0,6 − 0,6), então o carregamento 2 se anula aí. De 0,3 a 0,7 só existe o carregamento 1, com o aviso
    "carregamento 2 nulo para tgθ ≥ 0,3 (Tab. 24)". Não é pendência.
- **Sentido na saída:** a saída diz sempre o sentido em palavras ("↓ comprime a cobertura" / "↑ levanta a cobertura"), além
  do valor, porque nas tabelas o sinal não segue a convenção de 4.2.4.
- **Pórtico:** carga linear em cada água = cp·q·(faixa de influência do pórtico). Na uma água a carga é **trapezoidal**, com
  os dois valores de extremidade da barra. Os grupos de pórticos e a envoltória por barra são os do galpão.
- **Panos (decidido com o dono, 2026-12-23):**
  - duas águas: um pano por água;
  - uma água: a água é cortada nas linhas das terças. Cada faixa entre terças leva o valor no meio dela, para lançar como pano
    uniforme no CYPE.
  - A tabela da memória traz também os dois valores de borda.
- **Terças:** a carga é o cp **com sentido** na posição da terça × q × distância entre terças. A envoltória dá dois valores
  por terça: o maior para baixo e o maior para cima, porque a terça precisa dos dois. O ±2,0 de 7.2.6 **não** entra na
  terça: ele é da telha e da fixação, numa tabela própria (decisão minha, vai para a ficha). No método 2 as terças são as do
  galpão (zonas + ações locais, decisão 3 da ficha do galpão).
- **q:** estrutura com classe pela dimensão, vedação/terça com classe A; os dois lado a lado, como no galpão.

## 6. Método 2 — edificação fechada com cpi de obstrução (fora do campo ou com obstrução)

- Monta a `EntradaGalpao` correspondente:
  - cobertura duas águas ou uma água, mesmos a, b, h, θ;
  - `cpi: { tipo: "informado", valores: [+0,8, −0,3], justificativa: "7.2.1 — obstrução a sotavento / a barlavento" }`.
- Chama `calcularGalpao(entrada, { semParedes: true })`. Com `semParedes`:
  - sem zonas de parede, sem cpe médio de parede, sem colunas no pórtico;
  - sem terças de fechamento, sem faixas de altura;
  - na cobertura, o resto igual: Tab. 7 ou Tab. 8, zonas, ações locais do telhado, pórtico só nas águas, terças da cobertura,
    q no topo.
- **O rótulo de cada caso diz o que o cpi significa:** "+0,8 — obstrução na borda de sotavento" e "−0,3 — obstrução na borda
  de barlavento".
- **Zona de obstrução:** a norma fala em "na zona de obstrução". **Decisão minha:** a cobertura inteira recebe os dois casos,
  como no memorial `vento1`. Fica a favor da segurança e não pede ao engenheiro desenhar a zona. Vai para a ficha.
- **Atrito:** 7.2.2 (vento paralelo à geratriz) **nos dois métodos**, no lugar do atrito de 6.1.5 do galpão. É a regra
  própria de cobertura isolada e vale sempre, sem a condição de comprimento de 6.1.5. **Decisão minha, vai para a ficha.**
  - A força total sai também dividida por pórtico.
  - O texto impresso da 2023 (p. 49) é **Ft = 0,5·q·a·b**, e o memorial `vento1` usa esse valor.
  - **Coeficiente 0,5, como impresso (decidido com o dono, 2026-12-23):** fica a favor da segurança. A ficha registra que a
    NBR 6123:1988 trazia, ao que consta, 0,05, e que a diferença é de 10×.
- **θ fora da faixa da tabela com h dentro** (ex.: duas águas a 5%, tgθ 0,05 < 0,07, o que é comum): a norma não diz o que
  fazer. **Decidido com o dono (2026-12-23):** cai no método 2 com o aviso "θ fora da Tab. 25: calculado como edificação
  fechada (7.2.1), extensão a favor da segurança — confira". A alternativa seria pendência (a memória não sai).
- Os limites do próprio galpão continuam valendo: Tab. 7 e 8, θ da uma água de 5° a 30°, a decisão 19 da ficha do galpão para
  θ < 5°. Se o galpão dá pendência, a cobertura também dá, com o texto do galpão.

## 7. Itens dos dois métodos

- **Vedações (7.2.6):** cp = ±2,0 com q classe A, em tabela própria, nos dois métodos. Dimensiona telha e fixação.
- **Abas (7.2.5):**
  - perpendicular ao vento: 1,3·q (barlavento) e 0,8·q (sotavento) em kN/m², com a força por metro de borda (× altura da aba);
  - paralela: 0,05·q, a meia altura;
  - aviso: "vale para aba com até 30° da vertical".
  - Só aparecem as bordas com aba > 0.
- **Avisos fixos na memória:**
  - colunas fora (7.2);
  - placas e reticulados fora (7.2.3, 7.2.4);
  - cada caso é independente, e a envoltória se faz nos esforços.

## 8. Tela, estudo, memória, DXF

- **Calculadora e estudo:** mesmas etapas do galpão (Local, Geometria, Escolhas, Resultado) e os componentes compartilhados do
  galpão onde o conteúdo é igual (`CartaoGeral`, pórticos, terças, lista de pendências). No topo do Resultado vai um cartão
  "Método", que muda a tela inteira:

```
Método: edificação fechada com cpi de obstrução (7.2.1)
Motivo: h = 7,5 m < 0,5·ℓ2 = 15 m — fora do campo das Tabelas 24 e 25.
Casos: 90°/270° e 0°/180° × cpi +0,8 (obstrução a sotavento) e −0,3 (a barlavento)
```

- **"Novo estudo":** "Cobertura isolada" entra na aba Estrutural, sob "Vento — NBR 6123:2023". Enquanto a ficha não for
  assinada, aparece só para quem tem `ferramentas:gerir`, como o galpão.
- **Memória:** as seções da spec-mãe §6.2, com o método e o motivo na seção 5. No método 2, as seções do galpão sem as partes de
  parede.
- **DXF:** só pela calculadora, uma camada por caso, como no galpão. No método 1, cada pano leva o texto do coeficiente e da
  pressão; na uma água, os dois valores de borda.
- **Smoke:** `smoke:vento-cobertura-isolada`, nos moldes do `smoke:vento-galpao`: o memorial `vento1` gravado e relido (método
  2), um caso dentro do campo (método 1), a recusa com pendência e a assinatura caducada.

## 9. Conferência cruzada (memorial `vento1`, só para teste)

Duas águas, a = 40, b = 30, h = 7,5, θ = 8°, pórticos a 5 m, terças a 2,5 m, V0 30, S1 1,0, categoria II, S3 1,00, classe B:
- q = 0,526 kN/m² no topo (z = 9,61 m), S2 = 0,976;
- método 2 (h < 15 m);
- vento 90°, cpi +0,8: água de barlavento −0,99 kN/m² (−4,945 kN/m) e de sotavento −0,63 kN/m² (−3,156 kN/m);
- vento 0°, cpi −0,3: E/G −0,26 kN/m² (−1,315 kN/m);
- atrito Ft = 315,63 kN.

O memorial lista também os valores da Tab. 25 para esse caso (cpb 0,94 / cps −0,08 no carregamento 1; −0,66 / −1,0 no 2), que
servem de teste das fórmulas do método 1. Divergência entre norma e memorial vai para a ficha, e vale a norma.

## 10. Decisões tomadas com o dono (2026-12-23)

O dono aceitou todas as sugestões:
1. **Atrito 7.2.2:** coeficiente 0,5, como impresso na 2023. A ficha registra que a edição de 1988 trazia, ao que consta, 0,05.
2. **Sentido da Tab. 25:** positivo comprime (↓) e negativo levanta (↑) nos dois carregamentos, como o memorial `vento1` lê.
3. **Duas águas com tgθ < 0,07 e h dentro do campo:** método 2, com aviso.
4. **Panos da uma água no método 1:** faixas entre terças, cada uma com o valor do meio dela.

Também aceitos, como decisões minhas que vão para a ficha:
- carregamento 2 da uma água nulo para tgθ ≥ 0,3;
- terças com o maior valor ↓ e o maior ↑, sem o ±2,0 (que fica na tabela de vedação);
- os dois cpi de obstrução valem na cobertura inteira;
- atrito 7.2.2 também no método 2.

## 11. Deixado para o construtor

- Onde exatamente `semParedes` corta em cada módulo do galpão. A regra é que o resultado do galpão com `semParedes: false`
  não muda (testes atuais verdes).
- Tipos do resultado da cobertura isolada (união por método ou resultado comum).
- Como os componentes de tela do galpão aceitam o resultado sem paredes.
- Divisão em tarefas e commits.
