---
titulo: Vento em cobertura isolada (NBR 6123:2023)
descricao: Vento numa cobertura isolada de uma ou duas águas (postos, estacionamentos, quadras, passarelas), pelas Tabelas 24 e 25 ou como edificação fechada com cpi de obstrução.
resumo: A calculadora Vento em cobertura isolada e o estudo Vento — cobertura isolada do projeto, a escolha automática do método, os casos de carga, o que sai no resultado, a aprovação das leituras de tabela, a memória e o DXF, e os limites conhecidos.
tags: [estudos, vento, estrutural, nbr 6123, cobertura isolada, pórtico, terça, memória de cálculo, dxf]
palavras-chave: [vento, cobertura isolada, nbr 6123, duas águas, uma água, tabela 24, tabela 25, obstrução, cpi, pórtico, terça, atrito, aba, vedação, telha, posto, estacionamento, quadra, passarela]
sinonimos: [vento em cobertura isolada, cobertura aberta, telheiro, carga de vento na cobertura, vento no posto]
---

# Vento em cobertura isolada (NBR 6123:2023)

## Objetivo

Calcular o vento numa **cobertura isolada** de **uma água** ou **duas águas**, apoiada em pilares, sem paredes: postos,
estacionamentos, quadras, passarelas cobertas. Sai a pressão em cada pano da cobertura, a carga em kN/m nas águas dos pórticos,
as terças, o atrito, as abas e as vedações, prontos para lançar no CYPE 3D como pano ou como carga linear nas barras.

Há dois lugares com o mesmo cálculo:

- a calculadora **Vento em cobertura isolada — NBR 6123:2023**, em [Ferramentas](../engenharia/ferramentas.md), para uma conta
  avulsa;
- o estudo **Vento — cobertura isolada** do projeto, na aba **Estudos**, que usa o local e o terreno do projeto como o
  [Estudo de vento](estudo-de-vento.md) do edifício e o [Vento em galpão](estudo-de-vento-galpao.md).

> **Em validação.** Até o engenheiro assinar a ficha de validação, só quem gere as ferramentas vê a calculadora e este tipo de
> estudo, e a memória sai marcada "não usar em projeto".

## Como acessar

- **Calculadora:** menu **Ferramentas** → assunto **Vento** → **Vento em cobertura isolada**.
- **Estudo:** no projeto, aba **Estudos** → **Novo estudo** → aba **Estrutural** → sob **Vento — NBR 6123:2023**, escolha
  **Cobertura isolada**, dê o nome e clique em **Criar estudo**.
- Editar o estudo é do **responsável de disciplina** do projeto (ou de quem atua em disciplina alheia). Salve com **Salvar** ou
  **Ctrl+S**; se outra pessoa salvou antes, o sistema avisa e não grava por cima.

## O método é escolhido sozinho

A norma (7.2.1) só aceita as **Tabelas 24 e 25** quando a altura livre é grande em relação à largura (h ≥ 0,5·ℓ2) e a inclinação
está no campo da tabela. Quase toda cobertura real é larga e baixa, então quase sempre sai desse campo; nesse caso a norma manda
calcular como **edificação fechada de mesma cobertura**, com pressão interna de obstrução. O cartão **Método**, no alto do
resultado, diz qual valeu e por quê, por exemplo:

```
Método: edificação fechada com cpi de obstrução (7.2.1)
Motivo: h = 7,5 m < 0,5·ℓ2 = 15 m — fora do campo das Tabelas 24 e 25.
```

- **Tabelas 24/25** (dentro do campo e sem obstrução): vento a 90° e 270° com os **carregamentos 1 e 2** da tabela; a 0° e 180° só
  o atrito.
- **Edificação fechada** (em qualquer outro caso): o cálculo do galpão sem as paredes, nas quatro direções, com **cpi +0,8**
  (obstrução na borda de sotavento) e **−0,3** (obstrução na borda de barlavento).
- Só aparece o método que vale: os coeficientes das tabelas não saem quando a cobertura está fora do campo.

## O que informar

- **Vento:** V0, S1 de cada direção (plano, talude, morro, vale ou valor direto), categoria de rugosidade e classe (as duas sem
  padrão, de propósito), grupo do S3 e, se quiser, a redução 0,92·S3 só nas vedações e terças.
- **Geometria:** uma água ou duas águas; **a** (comprimento, ao longo da cumeeira); **b = ℓ2** (largura, com o beiral incluído);
  **h**, a **altura livre** até a aresta mais baixa (o beiral; na uma água, o beiral baixo); a inclinação por θ, i ou c (os três
  ficam ligados); o espaçamento dos pórticos e a distância entre terças, medida ao longo da água.
- **Obstrução (7.2.1):** marque quando pode haver algo sob ou junto à cobertura (caminhões, depósito, fechamento parcial). Marcada,
  o cálculo é sempre como edificação fechada.
- **Abas (7.2.5):** altura da aba nas bordas ao longo de a e ao longo de b; 0 ou em branco = sem aba.

## O que sai

Escolha o caso de carga no alto do resultado. Para cada um:

- **panos** da cobertura com as cotas e a pressão em kN/m² (tf/m² entre parênteses), sempre com o **sentido por extenso**:
  "↓ comprime a cobertura" ou "↑ levanta a cobertura". Na uma água pelas tabelas, a pressão varia de uma borda à outra: a água é
  cortada nas terças, cada faixa com o valor do meio dela, e a tabela traz também os dois valores de borda;
- **pórticos por grupo**, com a carga em kN/m em cada água (na uma água pelas tabelas, carga trapezoidal, com o valor das duas
  pontas).

E para a cobertura inteira: a pressão dinâmica da estrutura e a da vedação lado a lado, a **envoltória** das águas dos pórticos e
das **terças** (maior carga para baixo e maior para cima), o **atrito** (7.2.2, também por pórtico, pela largura de influência:
o pórtico de extremidade leva meio vão), as **abas**, quando houver, e
as **vedações** (±2,0 × q, para a telha e a fixação). A **memória** traz também o corte do pórtico mais carregado e, como edificação fechada, as forças nos nós.

## Leituras de tabela e aprovação do responsável técnico

Como no [Vento em galpão](estudo-de-vento-galpao.md#leituras-de-tabela-e-aprovação-do-responsável-técnico), toda interpolação,
leitura entre linhas, extrapolação ou extensão da norma aparece no cartão **Leituras de tabela** do resultado, e o responsável
técnico precisa dar ciência e aprovar.

- Pelas **Tabelas 24/25** não há leitura: as tabelas são uma fórmula contínua.
- Como **edificação fechada**, aparecem as leituras do galpão nas Tabelas 7 e 8 (a Tabela 6 fica de fora, porque não há
  paredes). Na uma água com inclinação abaixo de 5°, o cálculo pela Tabela 7 é uma **extensão** e pede justificativa.
- Quando a edificação fechada vale só porque a inclinação está fora do campo das Tabelas 24/25 (com a altura dentro dele), isso
  também é uma **extensão** e pede justificativa.
- Marque **Ciente e aprovo como responsável técnico** e clique em **Aprovar leituras**. Com extrapolação ou extensão, a
  **justificativa** é obrigatória (pelo menos 20 caracteres).
- Sem aprovação, o resultado mostra a faixa "Resultados preliminares: falta a aprovação do RT para as leituras de tabela", e a
  memória e o DXF não saem. Mudou algo que muda a lista? A aprovação perde a validade.
- Na calculadora, a aprovação fica gravada no cálculo salvo. No estudo, é o último item a confirmar. A memória traz a lista, o nome
  de quem aprovou, a data e a justificativa.

## Pendências, memória e DXF

- As **pendências** aparecem acima do resultado, com **Ir para o campo**. Enquanto houver alguma, a memória e o DXF não saem. A
  falta da aprovação das leituras é uma delas.
- No estudo, o V0, o S1 de cada direção, as **escolhas** e a **obstrução** precisam ser **confirmados** — a obstrução também
  quando a caixa fica desmarcada, porque ela decide o método. Mudou um deles depois de confirmar? A confirmação perde a validade e
  a memória volta a ficar bloqueada até confirmar de novo.
- **Memória** em PDF, Word ou Excel; no estudo, **Salvar nos arquivos do projeto** grava o PDF no Geral do projeto, categoria
  "Memórias de cálculo".
- **DXF** (só na calculadora, depois de salvar o cálculo; o estudo não exporta DXF nesta fase): uma camada por caso de carga
  (ex.: `CASO_90_C1` pelas tabelas, `CASO_0_CPI-0_3` como edificação fechada). O sentido vai escrito "para baixo" / "para cima".

## Limites conhecidos

- **Colunas** não recebem vento (a cobertura está sobre suportes de dimensões reduzidas, 7.2); **placas** acima ou abaixo da
  cobertura (7.2.3) e **reticulados** expostos (7.2.4) não entram. Os três saem como aviso na memória.
- Como edificação fechada, a cumeeira tem de ficar ao longo da maior dimensão (a ≥ b); se não, é pendência para conferir a
  geometria. Valem também os limites do [Vento em galpão](estudo-de-vento-galpao.md).
- Duas águas muito planas (tgθ abaixo de 0,07, por exemplo 5%) com h alto ficam fora da Tabela 25: o cálculo é como edificação
  fechada, e essa escolha é uma leitura para aprovar com justificativa.
- As abas valem para até 30° com a vertical.
- Algumas escolhas foram feitas **a favor da segurança** e estão na ficha de validação para o engenheiro aceitar ou corrigir:
  o atrito 0,5·q·a·b como impresso na edição de 2023, os dois cpi de obstrução na cobertura inteira, as vedações com o q classe
  A e a leitura da figura da Tabela 24.

## Funcionalidades relacionadas

- [Ferramentas de Engenharia](../engenharia/ferramentas.md) · [Vento em galpão](estudo-de-vento-galpao.md) ·
  [Vento em cobertura em arco](estudo-de-vento-arco.md) · [Estudo de vento (edifício)](estudo-de-vento.md)

## FAQ

**Por que minha cobertura quase nunca sai pelas tabelas?** Porque a norma pede h ≥ 0,5·ℓ2: uma cobertura de 30 m de largura
precisaria de 15 m de altura livre. Fora disso, o cálculo como edificação fechada é o que a própria norma manda.

**Por que a pressão das tabelas diz o sentido em palavras?** Nas Tabelas 24 e 25 o sinal não segue a convenção usual (cpe − cpi).
No SenaHub, positivo comprime a cobertura e negativo levanta, nos dois carregamentos; o texto evita erro de sinal no lançamento.

**O ±2,0 das vedações entra nas terças?** Não. Ele é da telha e da fixação; as terças saem da envoltória dos casos.

**O cálculo substitui o engenheiro?** Não. A responsabilidade é de quem confirma e assina.
