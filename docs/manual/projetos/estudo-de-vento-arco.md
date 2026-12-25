---
titulo: Estudo de vento — cobertura em arco (NBR 6123:2023)
descricao: Vento numa cobertura em arco circular, fechada (galpão em arco, com paredes) ou aberta (sobre pilares, como cobertura de quadra), pelas Tabelas 15 a 17.
resumo: A calculadora Vento em cobertura em arco e o estudo Vento — cobertura em arco do projeto, as duas condições, o caso para baixo do arco aberto, o que sai no resultado, a aprovação das leituras de tabela, a memória e o DXF, e os limites conhecidos.
tags: [estudos, vento, estrutural, nbr 6123, arco, abóbada, pórtico, terça, memória de cálculo, dxf]
palavras-chave: [vento, arco, abóbada, cobertura em arco, nbr 6123, tabela 15, tabela 16, tabela 17, tabela 25, flecha, vão, geratriz, cpi, pórtico, terça, nós, atrito, aba, telha, quadra, galpão em arco, interpolação, extrapolação, responsável técnico]
sinonimos: [vento em arco, galpão em arco, cobertura de quadra, cobertura curva, vento na abóbada]
---

# Estudo de vento — cobertura em arco (NBR 6123:2023)

## Objetivo

Calcular o vento numa **cobertura em arco circular**, nos dois usos mais comuns do escritório:

- **fechado**: galpão em arco, com paredes até o arranque do arco;
- **aberto**: arco sobre pilares, sem paredes, como a cobertura de uma quadra.

Sai a pressão em cada uma das seis partes do arco, os panos para o CYPE 3D, a carga em kN/m em cada barra do pórtico (com as
componentes horizontal e vertical), as forças nos nós das terças, as terças, as telhas, o atrito e, no aberto, as abas.

Há dois lugares com o mesmo cálculo:

- a calculadora **Vento em cobertura em arco — NBR 6123:2023**, em [Ferramentas](../engenharia/ferramentas.md), para uma conta
  avulsa;
- o estudo **Vento — cobertura em arco** do projeto, na aba **Estudos**, que usa o local e o terreno do projeto como o
  [Vento em galpão](estudo-de-vento-galpao.md) e o [Vento em cobertura isolada](estudo-de-vento-cobertura-isolada.md).

> **Em validação.** Até o engenheiro assinar a ficha de validação, só quem gere as ferramentas vê a calculadora e este tipo de
> estudo, e a memória sai marcada "não usar em projeto".

## Como acessar

- **Calculadora:** menu **Ferramentas** → assunto **Vento** → **Vento em cobertura em arco**.
- **Estudo:** no projeto, aba **Estudos** → **Novo estudo** → aba **Estrutural** → sob **Vento — NBR 6123:2023**, escolha
  **Cobertura em arco**, dê o nome e clique em **Criar estudo**.
- Editar o estudo é do **responsável de disciplina** do projeto (ou de quem atua em disciplina alheia). Salve com **Salvar** ou
  **Ctrl+S**; se outra pessoa salvou antes, o sistema avisa e não grava por cima.

## Fechado ou aberto

A norma só tem tabela para a abóbada **fechada** (6.2.3, Tabelas 15 a 17). O cartão **Método**, no alto do resultado, diz a
condição escolhida.

- **Fechado (com paredes):** a cobertura pelas Tabelas 15 a 17, as paredes pela Tabela 6 (como no galpão) e a pressão interna
  pelas mesmas opções do galpão.
- **Aberto (sem paredes):** a norma não traz coeficientes para arco sem fechamento. O cálculo segue o que a norma manda para
  cobertura isolada (7.2.1): calcular como a "edificação fechada de mesma cobertura", com pressão interna **+0,8** (obstrução na
  borda de sotavento) e **−0,3** (obstrução na borda de barlavento), como casos independentes. É uma **extensão da norma**, aceita
  pelo engenheiro, e a memória escreve isso por extenso.

## O que informar

- **Vento:** V0, S1 de cada direção (plano, talude, morro, vale ou valor direto), categoria de rugosidade e classe (as duas sem
  padrão, de propósito), grupo do S3 e, se quiser, a redução 0,92·S3 só nas telhas e terças.
- **Geometria:** a condição (fechado ou aberto); **a**, o comprimento ao longo da geratriz; **b**, o vão do arco; **h**, a altura do
  apoio até o arranque do arco (paredes no fechado, pilares no aberto; 0 é aceito); **f**, a flecha, maior que zero e até a metade
  do vão. O raio e o comprimento do arco aparecem ao lado.
- **Estrutura:** o espaçamento dos pórticos, a distância entre terças, medida **ao longo do arco** a partir do arranque, e, no
  fechado, a distância entre terças de fechamento.
- **Fechado:** a pressão interna (como no galpão) e o coeficiente de atrito Ct.
- **Aberto:** o **caso para baixo** e as abas.
  - **Tab. 25 equivalente** (o padrão): o arco é tratado como uma cobertura de duas águas de mesma flecha. Quase sempre o arco fica
    fora do campo da Tabela 25 (que pede pilares altos), e aí isso é um critério que o responsável técnico justifica.
  - **Coeficientes informados:** você digita um coeficiente para as partes 1 a 3 e outro para as partes 4 a 6 (de 0 a 3,0, pelo
    menos um maior que zero; positivo comprime a cobertura). Diga na justificativa de onde vieram.
  - **Sem caso para baixo**, por decisão do responsável técnico.
  - **Abas:** altura da aba nas bordas ao longo de a e nos oitões; 0 = sem aba.

## O que sai

Escolha o caso de carga no alto do resultado (direção × pressão interna e, no aberto, o caso para baixo). Para cada um:

- o **corte do arco** com as seis partes e as setas de pressão;
- os **panos**: seis por vão com o vento perpendicular ao arco (90° e 270°); com o vento ao longo da geratriz (0° e 180°), as
  quatro faixas da Tabela 16 em cada parte. Pressão em kN/m² (tf/m² entre parênteses), sempre com o **sentido por extenso**;
- os **pórticos por grupo**: em cada barra do arco, a carga normal em kN/m e as componentes horizontal e vertical; no fechado,
  também as colunas;
- as **forças nos nós das terças**, para quem modela o pórtico só com barras.

E para a estrutura inteira: a pressão dinâmica da estrutura e a das telhas lado a lado, a **envoltória** das barras e das
**terças** (maior empurrando e maior puxando), os vãos extremos com a ação local da Tabela 17, as **telhas**, o **atrito** (no
aberto, também por pórtico) e as **abas**.

## Leituras de tabela e aprovação do responsável técnico

Sempre que o cálculo **interpola** uma tabela, lê um valor **entre linhas**, **extrapola** (usa a linha mais próxima porque a
entrada está fora da tabela) ou aplica uma **extensão da norma**, isso aparece no cartão **Leituras de tabela**, com a tabela, a
entrada, as linhas usadas e o resultado. O responsável técnico precisa dar ciência e aprovar.

- Marque **Ciente e aprovo como responsável técnico** e clique em **Aprovar leituras**. O nome e a data ficam gravados.
- Com **extrapolação** ou **extensão** a **justificativa** é obrigatória (pelo menos 20 caracteres). No arco aberto há sempre
  extensão (o próprio método e o caso para baixo), então sempre há justificativa.
- Enquanto não houver aprovação, o resultado mostra a faixa "Resultados preliminares: falta a aprovação do RT para as leituras de
  tabela". Os números continuam na tela, para o RT decidir.
- Mudou algo que muda a lista (a geometria, a condição, o caso para baixo ou um coeficiente informado)? A aprovação perde a
  validade e precisa ser feita de novo.
- Na calculadora, a aprovação fica gravada no cálculo salvo. No estudo, é o último item a confirmar.
- A memória traz a lista, "Ciente e aprovado pelo responsável técnico: nome, em data" e a justificativa.

## Pendências, memória e DXF

- As **pendências** aparecem acima do resultado, com **Ir para o campo**. Enquanto houver alguma, a memória e o DXF não saem. A
  falta da aprovação das leituras é uma delas.
- No estudo, o V0, o S1 de cada direção, as **escolhas** (incluindo a condição e, no aberto, o caso para baixo) e, no fechado, a
  **pressão interna** precisam ser **confirmados**. Mudou um deles depois de confirmar? A confirmação perde a validade.
- **Memória** em PDF, Word ou Excel; no estudo, **Salvar nos arquivos do projeto** grava o PDF no Geral do projeto, categoria
  "Memórias de cálculo".
- **DXF** (só na calculadora, depois de salvar o cálculo): uma camada por caso de carga, com os panos de um vão e o texto do
  coeficiente e da pressão. As paredes e as empenas não vão no DXF: veja a memória.

## Limites conhecidos

- **Só arco circular.** Arco parabólico, ogival ou de outra forma fica fora; a memória avisa.
- Os coeficientes de 6.2.3 são **orientação de projeto**: edificações grandes ou fora da forma simples pedem estudo especial.
- O **campo dos ensaios** da norma é a entre 0,5·b e 3·b. Fora dele, o cálculo sai como extrapolação, com aprovação e
  justificativa.
- Tabelas 18 a 20 (escoamento turbulento), placas acima ou abaixo da cobertura e análise dinâmica não entram.
- No aberto, o vento nos **pilares** de apoio não é calculado.
- Algumas escolhas estão na ficha de validação para o engenheiro aceitar ou corrigir, por exemplo a faixa da ação local da Tabela
  17 (0,1 do vão) e as terças e telhas com o q da classe A.

## Funcionalidades relacionadas

- [Ferramentas de Engenharia](../engenharia/ferramentas.md) · [Vento em galpão](estudo-de-vento-galpao.md) ·
  [Vento em cobertura isolada](estudo-de-vento-cobertura-isolada.md) · [Estudo de vento (edifício)](estudo-de-vento.md)

## FAQ

**Por que o arco aberto sempre pede justificativa?** Porque a norma não tem tabela para arco sem paredes: o cálculo usa uma
extensão da norma, e o caso para baixo é sempre um critério do responsável técnico.

**Por que a terça dá um pouco mais do que no memorial antigo?** Terças e telhas usam a pressão dinâmica da classe A, como pede a
norma para vedação; o memorial antigo usava a da estrutura.

**O cálculo substitui o engenheiro?** Não. A responsabilidade é de quem confirma, aprova e assina.
