---
titulo: Vento em galpão (NBR 6123:2023)
descricao: Pressões do vento por zona, cargas nos pórticos, terças, ações locais e atrito de um galpão de duas águas, uma água ou calha central.
resumo: A calculadora Vento em galpão e o estudo Vento — galpão do projeto, os casos de carga (direção × cpi), o que sai no resultado, a aprovação das leituras de tabela pelo responsável técnico, a memória e o DXF, e os limites conhecidos.
tags: [estudos, vento, estrutural, nbr 6123, galpão, pórtico, terça, memória de cálculo, dxf]
palavras-chave: [vento, galpão, nbr 6123, duas águas, uma água, calha central, cpe, cpi, pressão interna, pórtico, terça, ação local, oitão, cumeeira, atrito, platibanda]
sinonimos: [vento em galpão, carga de vento no galpão, vento no pórtico, galpão metálico]
---

# Vento em galpão (NBR 6123:2023)

## Objetivo

Calcular o vento num **galpão de planta retangular** com cobertura de **duas águas**, **uma água** ou **calha central**: as
pressões em cada zona das paredes e da cobertura, a carga em kN/m em cada barra dos pórticos, as forças nos nós, as terças, as
ações locais e o atrito. Cada **caso de carga** é uma direção do vento (0°, 90°, 180° e 270°) com uma hipótese de pressão
interna (cpi); a envoltória sai só nos esforços dos pórticos e das terças.

Há dois lugares com o mesmo cálculo:

- a calculadora **Vento em galpão — NBR 6123:2023**, em [Ferramentas](../engenharia/ferramentas.md), para uma conta avulsa;
- o estudo **Vento — galpão** do projeto, na aba **Estudos**, que usa o local e o terreno do projeto como o
  [Estudo de vento](estudo-de-vento.md) do edifício.

> **Em validação.** Até o engenheiro assinar a ficha de validação, só quem gere as ferramentas vê a calculadora e este tipo de
> estudo, e a memória sai marcada "não usar em projeto".

## Como acessar

- **Calculadora:** menu **Ferramentas** → assunto **Vento** → **Vento em galpão**.
- **Estudo:** no projeto, aba **Estudos** → **Novo estudo**. O diálogo separa os tipos em abas por disciplina (**Elétrica**,
  **Estrutural**) e abre na aba da disciplina de que você é responsável. Na aba **Estrutural**, sob **Vento — NBR 6123:2023**,
  escolha **Galpão** (ou **Edifício (torre)** para o estudo por pavimento), dê o nome e clique em **Criar estudo**.
- Editar o estudo é do **responsável de disciplina** do projeto (ou de quem atua em disciplina alheia). Salve com **Salvar** ou
  **Ctrl+S**; se outra pessoa salvou antes, o sistema avisa e não grava por cima.

## O que informar

- **Vento:** V0, S1 de cada direção (plano, talude, morro, vale ou valor direto), categoria de rugosidade e classe (as duas sem
  padrão, de propósito), grupo do S3 e, se quiser, a redução 0,92·S3 só nas vedações.
- **Geometria:** cobertura; **a** (comprimento, ao longo da cumeeira, a ≥ b) e **b** (largura); **h**, o pé-direito no beiral
  (na uma água, no beiral baixo; na calha central, o topo das paredes, com a calha abaixo dele); **h'p**, a platibanda acima do
  beiral, só na calha central; a inclinação por θ em graus, i em % ou a altura c (os três ficam ligados); o espaçamento dos
  pórticos e das terças de cobertura e de fechamento.
- **q das paredes:** no topo (uma faixa só) ou por faixas de altura, com as alturas de corte.
- **Ct** do atrito e a opção de **alta turbulência** (6.1.3), só quando a condição da norma vale.
- **Pressão interna (6.3.2):** duas faces opostas permeáveis (um caso por direção: +0,2 ou −0,3), quatro faces permeáveis (−0,3
  e 0), estanque (−0,2 e 0), abertura dominante a barlavento (pela proporção das áreas) ou **cpi informado**, com justificativa.

## O que sai

Escolha o caso de carga no alto do resultado. Para cada um:

- **planta** das paredes e da cobertura com as zonas e as cotas das faixas;
- **tabela por zona:** q, Ce, cpi e a pressão em kN/m² (tf/m² entre parênteses); positivo empurra a superfície, negativo é sucção;
- **ações locais** (faixas de oitão, canto, beiral, cumeeira, cpe médio das paredes), com o q da vedação;
- **pórticos por grupo:** pórticos com a mesma carga saem juntos, com a carga em kN/m em cada coluna e água.

E para o galpão inteiro: a pressão dinâmica da estrutura e a da vedação lado a lado, a **envoltória** das barras dos pórticos, as
**terças** de cobertura e de fechamento (maior pressão e maior sucção) e o **atrito**, quando a norma o exige. A **memória** traz
também o corte do pórtico mais carregado e as forças nos nós de cada grupo.

Na **uma água**, as direções de ±45° da Tabela 8 saem só como Ce, numa tabela à parte (na tela e na memória), com um aviso: não
são casos de carga, e as envoltórias dizem "(0°/90°/180°/270°)" no título. Confira à parte a sucção a 45° nos pórticos e terças.

## Leituras de tabela e aprovação do responsável técnico

Sempre que o cálculo **interpola** uma tabela (por exemplo, o Ce com a inclinação entre duas linhas da Tabela 7), lê um valor
**entre linhas**, **extrapola** (usa a linha mais próxima porque a entrada está fora da tabela) ou aplica uma **extensão da
norma**, isso aparece no cartão **Leituras de tabela** do resultado: a tabela, a entrada, as linhas usadas e o valor lido. O
responsável técnico precisa dar ciência e aprovar.

- Marque **Ciente e aprovo como responsável técnico** e clique em **Aprovar leituras**. O nome e a data ficam gravados.
- Com **extrapolação** ou **extensão** a **justificativa** é obrigatória (pelo menos 20 caracteres). Só com interpolação e
  leitura entre linhas, ela é opcional.
- Enquanto não houver aprovação, o resultado mostra a faixa "Resultados preliminares: falta a aprovação do RT para as leituras de
  tabela", e a memória e o DXF não saem. Os números continuam na tela.
- Mudou algo que muda a lista (a geometria, a inclinação, a pressão interna)? A aprovação perde a validade e precisa ser feita de
  novo.
- Na calculadora, a aprovação fica gravada no cálculo salvo. No estudo, é o último item a confirmar. Estudos antigos pedem a
  aprovação na próxima vez que forem abertos; memórias já salvas ficam como estão.
- A memória traz a lista das leituras, "Ciente e aprovado pelo responsável técnico: nome, em data" e a justificativa.
- Os números do galpão não mudaram: só passaram a ser mostrados e aprovados.

## Pendências, memória e DXF

- As **pendências** aparecem acima do resultado, com **Ir para o campo**. Enquanto houver alguma, a memória e o DXF não saem. A
  falta da aprovação das leituras é uma delas.
- Fora do campo de uma tabela da norma (h/b, θ ou a/b sem valor) é pendência. Alguns casos saem pela linha mais próxima ou por
  uma extensão da norma e viram leitura para aprovar com justificativa, por exemplo: a/b acima de 4 nas paredes (usa a linha 2 a
  4), uma água com θ abaixo de 5° (calculada pela Tabela 7), calha central com h/b perto de 0,5 e as ações locais da calha com a/b
  entre 1 e 2 (usa a figura de a/b = 2). A lista completa sai no cartão **Leituras de tabela**.
- No estudo, o V0, o S1 de cada direção, as **escolhas** e a **pressão interna** precisam ser **confirmados**. Mudou um deles
  depois de confirmar? A confirmação perde a validade e a memória volta a ficar bloqueada até confirmar de novo.
- **Memória** em PDF, Word ou Excel; no estudo, **Salvar nos arquivos do projeto** grava o PDF no Geral do projeto, categoria
  "Memórias de cálculo".
- **DXF** (só na calculadora, depois de salvar o cálculo; o estudo não exporta DXF nesta fase): um arquivo com uma camada por caso de carga (ex.: `CASO_0_CPI-0_3`) e as
  plantas empilhadas.

## Limites conhecidos

- **Planta retangular** com a ≥ b. Se digitar a largura maior que o comprimento, a pendência pede para trocar os valores.
- **Platibanda** da calha central: entra na leitura da Tabela 9, mas não é calculada como elemento (aviso para calculá-la à parte,
  7.1).
- **Calha central:** a Tabela 9 vale para h/b = 0,5; até 0,05 de diferença o cálculo usa a tabela de 0,5, como extrapolação. A
  memória e o DXF só saem depois que o responsável técnico aprovar essa leitura, com justificativa. Além de 0,05 é pendência.
- Algumas escolhas foram feitas **a favor da segurança** e estão na ficha de validação para o engenheiro aceitar ou corrigir:
  ações locais da calha nas duas pontas, terça com a pior faixa local que ela atravessa, faixa de cumeeira na uma água com θ < 5°.

## Funcionalidades relacionadas

- [Ferramentas de Engenharia](../engenharia/ferramentas.md) · [Estudo de vento (edifício)](estudo-de-vento.md) ·
  [Vento em cobertura isolada](estudo-de-vento-cobertura-isolada.md) · [Vento em cobertura em arco](estudo-de-vento-arco.md)

## FAQ

**Por que oito casos de carga?** Quatro direções vezes duas hipóteses de cpi (por exemplo, −0,3 e 0 com quatro faces
permeáveis). Cada hipótese é um caso: nunca se mistura cpi entre zonas.

**O pórtico da empena recebe a pressão da empena?** Não. Os pórticos recebem só as paredes longas e a cobertura; a empena vai para o
contraventamento do oitão, e as ações locais são da vedação, das terças e das fixações.

**O cálculo substitui o engenheiro?** Não. A responsabilidade é de quem confirma e assina.
