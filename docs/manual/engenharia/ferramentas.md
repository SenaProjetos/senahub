---
titulo: Ferramentas de Engenharia
descricao: Galeria de calculadoras de engenharia (normas NBR) com geração de memória de cálculo, desenho e exportação.
resumo: 16 ferramentas por disciplina (Universal, Estrutural, Fundações) para dimensionar e verificar elementos conforme NBR, com exportação em PDF/DOCX/XLSX/DXF.
tags: [ferramentas, engenharia, cálculo, nbr, viga, pilar, laje, sapata, estaca, dxf, memória de cálculo]
palavras-chave: [ferramenta, cálculo, dimensionamento, nbr 6118, viga, pilar, laje, punção, escada, ancoragem, sapata, estaca spt, conversor, exportar]
sinonimos: [calculadoras, dimensionamento estrutural, ferramentas técnicas]
---

# Ferramentas de Engenharia

## Objetivo

Oferecer calculadoras técnicas que **dimensionam e verificam** elementos de engenharia
seguindo as normas **NBR**, gerando **memória de cálculo**, **desenho** e arquivos para
exportação.

## Quando utilizar

- Para dimensionar/verificar elementos (vigas, pilares, lajes, fundações etc.) e gerar a
  memória de cálculo.

## Como acessar

- Menu → **Ferramentas** (`/ferramentas`). Exige a permissão **`ferramentas:usar`**.
- Disponível a todos os perfis internos (admin, supervisor, administrativo, clt,
  estagiário, projetista_pj, freelancer).

## Como usar

1. Na **galeria**, escolha a ferramenta (organizada por disciplina).
2. Preencha os **dados de entrada**.
3. Veja o **resultado** e a **memória de cálculo**.
4. **Exporte** nos formatos disponíveis para aquela ferramenta (PDF, DOCX, XLSX e/ou
   DXF de desenho).

> Os resultados podem ser salvos como "snapshots" (registro do cálculo), inclusive
> vinculados a um projeto.

## Catálogo de ferramentas

### Universal
| Ferramenta | O que faz | Exporta |
| --- | --- | --- |
| **Conversor de Unidades** | Converte comprimento, área, volume, massa, força, tensão, momento, vazão e ângulo | PDF |
| **Propriedades de Seção** | Área, centroide, inércia, módulos resistentes e raios de giração (retangular, circular, T, poligonal) | PDF, DOCX, XLSX, DXF |

### Estrutural (NBR 6118 e correlatas)
| Ferramenta | Norma | Exporta |
| --- | --- | --- |
| **Viga de Concreto à Flexão** | NBR 6118:2023 | PDF, DOCX, XLSX, DXF |
| **Pilar de Concreto** (flexo-compressão oblíqua) | NBR 6118:2023 | PDF, DOCX, XLSX, DXF |
| **Laje Maciça** (armada em cruz, Bares) | NBR 6118:2023 | PDF, DOCX, XLSX, DXF |
| **Punção em Laje Lisa** | NBR 6118:2023 | PDF, XLSX |
| **Escada (lance reto)** | NBR 6118:2023 | PDF, DOCX, XLSX, DXF |
| **Ancoragem e Traspasse** | NBR 6118:2023 | PDF |
| **Resumo de Aço** (corte e dobra) | NBR 7480 | XLSX, PDF |
| **Descida de Cargas** | NBR 6120:2019 | PDF, XLSX |
| **Combinações de Ações** | NBR 8681:2003 | PDF, XLSX |
| **Vento em edifício (torre)** (pressão numa altura ou forças por pavimento) | NBR 6123:2023 | PDF, DOCX, XLSX |
| **Vento em galpão** (duas águas, uma água ou calha central) | NBR 6123:2023 | PDF, DOCX, XLSX, DXF |
| **Vento em cobertura isolada** (uma ou duas águas, sem paredes) | NBR 6123:2023 | PDF, DOCX, XLSX, DXF |
| **Vento em cobertura em arco** (arco circular, fechado ou aberto) | NBR 6123:2023 | PDF, DOCX, XLSX, DXF |

### Fundações
| Ferramenta | Norma | Exporta |
| --- | --- | --- |
| **Sapata Isolada** | NBR 6118/6122 | PDF, DOCX, XLSX, DXF |
| **Sapatas Excêntricas** (e de divisa) | NBR 6118/6122 | PDF, DOCX, XLSX, DXF |
| **Estaca por SPT** (Aoki-Velloso, Décourt-Quaresma) | NBR 6122 | PDF, XLSX |

### Vento em edifício (torre) (NBR 6123:2023)

Dois modos, escolhidos no alto da tela:

- **Pressão numa altura:** V0, S1, S3, categoria, classe e a altura z dão S2, Vk e q. A categoria e a classe
  **não vêm preenchidas**, de propósito: até escolher, ficam como pendência. Marque
  "Calcular a força numa face" para ter também a força numa face de largura ℓ1 e altura h.
- **Edifício por pavimento:** informe os pavimentos (digitados um a um ou gerados por "n pavimentos ×
  pé-direito"), a categoria (sem padrão, como no estudo), a cota do terreno e a do topo, as faixas (torre, embasamento) com a largura em X e em Y, e o
  S1 de cada direção (plano, talude, morro, vale ou valor direto). A tela mostra o Ca de cada faixa pelo
  ábaco, as forças por pavimento nas quatro direções (0° = vento no sentido +X do modelo, como no TQS),
  a elevação com uma seta por pavimento e o quadro **Lançar no TQS**, com o botão **Copiar valores**.

Quando o ábaco não cobre uma faixa, informe o **Ca manual** com a justificativa (ela sai na memória). As
**pendências** aparecem acima do resultado, com "Ir para o campo"; enquanto houver alguma, a memória não
exporta. Para exportar, salve o cálculo e use **Exportar memória** (PDF, Word ou Excel; o Excel traz também
as abas de forças e do TQS). A calculadora está **em validação**: só quem gere as ferramentas a vê, e a
memória sai marcada "não usar em projeto". O período fundamental T1 precisa ficar até 1 s e a altura até
80 m; acima disso a conta estática não vale.

Para calcular um prédio **do projeto**, com as cotas e as larguras lidas dos IFC e o S1 lido do terreno, use o
[Estudo de vento](../projetos/estudo-de-vento.md), na aba **Estudos**. Ele explica também o lançamento no TQS e os
**limites conhecidos**, que valem para os dois.

### Vento em galpão (NBR 6123:2023)

Galpão de planta retangular com cobertura de **duas águas**, **uma água** ou **calha central**. Informe o vento (V0, S1 por
direção, categoria e classe, que não vêm preenchidas, e o S3), a geometria (a, b, h, a inclinação por θ, i ou c, a platibanda
na calha), o espaçamento dos pórticos e das terças e a pressão interna. O resultado sai por **caso de carga** (direção × cpi):
planta das zonas, pressões por zona, ações locais e as cargas nos pórticos por grupo, mais a envoltória das barras, as terças e o
atrito. Exporta a memória (PDF, Word, Excel) e o **DXF**, com uma camada por caso. Também está **em validação**. O mesmo cálculo
existe como estudo do projeto: veja [Vento em galpão](../projetos/estudo-de-vento-galpao.md).

### Vento em cobertura isolada (NBR 6123:2023)

Cobertura isolada de **uma água** ou **duas águas**, sobre pilares e sem paredes (postos, estacionamentos, quadras, passarelas).
Informe o vento (como no galpão), a geometria (a, b, a altura livre h até o beiral, a inclinação por θ, i ou c), o espaçamento
dos pórticos e das terças, a altura das abas e se pode haver **obstrução** sob a cobertura. O **método** é escolhido sozinho e sai
escrito com o motivo: pelas Tabelas 24 e 25 quando a cobertura é alta e estreita (h ≥ 0,5·ℓ2) e sem obstrução, ou como edificação
fechada com cpi de obstrução (+0,8 e −0,3) nos outros casos, que são quase todos. Saem os panos com o sentido por extenso, as
cargas nos pórticos por grupo, as terças, o atrito, as abas e as vedações; exporta a memória e o **DXF**. Também está **em
validação**. O mesmo cálculo existe como estudo do projeto: veja
[Vento em cobertura isolada](../projetos/estudo-de-vento-cobertura-isolada.md).

### Vento em cobertura em arco (NBR 6123:2023)

Cobertura em **arco circular**, **fechada** (galpão em arco, com paredes) ou **aberta** (sobre pilares, como cobertura de quadra).
Informe o vento (como no galpão), a geometria (a ao longo da geratriz, o vão b, a altura h até o arranque e a flecha f), o
espaçamento dos pórticos e das terças (medido ao longo do arco) e, no fechado, a pressão interna; no aberto, o caso para baixo e
as abas. Saem a pressão nas seis partes do arco pelas Tabelas 15 a 17, os panos, a carga em cada barra do pórtico com as
componentes horizontal e vertical, as forças nos nós das terças, as terças, as telhas e o atrito; exporta a memória e o **DXF**.
O arco aberto é uma extensão da norma (a edificação fechada de mesma cobertura, com cpi +0,8 e −0,3). Também está **em
validação**. O mesmo cálculo existe como estudo do projeto: veja
[Vento em cobertura em arco](../projetos/estudo-de-vento-arco.md).

### Leituras de tabela (vento)

Nas três calculadoras de vento de galpão, cobertura isolada e arco, toda interpolação, leitura entre linhas, extrapolação ou
extensão da norma aparece no cartão **Leituras de tabela** do resultado. O responsável técnico marca **Ciente e aprovo como
responsável técnico** e clica em **Aprovar leituras**; com extrapolação ou extensão, a justificativa é obrigatória. Sem a
aprovação, a memória e o DXF não saem. Veja os detalhes em
[Vento em galpão](../projetos/estudo-de-vento-galpao.md#leituras-de-tabela-e-aprovação-do-responsável-técnico).

## Tipos de ferramenta

- **Rápida:** cálculo direto e objetivo.
- **Completa:** dimensionamento detalhado com memória e, em geral, desenho (DXF).

## Limitações e boas práticas

- As ferramentas **auxiliam** o projeto; a **responsabilidade técnica** é do profissional.
  Revise as premissas e os resultados.
- Confira sempre a **norma** e a versão indicadas na ferramenta.

## Funcionalidades relacionadas

- [Projetos](../projetos/projetos.md) (vincular cálculos ao projeto) · [Estúdio de Documentos](../financeiro/estudio-documentos.md)

## FAQ

**Posso exportar o desenho?** As ferramentas "completas" exportam **DXF** (abre em
CAD), além de PDF/DOCX/XLSX.

**O cálculo substitui o projeto?** Não — é uma ferramenta de apoio; a decisão e a
responsabilidade são do engenheiro.
