# Mapa do OpenStreetMap na etapa Local do estudo de vento

Data: 2026-12-21 · Estado: proposta para aprovação do dono

## Intenção

No estudo de vento (NBR 6123:2023, aba Estudos do projeto), a etapa **Local** define três números:

- latitude e longitude da obra, que dão o V0 pela isopleta;
- o norte verdadeiro do estudo (`doc.local.norteGraus`).

O norte decide de onde vem cada uma das quatro direções de vento em relação ao prédio. Hoje ele vem do projeto
arquitetônico (seta de norte) ou da localização da Coordenação. O arquitetônico muitas vezes chega incompleto ou sem
norte confiável.

O dono quer ver a obra **sobre o mapa real** (ruas e lote do OpenStreetMap), com as isopletas por cima e o contorno do
prédio lido do IFC em escala real. Assim o projetista:

- marca o ponto da obra;
- vê o V0 da isopleta na hora;
- confere a orientação do lote em relação ao norte, olhando as ruas;
- ajusta o norte do estudo girando o contorno até ele bater com o lote.

Tudo isso sem depender do arquitetônico.

## Metas

1. Um mapa maior na etapa Local, com os ladrilhos do OpenStreetMap, arrastar, aproximar e afastar.
2. As isopletas da Figura 1 da norma desenhadas sobre o mapa, com o valor de cada curva legível de longe.
3. Clique marca a obra: latitude e longitude são preenchidas e o V0 sugerido é recalculado, como hoje.
4. O contorno do pavimento que define os eixos (`contornoDosEixos(doc)`) é desenhado no ponto da obra, em escala real
   (metros do modelo para metros no chão), girado pelo norte do estudo.
5. Arrastar o contorno move o ponto da obra. Girar o contorno por uma alça muda `doc.local.norteGraus`.
6. As setas das quatro direções de vento (0/90/180/270, as mesmas de `azimuteDaDirecao`) saem do prédio, para
   conferir de onde vem cada vento em relação às ruas.
7. Os campos de latitude, longitude e norte continuam na tela, editáveis, e acompanham o mapa nos dois sentidos.
8. Um estudo sem coordenadas abre com a localização da Coordenação, quando o projeto já tem uma.

## Fora do escopo (não metas)

- **Busca por endereço** (geocodificação). Ela manda o endereço digitado para um serviço de fora. Pode entrar depois,
  numa entrega própria.
- **Gravar na localização da Coordenação.** O estudo nunca escreve em `LocalizacaoCoordenacao` (decisão do dono,
  2026-12-21).
- **Inclinação do terreno.** O S1 já vem dos rasters ANADEM na etapa Terreno; nada muda lá.
- **Memória de cálculo.** A memória continua com a figura da norma (`svgMapa`) e a planta (`svgPlanta`). O mapa do
  OpenStreetMap não entra no PDF/DOCX: os ladrilhos não ficam guardados, e a figura da norma é a referência.
- Imagem de satélite. Só os ladrilhos padrão do OpenStreetMap.

## O que seria um fracasso (anti-metas)

- Um norte ajustado no mapa que discorda do usado no cálculo. A tela, as setas, a etapa Terreno e a memória leem
  **o mesmo** `doc.local.norteGraus`. Não pode existir um segundo número.
- Contorno desenhado na escala errada ou espelhado, o que levaria o projetista a girar para o lado errado.
- Mandar ao OpenStreetMap qualquer dado do projeto além da região dos ladrilhos.
- Uma biblioteca de mapas nova (Leaflet, MapLibre) só para isto.
- A tela da Coordenação mudar de comportamento.

## Restrições

- Ladrilhos de `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, com a atribuição "© OpenStreetMap" visível, uso leve
  e interativo, como já faz `MapaLocalizacao` da Coordenação (política de uso dos ladrilhos). Nenhuma requisição ao
  OpenStreetMap fora dos ladrilhos.
- Sem dependência nova. Projeção Web Mercator pelas funções que já existem em `modules/coordenacao/viewer/sol.ts`
  (`ladrilhoDe`, `latLonDoLadrilho`, `LADO_LADRILHO`).
- As contas (projeção do contorno, giro, ângulo da alça, desenho das isopletas em Mercator) são **puras e testadas**,
  num módulo sem React, como o resto de `ferramentas/memoria/diagramas` e `estudos/vento`.
- Só quem pode editar o estudo (`podeEditar`) arrasta, gira ou marca. Quem só lê vê o mapa e pode navegar.
- Teclado: o mapa navega pelo teclado como o da Coordenação (setas movem, + e − aproximam, Enter marca o centro). O
  giro pelo teclado é o campo de norte, que continua na tela.
- Tela: cumpre a regra de layout do CLAUDE.md (390×844 sem rolagem horizontal; 1366×768 com menu aberto).

## Abordagens consideradas

**A. Ampliar o mapa de ladrilhos feito à mão da Coordenação (escolhida pelo dono).**
Extrair de `MapaLocalizacao` a parte genérica (ladrilhos, arrastar, zoom, teclado, atribuição) num componente que
aceita camadas por cima. A Coordenação continua usando o mesmo componente, do mesmo tamanho. O estudo de vento usa a
versão maior, com uma camada SVG (isopletas, contorno, alça, setas) em coordenadas de tela calculadas pela projeção.
Prós: sem dependência, mesma política de ladrilhos, código já em produção. Contras: giro e arraste do contorno são
feitos à mão.

**B. Biblioteca de mapas (Leaflet ou MapLibre).**
Daria pan, zoom com inércia e camadas vetoriais prontas. Descartada: dependência nova e pesada para uma tela, e o giro
do contorno teria de ser feito à mão do mesmo jeito.

**C. Só a figura da norma maior, com o contorno numa planta à parte.**
Barato, mas não mostra ruas nem lote, que é o motivo do pedido.

## Como funciona (decidido)

### Tela

```
┌─────────────────────────────────────────────┐
│                                     [+] [−] │
│      ruas do OpenStreetMap                  │
│        ╲ 30 ╲  (isopleta, de longe)         │
│           ┌──────┐ ↻ alça de giro           │
│     ──→   │prédio│  ←── setas 0/90/180/270  │
│           └──────┘                          │
│  N↑ (norte do mapa)          © OpenStreetMap│
└─────────────────────────────────────────────┘
 Latitude · Longitude · Norte verdadeiro (campos, como hoje)
 V0 da isopleta no ponto: 30 m/s
```

- O mapa **substitui** a figura das isopletas na tela da etapa Local. A memória fica como está.
- Abertura: com ponto marcado, perto da obra (zoom que mostra o lote inteiro com folga); sem ponto, o Brasil inteiro,
  como a Coordenação.
- **De longe** (zoom baixo): isopletas com o valor de cada curva. O contorno é pequeno demais para ver, então só o
  marcador da obra aparece.
- **De perto** (zoom do lote): o contorno em escala real, a alça de giro e as setas. As isopletas continuam por cima,
  sem atrapalhar (traço fino).
- O norte do mapa é sempre para cima (o mapa nunca gira). Quem gira é o contorno.

### Ponto da obra e contorno

- O **ponto da obra** é o centro do contorno (média dos vértices ou centroide da área, à escolha do construtor). Para
  o V0 e para o S1 a diferença de metros entre um canto e o centro não pesa.
- Clique fora do contorno marca a obra ali. Arrastar o contorno move a obra. Os dois gravam latitude e longitude com
  `deOndeVeio: "digitado"`, como o clique de hoje.
- Desenho: cada vértice `[x, y]` do modelo (metros) vira um deslocamento leste/norte a partir do ponto da obra,
  girando o vetor do modelo pelo norte do estudo. Convenção já em uso: `norteGraus` = ângulo do +Y do modelo até o
  norte verdadeiro, horário (`calc/vento/direcoes.ts`). Então o vetor do modelo gira `−norteGraus` para cair no
  referencial do mapa (+Y do modelo aparece a `−norteGraus` do norte do mapa). O deslocamento em metros vira pixels pela
  escala do Mercator na latitude da obra.
- **Alça de giro:** um ponto fora do contorno. Arrastá-la gira o contorno em torno do centro. O novo `norteGraus` é o
  ângulo do arraste, gravado com `deOndeVeio: "digitado"`. Precisão do campo de norte (até 2 casas); o arraste pode
  arredondar a 0,5° e o ajuste fino é no campo.
- Sem IFC lido (`contornoDosEixos(doc)` vazio): só o marcador da obra e uma seta indicando o +Y do modelo girado pelo
  norte, com o aviso "Leia os modelos para ver o prédio no mapa". Sem contorno não há alça: o norte só muda pelo campo.

### Setas das direções

As quatro setas (0/90/180/270) saem do prédio no azimute `azimuteDaDirecao(d, doc.eixos.anguloGraus, norteGraus)`,
mesmas cores e rótulos da planta (`PALETA_VENTO`), e indicam de onde o vento vem. Giram junto com o contorno.

### Localização da Coordenação (decisão do dono, 2026-12-21)

- **Importar:** um estudo **sem coordenadas** (latitude e longitude nulas) abre com a localização da Coordenação,
  quando o projeto tem uma, com `deOndeVeio: "projeto"`. Isso vale para estudo novo e para estudo antigo que nunca
  recebeu coordenadas. Conta como alteração não salva (o botão Salvar fica ativo), para a mudança chegar ao banco no
  primeiro salvamento.
- **O norte digitado não é sobrescrito** (decisão do construtor do documento): latitude e longitude vêm da Coordenação
  quando estão nulas; o norte só vem junto se o do estudo ainda é 0 (o padrão). Um norte já digitado, por exemplo da
  seta do arquitetônico, fica, e o aviso de diferença mostra a divergência.
- **Só para quem edita:** quem só lê vê o estudo como está gravado (sem importação e sem "alterações não salvas").
- **Nunca gravar:** ajustar ponto ou norte no estudo nunca escreve na Coordenação.
- **Avisar a diferença:** quando o estudo diverge da Coordenação, a tela mostra o aviso que já existe
  (`diferenteDoProjeto` em `etapa-local.tsx`) e o botão "Usar a do projeto". Hoje o aviso só aparece com
  `deOndeVeio === "projeto"`; passa a aparecer **sempre que o projeto tem localização e o estudo difere dela**,
  inclusive depois de o projetista arrastar ou girar (`deOndeVeio: "digitado"`). O texto diz o que difere (ponto,
  norte ou os dois).

- **Referência do ponto (decisão do dono, 2026-12-21):** o ponto da Coordenação é tratado como o **centro do
  prédio**, igual ao ponto clicado no estudo. O projetista confere no mapa e faz o ajuste fino quando precisar.
- **Tolerância do aviso** (proposta aceita): o aviso de diferença só aparece quando o ponto do estudo se afasta mais
  de **50 m** do da Coordenação ou o norte difere mais de **1°**. Ajuste fino no lote não gera aviso.

### Efeitos em outras etapas

**Tolerância na leitura do terreno (decisão do dono, 2026-12-21).** Hoje `perfisValidos` compara `terreno.lidoPara`
com `lugarDaLeitura(doc)` por igualdade exata, e qualquer mudança apaga os perfis do ANADEM. Com arrastar e girar no
mapa, isso aconteceria a cada ajuste. Passa a valer:

- ponto a até **100 m** (distância no chão) do ponto da leitura e norte a até **2°** do norte da leitura: os perfis
  continuam valendo;
- acima disso, ou com mudança no giro dos eixos U/V (`anguloEixoUGraus`, que segue exato): a leitura sai, como hoje.

Os perfis cobrem quilômetros numa grade de 30 m; um deslocamento dessa ordem não muda a sugestão do S1. A regra é pura
(em `entrada-do-estudo.ts`), testada nos limites, e é a mesma para a tela, a sugestão e a memória. Quando a leitura
mantida veio de um ponto ou norte diferentes dos atuais, a memória e a tela do Terreno citam o ponto e o norte em que o
terreno foi lido (`lidoPara`), para não atribuir ao ponto atual uma leitura feita a metros dali.

O V0 sugerido muda com o ponto, como hoje. O mapa grava o mesmo `doc.local` que os campos gravam.

## Ponto de partida no código

As mudanças ainda não commitadas desta sessão em `etapa-local.tsx` e `vento-mapa.ts` (clique na figura da norma,
`pontoDoMapa`, figura sempre visível, coluna de 38rem) são a base. Elas são commitadas antes deste trabalho. O mapa novo
substitui a figura na tela. `svgMapa` continua para a memória. `pontoDoMapa` fica sem uso na tela e pode sair, com o
teste dele.

## Deixado para o construtor

- Tamanho exato do mapa na grade da etapa Local (maior que os 288×180 da Coordenação; ocupa a coluna da figura atual)
  e o comportamento no celular.
- Zoom de abertura, zoom em que o contorno e a alça aparecem, e o zoom máximo (a Coordenação vai até 18).
- Como extrair o componente genérico de `MapaLocalizacao` sem mudar a Coordenação (props de camadas, tamanho).
- Centro do contorno: média dos vértices ou centroide da área.
- Simplificação das isopletas para desenho em Mercator (a malha de `ISOPLETAS` é a mesma da figura da norma) e onde
  pôr os rótulos de valor.
- Arraste do contorno × arraste do mapa: como distinguir (o gesto começa dentro do contorno move a obra; fora move o
  mapa).
- Testes: contas puras (projeção do contorno, giro, ângulo da alça, ida e volta lat/lon ↔ tela) com vitest; a tela,
  conferida no navegador pela auditoria final.
