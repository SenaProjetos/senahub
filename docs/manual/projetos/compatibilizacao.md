---
titulo: Compatibilização (modelo federado)
descricao: Como juntar os modelos IFC das disciplinas num único arquivo federado, onde ele fica guardado e quem pode vê-lo.
resumo: Na aba Compatibilização do projeto, o painel Disciplinas exporta o IFC federado — um só arquivo IFC com os modelos escolhidos, na mesma unidade e no mesmo schema. Cada geração vira uma revisão (R00, R01…) na pasta Modelo federado, dentro do Desenvolvimento, na aba Arquivos.
tags: [compatibilização, modelo federado, qualidade da imagem, plano de corte, ocultar modelo, ifc, bim, revit, exportar, revisão, coordenação]
palavras-chave: [compatibilização, ifc federado, modelo federado, exportar ifc, juntar modelos, ifc único, revit, navisworks, maquete, unidade, schema, revisão R00]
sinonimos: [maquete federada, federação de modelos, coordenação bim, juntar ifcs]
---

# Compatibilização (modelo federado)

## Qualidade da imagem e corte

- **Aparência** (ícone de paleta na barra do visualizador; no celular, no menu **⋯**) reúne qualidade, fundo e estilo.
- **Luz:** o modelo é iluminado por um céu e por um sol com **sombra projetada** (Normal e Alta). As fachadas viradas
  para o sol e as do lado oposto saem em tons diferentes, e o vidro fica translúcido, com reflexo do céu.
- **Fundo:** **Céu** (padrão), **Escuro** (o azul do sistema) ou **Claro** (bom para imprimir). A imagem do
  apontamento sai com o fundo escolhido, menos no Escuro, que sai transparente.
- **Estilo:** **Cores do projeto** (padrão aqui, a cor de cada elemento no IFC, boa para ler as disciplinas) ou
  **Apresentação**: paredes, pisos, concreto, portas, metal e terreno ganham uma textura leve conforme o tipo do
  elemento, e o piso reflete um pouco o céu. Janelas e móveis ficam na cor do projeto.
- **Qualidade da imagem:** **Leve** para celular e computador mais simples, sem sombra e com menos detalhe nos
  elementos distantes; **Normal** usa a resolução da tela, tem sombra do sol e mostra mais detalhe nos elementos
  pequenos; **Alta** desenha também o contorno das arestas (como no Revit) e uma sombra suave nos cantos, entre parede e piso. A Alta pede uma placa de vídeo boa: se o giro ficar travando, volte
  ao Normal. A escolha fica guardada neste navegador. Na primeira vez, aparelho com pouca memória ou poucos núcleos
  começa no Leve e os demais no Normal — a Alta só por escolha. A imagem salva no apontamento sai como está na tela.
- **Câmera parada, imagem mais nítida:** no Normal e na Alta, quando a câmera para, a imagem é redesenhada em
  resolução maior; ao girar, volta à normal para não travar.
- **Baixar imagem** (menu Aparência): o ponto de vista atual em Full HD (1920 px) ou 4K (3840 px), com o fundo e a
  qualidade escolhidos — para relatório, apresentação ou WhatsApp.
- **Girar o modelo** (ícone de giro 3D; no celular, no menu **⋯**): o modelo gira devagar sozinho. Para quando você
  mexe na câmera.
- **Insolação** (ícone de sol): põe o sol na posição real do projeto, num dia e hora (horário de Brasília), com atalhos
  para o solstício de verão (21/12), de inverno (21/06) e agora; abaixo do horizonte, o sol se apaga. Na primeira vez,
  quem gerencia a coordenação informa a **latitude**, a **longitude** e o **ângulo do norte** (o "norte verdadeiro" do
  Revit: graus no sentido horário do eixo Y do modelo até o norte; 0 se o modelo já aponta para o norte) — **Usar a do
  IFC** preenche latitude e longitude quando o arquivo traz a localização do terreno (IfcSite), e o **mapa** do mesmo
  quadro marca o ponto com um clique no lote (arraste para mover; a roda do mouse ou + e − aproximam). Acima do mapa, **Buscar** acha
  um endereço ou CEP no OpenStreetMap (o campo já vem com o endereço do cadastro do projeto); o ponto encontrado costuma
  cair na rua ou no bairro, então confira e clique no lote. A localização vale para todos, inclusive o portal do cliente.
- **Solo** (ícone de montanha, ao lado do sol): um terreno no nível escolhido — 0,00 do IFC por padrão — para o modelo
  que fica "solto no vazio" ganhar chão. Acima do solo é o que fica exposto; para ver o que fica enterrado, gire a câmera
  por baixo. Ligar e o nível ficam guardados neste navegador, por projeto; o cliente tem o mesmo botão no portal.
- **Pisos móveis** (ícone de setas para cima e para baixo, ao lado do solo): afasta os pavimentos na vertical, de 0 a
  12 m, para ver cada um por inteiro — o mais baixo fica parado e cada andar de cima sobe conforme a ordem dele. O
  andar vem da altura do piso de cada pavimento, não do nome: "PAV. SUP." da arquitetura e "Nível 2" da estrutura na
  mesma altura sobem juntos; elemento sem pavimento entra pela base dele, e o lançado no pavimento de baixo mas em pé no
  de cima (a janela do 2º andar no térreo) sobe para onde está. O que atravessa andares — o pilar contínuo do Revit, a
  parede de dois pés-direitos — é cortado na altura de cada andar e cada trecho sobe com o seu. Só o desenho se afasta: clicar continua
  selecionando o elemento que aparece na tela. Enquanto afastados, ficam desligados a sombra, o preenchimento do corte,
  o realce ao passar o mouse e os marcadores de apontamento; medir, andar e realinhar juntam os pavimentos de volta.
  Modelos sem pavimento (IfcBuildingStorey) não se movem.
- **Passeio do portal:** no painel **Vistas salvas**, quem gerencia a coordenação marca uma vista com o ícone de quadro
  de apresentação, e ela entra no **Passeio** do modelo 3D no portal do cliente (só o ponto de vista vai; modelos e
  corte, não). A lista mostra "no portal" ao lado de quem salvou. Clique de novo para tirar.
- **Vista ortogonal** (botão ao lado das Vistas; no celular, no menu **⋯**): tira a perspectiva — linhas paralelas
  continuam paralelas, como numa planta ou elevação do Revit. A troca mantém o enquadramento; na ortogonal, a roda do
  mouse (ou a pinça) aproxima pelo zoom. Combina bem com as Vistas superior, frontal e laterais. O modo andar volta
  para a perspectiva; a imagem do apontamento sai como está na tela. A escolha não fica guardada: o visualizador
  sempre abre em perspectiva.
- **Plano de corte:** a parte cortada de paredes, lajes e outros elementos aparece preenchida em cinza escuro, com o
  contorno, como num corte de desenho. O preenchimento aparece logo depois de soltar o controle (no Leve, demora um
  pouco mais). Só os elementos à mostra ganham preenchimento: o que está oculto ou fora do isolamento fica de fora.
- **Caixa de corte** (no mesmo botão da tesoura): seis planos, dois por eixo, para isolar um cômodo ou um trecho — cada
  eixo tem o início e o fim do que fica à mostra. As faces cortadas aparecem em todos os lados da caixa. Ligada, a caixa
  aparece no modelo com uma bolinha no meio de cada face (vermelha no X, verde no Y, azul no Z): arraste a bolinha para
  mover aquele lado direto na tela — os controles do botão acompanham.

## Painéis na lateral

No computador, os painéis do visualizador (Árvore de seleção, Conflitos, Propriedades, Apontamentos, Vistas salvas e os
outros) abrem na **lateral esquerda**, num trilho de abas verticais, como no Navisworks. Clique na aba para abrir; clique
de novo para fechar.

- **Fixado** (alfinete): o painel empurra o modelo para o lado e fica aberto.
- **Solto** (alfinete riscado): o painel flutua por cima do modelo e fecha ao clicar no modelo ou apertar Esc.
- **Largura:** arraste a borda direita do painel (ou use as setas com a borda selecionada). A largura e o fixado/solto
  ficam guardados no seu navegador.

No celular os painéis continuam na gaveta de baixo.

## Árvore de seleção e conjuntos

A **Árvore de seleção** junta todos os modelos ligados numa árvore só: **Arquivo › Pavimento › Classe › Tipo** (o tipo é o
nome do IFC sem o número do Revit no fim). Marque as caixas — o pai fica com um traço quando só parte dos filhos está
marcada — e use **Isolar**, **Ocultar**, **Mostrar tudo** ou **Desmarcar**. A busca acha arquivo, pavimento, classe ou tipo.

**Salvar como conjunto** guarda a marcação com um nome, para o projeto todo. O conjunto não é uma lista de elementos: é a
regra (arquivo, pavimento, classe, tipo), então continua valendo na revisão nova do mesmo arquivo. Clique num conjunto para
marcá-lo de novo na árvore. Os filtros de Pavimentos, Categorias e Propriedades continuam no fim do painel.

## Detecção de conflitos: testes salvos

O painel **Conflitos** trabalha com **testes**, como o Clash Detective do Navisworks. Um teste tem nome, **Seleção A**,
**Seleção B**, tolerância (mm) e "Conferir pela malha". A e B podem ser do mesmo arquivo (elétrica × elétrica): o par do
elemento com ele mesmo e o par repetido ao contrário não entram.

1. **Novo teste**: dê o nome. Se houver marcação na Árvore de seleção, ela vira a Seleção A.
2. Na aba **Regra**, em cada seleção, **Usar…** copia a marcação da árvore ou um conjunto salvo. **Trocar A e B** inverte
   os lados. **Salvar regra** grava; mudar a regra de um teste que já rodou apaga os resultados dele (o sistema avisa antes).
3. **Rodar o teste**: os modelos do teste que estão desligados são ligados sozinhos. A detecção é feita **no navegador**:
   um quadro no centro mostra a porcentagem e quanto falta, e dá para **Cancelar**. Deixe o SenaHub aberto até o fim.

Cada conflito tem uma **situação**, comparando as execuções pelo par de GUIDs dos dois elementos:

- **Novo**: apareceu pela primeira vez nesta execução.
- **Ativo**: já existia e apareceu de novo (ou estava Resolvido e voltou).
- **Revisado**: alguém olhou e marcou; continua em aberto.
- **Aprovado**: aceito como está (o conflito não precisa ser corrigido). É do projeto, com quem aprovou e quando — vale para
  todo mundo, e continua Aprovado nas execuções seguintes.
- **Resolvido**: marcado à mão, ou automático quando um conflito Novo, Ativo ou Revisado some numa execução.

Quando um arquivo do teste ganha revisão nova, o teste aparece como **Desatualizado** com o botão **Rodar de novo**.

## Resultados, grupos e responsável

A aba **Resultados** é uma tabela: número, situação, o item 1 × o item 2, a penetração e, com o painel largo, o
pavimento e o responsável. Em cima ficam a contagem por situação (clique para filtrar), a busca (`#12` acha o conflito
12), o filtro por responsável e o filtro por tipo de elemento. Clique numa linha para ir ao conflito no 3D e ver os dois
itens (arquivo, nome e tipo de cada um), quem mudou a situação e o comentário.

A barra **Exibição** escolhe a cor do item 1 e do item 2, o que fazer com o resto do modelo (**esmaecer**, **ocultar** ou
**não mexer**) e se a **câmera vai até o conflito** clicado. Essas escolhas ficam no seu navegador.

Pelo botão direito na linha, pelo **⋯** ou marcando várias linhas (barra de seleção embaixo):

- **Marcar como Revisado / Aprovado / Resolvido** — em lote, para muitos de uma vez.
- **Novo grupo com estes…**, **Mover para o grupo** e **Tirar do grupo**: um grupo junta conflitos com a mesma causa (as
  40 vigas que batem na mesma laje). O grupo aparece como uma linha que abre e fecha, com a situação mais urgente dos
  conflitos dele; pelo menu do grupo dá para renomear, comentar e excluir (os conflitos ficam soltos no teste).
- **Responsável**: a disciplina do projeto que vai resolver.
- **Comentário…** e **Virar apontamento** (para um conflito só).

Quem só tem acesso de leitura à coordenação vê os testes e os resultados e foca os conflitos, sem mudar nada.

## Relatório de conflitos, BCF e Excel

Na aba **Relatório** do teste escolha as **situações que entram** (de saída, as em aberto: Novos, Ativos e Revisados), se
entram **só os marcados** na tabela e se sai **um arquivo por responsável** (cada disciplina recebe só os conflitos dela;
os sem responsável vão num arquivo à parte). As escolhas ficam guardadas no navegador para a próxima vez.

**Como montar** (cada opção liga e desliga):

- **Capa com resumo e índice**: a primeira folha mostra quantos conflitos, quantos graves, médios e leves, e as barras
  por pavimento, por tipo de elemento (Parede × Viga) e por responsável — clicar numa barra leva à primeira ficha dela.
  Depois vem o índice, uma linha por ficha, com a página.
- **Agrupar conflitos do mesmo elemento**: quando o mesmo elemento bate em 3 ou mais do mesmo tipo (um pilar em 12
  cobogós), sai uma ficha só, com a foto do primeiro e a lista de todos. A gravidade da ficha é a do pior. No teste, cada
  conflito continua com a sua situação, responsável e comentário.
- **Campos para a reunião**: Ação combinada, Responsável, Prazo e Resolvido em, em branco para preencher.
- **Link e QR**: cada ficha leva um link e um QR que abrem o SenaHub já no conflito — o painel Conflitos abre no teste,
  liga os modelos e foca o conflito (é preciso entrar com o seu usuário).

Cada ficha ocupa uma folha A4 deitada: a foto do conflito (o resto do modelo translúcido, o elemento A em **vermelho** e
o B em **azul**), os dois elementos com o **ID do Revit** separado do nome (cole em Gerenciar → IDs de seleção para achar
o elemento no Revit), a **planta do pavimento** cortada a 1,20 m do piso com um quadro de **zoom** de 8 m em volta do
ponto, a gravidade e o comentário da coordenação. **Gravidade** pela penetração: de saída, **leve** até 2 cm, **média**
até 10 cm e **grave** acima disso. O conflito que não pôde ser conferido pela malha sai com o aviso "só pela caixa —
confira se o conflito existe". As fotos saem em JPEG: o arquivo fica cerca de dez vezes menor que antes.

O arquivo `.html` é baixado no fim: abra no navegador e use **Imprimir → Salvar como PDF** (paisagem, margens "Nenhuma",
com gráficos de fundo) — cada folha vira uma página. Com muitos conflitos leva minutos (dá para **Cancelar**). Pode trocar
de aba enquanto gera; fechar ou recarregar o SenaHub perde o trabalho.

Ao lado do **Gerar relatório**, com os mesmos conflitos:

- **BCF**: um arquivo `.bcfzip` com um tópico por conflito — a vista da foto, os dois elementos selecionados (A vermelho,
  B azul), a foto, a situação, a gravidade (prioridade), o responsável e o comentário. Abre no Revit (BCF Manager),
  Navisworks, BIMcollab e Solibri. Também tira as fotos, então os modelos do teste precisam estar ligados.
- **Excel**: uma linha por conflito, com filtros — situação, gravidade, penetração em cm, pavimento, os dois elementos
  com ID do Revit e arquivo, responsável, grupo, comentário, GUIDs e o link para abrir no SenaHub — e uma aba **Resumo**
  com os mesmos totais da capa. Sai na hora (não tira fotos).

No "um arquivo por responsável", o BCF e o Excel saem num arquivo só, com a coluna do responsável.

**Importar BCF** (no ⋯ dos apontamentos): cada tópico do arquivo vira um apontamento; reimportar o mesmo arquivo não
duplica. Os **comentários** do tópico (Navisworks, BIMcollab, Solibri…) entram no apontamento — clique em
"N comentários" na lista para ler — e, ao reimportar, só os que faltam são acrescentados. O **status** (aberto,
resolvido, fechado) de um apontamento que já existe só muda se o tópico foi alterado no outro programa **depois** da
última mudança de status feita aqui: vale a mudança mais recente. Os comentários também saem no BCF exportado.

**Ajustes do relatório** (quem gerencia a coordenação, no fim das opções): os limites da gravidade e o logo da faixa
(SenaHub ou Sena Projetos). Valem para todos os projetos.

## Navegar e selecionar

- **Girar em volta do que você está olhando:** o giro é em volta do ponto sob o cursor (como no Revit e no
  Navisworks), não de um alvo distante. Com elementos selecionados, o giro é **em volta da seleção**.
- **Passar o mouse** realça em azul-claro o elemento embaixo do cursor, antes de clicar.
- **Duplo clique** seleciona e enquadra o elemento. **Shift + arrastar** desenha um retângulo e seleciona tudo dentro
  dele (Ctrl soma à seleção).
- **Botão direito** sobre o modelo (sem arrastar) abre o menu do que está selecionado: Isolar, Ocultar, Enquadrar,
  Propriedades, Novo apontamento, Mostrar tudo, Desfazer visibilidade e Limpar seleção. Arrastado, o botão direito
  continua movendo a vista.
- **Desfazer visibilidade** (seta de voltar na barra, ou Ctrl+Z): volta o último isolar, ocultar, mostrar tudo ou filtro,
  até 20 passos.
- **Cor única por disciplina:** no painel Disciplinas, **Cores por disciplina** pinta cada modelo aberto de uma cor só
  (estrutura em vermelho, elétrica em amarelo, hidráulica em azul, incêndio em laranja, climatização em verde,
  arquitetura em cinza) para achar as interferências de relance; cada modelo também tem a sua escolha de cor, e
  **IFC** (ou **Cores do IFC**, para todos) volta às cores do arquivo. A seleção e os conflitos continuam nas cores deles.
- **Opacidade por disciplina:** no painel Disciplinas, cada modelo aberto tem o controle de opacidade — deixe a
  arquitetura translúcida para ver as instalações por dentro.
- **Atalhos:** I isola, H oculta, Shift+H mostra tudo, F enquadra, Ctrl+Z desfaz, Esc limpa a seleção, 1 a 7 as vistas.
  O botão de teclado (ou a tecla ?) mostra a lista completa.
- **Qualidade automática:** se o giro ficar travando por alguns segundos, o visualizador baixa um nível de qualidade
  sozinho e avisa. Escolher a qualidade à mão desliga isso até fechar a tela.
- **Modo andar:** começa **no ponto para onde você está olhando** (o centro da tela), virado para o mesmo lado; sem
  modelo no centro da tela, ou com um pavimento escolhido no filtro, entra no pavimento como antes. A velocidade é de
  2 m/s (Shift corre), o olho segue o piso sozinho (sobe escadas e rampas, desce degraus, cai em vãos) e um
  **mini-mapa** no canto mostra a planta em volta (16 m), como planta de arquitetura: paredes e pilares cortados em
  cinza escuro, piso em cinza-claro, com uma seta na sua posição e direção.
- **Painel de propriedades:** no topo, o nome do elemento, a categoria e a marca, e um botão para copiar o GUID. Os
  atributos e cada grupo de propriedades (Pset) abrem e fecham; com muitas propriedades aparece a busca (nome ou valor).
  Verdadeiro/falso aparece como Sim/Não e número comprido com até 3 casas (o valor original fica na dica e vai na
  cópia). Passe o mouse numa linha para copiar o valor.
- **Filtros (no fim da Árvore de seleção):** um resumo no topo ("N de M elementos à mostra" e Limpar), Pavimentos, Categorias
  (com busca quando há muitas) e Propriedades IFC em seções que abrem e fecham, cada uma com quantos estão marcados.

## Tirar um modelo da compatibilização

Às vezes a lista do painel **Disciplinas** fica maior que o necessário — um IFC exportado duas vezes,
um modelo de estudo, um arquivo do cliente que já foi substituído. Quem gerencia a coordenação
(coordenador ou administrador) pode tirar esse modelo da compatibilização:

1. No painel **Disciplinas**, clique no **olho riscado** ao lado do modelo.
2. Ele sai da lista e vai para **Fora da compatibilização**, no fim do painel. Se estava ligado no
   visualizador, é desligado.

O modelo fora da compatibilização não aparece no painel, no realinhamento, na comparação de versões
nem no **Exportar IFC federado**. Nada é apagado: o arquivo continua na aba **Arquivos**, na lista
**Modelos e conversões** (marcado "Fora da compatibilização") e nos apontamentos já feitos nele. A
decisão vale para o arquivo, não só para a revisão: quando chegar uma revisão nova do mesmo arquivo,
ela continua fora. Para trazer de volta, abra **Fora da compatibilização** e clique em **Incluir**.

## Exportar o modelo federado

O **modelo federado** é um único arquivo IFC que reúne os modelos das disciplinas (Arquitetura,
Estrutura, Elétrica…) que você escolher. Serve para abrir tudo junto em outro programa, como o
Revit ou um visualizador de coordenação, sem precisar carregar um IFC por vez.

1. Abra o projeto e entre na aba **Compatibilização**.
2. No painel **Disciplinas**, clique em **Exportar IFC federado**. A lista já abre com os modelos
   que estão ligados no visualizador; marque ou desmarque os que quiser (mínimo de dois).
3. Clique em **Gerar**. A junção roda em segundo plano — pode sair da tela. Quando terminar, o
   sino avisa e o painel mostra o modelo pronto.

**O que o sistema exige.** Os modelos marcados precisam ter o **mesmo schema** (IFC2X3, IFC4 ou
IFC4X3) e a **mesma unidade de comprimento** (todos em milímetros, por exemplo). Um modelo que
não combina fica desabilitado, com o motivo escrito ao lado — por exemplo, "Em metros — os
marcados estão em milímetros. Exporte de novo na mesma unidade." Modelos que ainda não foram
convertidos para o visualizador também ficam de fora. A soma dos arquivos não pode passar de
2 GB.

**O que muda no arquivo.** Nada é recalculado nem reposicionado: os elementos de cada modelo são
copiados como estão, sob um único projeto. O primeiro modelo da lista (na ordem do painel) dá o
nome e a unidade ao projeto. Se dois modelos tiverem elementos com o mesmo identificador, o sistema
avisa na tabela do federado — alguns programas mostram só um deles.

## Onde fica

O federado é guardado como documento do projeto, na pasta **Modelo federado**, dentro de
**Desenvolvimento**, na aba **Arquivos**. Cada geração vira uma nova **revisão** do mesmo
documento (R00, R01, R02…), com o nome `CÓDIGO-FEDERADO-R00.ifc`.

- A tabela mostra, para cada revisão, **quem gerou, quando, o tamanho** e a **composição** — quais
  modelos (e em qual revisão) entraram.
- A numeração **nunca se repete**: se você excluir a R01, a próxima geração é a R02. Assim a
  composição de uma revisão continua dizendo, para sempre, o que ela continha.
- Pelo **⋯** (ou botão direito) de cada revisão você baixa o arquivo ou o exclui. Quando sobra só
  uma revisão, a exclusão passa a ser a do modelo federado inteiro (a pasta some até a próxima geração).
- O federado **não aparece** em Recebidos do cliente nem na lista de modelos da Compatibilização
  (ele repetiria a obra inteira).

## Quem vê e quem gera

- **Ver e baixar:** quem tem acesso à Compatibilização (**Ver maquete federada e apontamentos** no perfil de
  acesso) e participa do projeto. Não depende da disciplina: quem vê a maquete já vê todos os IFCs.
- **Gerar e excluir:** quem gerencia a Compatibilização.
- O federado **não pode ser editado nem substituído** pelas ações comuns de documento — ele só
  nasce de uma geração.

## Se algo der errado

- **"Não foi possível iniciar o 3D neste navegador"** — o navegador não conseguiu usar a placa de vídeo. Ative a
  **aceleração de hardware** nas configurações do navegador, feche outras abas com modelos 3D e clique em **Tentar de
  novo**. Os apontamentos e o resto da tela continuam funcionando sem o modelo.
- **"Já há uma geração em andamento"** — só uma geração por projeto de cada vez; espere terminar.
- **Geração presa** — se o servidor reiniciar no meio, a geração é liberada sozinha depois de
  45 minutos e dá para tentar de novo.
- **Arquivo sumiu** — se o IFC de um modelo foi apagado do servidor entre o pedido e a geração, a
  mensagem diz qual. Reenvie o arquivo ou desmarque o modelo.

[← Projetos](README.md)
