# Visualizador 3D: apresentação (luz, materiais, modo apresentação, insolação)

Data: 2026-12-04. Pedido do dono: "vamos fazer todos" (A, B, C e D da conversa de 04/12, depois da qualidade Alta e da
vista ortogonal). O visualizador é o mesmo na Compatibilização e no portal do cliente (`ViewerEngine`); o portal é a
vitrine, então ele abre no modo mais bonito que o aparelho aguenta.

## O que já existe

- Níveis Leve/Normal/Alta (`viewer/qualidade.ts`), Alta com contorno e GTAO (`viewer/pos-processamento.ts`).
- Vista ortogonal (`viewer/projecao.ts`), vistas padrão, vistas salvas (`VistaCoordenacao`), face cortada.
- Materiais: o fragments cria um `MeshLambertMaterial` por definição de material (cor e opacidade do IFC), em
  `fragments.models.materials.list` (um `DataMap` com `onItemSet`). Geometria de longe usa `LodMaterial` (shader dele).
- Fundo: o canvas é transparente; o azul vem do CSS da página.

## Fase A — luz e ambiente

1. **Material físico.** No `onItemSet` da lista de materiais do fragments, cada `MeshLambertMaterial` vira um
   `MeshStandardMaterial` equivalente (cor, opacidade, transparência, lados, profundidade, `userData`), trocado na
   própria lista antes de qualquer malha usá-lo. Rugosidade alta e metal zero: o aspecto fosco continua, mas agora
   recebe a luz do ambiente. Seleção, fantasma, diff e clash seguem pela API de `highlight` (ela também passa pela lista).
2. **Luz do ambiente (IBL).** Um céu de degradê (zênite azul claro, horizonte quase branco, chão cinza quente)
   desenhado numa cena pequena e passado pelo `PMREMGenerator` vira `scene.environment`. Tons com `AgXToneMapping`.
   A hemisférica e as duas direcionais saem; fica o sol (direcional) e o ambiente.
3. **Sombra do sol.** Uma direcional com sombra (PCF suave), câmera de sombra ajustada à caixa dos modelos carregados,
   mapa de 2048 no Normal e 4096 na Alta; no Leve, sem sombra. Malhas do fragments ganham `castShadow/receiveShadow`
   pelo evento `childadded` do `model.object`. A face cortada recebe sombra, não projeta.
4. **Fundo.** Opção "Fundo": **Céu** (degradê, padrão), **Escuro** (o azul de hoje) e **Claro** (cinza muito claro),
   guardada no navegador como a qualidade. A imagem do apontamento sai com o fundo.
5. **Vidro.** Material translúcido (opacidade < 1) vira vidro: levemente azulado, rugosidade baixa, reflexo do céu.
6. **Alta mais visível.** Sombra nos cantos mais forte e contorno com mais contraste, recalibrados sobre a luz nova.

## Fase B — estilo de apresentação (materiais e texturas)

- Seletor **Cores do projeto | Apresentação**. Compatibilização abre em Cores do projeto; portal abre em Apresentação.
- Classificação: para cada modelo, `getItemsOfCategories` por família IFC (parede, laje/piso, cobertura, esquadria,
  vidro, estrutura, metal, terreno, mobiliário) + `getItemsMaterialDefinition` dão a família de cada definição de
  material; cada material do fragments é ligado à família pela definição (cor + opacidade) do mesmo modelo. Cor
  repetida entre famílias = a família com mais elementos.
- Textura procedural **no shader** (projeção pelos três eixos em coordenadas de mundo, sem UV, sem arquivo baixado,
  sem licença): concreto (manchas), reboco (granulado fino), alvenaria aparente (fiadas), madeira (veio), cerâmica de
  piso (rejunte), grama/terra no terreno, metal (escovado). Cor da família, intensidade baixa: apresentação, não render.
- Regras puras (família por categoria, paleta) em arquivo puro com teste; o shader é cliente.
- Seleção e diff continuam vencendo: o highlight do fragments cria outro material, sem textura.

## Fase C — modo apresentação

- **Refinar ao parar**: com a câmera parada há 400 ms, o quadro seguinte sai com resolução maior (até 2× a da tela,
  limitada pela placa) e sombra mais macia; ao mexer, volta ao normal. Só Normal e Alta.
- **Giro automático**: botão que gira devagar em volta do alvo; qualquer toque ou tecla para.
- **Imagem em alta resolução**: "Baixar imagem" em 1920 ou 3840 px de largura, com fundo e o nível atual.
- **Tour pelas vistas salvas**: no portal, as vistas salvas da coordenação viram um passeio com Anterior/Próxima.
  Vista salva já guarda câmera, modelos visíveis e corte; o portal lê só as que a coordenação marcar como do cliente
  (campo novo `VistaCoordenacao.noPortal`, padrão falso).

## Fase D — insolação

- Sol na posição real: latitude, longitude e norte do projeto + data e hora (fuso de Brasília).
- Fonte da localização: `IfcSite.RefLatitude/RefLongitude` do modelo quando houver; a coordenação pode informar ou
  corrigir (latitude, longitude, ângulo do norte) por projeto — campo novo no projeto, editado na Compatibilização.
- Posição do sol por fórmula pura (NOAA simplificada) com teste. Controle de data (mês) e hora; atalhos
  "solstício de verão / inverno".
- Sem localização: a insolação fica desabilitada com o motivo.

## Fora

- Render fotorrealista (path tracing).
- Texturas de imagem baixadas.

## Como ficou (desvios do plano acima)

- **Fundo** no CSS do canvas, não na cena: assim ele não passa pelo tom nem pelo pós-processamento e sai igual nos três
  níveis; a imagem do apontamento e a de alta resolução pintam o mesmo degradê atrás (`pintarFundo`).
- **Classificação do estilo** por elemento, não por cor: o fragments grava em cada vértice o id do ITEM de geometria
  (atributo `id`, 4 bytes, o mais significativo primeiro; um elemento pode ter vários itens); `getItemsOfCategories` dá
  os ids locais de cada família e o `getItemIdsByLocalIds` do worker (por `model.threads.invoke`) dá os itens deles, que
  viram um mapa de 1 byte por item (`mapaDeFamilias`) lido pelo shader no vértice. (`getLocalIdsFromItemIds` deduplica
  e pula vazios — não serve para indexar.) A cor do IFC não serve (a mesma cor é de parede e de laje, e o
  modelo pinta paredes com estilo diferente da definição de material).
- **Piso sem grade de placas**: o modelo pode estar girado no mundo e a grade sairia torta; o piso tem variação larga e
  brilho (rugosidade 0,45 na face de cima).
- **Janela fica sem textura** (o caixilho pode ser de madeira, alumínio ou PVC); metal = guarda-corpo, chapa e membro.
- **Refinar ao parar** sem pular quadros parados: pular deixava o canvas em branco (sem `preserveDrawingBuffer`).
- **Passeio**: a câmera da vista é gravada no referencial do primeiro modelo aberto (`cameraParaGravar`, `referencia`) e
  aplicada com o deslocamento desse modelo na cena de quem abre (`cameraNaCena`); a referência só vai ao cliente quando é
  um modelo que ele vê (`vistasParaOPortal`). Vistas antigas, sem referência, usam os números como vieram.
- **Localização** numa tabela própria (`LocalizacaoCoordenacao`, sem FK, como as vistas), editada no popover da insolação
  por quem tem `coordenacao:gerir`; "Usar a do IFC" lê `IfcSite.RefLatitude/RefLongitude` dos modelos abertos. Hora sempre
  de Brasília.

## Fase E — navegação e uso (pedido de 05/12)

- Correções: Céu depois do Claro (o Chrome não repinta cor lisa → degradê no canvas; o Claro também vai como degradê);
  "acne" da sombra (recuo pela normal proporcional ao texel do mapa, `normalBiasDaSombra`).
- Andar a 2 m/s, com gravidade (`alturaComGravidade`, puro): o motor mede o piso abaixo do olho a cada 100 ms com uma
  câmera auxiliar olhando para baixo (o raycast do fragments é por câmera e tela); degrau até 50 cm sobe/desce suave,
  vão cai acelerando, mais alto que um degrau é obstáculo; nada embaixo mantém o último piso; Q/E manda na altura; a
  primeira medida ao entrar encaixa o olho. Mini-mapa (`mini-mapa.ts`): janela de 30 m em volta, cortada acima do olho.
- Interação (`interacao.ts`, puro): menu do botão direito (descritor ADR-0002, `MenuDoViewer`; arrastado continua sendo
  câmera; toque longo não abre), atalhos (I, H, Shift+H, F, Ctrl+Z, Esc, ?), duplo clique enquadra, Shift+arrastar seleciona
  por área (centro da caixa no retângulo, sem oclusão), desfazer visibilidade (20 passos, foto dos ocultos por modelo).
- Giro em volta do ponto sob o cursor (`setOrbitPoint` com o último acerto do realce do mouse) e realce ao passar o mouse
  (highlight do fragments, só quando nada mais pinta elementos: destaque de disciplina, diff, conflito, ferramentas).
- Caixa de corte (seis planos, faces por modelo e plano), opacidade por modelo (nos próprios materiais do modelo, sem
  passar pela regra do vidro) e qualidade automática (mediana dos quadros em movimento acima de 45 ms → um nível abaixo;
  a escolha à mão desliga).

## Fase F — mapa, giro na seleção, andar da vista e painéis (pedido de 05/12, segunda rodada)

- Giro em volta da seleção: o centro da caixa unida dos selecionados (`getMergedBox`, com contador de revisão para a
  resposta atrasada não vencer) vira o ponto de giro ao apertar; sem seleção, segue o ponto sob o cursor.
- Margem de carga: o fragments decide o que carregar e o nível de detalhe pela câmera que recebe, então ele recebe uma
  cópia da câmera com o campo de visão 35% maior (`MARGEM_DE_CARGA`); a tela continua com o da câmera de verdade.
- Andar a partir da vista (`iniciarAndarNaVista`): acerto no centro da tela, recuado 60 cm em direção à câmera; sem
  acerto ou com pavimento filtrado, entra pelo pavimento como antes.
- Mini-mapa como planta: corte 40 cm acima do olho, stencil (+1 face de trás, −1 da frente, base 128 para uma face solta
  não dar a volta) para a mancha cheia do que foi cortado, mesmo com a laje passando por baixo da parede; vidro e
  ambiente (translúcidos no IFC, pela opacidade original) ficam fora; janela de 16 m (a 30 m a parede de 15 cm virava 1 px).
- Mapa da localização (`mapa-localizacao.tsx`): ladrilhos do OpenStreetMap (Web Mercator, `ladrilhoDe`/`latLonDoLadrilho`
  em `sol.ts`), arrastar, zoom e clique; sem busca por endereço (seria mandar dado do projeto para fora).
- Painel de propriedades (`propriedades-elemento.ts`, puro): título, categoria e marca no topo, grupos que fecham,
  busca sem acento, Sim/Não e número longo com 3 casas (original na dica e na cópia), "Identificação" com os técnicos.
  Painel Elementos: resumo no topo, busca de categorias e seções com contagem.
- Correção do andar: o `setOrbitPoint` do camera-controls guarda o giro como deslocamento focal; a câmera real ficava ao
  lado do olho do andar (e da medida do piso). Parada a câmera (`sleep`), o deslocamento vira pose comum
  (`assentarDeslocamentoFocal`); o andar zera ao entrar.
- Mini-mapa: o que não é construção (`CLASSES_FORA_DA_PLANTA`: ambiente, abertura, anotação, eixo) sai pela classe, num
  mapa por item de geometria lido no shader dos materiais da planta (um trio por modelo); LOD fora; só os modelos entram.
- Caixa de corte na tela (`caixa-corte.ts`, puro): arestas e seis alças numa cena própria, sem profundidade nem corte,
  desenhada depois da principal; arrastar a alça leva aquele lado ao ponto do eixo mais perto do raio do mouse
  (ouvintes na captura do canvas param o evento: câmera, seleção e realce não veem o arraste); a tela acompanha por
  `onCaixaDeCorte`.
- Solo (`solo.ts`, puro; `ControleSolo`): plano de terreno na cota do IFC (Y do three = cota + `baseCoordinates[1]`), 5 mm
  abaixo e com polygonOffset para a laje na mesma cota ganhar; recebe sombra; lado = 3× o maior lado da caixa dos modelos
  (mín. 60 m), reposicionado quando ela muda. Escolha de quem olha (localStorage por projeto), nos dois visualizadores.
  Não é modelo do fragments: o clique atravessa (seleciona o enterrado) e o mini-mapa não o desenha.
- Pisos móveis (`pisos-moveis.ts`, puro; `ControlePisos`): só o desenho se afasta. Nível do pavimento por elemento
  (`niveisDosPavimentos`: mesmo nome = mesmo andar em todos os modelos, ordem pela menor Elevation, o mais baixo fica)
  num mapa por item de geometria por modelo; o shader dos materiais do fragments soma `nível × passo` no espaço da
  câmera depois do `project_vertex` (textura e luz seguem o lugar de verdade). Enquanto afastados: `LodMode.ALL_VISIBLE`
  (o fragments decidiria LOD e corte de tiles pelo lugar de verdade), sem sombra, sem pós-processamento (o AO e as
  arestas desenham com materiais próprios, sem o afastamento), sem face do corte, sem realce/ponto de giro, pins e
  marcadores escondidos; andar, medir e realinhar juntam. Clique = pick na GPU (`elementoSobPixel`: alvo 1×1 com
  `setViewOffset`, id do item em RGB e índice do modelo em A) — o raycast do fragments vê o lugar de verdade e o
  pavimento de cima, parado lá, tapa o de baixo. Sem ponto do clique (o pedido de revisão desliga o controle).
- Pisos móveis, correção (pedido de 05/12): o andar vem da ALTURA, não do nome — cada pavimento de cada modelo tem o
  piso medido (`pisoDoPavimento` sobre `elementosDoPiso`, sem fundação); pisos a menos de 0,8 m formam o mesmo andar
  (`andaresDosPisos`, encadeado); elemento sem pavimento entra pela base da caixa (`niveisPorAltura`).
- Cor única por modelo (`cores-modelo.ts`, puro): uniform `corModeloTx` no shader dos materiais do fragments; os
  materiais de realce levam `customId` `MARCA_REALCE` (seleção, mouse, conflito, diff) e o fantasma a dele, e nenhum
  marcado recebe a cor. "Cores por disciplina" pela chave de `lib/disciplinas-core`. Estado na tela, reaplicado quando o
  modelo volta à cena.
- Conflitos: `ProgressoCentral` (portal no body, `progresso.ts` puro com porcentagem e quanto falta) na detecção e no
  relatório; o relatório abre a aba no clique (senão o bloqueio de pop-up), pede confirmação acima de 150 conflitos e
  cancela entre um conflito e outro. Tudo no navegador — fechar a aba perde o trabalho.
