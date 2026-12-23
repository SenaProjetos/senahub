---
titulo: Estudo de vento (NBR 6123:2023)
descricao: Forças do vento por pavimento de um edifício, lidas dos modelos IFC e do terreno do projeto, com os valores prontos para o TQS.
resumo: Os cinco passos do estudo (Local, Modelos, Terreno, Escolhas, Resultado), o que cada confirmação significa, como lançar no TQS, a vista 3D e os limites conhecidos.
tags: [estudos, vento, estrutural, nbr 6123, tqs, ifc, terreno, memória de cálculo]
palavras-chave: [vento, nbr 6123, força do vento, arrasto, ca, s1, s2, s3, v0, isopletas, talude, morro, embasamento, torre, tqs, def cot, cot ini, cortante na base, momento na base, excentricidade, t1]
sinonimos: [carga de vento, ação do vento, cálculo de vento, vento na estrutura, vento no tqs]
---

# Estudo de vento (NBR 6123:2023)

## Objetivo

Calcular as **forças do vento em cada pavimento** de um edifício, nas quatro direções, usando o que o projeto já tem: o
IFC da estrutura, o IFC da arquitetura e o local da obra. O estudo sugere os valores, o engenheiro **confere e
confirma** cada um, e no fim saem a memória de cálculo e o quadro **Lançar no TQS**.

Para uma conta rápida, sem modelo nem projeto, use a calculadora **Vento em edifício (torre)** em
[Ferramentas](../engenharia/ferramentas.md). As duas usam o mesmo cálculo.

> **Em validação.** Até o engenheiro assinar a ficha de validação, só quem gere as ferramentas vê este tipo de estudo, e a
> memória sai marcada "não usar em projeto".

## Como acessar

- No projeto: aba **Estudos** → **Novo estudo** → aba **Estrutural** → **Vento — NBR 6123:2023** → **Edifício (torre)**. Para
  galpão, veja [Vento em galpão](estudo-de-vento-galpao.md); para cobertura isolada, [Vento em cobertura
  isolada](estudo-de-vento-cobertura-isolada.md).
- Editar é do **responsável de disciplina** do projeto (ou de quem atua em disciplina alheia). Quem só enxerga o projeto lê.
- Salve com o botão **Salvar** ou **Ctrl+S**. Se outra pessoa salvou antes, o sistema avisa e não grava por cima.

## Os cinco passos

### 1. Local

1. Marque a obra. Um estudo sem coordenadas já abre com a localização do projeto (Coordenação → Localização), se houver.
   Também dá para digitar a **latitude** e a **longitude**, clicar no **Mapa da obra** ou buscar o endereço: digite o
   endereço ou o CEP e clique em **Buscar** (o campo já vem com o endereço do cadastro do projeto). A busca usa o
   OpenStreetMap e o ponto costuma cair na rua ou no bairro, não no lote: depois de escolher, arraste o prédio no mapa
   para o lugar certo.
2. Confira o **Norte verdadeiro**: o ângulo entre o +Y do modelo e o norte, no sentido horário. Ele diz de que lado do terreno
   vem o vento de cada direção.
3. Confira no **Mapa da obra** (OpenStreetMap, com as isopletas da norma por cima):
   - De longe aparecem as isopletas com o valor de cada curva. Aproxime com a roda do mouse (no ponto do cursor) ou com **+** para ver o lote.
   - De perto, depois de ler os modelos, o prédio aparece em escala real, com as setas das quatro direções de vento.
   - **Arraste o prédio** para ajustar o ponto da obra e **gire pela alça** (o círculo com ↻) para alinhar o prédio ao lote.
     O norte do estudo acompanha. O ajuste fino continua nos campos.
4. Confira a velocidade básica **V0** sugerida no ponto, ajuste se precisar e clique em **Confirmar**.

O estudo nunca altera a localização da Coordenação. Quando o ponto fica a mais de 50 m dela ou o norte difere mais de 1°, um
aviso mostra a diferença, com **Usar a do projeto** para voltar. O mapa só pede as imagens ao OpenStreetMap: a região
aparece, nunca o nome ou outro dado do projeto.

### 2. Modelos

1. Escolha o IFC da **Estrutura** (dá a cota das lajes) e o da **Arquitetura** (dá a fachada e o topo). Só aparecem os
   modelos deste projeto; IFC recebido do cliente não entra.
2. Clique em **Ler os modelos**. Se o arquivo tem mais de um prédio, escolha qual.
3. Confira e confirme os quadros:
   - **Pareamento dos pavimentos:** os pavimentos da estrutura ao lado dos da arquitetura. Diferença de cota até 0,20 m é
     aceita. Sem o IFC da arquitetura o quadro vira **Pavimentos do modelo estrutural** e não tem confirmação: são três
     confirmações em vez de quatro.
   - **Planta, eixos U/V e norte:** o retângulo que envolve o prédio e o **Giro do eixo U**. U é o eixo mais próximo do X do modelo.
   - **Cota do terreno (z = 0):** o nível onde o vento começa a contar.
   - **Faixas (embasamento e torre):** os trechos com largura diferente, como **Embasamento** e **Torre**. Dá para mudar o
     limite, o nome e as larguras, ou pedir de novo a proposta do modelo.

Se o arquivo ganhar uma revisão, o estudo avisa que o modelo mudou. Use **Ler de novo**.

### 3. Terreno

1. **Ler o terreno** traça o perfil de 3 km do lado de onde vem o vento, nas quatro direções.
2. Cada direção traz um fator de relevo **S1** sugerido (plano, talude, morro ou vários degraus). Use a sugestão ou digite o seu.
3. No desenho do perfil, a escala vertical é exagerada para mostrar o relevo, no máximo 10 vezes, e o quanto vem escrito no
   canto. Confira o desnível pelos números do eixo. **Aproximar no prédio** mostra só os 300 m em volta da obra; a sugestão
   continua usando o perfil inteiro.
4. **Confirme cada direção.** Olhe o desenho do perfil antes: é o item que mais depende de julgamento. Ao lado de toda sugestão,
   também da de terreno plano, o estudo lembra que o terreno é lido numa grade de 30 m: talude, corte ou degrau pequeno junto ao
   prédio pode não aparecer. Confira com o levantamento topográfico da obra.

A leitura continua valendo se depois o ponto mudar até 100 m ou o norte até 2° (um ajuste fino no mapa); a tela diz a que
distância ela foi feita. Mais que isso, ou um novo giro dos eixos, pede **Ler o terreno** de novo.

Se a folha do terreno da região não está no servidor, a leitura feita por quem gere as ferramentas já pede a baixa sozinha (com o
servidor completo no ar); os demais veem a frase de que um gestor precisa baixar a folha. Não há botão de pedir. Enquanto isso,
informe o S1 à mão.

### 4. Escolhas

Categoria do terreno, grupo do **S3**, sistema estrutural (para o período T1), turbulência, efeito de vizinhança, **fv** e o
**Ct** do atrito. A **categoria não vem preenchida**, de propósito. Uma confirmação só vale para o quadro inteiro.

### 5. Resultado

- **Pendências:** o que falta, com **Ir para**. Enquanto houver uma, a memória não sai.
- **Lançar no TQS:** os valores na ordem da tela do TQS, com os avisos (classe, S1 e atrito).
- **Coeficiente de arrasto (Ca):** um por faixa e direção, lido no ábaco. Fora do ábaco, informe o **Ca manual** e a justificativa.
- **Verificações:** período T1, altura, atrito e desprendimento de vórtices.
- **Forças por pavimento** em cada direção, com a cortante e o momento na base, o desenho da elevação e a vista **3D**. Quando
  há **atrito** (6.1.5), uma linha embaixo da tabela dá o F' da direção: ele **não** está nas forças da tabela nem na cortante da
  base, e é aplicado à parte.
- **Classe do S2 por faixa:** cada faixa tem a sua classe (NBR 6123, 5.3.2, "parte de edificação"): a maior entre a largura da
  face exposta e a altura da faixa desde o terreno. Um embasamento largo não baixa o vento da torre. No pavimento onde duas faixas
  se encontram vale a menor das duas classes, a de mais vento. A coluna **Classe** da tabela de forças mostra a de cada pavimento.
- **Memória** em PDF, Word ou Excel, ou **Salvar nos arquivos do projeto** (aba Arquivos → Geral → **Memórias de
  cálculo**). Salve o estudo antes: a memória sai do que está gravado.

## O que significa cada confirmação

Confirmar quer dizer "conferi este valor e respondo por ele". Seu nome e a data vão para a memória. Se o valor, ou algo de que ele
depende, mudar depois, a confirmação **cai** e o estudo pede de novo. Voltar ao valor de antes traz a confirmação de volta.

| Item | Você confere | Pede de novo quando muda |
| --- | --- | --- |
| **V0** | a velocidade básica do local | o valor ou a latitude e a longitude |
| **S1** (quatro, um por direção) | o relevo do lado de onde vem o vento | o valor, o perfil, o local, o norte, o giro dos eixos ou a altura do prédio |
| **Pareamento** | se os pavimentos dos dois modelos são os mesmos | qualquer pavimento, cota ou topo, ou o prédio escolhido |
| **Planta e eixos** | o retângulo e o giro | a planta ou o giro |
| **Cota do terreno** | o nível do chão na fachada | o valor ou a geometria do prédio |
| **Faixas** | limites e larguras do embasamento e da torre | as faixas, as larguras lidas, a cota do terreno, o giro ou a geometria |
| **Escolhas** | o quadro do passo 4 | qualquer escolha ou o local; em alguns casos, também a altura |

O **Ca manual** segue a mesma ideia: se o prédio mudar, ele sai da conta e espera **Revi: usar de novo** ou **Descartar**.

## Como lançar no TQS

No TQS, abra os dados do edifício, em **Cargas → Vento**, e copie o quadro **Lançar no TQS**:

1. Lance V0, S1, categoria, classe, S3, fv, a excentricidade em % (7,5, ou 15 com efeito de vizinhança) e a turbulência.
2. Deixe o **Cálculo automático de CA desmarcado**.
3. Preencha a tabela na ordem dos ângulos **90°, 270°, 0° e 180°**:

| Faixa | C.A. | Def Cot | Cot ini |
| --- | --- | --- | --- |
| Embasamento (ou prédio de uma faixa só) | o Ca da faixa | Não | 0 |
| Torre (e qualquer faixa de cima) | o Ca da faixa | Sim | o topo da faixa de baixo, medido do terreno |

- Com o **giro do eixo U em 0°**, **0° é o vento no sentido +X do modelo**, 90° no sentido +Y, 180° no −X e 270° no −Y. No
  estudo, 0° é o +U: se os eixos do prédio estão girados em relação ao X e ao Y, o quadro avisa.
- O TQS recebe **um S1 só**. Quando o S1 muda com a altura ou a direção, o quadro leva o **maior** e avisa. Para usar o S1 de cada
  altura, lance as forças da tabela por pavimento.
- O TQS recebe também **uma classe só**. Quando ela muda com a faixa (embasamento e torre) ou com a direção (prédio largo num
  sentido e estreito no outro), o quadro leva a **menor**, a de mais vento, e avisa a classe de cada faixa e direção. Onde a
  classe é maior, o TQS dá forças um pouco maiores que a tabela; para a classe de cada faixa, lance as forças da tabela por pavimento.
- O **atrito** (6.1.5), quando há, não entra no quadro: o aviso traz cada F' (faixa, direção e cota), para lançar à parte.

## A vista 3D

No resultado, a aba **3D** mostra o modelo transparente com uma caixa por faixa, uma seta de força por laje, os eixos U e V e o norte.
Troque a direção do vento para ver as setas virarem, olhe o prédio de lado e baixe a imagem. Serve para conferir se o vento sopra do lado certo.

O modelo aparece quando o IFC já foi convertido e você tem acesso à Coordenação. Sem isso, ficam só as caixas e as setas.

## Limites conhecidos

- **Vale até T1 = 1 s e 80 m de altura.** Acima disso, a memória é bloqueada e o edifício pede análise dinâmica.
- **O S1 é uma primeira aproximação.** O terreno tem um ponto a cada 30 m: talude pequeno, muro e corte do lote não aparecem. Mar ou
  trecho sem dado conta como nível 0, com aviso.
- **Encosta curta:** se aparecer o aviso de encosta curta, confira θ e a distância no levantamento topográfico. O S1 pode sair cerca de 0,19
  abaixo do correto. No caso de um terraço estreito (30 a 45 m) com um degrau curto junto ao prédio, o degrau pode ficar fora da conta: até
  0,59 abaixo, no nível do chão.
- **Planta não retangular:** o cálculo usa o retângulo que envolve o prédio e avisa. Muro, poste ou elemento solto longe do prédio aumenta a
  largura lida; corrija nas faixas.
- **Embasamento baixo e largo** costuma ficar fora do ábaco do Ca (altura menor que metade da largura). Aí o Ca é manual.
- **Origens diferentes:** o estudo compara só as **cotas** dos dois modelos. Se estão deslocados em planta, com as mesmas cotas, ele não percebe,
  e a vista 3D abre a arquitetura deslocada. Quando percebe origens diferentes, o topo do prédio vem só da estrutura.
- **Lajes a até 0,05 m uma da outra** viram um pavimento, com os nomes juntos.
- **Alguns IFC não abrem** no leitor. Exporte o arquivo de novo ou use a calculadora avulsa.
- **Vórtices:** em torre esbelta o estudo só avisa; a verificação é feita fora dele.

## Funcionalidades relacionadas

- [Ferramentas de Engenharia](../engenharia/ferramentas.md) · [Compatibilização](compatibilizacao.md) ·
  [Estudo de cargas e demanda](estudo-cargas-e-demanda.md)

## FAQ

**Confirmei tudo e apareceu pendência de novo. Por quê?** Algo de que a confirmação depende mudou: um modelo relido, a cota do terreno, o local.
Clique em **Ir para** e confira de novo.

**O botão da memória está desabilitado.** Há pendência ou o estudo não foi salvo. O motivo aparece abaixo dos botões.

**O cálculo substitui o engenheiro?** Não. As sugestões vêm do mapa, do terreno e dos modelos; a responsabilidade é de quem confirma.
