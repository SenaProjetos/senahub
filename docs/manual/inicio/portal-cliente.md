---
titulo: Portal do cliente (Meus projetos)
descricao: Visão externa, somente leitura, onde o cliente acompanha seus projetos.
resumo: O cliente vê os projetos do seu cadastro em cartões com situação, prazo e progresso, abre cada um para detalhes, baixa as pranchas entregues e acompanha no Financeiro as parcelas em aberto e pagas.
tags: [portal, cliente, meus projetos, acompanhamento, externo, somente leitura, pranchas, entregas, financeiro, parcelas, contrato, assinatura, mensagens, conversa, coordenação, decisão, aprovação de entrega, aceite, ata de reunião, pendências]
palavras-chave: [portal, cliente, meus projetos, acompanhar projeto, progresso, prazo, situação, andamento, fase, linha do tempo, resumo, e-mail, mensagens, conversa, coordenação, decisão]
sinonimos: [área do cliente, portal externo, acompanhamento de projeto]
---

# Portal do cliente (Meus projetos)

## Objetivo

Permitir que o **cliente** acompanhe, de forma simples e somente leitura, o andamento
dos projetos contratados com o escritório.

## Quando utilizar

- Quando o cliente quer ver status, prazo e progresso dos seus projetos.
- Quando o cliente quer abrir ou baixar as pranchas que o escritório já entregou.

## Quando não utilizar

- Não é área de edição: o cliente **não** cria nem altera dados aqui.
- Perfis internos não usam o portal — eles têm o [Dashboard](dashboard.md) e o módulo
  de [Projetos](../projetos/README.md).

## Como acessar

- Exclusivo do perfil **cliente**: menu → **Meus projetos**, ou a rota `/portal`.
- Perfis internos que tentem abrir `/portal` são redirecionados para o Início.

## Pré-requisitos

- A conta do cliente precisa estar **vinculada a um cadastro de cliente**. Sem vínculo,
  a tela mostra: *"Sua conta ainda não está vinculada a um cliente. Contate o
  escritório."*

## Fluxo completo

1. O cliente entra no sistema e cai em **Meus projetos**.
2. Vê **um cartão por projeto** do seu cadastro, com:
   - **Código** e **nome** do projeto;
   - **Situação** (etiqueta);
   - **nº de disciplinas**;
   - **Prazo** final;
   - **barra de progresso (%)** — a mesma conta do **Andamento** (veja abaixo).
3. Clicar em um cartão abre o **detalhe do projeto** (`/portal/{projeto}`), com o **Andamento**, a
   **Linha do tempo**, as **Entregas** e os **Documentos** que o cliente envia ao escritório.

## Andamento e linha do tempo

O card **Andamento** mostra cada disciplina com as suas fases (EP, BS, EX…), cada uma numa situação:

- **Não iniciada** — o trabalho da fase ainda não começou;
- **Em andamento** — a fase está sendo feita, revisada ou analisada pelo escritório;
- **Concluída** (com a data) — a fase foi aprovada pelo escritório **e** o cliente já recebeu pranchas dela
  (em **Compartilhado** ou **Liberado para obra**). Fase aprovada sem prancha enviada continua em andamento.

O **% concluído** soma o peso das fases concluídas (o mesmo peso que divide o valor da disciplina). Disciplina
sem fases conta como concluída ou não, inteira.

O portal **não mostra datas previstas** — só o que já aconteceu. O prazo do contrato continua no topo.

A **Linha do tempo** lista, do mais novo para o mais antigo, o que chegou ao cliente: pranchas compartilhadas,
pranchas liberadas para obra e fases concluídas, agrupadas por dia e disciplina. Mostra só o que está hoje nas
**Entregas**: quando uma revisão nova substitui a anterior, o envio antigo sai da lista. Aparecem os 10 mais
recentes; **Mostrar tudo** abre o resto.

## Pranchas e entregas

A seção **Entregas** do detalhe do projeto mostra o que o escritório já entregou, em duas pastas:

- **Compartilhado** — as pranchas enviadas ao cliente;
- **Liberado para obra** — as pranchas que a obra pode usar.

Dentro de cada pasta, as pranchas ficam por disciplina, fase (EP, BS, EX…) e formato (PDF, DWG…). Cada
arquivo mostra a **revisão** (R00, R01…) e, quando houver, **o que mudou** nela. Abaixo das pastas ficam as
**ARTs** do projeto, com o histórico de versões.

- O ícone de olho **abre a prancha no portal**, com zoom e o botão **Pedir revisão**; o de seta **baixa** o arquivo.
  Num arquivo IFC, o olho abre o **Modelo 3D** com aquele modelo em destaque (veja abaixo).
- O ícone de pacote ao lado de uma pasta baixa **a pasta inteira em .zip**; **Baixar tudo (.zip)** baixa todas.
- **Em revisão** — o escritório está preparando uma revisão nova desta prancha (normalmente a pedido do
  cliente). A prancha atual continua valendo até a nova chegar.
- **Download bloqueado** — o escritório bloqueou temporariamente esta revisão. Ela aparece na lista, mas não
  abre nem baixa; fale com a equipe do projeto.

Só aparecem aqui as pranchas que o escritório colocou nas pastas do cliente. Revisões em andamento ou em
análise interna não aparecem. Os mesmos arquivos são os que um link de arquivos do projeto mostraria.

## Pedir revisão de uma prancha

Quando algo numa prancha precisa mudar, peça pelo portal: o pedido chega à equipe com o lugar exato.

1. Em **Entregas**, clique no olho do PDF. A prancha abre no portal, com zoom.
2. Clique **Pedir revisão**. Escolha uma ferramenta (**Alfinete**, **Retângulo**, **Seta**, **Nuvem**, **Cota** ou
   **Traço livre**) e marque na prancha. Cada marcação pede um texto: o que mudar ali.
3. Escreva o **comentário geral** e, se quiser, anexe até 5 arquivos de até 100 MB (PDF, imagem PNG ou JPG, DWG ou DXF).
4. Clique **Enviar pedido**.

Também dá para pedir sem marcar: **Pedir revisão** na linha do PDF, nas Entregas, abre só o comentário e os anexos.

- As marcações ficam guardadas neste navegador até o envio: fechar a aba não perde o trabalho. **Descartar** apaga.
- **Cota** só funciona quando a equipe já definiu a escala da prancha; sem ela, o botão fica desabilitado. O valor da
  cota é recalculado pelo sistema ao enviar.
- No celular, o botão **Pedido (N)** abre a lista de marcações, o comentário e o envio.

O pedido aparece no card **Pedidos de revisão** e a prancha ganha o selo **Pedido aguardando** nas Entregas. Quando
a equipe responde, chega um aviso no sino e um e-mail:

- **Aceito** — a prancha passa a mostrar **Em revisão** e a equipe prepara a revisão nova.
- **Recusado** — a resposta da equipe explica o motivo.

Enquanto o pedido aguarda, qualquer conta da sua empresa pode **Cancelar pedido**. Pedido enviado não se edita:
cancele e faça outro. Cada conta tem até 20 pedidos aguardando por projeto. Se a prancha ganhar revisão nova antes da
resposta, o pedido mostra **Revisão substituída** — confira a revisão nova; se ela sair das Entregas, **Prancha
retirada**. Os anexos precisam ser os arquivos originais: um arquivo cujo conteúdo não corresponde à extensão é recusado. Na prancha, as marcações dos pedidos que ainda aguardam a equipe aparecem em cinza, para
ninguém pedir a mesma coisa duas vezes.

## Modelo 3D

Quando a equipe compartilha modelos IFC nas Entregas, o projeto ganha o botão **Ver em 3D** no topo do card
**Entregas**. Não precisa de programa BIM: o modelo abre no navegador, no computador ou no celular.

- **Modelos:** todos os IFCs das suas Entregas abrem juntos, na mesma posição que a equipe vê. Os IFCs que **você
  enviou** pelo card Documentos aparecem também, como "Referência enviada por você". Cada modelo tem um botão para
  **mostrar ou esconder**. Modelo ainda em preparação aparece na lista com o aviso, sem abrir.
- **Pavimentos:** escolha um pavimento para ver só ele, em todos os modelos ligados; **Todos** volta. A altura ao lado
  de cada um é a do piso, a partir do pavimento mais baixo.
- **Corte:** o **Corte horizontal** esconde o que está acima da altura escolhida. A parte cortada de paredes e lajes
  aparece preenchida em cinza escuro, com o contorno.
- **Ortogonal:** tira a perspectiva (linhas paralelas continuam paralelas, como numa planta). Clique de novo para
  voltar. Indisponível enquanto você anda pela obra.
- **Aparência:** **Qualidade** (**Leve** para celular e computador mais simples, sem sombra; **Normal** com sombra do
  sol e mais detalhe; **Alta** com contorno nas arestas e sombra nos cantos, para placa de vídeo boa), **Fundo** (Céu,
  Escuro ou Claro) e **Estilo** (**Apresentação**, o padrão aqui, com textura leve em paredes, pisos e concreto, ou
  **Cores do projeto**). As escolhas ficam guardadas neste navegador.
- **Propriedades:** clique (ou toque) num elemento para ver o nome, o tipo, o pavimento e as propriedades dele.
- **Enquadrar** e **Vistas** (topo, frente, lados, isométrica) mudam o ponto de vista. No celular, **Modelos e corte**
  abre o painel.
- **Passeio:** quando a equipe separa pontos de vista para você, o botão **Passeio** mostra cada um, com **anterior** e
  **próxima**.
- **Sol:** com a localização do projeto informada pela equipe, põe o sol na posição real num dia e hora — veja a
  sombra da fachada no inverno e no verão.
- **Solo:** mostra um terreno no nível do projeto (0,00, ou o nível que você digitar): o que está acima dele fica
  exposto e o que está abaixo fica enterrado — gire a câmera por baixo para ver. A escolha fica guardada neste navegador.
- **Pisos:** afasta os pavimentos para ver cada um por inteiro (arraste o controle; **Juntar os pavimentos** volta).
  Enquanto afastados, a sombra e os marcadores somem e o andar junta os pavimentos; durante um pedido de revisão o
  botão fica desligado.
- **Girar:** o modelo gira devagar sozinho (para quando você mexe). Em **Aparência → Baixar imagem**, salve a vista
  atual em Full HD ou 4K.
- **Andar:** começa no ponto para onde você está olhando (o centro da tela); com um pavimento escolhido, ou sem
  modelo no centro da tela, entra no pavimento escolhido (ou no mais baixo). O olho fica a 1,60 m do piso. No computador, W/A/S/D ou
  as setas andam, Shift corre, arrastar o mouse olha em volta e Esc sai. No celular, o controle de direção no canto
  anda e arrastar o resto da tela olha. O olho **segue o piso sozinho**: sobe escadas e rampas, desce degraus e cai em
  vãos; Q/E (ou Page Up/Page Down) continuam para subir ou descer de pavimento. Atravessa paredes. Um **mini-mapa** no
  canto mostra a planta em volta, com as paredes em cinza escuro e uma seta na sua posição. Andando, clicar num elemento continua selecionando.
- **Mouse:** o giro é em volta do ponto sob o cursor (com um elemento selecionado, em volta dele); passar o mouse realça o elemento; duplo clique enquadra;
  Shift + arrastar seleciona os elementos dentro de um retângulo.

### Pedir revisão no modelo

1. No Modelo 3D, clique **Pedir revisão**.
2. Clique (ou toque) no elemento que você quer mudar — dá para fazer isso também andando. Cada clique vira uma
   **marcação**: o elemento, o ponto clicado, a vista atual e uma imagem dela. Escreva o que mudar ali e clique
   **Guardar marcação**.
3. Escreva o **comentário geral** e, se quiser, anexe até 5 arquivos de até 100 MB (PDF, imagem PNG ou JPG, DWG ou DXF).
4. Clique **Enviar pedido**.

- As marcações são opcionais (o pedido só com comentário vale), até 50 por pedido. Na lista, **Ir para** volta à vista
  da marcação e o lixo a exclui; o texto se edita ali mesmo.
- O rascunho fica guardado neste navegador até o envio. As **imagens** das vistas não são guardadas: se você fechar a
  aba, as marcações voltam sem imagem (a equipe recebe o elemento e a vista do mesmo jeito).
- No celular, o botão **Pedido (N)** abre a lista de marcações, o comentário e o envio.
- As marcações dos pedidos que ainda aguardam a equipe aparecem **em cinza** no modelo, para ninguém pedir a mesma
  coisa duas vezes.

O pedido aparece no card **Pedidos de revisão** como **Modelo 3D · N marcações**, e cada IFC marcado ganha o selo
**Pedido aguardando** nas Entregas. A resposta chega como na prancha (sino e e-mail): **Aceito** — os modelos marcados
passam a mostrar **Em revisão** e a equipe trabalha nos pontos marcados; **Recusado** — a resposta explica o motivo.
Se um modelo marcado ganhar revisão nova antes da resposta, o pedido mostra **Modelo substituído**; se sair das
Entregas, **Modelo retirado**. Cancelar, limite de pedidos e anexos seguem as regras da prancha.

## Fale com a coordenação

No card **Fale com a coordenação**, na página do projeto, você conversa direto com a equipe do escritório, sem sair do portal.

- **Quem participa:** qualquer conta da sua empresa lê e escreve. Cada mensagem mostra quem enviou e quando.
- **Enviar:** escreva e clique em enviar. Dá para anexar até 5 arquivos por mensagem (PDF, imagem PNG ou JPG, DWG ou DXF, até 100 MB cada); os anexos sobem logo depois de enviar, em até 15 minutos.
- **Mensagens não se editam nem se apagam.** Se errou, escreva outra mensagem com a correção.
- **Ver anteriores** carrega as mensagens mais antigas. A conversa se atualiza sozinha, sem recarregar a página.
- **Avisos:** quando a equipe responde, você recebe um aviso no sino e um e-mail (no máximo um e-mail por conversa até você abrir as mensagens; o e-mail traz só o link, não o texto). A chave **Avisar por e-mail** desliga só o e-mail: o sino continua.
- **Decisões:** quando você combina algo importante com a equipe, ela pode marcar a mensagem como decisão. O card passa a ter a lista **Decisões**, com o resumo e a marca **Registrada pela coordenação**.

## Aprovações de entrega

Quando a coordenação envia uma entrega para a sua aprovação, a página do projeto mostra o card **Aprovações de
entrega** (e você recebe um aviso no sino e por e-mail). Os pedidos que esperam a sua resposta ficam no topo.

- **O que vem no pedido:** um título, uma mensagem da coordenação (quando houver) e a lista dos arquivos que fazem parte
  da entrega, com disciplina, fase e revisão. Clique no nome para abrir a prancha (PDF) ou baixar o arquivo.
- **Responder:** escolha **Aprovo**, **Aprovo com ressalvas** ou **Não aprovo**. Nas duas últimas, escreva as ressalvas
  ou o motivo. A resposta é **definitiva** e fica registrada com o seu nome, a data, a hora e a lista exata dos
  arquivos. Basta uma conta da sua empresa responder.
- **Aprovo com ressalvas** conta como aceite da entrega; as ressalvas ficam registradas para a equipe.
- **"Um dos arquivos foi atualizado depois do envio":** um arquivo do pedido mudou antes da sua resposta. O pedido deixa
  de aceitar resposta e a coordenação envia um novo.
- Uma resposta dada fora do portal (por e-mail, por exemplo) pode ser registrada pela equipe: ela aparece como
  **Registrada pela coordenação**, com a data.
- Se a coordenação **anular** uma resposta (por exemplo, quando ela foi marcada por engano), a resposta continua
  visível, riscada, com o motivo, e o pedido volta a esperar a sua resposta.

## Agenda

O card **Agenda** reúne as **datas combinadas em contrato** e as **reuniões** marcadas pela coordenação. Ele só aparece
quando há alguma coisa para mostrar.

- **Contrato assinado**, **Prazo do projeto** e **Fim da vigência do contrato** são datas fixas.
- **Entregas combinadas** (nos contratos cobrados por entrega, depois que o cronograma do projeto é aprovado): cada
  entrega mostra a data **Combinada** e a **Previsão atual**, com a diferença em dias. O combinado é a data original e
  não muda; a previsão acompanha o andamento do projeto. Quando a entrega atrasa ou adianta, o selo muda para **Previsão
  alterada**. A coordenação pode escrever uma **nota** explicando o motivo (por exemplo, "aguardando a aprovação do
  projeto básico"); ela aparece abaixo das datas. Entrega concluída mostra **Entregue em** e o combinado continua visível.
- **Reuniões:** dia, hora (horário de Brasília), botão **Entrar na reunião** quando há link, local e pauta. Reunião
  remarcada mostra "Remarcada: era 10/12 às 14:00"; reunião cancelada fica visível como **Cancelada**, com o motivo
  quando a coordenação o escreve. Para pedir uma remarcação, use **Fale com a coordenação**.
- O que já passou fica recolhido em **Ver o que já passou**. Pagamentos continuam no **Financeiro**.

## Atas de reunião e pendências

Depois de uma reunião, a coordenação publica a **ata** no portal (você recebe um aviso no sino e por e-mail). Ela aparece
no card **Atas de reunião**, a mais recente primeiro, com o texto revisado pela coordenação, as **Decisões**, o que ficou
**a cargo da equipe** (com prazo) e as **Pendências suas**.

- **Li e concordo** confirma a ata. **Tenho observações** pede para você escrever o que não está de acordo. A resposta
  fica registrada com o seu nome, a data e a versão da ata. Basta uma conta da sua empresa responder.
- Com observações, a coordenação pode publicar uma **versão corrigida**. Ela aparece no lugar da anterior (marcada
  "versão 2 (corrigida)") para você confirmar de novo; as versões anteriores ficam recolhidas, com a resposta que
  tiveram.
- As decisões das atas entram também na lista **Decisões** do card **Fale com a coordenação**, ao lado das marcadas
  na conversa.
- **Pendências suas** (card próprio, no topo): o que ficou a seu cargo. Atrasadas aparecem em destaque. Ao concluir,
  use **Marquei como feito** (com um comentário, se quiser). A coordenação confere; se faltar algo, ela **reabre** a
  pendência e você vê o motivo.
- Se uma ata foi publicada por engano, a coordenação pode retirá-la: ela deixa de aparecer no portal.

## Briefing do projeto

Quando a equipe pede, o projeto mostra o cartão **Briefing do projeto** na página dele no portal (e o cliente recebe um aviso no sino e por e-mail). É o mesmo formulário do link público: as perguntas que a equipe ocultou não aparecem.

- **Preencher** abre o formulário. Ele salva sozinho, campo a campo, e mostra quantas perguntas obrigatórias já foram respondidas. A equipe é avisada quando o cliente mexe (no máximo um aviso a cada 6 horas) e de novo quando o briefing fica completo.
- Quando a equipe **encerra** o preenchimento, o cartão passa a **Ver respostas**: o cliente só lê. Se a equipe reabrir, ele volta a preencher e recebe um novo aviso.
- Sem pedido da equipe o cartão não aparece e o portal não grava nada. O cliente que prefere não usar o portal continua com o link público.

## Contratos

Quando o escritório pede a sua assinatura num contrato ou aditivo, ele aparece no card **Contratos** da página do
projeto (e em **Meus projetos**, no caso de contrato sem projeto). Você e as outras contas da sua empresa recebem um
aviso no sino e por e-mail.

- **Aguardando sua assinatura** — clique em **Ler e assinar**. Abre uma janela: abra o PDF para ler, marque **Li o
  documento e concordo com os termos.** e clique em **Assinar**. **Baixar** salva o PDF no seu computador.
- **Assinado por … em …** — contrato já assinado. **Ver PDF** e **Baixar** continuam disponíveis; o contrato assinado
  fica no portal.

Uma conta basta: quando alguém da empresa assina, o pedido se encerra para todas as contas. A assinatura pelo portal
vale como a feita pela equipe no Jurídico: o contrato passa a **assinado** (se ainda não estava), e o prazo do
projeto e as parcelas seguem a partir daí. Pedido cancelado pelo escritório, de uma versão que foi substituída por
outra ou de um contrato encerrado (vencido ou rescindido) enquanto aguardava deixa de aparecer. Quem prefere não
usar o portal continua podendo assinar pelo link que o escritório envia.

## Resumo por e-mail

Nos dias em que um projeto anda, o cliente recebe **às 7h do dia seguinte** um e-mail (um por projeto) com o que
chegou: pranchas compartilhadas, pranchas liberadas para obra e fases concluídas — as mesmas linhas da **Linha do
tempo** — e o botão **Abrir no portal**. Dia sem novidade não manda nada. O mesmo resumo aparece no sino do portal.

- Para não receber o e-mail, desmarque **Receber por e-mail o resumo dos dias em que um projeto andar**, no rodapé de
  **Meus projetos**. O aviso no sino continua.
- Se o servidor ficou fora alguns dias, o cliente recebe um e-mail só com os dias que faltaram.
- O escritório liga e desliga o resumo em Configurações → **Portal do cliente**.
- A **Agenda** também entra no resumo: reunião marcada, remarcada ou cancelada, um lembrete na véspera da reunião,
  entrega prevista para daqui a uma semana e entrega com a previsão alterada (com a nota da coordenação, se houver). Se a
  coordenação mexer na previsão várias vezes no mesmo dia, o cliente recebe só o resultado final.

## Conta de obra

Para quem **executa a obra** — a construtora, o engenheiro contratado ou alguém do próprio cliente que cuida só da obra —
o escritório cria uma **conta de obra**. Ela entra no mesmo portal, mas vê **só a pasta "Liberado para obra"** das obras
marcadas na conta, sempre na revisão vigente. Nada de financeiro, contratos, conversa, atas, agenda, briefing,
aprovações, andamento, pedidos ou a pasta Compartilhado.

**O que a pessoa de obra vê**

- **Minhas obras**: um cartão por obra, com código, endereço, quantas pranchas estão liberadas e a data da última
  liberação. Pode ter obras de clientes diferentes.
- **A obra**: a pasta **Liberado para obra** (disciplinas, fases e arquivos), com **Ver**, **Baixar**, **Baixar tudo
  (.zip)** e as ARTs. Revisão com bloqueio de download não sai para baixar.
- **Prancha**: o visualizador só para ver, dar zoom e baixar — sem marcações e sem pedir revisão.
- **Modelo 3D**: só os modelos IFC liberados para obra, com navegação e o modo andar. Os arquivos que o cliente enviou
  não aparecem.
- Cada visualização e download fica no **histórico do documento**, com o nome da pessoa: o escritório sabe quem pegou
  o quê.

**Como criar e manter (equipe)**

1. **Configurações → Usuários → Nova pessoa**, tipo de acesso **Obra**.
2. Preencha **Empresa** (aparece no selo "Obra · Empresa" da lista), **É do cliente** (deixe "Não — empresa de fora"
   para construtora; escolha o cliente quando a pessoa é do próprio cliente — aí só obras dele entram), as **Obras** e,
   se quiser, **Acesso até** (o fim da obra: no dia seguinte a pessoa não entra mais).
3. A conta nasce com senha temporária; no primeiro acesso a pessoa troca a senha e aceita o **termo de uso de obra**.

- **Tirar uma obra da lista** corta o acesso a ela na hora. **Desativar** a conta corta tudo.
- Conta desligada porque o **Acesso até** venceu volta a valer quando você grava uma data nova (de hoje em diante).
- A conta de obra **não tem perfil de acesso nem permissões** — de propósito. Não dá para trocar uma conta entre
  Cliente e Obra: crie outra.
- Na aba **Cliente** do projeto, a seção **Acesso de obra** mostra quem tem conta de obra com aquele projeto, a empresa,
  o "Acesso até" e o último acesso.

**Resumo diário de obra**

Quando algo muda na pasta Liberado para obra, a pessoa de obra recebe às 7h do dia seguinte um e-mail (um por obra) e o
aviso no sino, com três tipos de linha: **liberada para obra**, **substituída** (R00 → R01 no mesmo dia) e **retirada de
obra**. Para não receber o e-mail, desmarque a opção no rodapé de **Minhas obras**. O resumo de obra liga e desliga junto
com o do cliente em Configurações → **Portal do cliente**.

## Financeiro

No menu **Financeiro** o cliente vê as parcelas que paga ao escritório, **só valores e datas** — sem nota
fiscal, boleto, conta bancária ou descrição interna.

- No topo, três totais: **Vencido**, **A vencer** e **Pago**.
- **Em aberto** — parcelas ainda não pagas, da mais antiga para a mais nova, com projeto, vencimento, valor e
  situação (**Vencida** ou **A vencer**).
- **Pagas** — da mais recente para a mais antiga, com o vencimento e a data em que o pagamento foi registrado.

Regras:

- Entra a parcela ligada ao cliente, ou sem cliente num projeto dele. Parcela com outro pagador no mesmo projeto
  não aparece.
- O valor é o que o cliente paga: quando a nota tem imposto retido, aparece o líquido. Numa parcela paga em
  parte, a parte paga fica em **Pagas** e o resto em **Em aberto**.
- Não aparecem: previsão de recebimento do cronograma (ainda não faturada), parcela cancelada, juros e descontos
  da baixa e, como na cobrança por e-mail, parcelas de licitação (salvo se a cobrança de licitação estiver ligada
  em Configurações → Avisos de vencimento).
- Cliente desativado no cadastro vê o aviso de acesso suspenso, como no resto do portal.
- O Financeiro da empresa (lançamentos, contas, relatórios, planejador…) é só de pessoa **interna**. Mesmo que um
  perfil de acesso ou uma permissão individual dê a uma conta do portal outra ação do Financeiro, o sistema nega: a
  conta vê só esta tela, e o menu não mostra os outros itens.

## Casos especiais

- Cliente sem projetos → "Nenhum projeto ainda.".
- Conta sem vínculo de cliente → mensagem orientando contatar o escritório.
- Projeto sem prancha nas pastas do cliente → "Nenhuma prancha compartilhada ainda." nas Entregas e "Ainda não há
  entregas neste projeto." na Linha do tempo.

## Regras de negócio e escopo

- Mostra **apenas** os projetos do cliente vinculado à conta (`clienteId`). Nenhum dado
  de outros clientes é exibido.
- Tela **somente leitura** (os envios são o do bloco Documentos, os pedidos de revisão, na prancha e no Modelo 3D, e a
  assinatura dos contratos que o escritório pede).
- O Modelo 3D mostra só os IFCs das suas Entregas (sem bloqueio de download) e os que você enviou — nunca material
  interno da equipe.
- Cada abertura ou download de prancha fica registrado no histórico do documento, com o nome de quem baixou
  e a marca "portal do cliente".

## Erros possíveis e soluções

| Situação | Causa | Solução |
| --- | --- | --- |
| "Sua conta ainda não está vinculada…" | Conta sem `clienteId` | O escritório vincula a conta ao cadastro do cliente |
| "Nenhum projeto ainda." | Cliente sem projetos cadastrados | Aguardar o cadastro do projeto |
| "Aceite o termo de uso para continuar." ao baixar | Há uma versão nova do termo de uso | Sair e entrar de novo e aceitar o termo |
| "Não foi possível carregar o andamento e as entregas agora." | Falha ao ler as entregas | Clicar em **Tentar de novo**; se continuar, falar com o escritório |
| "Arquivo indisponível." ao baixar | A prancha saiu das pastas do cliente ou foi bloqueada | Recarregar a página; se continuar, falar com o escritório |

## Funcionalidades relacionadas

- [Início (Dashboard)](dashboard.md) — equivalente interno
- [Clientes](../clientes-comercial/README.md) — onde o vínculo é configurado

## FAQ

**O cliente edita algo no portal?** Não. É acompanhamento, download das entregas, envio de documentos, pedidos de
revisão e assinatura dos contratos que o escritório pedir.

**Por que o cliente não vê projeto de outra empresa?** O portal é limitado ao cadastro
de cliente vinculado à conta.
