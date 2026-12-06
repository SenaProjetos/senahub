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
  quadro marca o ponto com um clique no lote (arraste para mover, + e − para aproximar). A localização vale para todos,
  inclusive o portal do cliente.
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

## Detecção de conflitos: progresso e relatório

A detecção e o relatório são feitos **no navegador**, com o modelo que está na tela: enquanto rodam, um quadro no
centro mostra a porcentagem, quantos de quantos e quanto falta. O SenaHub precisa ficar aberto até o fim — fechar ou
recarregar perde o trabalho. O relatório vira uma imagem do modelo por conflito, então com muitos conflitos leva
minutos: acima de 150 o sistema pede confirmação, e dá para **Cancelar** no meio. Para um relatório menor, marque na
lista só os conflitos que interessam antes de clicar em **Relatório**.

**Tipo de elemento** (abaixo de Combinações) filtra a lista pelos conflitos que envolvem o tipo escolhido, de qualquer
disciplina — por exemplo, todas as janelas. **Marcar os N da lista** marca o que a lista mostra para o relatório. Em
**Combinações**, **Todas** e **Nenhuma** ligam ou ignoram tudo de uma vez.

**Relatório…** pergunta o que entra: **os marcados** na lista (a caixa de cada conflito, dentro do elemento), **um por
elemento** (o de maior penetração de cada elemento — a laje que bate em 40 vigas vira uma imagem) ou **todos**. Em cada
imagem o resto do modelo fica translúcido, o elemento da 1ª disciplina em **vermelho** e o da 2ª em **azul**, olhando o
ponto do conflito de cima, em diagonal; ao lado vão o **pavimento** (o do IFC de cada elemento) e a **locação em
planta** — o pavimento inteiro cortado a 1,20 m do piso, com a marca vermelha no ponto do conflito. O conflito que não pôde ser conferido pela malha sai com o aviso "só pela caixa
— confira se o conflito existe" (ele nunca some da lista). O arquivo `.html` é baixado no fim: abra no navegador e use
**Imprimir → Salvar como PDF**. Pode trocar de aba enquanto gera; fechar ou recarregar o SenaHub perde o trabalho.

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
- **Painel Elementos (filtros):** um resumo no topo ("N de M elementos à mostra" e Limpar), Pavimentos, Categorias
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

- **"Já há uma geração em andamento"** — só uma geração por projeto de cada vez; espere terminar.
- **Geração presa** — se o servidor reiniciar no meio, a geração é liberada sozinha depois de
  45 minutos e dá para tentar de novo.
- **Arquivo sumiu** — se o IFC de um modelo foi apagado do servidor entre o pedido e a geração, a
  mensagem diz qual. Reenvie o arquivo ou desmarque o modelo.

[← Projetos](README.md)
