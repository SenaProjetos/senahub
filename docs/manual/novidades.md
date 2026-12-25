---
titulo: Novidades e Notas de Versão
descricao: O que mudou em cada atualização do SenaHub, em linguagem para o dia a dia.
resumo: Histórico das novidades entregues a cada versão do sistema — funcionalidades novas e melhorias visíveis para quem usa.
tags: [novidades, notas de versão, changelog, atualizações, versão, o que mudou]
palavras-chave: [novidades, notas de versão, changelog, atualização, versão, lançamento, o que há de novo, release]
sinonimos: [release notes, changelog, o que mudou, atualizações do sistema]
---

# Novidades e Notas de Versão

Esta página reúne, em linguagem do dia a dia, o que mudou a cada atualização do
SenaHub. A versão mais recente fica no topo. Para detalhes de uso de cada
funcionalidade, veja a seção correspondente no [manual](README.md).

> Dúvida sobre alguma novidade? Abra um chamado em **Suporte** ou pergunte no **Chat**.

> **Procurando a lista técnica, versão a versão?** Clique no número da versão no rodapé do
> menu lateral (ex.: `v1.13.0`) ou acesse **/versoes**. Aquela página é gerada
> automaticamente a partir dos commits a cada publicação e lista *todas* as mudanças —
> inclusive as internas. Esta aqui é a leitura em linguagem do dia a dia.

## Código dos projetos a partir de 2027 (dezembro/2026)

- **Três dígitos no sequencial:** o primeiro projeto cadastrado em 2027 é o `27001`. Os projetos até 2026 mantêm o código
  que já têm (`260142`), inclusive no nome das pranchas.

## Vento em cobertura em arco e aprovação das leituras de tabela (dezembro/2026)

- **Calculadora Vento em cobertura em arco (NBR 6123:2023)** em Ferramentas, no assunto Vento: arco circular fechado (galpão em
  arco, com paredes) ou aberto (sobre pilares, como cobertura de quadra). Saem a pressão nas seis partes do arco, os panos, a
  carga em cada barra do pórtico com as partes horizontal e vertical, as forças nos nós das terças, as terças, as telhas e o
  atrito. Exporta a memória (PDF, Word, Excel) e o DXF.
- **Estudo Vento — cobertura em arco** no projeto, com o mesmo cálculo e o local e o terreno do projeto.
- **Leituras de tabela:** no galpão, na cobertura isolada e no arco, toda vez que o cálculo interpola uma tabela, extrapola ou
  usa uma extensão da norma, isso aparece num cartão próprio. O responsável técnico dá ciência e aprova (com justificativa quando
  há extrapolação ou extensão). Sem a aprovação, a memória e o DXF não saem. Os números do galpão e da cobertura não mudaram.
- **Atrito por pórtico na cobertura isolada:** cada pórtico recebe a parte do atrito da sua largura de influência, então o de
  extremidade leva a metade do intermediário. O total não mudou.
- Os três estão **em validação** pelo engenheiro: por enquanto só quem gere as ferramentas os vê. Veja
  [Vento em cobertura em arco](projetos/estudo-de-vento-arco.md).

## Vento em cobertura isolada (dezembro/2026)

- **Calculadora Vento em cobertura isolada (NBR 6123:2023)** em Ferramentas, no assunto Vento: cobertura de uma ou duas águas
  sobre pilares, sem paredes (postos, estacionamentos, quadras, passarelas). O sistema escolhe o método sozinho e diz por quê:
  pelas Tabelas 24 e 25, quando a cobertura é alta e estreita, ou como edificação fechada com a pressão interna de obstrução, que
  é o caso da maioria. Saem os panos com o sentido escrito ("comprime" ou "levanta" a cobertura), as cargas nos pórticos em kN/m,
  as terças, o atrito, as abas e as vedações. Exporta a memória (PDF, Word, Excel) e o DXF.
- **Estudo Vento — cobertura isolada** no projeto, com o mesmo cálculo e o local e o terreno do projeto. A caixa "pode haver
  obstrução" decide o método, então também precisa ser confirmada.
- Os dois estão **em validação** pelo engenheiro: por enquanto só quem gere as ferramentas os vê. Veja
  [Vento em cobertura isolada](projetos/estudo-de-vento-cobertura-isolada.md).

## Vento em galpão (dezembro/2026)

- **Calculadora Vento em galpão (NBR 6123:2023)** em Ferramentas, no assunto Vento: galpão de duas águas, uma água ou calha
  central. Sai, para cada direção do vento e cada hipótese de pressão interna, a planta com as zonas, as pressões, as ações
  locais e as cargas nos pórticos em kN/m, além das terças e do atrito. Exporta a memória (PDF, Word, Excel) e o DXF.
- **Estudo Vento — galpão** no projeto, com o mesmo cálculo e o local e o terreno do projeto, como o estudo do edifício. Mudou
  uma escolha ou a pressão interna depois de confirmar? A memória pede a confirmação de novo.
- **Novo estudo com abas por disciplina:** Elétrica e Estrutural. O diálogo abre na aba da disciplina de que você é responsável,
  e os estudos de vento ficam juntos (Edifício e Galpão).
- Os dois cálculos de vento em galpão estão **em validação** pelo engenheiro: por enquanto só quem gere as ferramentas os vê.
  Veja [Vento em galpão](projetos/estudo-de-vento-galpao.md).

## Reemissão de revisão publicada (dezembro/2026)

- **Reemitir como R00:** quando a correção é só de formatação (por exemplo, a logomarca no carimbo), um administrador
  transforma os arquivos da R01 em andamento na **R00 v2**, com motivo. O cliente continua recebendo R00, e a v1 fica no
  histórico do documento. Veja [Reemitir uma revisão publicada](projetos/projetos.md).

## Estudo de vento: mapa da obra (dezembro/2026)

- **Mapa da obra no passo Local:** o OpenStreetMap com as isopletas de V0 por cima e o prédio, lido do IFC, em escala real
  sobre o lote. Arraste o prédio para acertar o ponto e gire pela alça para alinhar o norte com o lote, sem depender da seta
  de norte do projeto de arquitetura.
- **Busca por endereço ou CEP** no passo Local do estudo e na localização da Coordenação (Insolação): escolha um dos
  endereços encontrados no OpenStreetMap e confira o ponto no mapa, que costuma cair na rua, não no lote.
- **Localização da Coordenação já vem no estudo novo.** O estudo nunca altera a Coordenação; se você ajustar o ponto ou o
  norte, um aviso mostra a diferença.
- **Perfil do terreno mais fiel:** a escala vertical exagerada vem escrita no desenho e fica limitada a 10 vezes, para um
  terreno quase plano não parecer morro. O botão **Aproximar no prédio** mostra os 300 m em volta da obra.
- **Ajuste fino não apaga a leitura do terreno:** mover o ponto até 100 m ou o norte até 2° mantém os perfis lidos.
- **Memória de cálculo com o timbrado da empresa**, e o **Ca da borda do ábaco** a um clique quando o prédio cai fora das curvas.

## Chat: áudio e vídeo tocam na conversa (dezembro/2026)

- **Áudio gravado volta a tocar no próprio chat**, no player com a onda, em vez de aparecer como arquivo para baixar.
  Vale também para os áudios enviados desde agosto.
- **Vídeo (MP4 ou WebM) toca dentro da mensagem**, com controles para pausar, avançar e tela cheia, sem precisar
  baixar antes. Embaixo do vídeo fica o link para baixar o arquivo.

## Ponto: correção do próprio dia passa pelo RH (dezembro/2026)

- **Corrigir o próprio ponto agora é um pedido:** no Espelho, o lápis do dia envia o ajuste ao RH. Até a validação,
  valem os horários registrados, e o dia mostra **Aguardando RH**.
- **Nova aba "Ajustes a validar"** no Ponto, para quem é do RH: aprovar (um a um ou vários) ou recusar com motivo.
  Quem pode decidir recebe um aviso por dia, de segunda a sexta, enquanto houver pedidos.
- **Sem decisão em 7 dias, o pedido é aprovado automaticamente.** Se o dia foi corrigido depois do pedido, ele não é
  aplicado e o colaborador é avisado.

## Compatibilização: comentários do BCF e aviso sem 3D (dezembro/2026)

- **Importar BCF traz os comentários** de cada tópico (Navisworks, BIMcollab, Solibri…). Na lista de apontamentos,
  clique em "N comentários" para ler. Reimportar só acrescenta os que faltam, e o BCF exportado leva os comentários.
- **Status pela mudança mais recente:** ao reimportar, o status do tópico só vale se ele foi alterado no outro programa
  depois da última mudança de status feita no SenaHub. Um arquivo antigo não desfaz mais o que foi resolvido aqui.
- **Sem 3D no navegador, a tela continua:** quando o navegador não consegue usar a placa de vídeo, aparece um aviso no
  lugar do modelo, com **Tentar de novo**, em vez de a página inteira dar erro. Os apontamentos seguem funcionando.

## Publicar já valida os arquivos (dezembro/2026)

- **Um passo a menos:** quem pode publicar e também validar não precisa mais validar cada arquivo antes. Ao
  **Publicar**, os arquivos da revisão que faltavam são validados em seu nome, e isso fica no histórico do documento.
- Arquivo com **ajuste solicitado** continua barrando a publicação: valide-o ou devolva a revisão.
- O botão **Validar** continua existindo, para quem revisa arquivo por arquivo ou não publica.

## Vento pela NBR 6123:2023 (dezembro/2026)

- **Estudo de vento no projeto:** aba **Estudos** → **Novo estudo** → **Vento (NBR 6123:2023)**. Lê as cotas e as larguras dos IFC da estrutura e da
  arquitetura, sugere o V0 pelo mapa e o S1 pelo relevo do terreno, e calcula as forças por pavimento nas quatro direções.
- **Nada vale sem conferência:** cada valor é confirmado pelo engenheiro. Se algo de que ele depende mudar, o estudo pede de novo.
- **Lançar no TQS:** um quadro com os valores na ordem da tela do TQS. A memória sai em PDF, Word e Excel, ou vai direto para os
  arquivos do projeto.
- **Vista 3D** com as faixas do prédio e a força em cada laje.
- A calculadora **Ação do Vento** também passou para a norma de 2023. A antiga, de 1988, saiu, e os cálculos salvos nela não abrem mais.
- Os dois estão **em validação**: por enquanto só quem gere as ferramentas vê. Veja
  [Estudo de vento](projetos/estudo-de-vento.md).

## Rentabilidade em competência (dezembro/2026)

- **Rentabilidade por projeto** ganhou o seletor **Regime**: **Caixa** (como sempre foi, só o pago, pela data do
  pagamento) ou **Competência** (o pago e o que está em aberto, no mês a que pertence — mesma regra da DRE e dos
  Indicadores). A evolução da margem e a exportação seguem o regime escolhido.
- A **data de competência** do lançamento agora vale também nessa tela. Sem ela, vale a data do lançamento.

## Fases da disciplina andam sozinhas (dezembro/2026)

- **A fase começa quando o trabalho começa:** mover o card para Em andamento, apontar hora no ponto, informar início
  real ou % de uma atividade na EAP, ou enviar arquivos de entrega de uma fase leva essa fase de **Aguardando** a
  **Em andamento** — e a disciplina acompanha. Ninguém precisa mais marcar à mão.
- **Depois de enviar os arquivos**, o responsável da disciplina vê a pergunta **Marcar como enviada** para a fase dos
  arquivos. Clicar é o mesmo "Enviei os documentos" do card: a coordenação é avisada e dá para desfazer até a aprovação.
- **Fase aprovada com card aberto:** quem é responsável por um card ainda aberto daquela fase recebe um aviso para
  concluir ou arquivar. O card não é fechado sozinho.
- O marco da EAP dentro do agrupamento de uma fase agora entrega essa fase ao ser concluído, mesmo sem repetir a fase
  na própria linha.

## Treinamentos restritos (dezembro/2026)

- **Vídeo para quem faz aquele trabalho:** no cadastro do vídeo, **Quem pode ver** escolhe as permissões que dão acesso
  a ele. Basta a pessoa ter uma. Sem nenhuma marcada, todo colaborador vê, como antes.
- O vídeo restrito some da lista, da busca e do link direto para quem não pode vê-lo, e o **Engajamento** deixa de
  contar essas pessoas como "nunca abriu".
- Restringir esconde o vídeo no SenaHub; quem tiver o link do YouTube ainda assiste. Veja
  [Treinamentos](sistema/treinamentos.md).

## Lançamentos de caixa e leitura de documentos (dezembro/2026)

- **Tela nova de Lançamentos de caixa:** período no topo (abre no mês atual), saldo de cada conta, saldo previsto no fim
  do período, abas por situação com contagem e lista dia a dia com o saldo de cada dia.
- **Precisa de atenção:** cartões com o que está vencido, vence hoje, aguarda aprovação, foi pago sem conta ou sem
  comprovante. Um clique mostra só aqueles.
- **Formulário largo**, pensado para tela cheia, com **Salvar e criar outro**.
- **Preencher pelo documento:** arraste o boleto, a nota (XML ou PDF) ou o comprovante — ou cole a linha digitável, a
  chave ou o PIX — e o sistema preenche o que estiver vazio. Imagem passa por OCR. Confira antes de salvar.
- **Avisa documento já lançado** e oferece cadastrar o fornecedor que não existe.
- **Lançar vários documentos** de uma vez, conferindo linha por linha.

## QR na prancha (dezembro/2026)

- **QR no carimbo** das pranchas liberadas para obra: lido no celular, diz se a folha impressa ainda vale e abre o PDF
  vigente, sem login. Folha antiga aparece em vermelho, com a revisão que a substituiu.
- **Fica desligado** até a equipe adotar o carimbo com o marcador `QR-SENAHUB`. Ligue e teste em **Configurações → QR na
  prancha**.
- **Baixar com QR** no menu da prancha liberada para obra.

## Relatório de conflitos novo, BCF e Excel (dezembro/2026)

- **Pronto para a reunião**: folhas A4 deitadas, uma ficha por conflito, com capa (quantos, quão graves, onde e de quem),
  índice clicável, campos para anotar a ação, o responsável e o prazo, e página no rodapé.
- **ID do Revit** separado do nome do elemento, para achar no Revit em segundos.
- **Gravidade** pela penetração (leve, média, grave), com cor e texto; os limites são ajustáveis.
- **Planta** com o nome do pavimento e um quadro de zoom no ponto do conflito.
- **Link e QR** em cada ficha: abre o SenaHub já no conflito.
- **Agrupar**: o pilar que bate em 12 cobogós vira uma ficha só, com a lista.
- **Arquivo dez vezes menor** (fotos em JPEG).
- **BCF** (Revit, Navisworks, BIMcollab, Solibri) e **Excel** com os mesmos conflitos, ao lado do Gerar relatório.

## Conflitos no jeito do Navisworks (dezembro/2026)

- **Painéis na lateral esquerda**, com abas verticais: fixe para empurrar o modelo ou solte para flutuar por cima (fecha
  ao clicar no modelo). A largura se ajusta arrastando a borda.
- **Árvore de seleção** com todos os modelos ligados: Arquivo › Pavimento › Classe › Tipo, com caixas de marcar, isolar e
  ocultar. **Salvar como conjunto** guarda a marcação com um nome para o projeto.
- **Testes de conflito salvos**: nome, Seleção A × Seleção B (da árvore ou de um conjunto), tolerância. Rode de novo
  quando quiser; o teste avisa **Desatualizado** quando um arquivo ganha revisão nova.
- Cada conflito tem **situação** — Novo, Ativo, Revisado, Aprovado ou Resolvido —, comparando as execuções. O que sumiu
  vira Resolvido sozinho; o que voltou vira Ativo. **Aprovado** vale para o projeto todo (substitui o antigo "ignorar
  combinação", que ficava só no navegador).
- Tabela de resultados com filtros por situação, responsável e tipo; **grupos** feitos à mão; **responsável** (a
  disciplina que vai resolver); comentário; mudança de situação em lote.
- Barra **Exibição**: cor do item 1 e do item 2, esmaecer ou ocultar o resto e câmera que acompanha o conflito.
- **Relatório** escolhe as situações que entram, separa os grupos em seções e pode sair **um arquivo por responsável**.

## Visualizador 3D: mapa da localização, andar a partir da vista e painéis novos (dezembro/2026)

- **Insolação:** um **mapa** no quadro da localização — clique no lote e a latitude e a longitude são preenchidas.
- Com um elemento selecionado, o modelo **gira em volta dele**.
- O **modo andar** começa no ponto para onde você está olhando, não mais num ponto fixo do pavimento.
- O **mini-mapa** do andar virou planta de arquitetura: paredes e pilares cortados em cinza escuro, mais perto (16 m).
- Ao girar rápido, a borda da tela já chega carregada (o 3D carrega uma margem além do que aparece).
- **Cores por disciplina:** cada modelo numa cor só (estrutura vermelha, elétrica amarela, hidráulica azul…) para ver
  as interferências de relance.
- **Conflitos:** a porcentagem e quanto falta aparecem no centro da tela ao detectar e ao gerar o relatório (que dá
  para cancelar).
- Pisos móveis agora juntam os pavimentos pela altura de verdade: arquitetura e estrutura com nomes diferentes no
  mesmo andar sobem juntas.
- Pisos móveis: o **pilar contínuo** (lançado inteiro no pavimento de baixo) e a parede de dois pés-direitos são
  cortados em trechos, um por andar, e cada trecho sobe com o seu andar; o elemento lançado no pavimento errado (a
  janela de cima no pavimento de baixo) sobe para onde está. Com os pavimentos afastados, a seleção aparece no lugar
  afastado.
- **Relatório de conflitos** mais claro: escolha o que entra (os marcados, um por elemento ou todos); cada imagem
  mostra o resto do modelo translúcido, o elemento de uma disciplina em vermelho e o da outra em azul, centrada no
  ponto do conflito. O relatório é baixado como arquivo (sem aba nova) e não para mais quando você troca de aba.
- Conflitos: a lista rola até o fim; escolher no primeiro campo o modelo que está no segundo troca os dois de lugar.
- **Medição:** o valor aparece escrito na linha medida, e o quadro da medição fica legível com o tema escuro sobre o
  céu claro.
- Cores por disciplina valem também para o que está longe (o desenho simplificado de longe ficava na cor do IFC).
- **Snap** com o símbolo do CAD: quadrado no vértice, triângulo no meio da aresta e "X" sobre a aresta (com a aresta
  realçada), e o nome ao lado — na medição e no realinhamento.
- **Conflitos por tipo de elemento:** filtre só os que envolvem janelas, portas etc. (de qualquer disciplina) e use
  **Marcar os N da lista** para levar todos ao relatório. Combinações com o mesmo nome (duas "Laje × Parede") viraram
  uma só, e há **Todas**/**Nenhuma**.
- O relatório de conflitos mostra o **pavimento** e a **locação em planta** (o pavimento inteiro com a marca no ponto).
- **Pisos móveis:** afaste os pavimentos na vertical para ver cada andar por inteiro — clicar continua selecionando
  o que aparece na tela. Na Compatibilização e no portal do cliente.
- **Solo:** um terreno no nível 0,00 (ou no nível digitado) para ver o que fica exposto e o que fica enterrado —
  na Compatibilização e no portal do cliente.
- Painéis de **propriedades** e **filtros** com barra de rolagem; nomes compridos de grupo quebram a linha.
- **Caixa de corte na tela:** a caixa aparece no modelo com uma bolinha em cada face; arraste para mover aquele lado.
- Correções no **modo andar**: depois de girar em volta de um ponto, a câmera ficava ao lado do olho — o olhar girava
  estranho e parecia cair com piso embaixo. No mini-mapa, os ambientes (IfcSpace) não enchem mais as salas de mancha.
- **Propriedades** com nome, categoria e marca no topo, grupos que abrem e fecham, busca, Sim/Não e números legíveis, e
  copiar valor ou GUID. **Elementos** com resumo do filtro no topo, busca nas categorias e seções que fecham.

## Visualizador 3D: navegação, menu do botão direito e andar com gravidade (dezembro/2026)

- **Botão direito** sobre o modelo abre o menu do que está selecionado (isolar, ocultar, enquadrar, propriedades, novo
  apontamento…). **Atalhos** de teclado (I, H, F, Ctrl+Z, Esc) e a lista completa no botão de teclado ou na tecla **?**.
- O giro passa a ser **em volta do ponto sob o cursor**; **passar o mouse** realça o elemento; **duplo clique**
  enquadra; **Shift + arrastar** seleciona por área; **Desfazer visibilidade** volta o último isolar/ocultar.
- **Caixa de corte** (seis planos) e **opacidade por disciplina** no painel Disciplinas.
- **Modo andar** mais rápido (2 m/s), com **gravidade** (sobe escadas e rampas sozinho) e **mini-mapa** da planta.
- Correções: o fundo **Céu** não voltava depois do **Claro**; listras finas na diagonal nas faces ao sol (a sombra da
  própria face) sumiram.
- **Qualidade automática:** se o giro travar, o 3D baixa um nível sozinho e avisa.

## Visualizador 3D: luz, sombra, estilo de apresentação, insolação e passeio (dezembro/2026)

- O modelo 3D ganhou céu e sol: **sombra projetada** (Normal e Alta), fachadas em tons diferentes conforme o sol e
  vidro translúcido com reflexo.
- Menu **Aparência** (antes "Qualidade"): escolha o **fundo** (Céu, Escuro ou Claro) e o **estilo** — **Cores do
  projeto** ou **Apresentação**, com textura leve em paredes, pisos, concreto, portas, metal e terreno. O portal do
  cliente abre em Apresentação; a Compatibilização, em Cores do projeto.
- **Insolação:** o sol na posição real do projeto, no dia e hora escolhidos (solstícios em um clique). A coordenação
  informa a localização uma vez (ou usa a do IFC) e ela vale também no portal.
- **Passeio no portal:** a coordenação marca vistas salvas para o cliente, que passa por elas com anterior/próxima.
- **Girar o modelo**, **imagem nítida ao parar a câmera** e **Baixar imagem** em Full HD ou 4K.

## Relatórios por tarefa (dezembro/2026)

- Nova tela **Planejamento → Relatórios**: horas, custo, estouro e atraso por tarefa do dicionário, fase, disciplina,
  projeto, pessoa, cliente, tipo de empreendimento e faixa de área.
- Três visões: **Painel** (gráficos, com modo **Apresentar** em tela cheia), **Tabela** e **Ranking de estouros**.
- Dois critérios de data: **horas trabalhadas no período** ou **tarefas concluídas no período** (todas as horas da
  tarefa, comparadas com a linha de base original ou a atual).
- **Excel**, **imagem** de cada gráfico e **visões salvas**, pessoais ou compartilhadas.
- Custo só para quem já vê custo; mês ainda não fechado no rateio sai como **estimado**. De saída, a tela é dos sócios
  e do superusuário. Detalhes em [Relatórios por tarefa](projetos/relatorios-por-tarefa.md).

## Visualizador 3D: corte preenchido, qualidade da imagem e vista ortogonal (dezembro/2026)

- No **plano de corte** da Compatibilização e no corte horizontal do portal do cliente, a parte cortada de paredes e
  lajes aparece preenchida em cinza escuro, com contorno — antes ela ficava oca.
- Nova iluminação: piso, paredes e forro saem em tons diferentes, e o modelo branco não fica mais "estourado".
- **Qualidade da imagem**: **Leve** (celular e computador mais simples), **Normal** ou **Alta** — esta com contorno
  nas arestas e sombra nos cantos, para quem tem uma placa de vídeo boa. A escolha fica guardada no navegador.
- **Vista ortogonal**: um botão tira a perspectiva do 3D, na Compatibilização e no portal do cliente. Detalhes em
  [Compatibilização](projetos/compatibilizacao.md#qualidade-da-imagem-e-corte).

## Dicionário de tarefas (dezembro/2026)

- Cada atividade da EAP passa a ter uma **tarefa do dicionário**, com código permanente (ex.: `EST·MOD·SUP` — Modelagem
  superestrutura). É a base dos próximos relatórios de horas por tarefa, fase e disciplina.
- Linha nova nasce **GEN** (fora do dicionário); escolha a tarefa no painel da linha ou em várias linhas de uma vez. A
  tarefa traz o nome padrão.
- Não achou a tarefa? **Solicitar item novo** direto da EAP.
- Os modelos de EAP guardam a tarefa; a importação do MS Project sugere a tarefa pelo nome.
- **Configurações → Dicionário de tarefas**: o cadastro, os sistemas, os pedidos e a classificação das EAPs em andamento
  (para superusuário e sócios).
  Detalhes em [Planejamento](projetos/planejamento.md#tarefa-do-dicionário).

## Anotações nas atividades da EAP (dezembro/2026)

- Cada linha da EAP ganhou uma **anotação** (como a aba "Anotações" do MS Project): pendências da atividade, o porquê de
  uma data. Vale também com o cronograma aprovado, sem abrir revisão.
- Um ícone de nota na tabela mostra quais linhas têm anotação.
- **Registrar no diário** leva a anotação para o diário da coordenação, ligada à atividade.
  Detalhes em [Planejamento](projetos/planejamento.md#anotações-da-atividade).

## Certidões: site do órgão e documento na lista (dezembro/2026)

- Cada certidão pode guardar o **site para emitir/renovar**. A lista ganha um atalho que abre a página
  do órgão, e o mesmo atalho aparece no diálogo **Atualizar**.
- Na coluna **Documento**, o antigo "PDF disponível" virou os botões **Visualizar** e **Baixar**.
  Detalhes em [Certidões](gestao/certidoes.md).

## Engajamento dos treinamentos (dezembro/2026)

- **Treinamentos → Engajamento**: quantos abriram e concluíram cada vídeo, a média vista e onde o pessoal para; e o que
  cada pessoa assistiu. Administrador e RH veem todos; o líder, só a equipe (também em Minha equipe).
- Cada pessoa vê o próprio progresso nos vídeos (selo **Assistido** ou barra). Detalhes em [Treinamentos](sistema/treinamentos.md).

## Perguntas do briefing por projeto (novembro/2026)

- Na aba **Inputs** do projeto, **Personalizar → Perguntas** deixa adicionar, editar e excluir perguntas **dentro de cada
  seção**, escolhendo o tipo de resposta. Vale só para aquele projeto. → [Projetos](projetos/projetos.md)
- A disciplina de cada seção agora é **escolhida no catálogo** (Configurações → Modelos de formulário). No projeto, as
  seções de disciplina não contratada ficam listadas, com **Incluir neste projeto**.

## Treinamentos em vídeo (novembro/2026)

- Nova área **Treinamentos** (menu **?** → Treinamentos, ou **Guias de uso**): vídeos curtos por setor e disciplina,
  assistidos dentro do SenaHub, com **capítulos** que pulam para o trecho e link de trecho para compartilhar.
- Cada guia de setor mostra os vídeos do setor. Detalhes em [Treinamentos](sistema/treinamentos.md).

## Card da disciplina e EAP conversam (novembro/2026)

- **Gerar a EAP pelas fases dos cards**: no Planejamento, **⋯ → Gerar EAP das disciplinas** ganhou o formato **Pelas
  fases dos cards**. A EAP nasce **Fase › Disciplina** ("Projeto Básico" › Elétrico, Incêndio…), com a fase, a
  disciplina, os responsáveis e as **datas de cada card** — sem recriar à mão o que o card já dizia. Fase acrescentada
  ao card depois entra no agrupamento que já existe. O formato **Por disciplina (modelos)** continua ao lado.
- **Aprovar o cronograma atualiza os cards**: ao aprovar (e a cada nova linha de base), cada fase do card recebe o
  início e o término **combinados** na EAP. A janela de aprovar mostra antes o que muda em cada card e avisa o que não
  bate (responsável que não é do card, fase que o card não tem, fase sem linha na EAP). Fase entregue, aprovada ou
  reaberta fica com a data que tem.
- **Depois de aprovado, a data da fase só muda pela EAP**: no diálogo de etapas ela aparece travada, com o motivo e o
  link **Abrir planejamento**. Percentual e situação seguem livres.
- O item **Aplicar ao projeto** do **⋯** do Planejamento saiu: a aprovação faz isso agora. Detalhes em
  [Planejamento](projetos/planejamento.md) e [Etapas da disciplina](projetos/etapas-e-pagamento-por-fase.md).

## Pausa numa atividade do cronograma (novembro/2026)

- Agora dá para **dividir uma atividade com uma pausa**: "depois de 3 dias ela para e continua em 20/10". Faça isso no
  painel da linha da **EAP** (seção **Pausas**) ou clicando na barra em **Recursos → Por pessoa** (**Pausar a partir de…**).
- A barra aparece **em pedaços**, com um vão tracejado. As **horas da atividade não mudam**, mas nos dias de pausa a pessoa
  não conta hora na carga nem nos conflitos, e a atividade **não é sugerida no ponto**.
- Vale **também no cronograma aprovado**, sem abrir revisão e sem mexer na linha de base: o término se move e o desvio
  mostra o atraso. Arrastar o segundo pedaço muda a data de retomada.
- O **Excel da EAP** ganhou a coluna **Pausas**. Detalhes em [Planejamento](projetos/planejamento.md#dividir-uma-atividade-com-pausa).

## Equipe do projeto sem papel (novembro/2026)

- A janela **Equipe do projeto** não pede mais o papel de cada pessoa: é só escolher quem faz parte.
- Quem coordena o projeto passou a ser quem tem o **perfil de acesso Coordenador** e enxerga o projeto. Quem tem
  acesso a todos os projetos coordena todos e recebe os avisos de coordenação de cada um.

## Horas da tarefa mais fáceis de preencher (novembro/2026)

- **Perfil sem pessoa também ganha horas automáticas**: "(perfil) Projetista" numa tarefa de 10 dias já entra com 80 h.
  Quando alguém é escalado no mesmo papel, a pessoa **ocupa a vaga do perfil** e as horas passam a ser dela.
- O campo de **horas** aparece já no **Adicionar** do painel da linha: vazio = automático, número = fixo.
- **Digitar 0** liga a conta automática também nas atribuições antigas que estavam em 0 h.
- A faixa do cronograma mostra **"N atividades sem hora"** separando as **sem ninguém escalado** das **com gente mas
  sem horas**, com **Ver na tabela** e o atalho de preencher com o responsável da disciplina. O aviso de aprovar diz o
  mesmo.

## Completar a equipe na linha de base (novembro/2026)

- Dá para **aprovar o cronograma sem ter a equipe toda** e incluir as pessoas depois: quem já está escalado conta na
  carga desde a aprovação, e quem entra depois também ganha o card e entra na carga na hora. As datas não mudam.
- Novo botão **Completar equipe** na faixa do cronograma aprovado (quem aprova o cronograma): atualiza **só as horas e o
  custo** da linha de base com a equipe de hoje, **só nas atividades que ainda não começaram**. Início, término e
  duração combinados continuam os mesmos, sem versão nova. Pede o motivo e fica registrado. Assim quem entrou depois
  não aparece como estouro no orçado nem no Valor Agregado.

## Conta de obra no portal (novembro/2026)

- A construtora ou o engenheiro da obra (ou alguém do cliente que cuida só da obra) agora pode ter **login próprio no
  portal**. A conta de obra vê **só a pasta "Liberado para obra"** das obras marcadas — sempre na revisão que vale —, as
  ARTs e o **modelo 3D** liberado, para ver e baixar. Nada de financeiro, contratos, conversa ou da pasta Compartilhado.
- Crie em **Configurações → Usuários → Nova pessoa**, tipo de acesso **Obra**: empresa, obras (podem ser de clientes
  diferentes) e, se quiser, **Acesso até** o fim da obra. Tirar uma obra da lista corta o acesso na hora.
- Quem baixou e quem viu cada prancha fica no histórico do documento. Na aba **Cliente** do projeto, a seção **Acesso de
  obra** mostra quem tem acesso e o último acesso.
- A pessoa de obra recebe de manhã um **resumo** quando uma prancha foi liberada, substituída ou retirada de obra.

## Recesso em período nos feriados (novembro/2026)

- Em **Configurações → Feriados**, o campo **Quando** ganhou **Período (recesso)**: informe de quando até quando e o
  nome (ex.: "Recesso de fim de ano"). Cada dia vira não útil no ponto, na escala, no banco de horas e no cronograma.
- Feriados que já estão no meio do período (Natal, Ano-Novo) ficam como estão. Na lista, o recesso aparece numa linha
  só e sai inteiro com um clique.
- O cartão do início avisa "Hoje é recesso" (e "Amanhã é recesso") em vez de chamar o recesso de feriado.
- O recesso não mexe no dia útil do salário nem na regra de início de férias CLT, porque não é feriado legal.

## Esqueci minha senha pelo e-mail (novembro/2026)

- Na tela de login, **Esqueci minha senha** agora envia um **link por e-mail** para você criar a senha nova sozinho,
  sem esperar a administração. O link vale por **1 hora** e só uma vez.
- A senha só muda quando você abre o link e escolhe a nova: se alguém pedir o link com o seu e-mail, nada acontece
  com a sua senha. Ao salvar, você sai do SenaHub em todos os aparelhos e entra de novo com a senha nova.
- Sem acesso ao e-mail? O administrador continua podendo redefinir a senha pela tela de usuários.
- Na tela de **Usuários**, o menu da pessoa ganhou **Enviar link de nova senha** (também para vários de uma vez).
  O antigo "Redefinir senha" agora se chama **Gerar senha temporária**. A senha de um superusuário só é mexida por
  outro superusuário.
- O texto do e-mail pode ser ajustado em **Configurações → E-mails** (grupo **Acesso**).

## Parceiros externos (novembro/2026)

- Em **Recursos**, a nova aba **Parceiros externos** cadastra quem executa a etapa de terceiro fora da casa (nome e
  disciplina). Quem gere Recursos cadastra, arquiva e exclui.
- Na EAP, a etapa de terceiro ganha a escolha do parceiro: "Externo: Eqp. Climatização". Externo sem nome continua
  valendo.
- Em **Recursos → Por pessoa**, cada parceiro tem uma faixa própria, só com os prazos: sem horas, sem carga e sem alerta.

## Planejamento geral (novembro/2026)

- O **Planejamento** ganhou duas abas: **Planejamento geral** e **Projetos individuais** (os cartões de sempre). O
  Planejamento geral substitui o antigo Cronograma geral.
- Ele junta todos os cronogramas numa tabela e num Gantt, aprovados e rascunhos (o rascunho em cinza). Os projetos abrem
  recolhidos e você escolhe ver a tabela, o Gantt ou os dois.
- Quem passa da jornada num dia aparece em vermelho na coluna Responsável, e o dia fica marcado na barra. Clicar na
  pessoa abre a faixa dela em Recursos → Por pessoa. É só para ver: a data muda dentro do projeto ou arrastando em
  Recursos.
- Filtros por projeto (vários), disciplina, pessoa, aprovado ou rascunho e período, com a contagem de projetos na tela.
- A aba é de quem vê Recursos.

## Arrastar na tela por pessoa (novembro/2026)

- Em **Recursos → Por pessoa**, quem monta cronograma agora **arrasta a barra**: para o lado muda o início (no rascunho ou
  com a revisão aberta), para a faixa de outra pessoa troca a pessoa (livre também no aprovado), e da faixa "Tarefas sem
  ninguém" para alguém atribui a tarefa. Sempre com confirmação; as predecessoras são respeitadas e, quando há datas
  fixadas depois, a tela pergunta se elas andam junto.
- Clicar numa barra abre um painel que faz o mesmo sem arrastar.
- Quando quem mexe não coordena o projeto, a coordenação é avisada.

## Aviso de conflito ao registrar o andamento (novembro/2026)

- Ao registrar uma **data real** ou a **Data de Status** no cronograma, se isso empurrar alguém para cima de outro
  cronograma, abre na hora o aviso **"conflito de recurso"**, com a pessoa, os dias e as tarefas dos dois lados. Lista
  também os rascunhos afetados.
- A **coordenação do outro projeto**, se ele estiver aprovado, recebe uma notificação para decidir se abre "Revisar
  planejamento". Nenhuma data muda sozinha. Só conflito novo avisa; o % concluído não dispara.
- Quem não quiser receber desliga em **Preferências → Conflito de recurso no cronograma**.

## Recursos por pessoa (novembro/2026)

- Em **Recursos**, a nova aba **Por pessoa** mostra, numa linha do tempo, tudo o que cada pessoa faz em todos os
  cronogramas: barras na cor de cada projeto, rascunho em cinza, o dia acima da jornada em vermelho e, no fim, as tarefas
  sem ninguém. Escala em dias ou semanas, filtros por disciplina, cronograma e pessoa. Só leitura.
- No aviso de conflito do cronograma, **Ver na tela por pessoa** abre a faixa da pessoa na semana do conflito.

## Horas automáticas e conflito de recurso por dia (novembro/2026)

- Quem entra numa tarefa para executá-la já recebe as **horas previstas** ("h (auto)"): a tarefa tem dias úteis × 8 h, e o
  total se divide pela jornada e pela dedicação de cada pessoa. Digitar as horas fixa o valor; digitar 0 volta ao
  automático. As atribuições que já existiam ficam como estavam.
- No painel da linha da disciplina, a nova seção **Dedicação na disciplina** diz quanto cada responsável se dedica
  àquela disciplina do projeto. O padrão do cadastro de Recursos não muda.
- O **conflito de recurso** do cronograma passou a ser **por dia**, e o rascunho também enxerga os outros rascunhos. Na
  coluna Recursos, o nome de quem está em conflito fica em vermelho.
- Cada projeto ganhou uma **cor** (automática, ou escolhida em **Editar projeto**), que vai aparecer nas próximas telas
  de Recursos.

## Ajustes no cronograma (novembro/2026)

- No cronograma em rascunho, a célula **Término** do marco agora pode ser editada. Como o marco é uma data só, o
  término digitado vira também o início (com o alfinete de **data fixada**), igual a digitar o início.
- A barra de estrutura (recuar, avançar, mover, copiar, colar, excluir) ganhou uma linha própria, logo abaixo da barra
  de ferramentas, com quantas linhas estão selecionadas e, à direita, **Larguras padrão**.

## Conflito de recurso no planejamento (novembro/2026)

- A faixa do cronograma mostra **"N conflitos de recurso"** quando alguém com horas neste projeto passa da capacidade
  numa semana, somando os outros projetos. Clique para ver quem, em que semana, quantas horas aqui e em cada projeto.
- **Ver na tabela** filtra as tarefas deste projeto que causam a carga.
- Em **rascunho**, o projeto já conta como se estivesse aprovado: dá para ajustar antes de aprovar. Ao clicar em
  **Aprovar cronograma**, a confirmação lista os conflitos e pergunta se quer aprovar assim mesmo. Nada é bloqueado e
  nenhuma data muda sozinha.

## 100% sem datas conclui como planejado (novembro/2026)

- No **Gantt de Controle**, marcar **100%** numa tarefa sem datas reais agora **conclui** a tarefa e preenche o
  **início real** e o **término real** com as datas da **linha de base** — como se tudo tivesse ocorrido como
  planejado. Sem linha de base, valem as datas previstas.
- Se a tarefa terminou antes do previsto (a linha de base termina depois de hoje), o término real fica **hoje**.
- Vale na célula **%**, no painel da linha e em **Atualizar tarefa**. Para baixar o % de uma tarefa concluída, use
  **Atualizar tarefa → Reabrir**.
- As tarefas que já estavam em 100% sem datas foram concluídas da mesma forma na atualização.

## Agenda no portal do cliente (novembro/2026)

- O portal ganhou o card **Agenda**: as datas combinadas em contrato (assinatura, entregas, prazo do projeto, fim da
  vigência) e as **reuniões** marcadas pela coordenação, com dia, hora e link.
- Cada entrega mostra a data **Combinada** e a **Previsão atual**, com os dias de diferença. A coordenação pode escrever
  uma **nota** explicando o motivo quando a previsão muda.
- Na aba **Cliente** do projeto, a coordenação **agenda, remarca e cancela** reuniões, importa a ata da reunião
  já ligada a ela e escreve as notas dos marcos.
- O cliente é avisado no **resumo diário** que já existe: reunião marcada, remarcada ou cancelada, lembrete na véspera,
  entrega próxima e previsão alterada. Nenhum e-mail novo.

## Atas de reunião no portal do cliente (novembro/2026)

- Na aba **Cliente** do projeto, a coordenação cola (ou anexa) as anotações do Gemini de uma reunião. O sistema separa
  decisões e próximas etapas; a coordenação revisa e publica a ata no portal.
- O cliente responde **Li e concordo** ou **Tenho observações**. Com observações, a coordenação publica uma versão
  corrigida para ele confirmar de novo; as versões ficam guardadas.
- As tarefas da equipe viram **Tarefas** do SenaHub; as do cliente aparecem no portal em **Pendências suas**, que ele
  marca como feitas e a coordenação confere ou reabre. As decisões entram na lista **Decisões** do projeto.

## Aprovação formal da entrega pelo portal do cliente (novembro/2026)

- Na aba **Cliente** do projeto, a coordenação envia ao cliente um pedido de **aprovação de entrega** com os arquivos
  das Entregas. O cliente responde no portal: **Aprovo**, **Aprovo com ressalvas** ou **Não aprovo**. A resposta fica
  registrada com o nome, a data e a lista exata dos arquivos.
- Resposta dada fora do portal pode ser **registrada pela coordenação**, com comprovante. Uma resposta errada pode ser
  **anulada** com motivo; ela continua visível, riscada.
- O pedido pode ser ligado a uma parcela do contrato: em **Parcelas a faturar**, a parcela mostra se o cliente já
  aceitou. O financeiro continua decidindo quando faturar.

## Conversa com a coordenação no portal do cliente (novembro/2026)

- A página do projeto no portal ganhou o card **Fale com a coordenação**: o cliente escreve para a equipe, anexa até 5 arquivos por mensagem e vê a resposta aparecer na hora, sem recarregar. A chave **Avisar por e-mail** desliga só o e-mail; o sino continua.
- No escritório, o projeto ganhou a aba **Cliente** (só para a coordenação), com a mesma conversa. No **⋯** de cada mensagem, **Marcar como decisão do cliente** (com um resumo opcional) coloca a decisão na lista **Decisões** do portal, com a marca **Registrada pela coordenação**.
- Em **Projetos**, o botão **Mensagens de clientes** mostra as conversas aguardando resposta. O **Guia de uso** e as exportações foram para o menu **⋯**.
- Quando o cliente escreve, a coordenação recebe um aviso no sino e, no máximo, um e-mail por conversa até ler. Dá para desligar em **Preferências → Mensagens de clientes no portal**.

## Contratos agora podem ser assinados pelo portal do cliente (novembro/2026)

- No **Jurídico**, a versão atual de um contrato de cliente ou aditivo ganhou o botão **Pedir assinatura no portal**. O cliente recebe um aviso no sino e por e-mail e assina na página do projeto, no card **Contratos**.
- Cada versão mostra a situação do pedido (**Aguardando o cliente**, **Assinado pelo cliente**…) e dá para **Cancelar pedido**. Quando o cliente assina, quem pediu recebe um aviso.
- Enviar uma versão nova faz o pedido antigo deixar de valer — é só pedir de novo na versão nova.
- O link público continua funcionando para quem não usa o portal.

## Briefing do projeto agora pode ser preenchido no portal do cliente (novembro/2026)

- Na aba **Inputs** do projeto, o cartão **Portal do cliente** pede o formulário ao cliente: ele recebe um aviso no sino e por e-mail e preenche na página do projeto no portal, sem precisar do link.
- A equipe vê o aviso de preenchimento e quando o briefing fica completo. **Encerrar** fecha o preenchimento (portal e link param de gravar) e **Reabrir** libera de novo.
- O link público continua funcionando para quem não usa o portal.

## Pranchas na orientação certa e linhas traço-ponto completas no visualizador de PDF (novembro/2026)

- Prancha que o arquivo PDF manda abrir **deitada** agora abre deitada no visualizador, como no leitor de PDF do
  navegador. Antes ela abria em pé e era preciso usar **Girar 90°** para ler. O **Girar 90°** continua lá e gira a
  partir dessa orientação.
- Os apontamentos feitos nessas pranchas foram levados para o lugar certo: aparecem sobre o mesmo ponto da folha na
  tela e no **PDF carimbado**, que antes podia sair com o pino em outro lugar.
- Nas pranchas exportadas do CAD, as linhas **traço-ponto** (eixos, linhas de centro, contornos de circuito) agora
  mostram o **ponto** entre os traços. Antes o visualizador mostrava só os traços, e a linha parecia um tracejado
  simples.

## Enviar apontamentos devolve a prancha para ajustes (novembro/2026)

- Ao **enviar os apontamentos** de uma prancha **em análise**, a revisão volta sozinha para **em andamento**: o
  projetista já pode mandar a correção, sem a coordenação precisar clicar em **Devolver para ajustes**. O histórico
  do documento registra quem enviou e quantos apontamentos foram, e o aviso dos apontamentos diz que a revisão
  voltou para ajustes.
- Só o **envio** devolve: apontamento em rascunho não muda nada. Revisão **bloqueada** continua em análise, e o
  sistema avisa para devolver à mão depois de remover o bloqueio.
- Quer publicar **com** apontamentos em aberto (projeto que permite)? Publique antes de enviá-los.

## Início real pelo ponto e "falta o término real" (novembro/2026)

- **Início real automático:** ao bater o ponto (ou abrir o apontamento) escolhendo o card de uma atividade do
  cronograma, o dia da **primeira hora apontada** vira o **início real** dela. Só preenche quando está vazio: a data
  que a coordenação digitou continua valendo e pode ser corrigida a qualquer momento.
- **Célula amarela no Gantt de Controle:** quando a atividade seguinte (vínculo término → início) já começou e a
  anterior está sem **término real**, a célula **Térm. real** da anterior fica amarela, com uma **data sugerida** — o
  último dia com hora apontada nela. Clique e tecle **Enter** para confirmar, ou digite outra data. Nada é concluído
  sem confirmação.
- Quem só consulta o cronograma não vê o amarelo: ele aparece para quem registra o executado.

## Datas reais direto no Gantt de Controle (novembro/2026)

- No **Gantt de Controle**, o **início real** e o **término real** agora se digitam na própria tabela, sem
  abrir o diálogo da tarefa. Vale a mesma permissão de quem já registra o executado.
- Informou só o término? O sistema usa o início previsto (ou o próprio término) como início. Marco tem
  uma data só. O calendário não deixa escolher dia depois de hoje.
- **Tab** e **Enter** andam pelas células das datas reais. Reabrir uma tarefa concluída continua sendo
  pelo **%** (Atualizar tarefa), não pela data.
- Continua funcionando com o cronograma aprovado.

## Administrador pode enviar para análise com exceção (novembro/2026)

- Na pasta do projeto, só o **administrador** pode enviar uma revisão para análise **sem** as conferências
  de nome, descrição e carimbo, informando o **motivo**. Quem não é administrador não vê essa opção.
- As travas de arquivo continuam: sem arquivo, desenho sem PDF e arquivo idêntico ao da revisão anterior
  seguem barrando o envio.
- O motivo e o que foi dispensado ficam no histórico do documento.

## Avisos de prazo no dia certo (novembro/2026)

Alguns avisos diários do sino erravam o dia por causa do fuso horário. Agora cada um sai uma vez,
no dia que o título diz:

- **Prazo de disciplina** (7, 3 e 1 dia antes): saía **um dia antes** do que dizia (o "prazo em 7
  dias" chegava 8 dias antes). Agora sai um dia depois do que saía, no dia certo.
- **Licitação** (15, 7 e 1 dia antes), **cotação** (3 e 1 dia antes) e **acesso do cofre** (90, 30
  e 7 dias antes): saíam **duas vezes**, um dia antes e no dia certo. Agora só no dia certo.
- **Cotação com fornecedor sem resposta**: saía já no dia do prazo, quando o fornecedor ainda podia
  responder. Agora sai no dia seguinte ao prazo.
- **Recebimento vencido (D+1)**, sino interno do financeiro: saía no próprio dia do vencimento,
  quando o recebimento ainda não estava atrasado. Agora sai no dia seguinte ao vencimento, como o
  nome diz. O **e-mail de cobrança ao cliente** não muda: ele já saía no dia certo.
- Avisos de **vigência e garantia de contrato** já saíam no dia certo e continuam iguais.
- No primeiro dia depois da atualização, um aviso de prazo de disciplina pode chegar repetido uma
  vez (ele já tinha saído, adiantado, na véspera).

## Prazos de vencimento das certidões (novembro/2026)

- Em **Certidões**, botão **⋯** do topo → **Prazos de vencimento**: escolha a partir de quantos
  dias antes a certidão aparece como **Vence em breve** e em quais dias sai a notificação.
- Até agora era fixo: 30 dias para "Vence em breve" e avisos com 30, 15 e 7 dias. Continua assim
  enquanto ninguém mudar.
- Correção: o aviso "vence em 30 dias" saía um dia atrasado na conta, para a certidão que vencia
  em 31. Agora sai no dia certo.
- **Exportar** e **Gerenciar tipos** também foram para o **⋯** do topo.

## Status da disciplina pelas fases (novembro/2026)

- Disciplina com etapas (EP, BS, EX…) não tem mais o status escolhido à mão: ele **vem das fases**. Acabou
  o card com a disciplina "Em revisão" e a fase "Aguardando" ao mesmo tempo.
- Todas as fases aguardando → **Aguardando**; alguma andando → **Em andamento**; todas entregues ou
  aprovadas → **Entregue**; todas aprovadas → **Aprovado**; alguma em revisão → **Em revisão**.
- Para mudar o status, mude a fase: **Enviei os documentos**, o diálogo **Etapas** ou **Aprovar**.
- **Reabrir** a disciplina e **enviar apontamentos** levam a fase do documento para Em revisão. Reaprovar
  não gera pagamento novo.
- Aprovar a disciplina inteira de uma equipe só CLT agora aprova as fases também.
- Disciplina sem etapa continua como era.

## Importar extrato do banco já categorizado (novembro/2026)

- Em **Financeiro → Mais → Importar planilha**, a opção **Criar cadastros que não existirem** vem
  desmarcada: categoria, conta, forma ou centro que não existem viram erro na linha, em vez de
  virar cadastro novo. Marque só para migrar do Meu Dinheiro.
- Colunas novas: **Projeto** (código), **Sócio** e **Nº documento**. A categoria aceita o código
  do plano de contas.
- A conferência mostra todas as linhas, paginadas, com filtros (só com erro, só cadastros a criar,
  só duplicadas).
- Com a opção desmarcada, o importador também recusa: cadastro inativo, linha paga sem conta,
  linha paga com data futura e transferência sem conta de destino.
- Folha CLT: as folhas de competência anterior a 10/2026 foram lançadas no Financeiro pelo extrato
  e **não fecham** mais (fechar criaria as contas em dobro). O botão aparece desabilitado com o
  motivo. Uma folha dessas que já esteja fechada também não reabre.

## Projeto novo nasce no padrão de nomenclatura mais atual (novembro/2026)

- Todo projeto novo — criado na tela, pelo aceite de proposta, importado de licitação ou duplicado — nasce na versão do padrão de nomenclatura **publicada mais recente**, a mesma que aparece como "vigente" em Configurações → Disciplinas e nomenclatura → Versões. A cópia de um projeto não herda mais o padrão do original.
- A versão deixou de ter o campo "Vigente a partir de": publicar é o que a torna vigente.
- O formulário de projeto novo só oferece as disciplinas válidas no padrão atual.

## Certidões e cronograma: título do link e horas que não somem (novembro/2026)

- **Certidões — título do link público:** ao compartilhar, dê um título ao link (ex.: "Licitação Prefeitura X") para lembrar para quem ele foi. Só a equipe vê o título. Na lista do diálogo, uma bolinha mostra a situação de cada certidão: vermelha (vencida), amarela (vence em breve) ou verde (válida).
- **Cronograma — horas no agrupamento:** se uma tarefa já tinha horas apontadas no ponto e depois ganhou tarefas dentro dela, essas horas continuam contando no **Trab. real** e no **Custo real** dela.
- **Briefing:** ao enviar, o formulário avisa quando uma resposta não foi gravada porque a pergunta saiu do formulário — recarregue a página para ver a versão atual.

## Formulários do briefing: pergunta condicional, padrão por cliente e opções renomeadas (novembro/2026)

- **Pergunta condicional:** no editor de modelos, uma pergunta pode aparecer só quando outra (de escolha) tiver certa resposta — por exemplo, "Como aquecer?" só se "Terá piscina?" for Sim. Escondida, ela não é exigida e a resposta já dada fica guardada.
- **Formulário padrão do cliente:** na ficha do cliente, o cartão **Formulário de briefing** define o modelo dos projetos dele que não escolheram um próprio.
- **Renomear uma opção** (ex.: "Solar" para "Solar térmico") agora atualiza as respostas já dadas, em vez de deixá-las com o texto antigo.

## Competências do projeto e números das calculadoras (novembro/2026)

- **Competências que o projeto precisa:** agora ficam na **Visão Geral do projeto** (cartão novo). Quem gere o projeto adiciona a competência e o nível mínimo, e o cartão mostra quantas pessoas já cobrem — com a lacuna em destaque. O aviso de lacuna do painel de Gestão de pessoas abre esse cartão.
- **Calculadoras de Ferramentas:** os números das telas, das memórias de cálculo (PDF, Word, Excel) e dos alertas passaram a usar **vírgula** como separador decimal (por exemplo, 5,64 kW), como no resto do sistema.

## Modelos de formulário do briefing (novembro/2026)

- **Editor de formulários:** em Configurações → **Modelos de formulário** dá para montar o briefing do cliente com os tipos de
  pergunta que você quiser (sim/não, escolha única, lista, caixas de marcação, texto, parágrafo), obrigatória ou não.
- **Arrastar para reordenar** seções, perguntas e opções, e **pré-visualizar** como o cliente vê.
- **Vários modelos:** crie um modelo por perfil de cliente e escolha o modelo de cada projeto na aba Inputs. Quem não escolhe usa o modelo padrão
  (o briefing de sempre).

## E-mail de acompanhamento ao cliente (novembro/2026)

- **Novo botão no ⋯ de Arquivos:** **E-mail de acompanhamento** envia ao cliente do projeto uma lista do que já foi enviado
  a ele, escolhida por você, com uma observação opcional.
- **Conversa só:** cada e-mail responde ao anterior (mesmo assunto), então a caixa do cliente mostra tudo junto. Você recebe uma
  cópia oculta e as respostas do cliente chegam para o seu e-mail.
- **Ainda não avisados:** o sistema separa o que nenhum e-mail anterior listou e deixa já marcado.
- **Registro:** cada envio fica guardado no projeto. O texto é um modelo editável em Configurações → E-mails.

## Recursos: tela só de leitura, com filtros (novembro/2026)

- **Só leitura:** a tela de **Recursos** deixou de alocar pessoa por projeto. Ela mostra a **capacidade × carga** de cada
  pessoa, calculada das **EAPs** dos projetos, com a sobrecarga em vermelho. Para mudar a carga, edite a EAP.
- **Filtros novos:** buscar pessoa pelo nome, filtrar por **disciplina** e mostrar **só sobrecarregados**, além do projeto e da janela.
- **Selo "sem cronograma":** quem está num projeto ativo sem cronograma aprovado ganha um aviso (sem somar horas), com link para a EAP.
- **Sugestões de sobrecarga:** continuam na Carga planejada, só como leitura, com o link para abrir a EAP.
- **Habilidades:** saíram desta tela; ficam no RH.

## Cronograma: % na execução, colunas do realizado e visão Variação (novembro/2026)

- **Atualizar tarefa registra o %:** quem acompanha o cronograma agora informa o **% concluído** de qualquer tarefa
  no mesmo lugar das datas reais, sem precisar da permissão de montar a EAP — útil em tarefa geral ou de terceiro e
  em projeto antigo. **100% só com o término real**: marcar 100% não diz quando terminou.
- **Tarefa de terceiro com valor:** na tarefa com o recurso **Externo**, quem vê o financeiro informa **quanto ela
  custou**; o valor vira o Custo real dela.
- **Colunas do realizado no Controle:** **Iníc. real**, **Térm. real**, **Dur. real**, **Dur. rest.** (0 em vermelho
  quando o prazo já passou), **Trab. real** (horas do ponto) e **Custo real** (horas × custo/hora, ou o valor do
  terceiro; "parcial" quando falta o custo/hora de alguém). Trab. e Custo real aparecem desligando **Compacta**.
- **Visão Variação:** ao lado de Gantt e Controle, só a comparação com a linha de base — Início, Término, as datas
  da base e a variação de início e de término em dias.

## Refinos da EAP: disciplina do agrupamento, datas com calendário e Gantt de controle (outubro/2026)

- **Disciplina do agrupamento leva o que está dentro:** ao trocar a disciplina de uma tarefa-mãe no painel da linha, as
  linhas de dentro (inclusive as sem disciplina) vão junto. O sistema mostra quantas linhas serão trocadas e só grava se
  você confirmar. Responsáveis, ponto, horas e cards já lançados ficam; a linha que ficar sem ninguém recebe o
  responsável da disciplina nova. **Ctrl+Z** desfaz tudo de uma vez. Tirar a disciplina do agrupamento não leva as de
  dentro, e com o cronograma aprovado a troca segue bloqueada.
- **Datas da grade da EAP:** em **Início** e **Término** dá para **digitar** (as barras entram sozinhas: `05112026` vira
  `05/11/2026`), **colar** (`5/11`, `5/11/26`, `2026-11-05`) ou **escolher no calendário**, pelo ícone ao lado do campo.
  As regras não mudaram; o calendário não marca feriados.
- **Gantt de controle:** a barra da linha de base (cinza) e a de execução agora têm a mesma espessura, uma sobre a outra.
  Linhas sem linha de base mostram só a execução.

## Papéis Gerente e Analista, aba Problemas e atalho de Avisos (outubro/2026)

- **Equipe do projeto:** os papéis agora incluem **Gerente** e **Analista**, além de Coordenador, Projetista, Apoio,
  Estagiário e Consultor externo. O papel aparece ao lado do nome na **Visão Geral**.
- **Aba Problemas em cada projeto:** lista, por disciplina, os apontamentos já enviados nas pranchas, com filtros
  (**Em aberto**, **Aguardando verificação**, **Encerrados**, severidade e tipo). Dá para **assumir**, **resolver**,
  **fechar** ou marcar **não procede** direto na linha (botão direito ou **⋯**), responder à conversa e abrir a prancha
  na versão vigente. Rascunhos de outras pessoas não aparecem.
  Projetos com as abas em ordem personalizada veem **Problemas** no fim da lista até reorganizarem.
- **Atalho de Avisos no topo** (computador): um ícone de megafone ao lado do sino leva direto à tela **Avisos**. Um
  pontinho vermelho acende quando chegou um aviso nos últimos 3 dias que você ainda não viu, e some ao abrir a tela.

## Arquivos exigidos por tipo de documento (outubro/2026)

- Em **Configurações → Nomenclatura → Tipos**, cada tipo diz **quais arquivos a publicação exige**: DWG, PDF, Excel, Word ou
  "Word ou Excel" (qualquer um dos dois). Antes só dava para exigir ou não o DWG.
- **Ponto de partida:** todo tipo exige o PDF; os que já exigiam DWG passam a exigir DWG e PDF; a lista de quantitativo exige só
  o Excel; os memoriais, Word ou Excel e PDF. Ajuste no **⋯** da linha do tipo.
- Se faltar arquivo, a publicação é recusada dizendo exatamente o que falta. O modelo IFC continua dispensado.

## Planejamento mais limpo e painel da linha (outubro/2026)

- **Mais espaço para o cronograma:** o título do projeto subiu para a barra do topo, com **Nova tarefa** e o **⋯** (onde ficam
  exportar, reagendar, herdar responsáveis, aplicar ao projeto, salvar como modelo e apagar a EAP). A saúde, a situação do
  cronograma, a Data de Status, o início e o custo cabem numa **faixa de uma linha**, e filtros, período e escala numa **barra
  só**. A tabela ocupa o resto da tela.
- **Saúde do cronograma** abre num painel ao lado, com os achados (e **Ver na tabela** para filtrar as linhas), o comparativo com
  a linha de base e as versões dela.
- **Indicadores:** o Valor Agregado e o Plano × real agora são uma visão, ao lado de Gantt e Controle.
- **Painel da linha** no lugar da janela de editar tarefa: a tabela continua à vista, as setas passam para a linha de cima ou de
  baixo, as datas se editam como na tabela, o andamento tem botões de 0 a 100%, a lista de predecessoras mostra só as da linha e
  **um Salvar** grava tudo de uma vez — um passo só no Ctrl+Z.

## EAP: datas na tabela e salvar como modelo (outubro/2026)

- **Digite o início ou o término** direto na tabela da EAP. O **término** recalcula a duração em dias úteis; o **início** fixa a
  tarefa naquela data (alfinete). Se o cronograma não consegue começar na data pedida, o aviso diz a data real.
- **Mudar o início do projeto** agora pergunta, quando há tarefas de data fixada, se elas **andam junto** (os mesmos dias úteis)
  ou **ficam onde estão**.
- **Salvar como modelo:** a EAP de um projeto vira um modelo para os próximos — com estrutura, durações, marcos e predecessoras,
  sem pessoas, horas nem datas fixadas.
  [Saiba mais](projetos/planejamento.md#datas-direto-na-tabela)

## EAP: várias linhas de uma vez (outubro/2026)

- **Selecione e aja.** Na EAP, **Ctrl+clique** soma linhas e **Shift+clique** pega um intervalo. A barra de estrutura
  (setas para avançar, recuar e mover, mais copiar, colar e excluir) age em todas de uma vez, e um Ctrl+Z desfaz o lote.
- **Novas tarefas:** cole uma lista (do Excel, por exemplo) e crie dezenas de tarefas de uma vez, com a duração.
- **Copiar um agrupamento inteiro** (com as subtarefas e as predecessoras entre elas) para outro lugar da EAP.
- **Predecessoras numa árvore:** escolha clicando, sem digitar o código; as opções que não valem aparecem apagadas,
  com o motivo.
  [Saiba mais](projetos/planejamento.md#várias-linhas-de-uma-vez)

## EAP: desfazer com Ctrl+Z (outubro/2026)

- **Errou? Desfaça.** Na EAP do planejamento, o botão **Desfazer** e o atalho **Ctrl+Z** voltam a última mudança do
  plano que você fez — inclusive uma exclusão: o agrupamento volta com as subtarefas, as predecessoras e as
  pessoas. Guarda os 20 últimos passos de cada pessoa, em cada projeto.
  [Saiba mais](projetos/planejamento.md#desfazer-ctrl-z)

## EAP: disciplina da linha e fase no card (outubro/2026)

- **Linha nova nasce na disciplina certa.** Ao inserir uma linha na EAP, ela agora recebe a disciplina do
  **agrupamento** em que entra, e não a da linha ao lado. Antes, uma "Visita técnica" inserida ao lado de uma
  linha de Hidrossanitário nascia como Hidrossanitário, com o responsável dessa disciplina.
- **Aviso e correção.** O verificador do cronograma avisa quando uma linha está numa disciplina diferente da
  do agrupamento, e o botão **Usar a disciplina do agrupamento** corrige.
  [Saiba mais](projetos/planejamento.md#saúde-e-verificador)
- **Fase no card.** O card da tarefa gerado da EAP mostra a fase antes do nome ("BS · Modelagem"), para a mesma
  disciplina em fases diferentes não aparecer duas vezes igual no quadro e no ponto.

## Compatibilização: tirar modelos da lista (outubro/2026)

- **Lista de disciplinas mais curta.** Na aba Compatibilização, o coordenador ou o administrador pode tirar
  um modelo da compatibilização pelo olho riscado ao lado dele. O modelo sai do painel, da comparação de
  versões e do IFC federado, mas continua na aba Arquivos; a revisão nova do mesmo arquivo continua fora.
  Para trazer de volta, use **Fora da compatibilização**, no fim do painel.
  [Saiba mais](projetos/compatibilizacao.md#tirar-um-modelo-da-compatibilização)

## Arquivos: envio ao cliente, "Em revisão" e descrição do carimbo (outubro/2026)

- **Publicar já envia ao cliente.** A revisão publicada entra na pasta Compartilhado na hora. O administrador
  pode desligar por projeto em Arquivos, ⋯, Ciclo dos documentos.
- **Marcar em revisão.** Quando o cliente pede mudança numa prancha publicada, a coordenação marca a revisão
  e informa o pedido. A R00 continua com o cliente e na obra, com a etiqueta "Em revisão", e os responsáveis
  da disciplina são avisados. A etiqueta sai sozinha quando a revisão nova é publicada, ou em "Cancelar
  revisão". Há um filtro "Em revisão" em Arquivos.
- **Descrição lida do carimbo.** Da R01 em diante, o Enviar para análise lê o que mudou na tabela de revisões
  do carimbo e recusa linha vazia ou genérica ("REVISÕES"). Se a leitura errar, o projetista marca "O
  carimbo foi lido errado" e digita a descrição; a coordenação vê que foi digitada.
- **Códigos com sublinhado** (como `2558_HDR_EX_6001_DTC`) passam a ser conferidos no carimbo.

## Arquivos: planilhas, memoriais e confirmação no envio em lote (outubro/2026)

- **Planilha de quantitativos, memorial em Word e outros arquivos sem desenho** podem ser enviados para
  análise sem PDF. O PDF continua obrigatório quando a revisão tem DWG, DXF ou RVT.
- **Documento sem tipo e sem DWG** (comum quando o projeto segue a nomenclatura do cliente) publica com uma
  confirmação: "este documento não precisa de DWG". Fica registrado no histórico. Documento cujo tipo exige
  DWG continua precisando dele.
- **Envio e publicação em lote**: quando uma revisão para no carimbo ilegível ou no DWG, o relatório de
  falhas mostra a mesma confirmação da ação de uma revisão só, e o botão envia (ou publica) só essas.

## Projetos: aba EAP (outubro/2026)

- **A EAP do projeto agora aparece numa aba própria, ao lado de Disciplinas.** É só consulta: a tabela, o
  Gantt, os filtros (atrasadas, críticas…), a Saúde do cronograma e a exportação em Excel/PDF.
- **Para mudar alguma coisa**, use o botão **Editar no Planejamento**, que abre a tela completa do cronograma.
- A aba aparece para quem já via o Planejamento; quem não vê datas do cronograma vê só a estrutura.

## Comercial × Projetos: linkar o projeto à ficha do funil (outubro/2026)

- **Projeto criado à mão agora pode ser ligado à ficha Contratado do mesmo cliente.** Na ficha, aba
  **Dados → Projetos linkados → Linkar projeto**; ou, no projeto, menu **⋯ → Linkar a uma ficha do funil**.
- **Uma prévia mostra tudo antes de gravar:** valor, área e tipo de empreendimento passam para o projeto
  **só se estiverem vazios** (nada é sobrescrito); o responsável da ficha entra como coordenador; e dá
  para resumir o histórico comercial na descrição.
- **Anexos da ficha e PDFs das propostas vão para a pasta Geral do projeto**, por cópia. Em cada arquivo
  você decide se ele também aparece em **Recebidos do cliente** para os projetistas.
- **Desfazer link** está disponível; o que já foi importado continua no projeto. As disciplinas da ficha
  não são trazidas.

## Pendências documentais (outubro/2026)

- **Tela nova para administradores: Arquivos › Pendências.** Mostra, em uma lista só, tudo o que o aviso diário
  das 06:20 ("Ciclo dos documentos: verificação diária") apontava em texto cortado: arquivo de revisão publicada
  ou arquivada que está na lixeira, revisão parada em análise além do prazo e documento com duas revisões
  publicadas. As liberações indevidas que o sistema revogou sozinho aparecem no chip "Corrigida automaticamente".
- **Cada linha explica o que fazer.** O botão "O que fazer" diz, para aquela situação, se vale restaurar o arquivo,
  publicar nova revisão, cobrar a análise ou só dispensar.
- **Dispensar com motivo.** Se foi proposital (por exemplo, limpeza de arquivos antigos), dispense a pendência, uma
  a uma ou várias de uma vez. Ela some do aviso e fica em "Mostrar dispensadas", com quem dispensou e por quê, e dá
  para desfazer. Se algo mudar naquela pendência (outro arquivo vai para a lixeira, a revisão volta para a análise),
  ela reaparece sozinha.
- **O aviso diário ficou um resumo.** Ele conta as pendências abertas por tipo e leva direto para a tela.

## Compatibilização: realinhar, conflitos e filtros (outubro/2026)

- **Realinhar IFC ficou mais completo.** Além de mover o modelo, agora dá para **girar em planta** (em graus
  ou de 90° em 90°) e **mover por pontos** (clique num ponto do modelo e depois no destino). Também dá para
  **alinhar por 2 pares** de pontos, que acerta posição e giro de uma vez, e o sistema avisa quando as duas
  distâncias não batem (escala errada ou ponto errado). A prévia aparece ao vivo, antes de gravar.
- **Desfazer e teclado.** `Ctrl+Z` desfaz e `Ctrl+Shift+Z` refaz cada passo da prévia. As setas movem 10 cm,
  `PageUp`/`PageDown` sobem e descem, `Q`/`E` giram 1° (com `Shift` ×10, com `Alt` ÷10). O cursor também
  gruda no **meio da aresta**, como no AutoCAD.
- **Aviso de modelos afastados.** Ao abrir, se um modelo está muito longe dos outros (origem exportada
  errada), o visualizador avisa e oferece o **Realinhar**. Com só dois modelos, o aviso é um só e você
  escolhe qual dos dois mover.
- **Conflitos (clash) muito mais rápidos.** A conferência pela malha, que passava de 11 minutos sem
  terminar, leva cerca de 1 minuto e meio num projeto real, com barra de progresso. Ambientes, aberturas,
  terreno, anotações e grades deixam de gerar falsos conflitos. A lista vem **agrupada por elemento**, com
  o nome do IFC e a categoria em português; você pode ignorar uma combinação de categorias e transformar um
  conflito em apontamento (só quem gere).
- **Filtros valem para todos os modelos.** Escolher um pavimento (ex.: Térreo) isola o pavimento em todas as
  disciplinas carregadas ao mesmo tempo, em vez de esconder as outras. Os pavimentos vêm ordenados pela cota.
- **Vistas padrão e corte em DXF.** O botão **Vistas** (ou as teclas 1 a 7) leva a câmera para superior,
  frontal, laterais, posterior, inferior ou isométrica. Com um corte ativo, **Exportar corte (DXF)** gera
  o desenho em milímetros, uma camada por modelo.
- **Celular.** A barra do visualizador deixou de se sobrepor e, em tela pequena, os painéis abrem como gaveta.
- Perfis em C (terças e banzos) exportados pelo CYPECAD deixam de aparecer achatados. Modelos já
  convertidos precisam de **Reconverter** para se corrigirem.

---

## Horas: Minhas horas e horas de qualquer período (outubro/2026)

- **Ponto → Minhas horas.** Nova aba com as suas horas em 7, 14 ou 30 dias, mês atual, mês anterior ou
  um intervalo livre, com total, média por dia e um gráfico por projeto. O card **Minhas horas** no
  Início leva direto para ela. Só você vê as suas horas.
- **Produtividade (coordenação e RH).** A tela mostra as horas de **qualquer período**, em ranking, com
  comparação de até **5 projetistas** lado a lado e a divisão **por projeto**, reunião e sem projeto.
  O botão direito numa linha do ranking compara, mostra por projeto ou abre o espelho de ponto.
  Quem tem a permissão de produtividade (a coordenação já tem) volta a ver essa tela no menu.
  [Saiba mais](rh-ponto/produtividade.md)

---

## Cadastro de pessoas sem "papel" e moderação do chat (outubro/2026)

- **Nova pessoa pede tipo, vínculo e perfil.** Em **Usuários**, a conta nasce com o **tipo** (equipe interna
  ou cliente do portal), o **vínculo** (contratação, setor e data de início) e o **perfil de acesso**. O
  perfil é sugerido pela contratação. A lista ganhou a coluna **Vínculo**, e o menu da linha tem **Ver
  ficha** e **Permissões desta pessoa**. O campo "Papel" saiu do sistema.
- **Sem vínculo, sem jornada.** Quem não tem vínculo ativo não controla jornada, não entra em pagamento
  nem em nota fiscal. Confira se todo mundo tem o vínculo certo.
- **Gestão de RH e moderação do chat são dadas pessoa a pessoa**, por interruptor na ficha, e só o
  superusuário concede. Quem tem a moderação lê e modera todos os canais, **menos Anotações**, que só o
  dono e o superusuário leem.
- **Novo Termo de Uso para os colaboradores (v2026-10-10).** Ele declara a moderação do chat e **exige
  novo aceite** de todos no primeiro acesso depois da atualização.
- **Ver o custo do rateio** passa a ser só do administrador, dos sócios e de quem receber a permissão.

---

## Melhorias do dia a dia (outubro/2026)

- **Projetos:** quando todas as disciplinas estão aprovadas, uma faixa pergunta se o projeto deve ser
  **concluído** (só para quem gere; "Agora não" esconde a faixa). Também há **Concluir projeto** no menu
  `⋯`, desabilitado com o motivo enquanto falta aprovação. Reativar continua desfazendo.
- **Planejamento:** o botão **Apagar EAP** limpa a EAP inteira para recomeçar com outro modelo. Só
  funciona em rascunho sem andamento: com cronograma aprovado, linha de base, linha com andamento, card
  gerado da EAP ou parcela de contrato ligada, ele fica desabilitado e diz o motivo. As fases das
  disciplinas ficam. Pede confirmação com a contagem e não desfaz.
- **Clientes:** a lista começa só com os **ativos** (há "Só inativos" e "Ativos e inativos"), e dá para
  **excluir** um cadastro que nunca teve dado nenhum (contato, projeto, proposta, lançamento…). Com dado,
  o item fica desabilitado e explica por quê.
- **Tarefas:** o card concluído deixa de mostrar prioridade e prazo em vermelho, e sai do quadro depois de
  7 dias. Ele continua na produtividade, na ficha do projeto e na busca; o filtro **Todas as concluídas**
  traz de volta.
- **Chat:** `Tab` completa a menção ativa, o aviso de mensagem nova diz se veio no privado, num grupo,
  projeto, disciplina ou canal, e a barra "Marcando:" mostra a foto da pessoa.
- **Modo foco** passa a esconder também o menu lateral, a barra do topo e as abas. `Esc` sai.

---

## Rateio por disciplina, fechamento do mês e folha no Financeiro (outubro/2026)

- **Ponto:** reunião interna ou externa pode ser **ligada a um projeto** (o custo vai para o projeto como
  reunião). Só marca horas num projeto quem é da equipe, responsável por disciplina ou tem card nele. Quem tem
  **2 ou mais disciplinas** no projeto escolhe a **tarefa** (obrigatória) para as horas irem à disciplina certa.
- **RH → Rateio de horas:** cada mês pode ser **fechado**, **reaberto** ou **recalculado** (com motivo), com
  aviso quando um mês fechado foi alterado depois. Horas e custo por projeto e disciplina, com histórico.
- **Reais só para quem pode:** o custo em reais do rateio e das disciplinas aparece para o administrador, os
  sócios e quem receber a permissão de custo; a coordenação vê as horas.
- **Folha CLT:** ao fechar, a folha lança no Financeiro o líquido, a bolsa dos estagiários, INSS, IRRF e FGTS
  (dia 20; no 13º, INSS e IRRF em 20/12), os benefícios e a taxa do IEL dos estagiários — todos **em aberto**, sem pagar. Reabrir pede motivo e guarda a versão assinada.
  A folha mostra o **custo total** e as contas lançadas.
- **Projetos:** papel do membro em lista fixa; bloco **Horas por disciplina** (orçado × planejado × realizado);
  histórico de responsáveis por disciplina; troca de contratação no meio do mês divide o custo pelos dias.

---

## Custo da hora com encargos (outubro/2026)

- O rateio de horas passa a incluir **FGTS, reservas de 13º, férias e aviso prévio, multa do FGTS, vale-transporte, vale-refeição** e a **taxa do IEL** dos estagiários.
- As tabelas ficam em **RH → Encargos da empresa**, com data de início de cada versão.
- O custo que não foi para projeto nenhum aparece como **Não alocado** no rateio do mês.
- Meses já fechados continuam com o cálculo antigo.

---

## Etapas no card da disciplina, ponto e Meu trabalho

- **Todo card de disciplina mostra as etapas** (Estudo Preliminar, Básico e Executivo — só Básico e Executivo no
  Residencial unifamiliar), cada uma com **início e fim**. A coordenação preenche as datas à mão, olhando a EAP.
- **"Enviei os documentos"**: quem é responsável pela disciplina sinaliza no próprio card que enviou tudo daquela etapa
  para análise. A coordenação do projeto é avisada, e dá para desfazer até ela aprovar a etapa.
- **Ponto:** a atividade atrasada que ainda está aberta não some mais da lista (aparece no topo, marcada), as outras
  atividades da mesma etapa ficam em "Ver outras da etapa", e o ponto já abre no projeto e na atividade de hoje.
- **Meu trabalho** agora lista as suas **atividades** por projeto, com o botão **Terminei**. Terminar não muda o % da
  EAP: a linha fica **verde** para o gestor validar. Passou do término e não chegou a 100%, a linha fica **vermelha**.
- **EAP:** escolha quem faz a atividade direto na célula "Nomes dos recursos"; função **Estagiário** disponível;
  filtro **A validar**. No Recursos, o que um cronograma ainda em rascunho já prevê aparece à parte, em cinza.
- **Aviso da etapa que vem:** quem tem atividade numa etapa e a coordenação recebem um aviso 2 dias úteis antes de ela
  começar (dá para desligar em Preferências).
- **Atividade concluída:** quando o responsável conclui o card de uma atividade da EAP, a coordenação do projeto recebe
  um aviso para validar o percentual (sem coordenador cadastrado, vai para admin e supervisor). Dá para desligar em Preferências.
- **Modelo de EAP preenche os percentuais das etapas** quando as etapas da disciplina ainda estão todas em 0% e o modelo
  traz o percentual de cada uma somando 100% — a prévia da aplicação mostra o que será preenchido.
- **Tipos de empreendimento editáveis** (Configurações → Tipos de empreendimento): criar, renomear, ordenar, ativar/desativar
  e escolher em quais etapas a disciplina já nasce (ex.: casa só com Básico e Executivo). Só vale para disciplinas criadas
  depois; excluir só é possível para tipo sem uso.
- **Projeto novo** pode montar a EAP já pelo modelo, escolhido junto com o tipo de empreendimento.

---

## Ciclo da revisão nos Arquivos (ISO 19650)

- **Cada revisão tem um estado:** em andamento → em análise → publicado → arquivado. O estado fica na coluna
  **Status**, e a coluna **Revisão** mostra a versão interna (ex.: **R01 · v3**).
- **Versão não é revisão.** Reenviar um arquivo enquanto a revisão está em andamento cria uma versão nova dela,
  sem gerar R02. A revisão nova só nasce depois da publicação.
- **Enviar para análise confere tudo sozinho:** nome no padrão, catálogos, PDF, arquivo repetido e a descrição
  do que mudou.
- **Publicar** exige arquivos validados e respeita os apontamentos em aberto. A revisão anterior é arquivada e
  perde a liberação para obra na mesma hora.
- **Liberado para obra, Enviado ao cliente, Bloqueado e Com restrição** viram etiquetas na linha, com o motivo.
- Envio para análise, devolução, publicação e liberação avisam quem precisa (categoria **Ciclo dos documentos**,
  que dá para desligar em Preferências). [Saiba mais](projetos/projetos.md)

---

## Competências, liderança, documentos com validade e painel de pessoas

- **Competências com nível.** Cada pessoa declara o nível (1 a 5) em Minha conta; a coordenação valida. Em
  **Recursos**, com um projeto filtrado, você diz de que competência o projeto precisa e vê quem cobre com
  folga no período. [Saiba mais](rh-ponto/competencias-e-desenvolvimento.md)
- **Liderança, 1:1 e objetivos.** O RH define quem lidera quem; a liderança registra encontros 1:1 e objetivos
  em **Minha equipe**, escolhendo o que a pessoa também vê. Lembrete quando o 1:1 atrasa.
- **Documentos com validade.** ASO, CREA/CAU, NR-10, NR-35 e certificações avisam 60, 30 e 7 dias antes de
  vencer. A própria pessoa pode enviar documentos; o RH confere.
- **Conferência anual dos dados.** Uma vez por ano, a faixa pede que cada pessoa confira o cadastro.
- **Painel de gestão de pessoas** (`/rh/gestao`) para RH, sócios e coordenação, com sinais de atenção
  que sempre mostram de onde vêm. [Saiba mais](rh-ponto/gestao-pessoas.md)

---

## Cada pessoa completa o próprio cadastro

- **O RH pede, a pessoa preenche.** Na ficha (**Pedir atualização**) ou para todos com cadastro incompleto
  de uma vez, em **RH → Pessoas**. Prazo e mensagem são opcionais.
- **Faixa no topo.** Quem recebeu o pedido vê "O RH pediu para você completar seus dados" em todas as
  telas, com o botão **Atualizar agora**. Não bloqueia nada.
- **Só o que falta.** O formulário mostra apenas os campos vazios. Vale na hora, exceto CPF e RG, que o RH
  confere antes.
- **Acompanhamento.** O RH vê quem já respondeu e o que ainda falta, reenvia o lembrete ou cancela.
- **Seus documentos.** Em **Minha conta → Cadastro**, cada pessoa agora abre e baixa os documentos que o RH
  anexou ao cadastro dela (antes a lista aparecia, mas o arquivo não abria).
  [Saiba mais](rh-ponto/funcionarios.md#pedir-atualização-de-dados)

---

## Entrada e saída de pessoas: listas com dono e prazo

- **Admissão e desligamento organizados.** A ficha da pessoa ganhou a aba **Entrada e saída**: o RH abre a
  lista sugerida pela contratação e cada item já vem com **quem faz** (RH, TI, líder, coordenador ou a própria
  pessoa) e **até quando**, contado do início do vínculo ou do último dia.
- **Saída depois do desligamento.** Com o desligamento agendado, a aba oferece a lista de saída. O item de
  devolução mostra os equipamentos que estão com a pessoa no Patrimônio — sem dar baixa em nada.
- **Cada um marca o que é seu.** A TI marca os itens dela em **Patrimônio → TI**; a pessoa, em **Minha conta**.
- **Lembrete de atraso.** Item vencido avisa o responsável e o RH, uma vez por dia (desligável em Preferências).
- **Listas editáveis.** Em **RH — admin → Listas-modelo** o RH cria e ajusta as listas. Recontratar alguém
  abre uma lista nova e mantém a antiga no histórico.
  [Saiba mais](rh-ponto/entrada-e-saida.md)

---

## Recursos: férias e abonos entram no planejamento

- Quando o RH aprova férias ou um abono de alguém que está alocado em projeto no período, quem gere **Recursos** recebe um aviso com os projetos afetados e um link que abre o mapa já naquela janela. Nada é mudado sozinho.
- No **Heatmap**, um calendário riscado marca as semanas/meses com férias ou abono — em vermelho quando há alocação nesses dias.
- O **Rebalancear** agora sugere até 5 pessoas com folga na janela de análise.
- Feriado deixou de aparecer como "superalocado": ele zera o dia de todo mundo, não é excesso de ninguém.
- O aviso pode ser desligado em **Preferências → Notificações**.

---

## Campos de CPF, telefone e CEP formatam sozinhos

- **Pontuação automática.** Ao digitar CPF, CNPJ, telefone, CEP ou chave da nota fiscal, o sistema põe a
  pontuação enquanto você digita. Pode colar o número de qualquer jeito — com ou sem pontuação, com
  espaços ou com o +55 na frente do telefone — que ele se arruma. Nos outros campos (e-mail, RG, agência,
  conta e chave PIX), o sistema confere o formato.
- **Aviso logo abaixo do campo.** Se o número não confere — CPF com dígito errado, telefone sem DDD, CEP
  incompleto — a mensagem aparece embaixo do campo assim que você sai dele, e o cadastro só é salvo
  depois de corrigido.
- **Cadastros antigos não travam.** Um cadastro antigo com dado fora do padrão continua abrindo e salvando
  como está; o aviso só aparece se você mudar aquele campo.
  [Saiba mais](quick-start.md#campos-de-cpf-telefone-cep-e-outros-documentos)

---

## Compatibilização: exportar o modelo federado (IFC)

- **Um IFC só com os modelos das disciplinas.** Na aba **Compatibilização**, o painel **Disciplinas**
  ganhou o botão **Exportar IFC federado**: marque os modelos que quer juntar e o sistema gera um único
  arquivo IFC, em segundo plano, avisando no sino quando terminar. Os modelos precisam estar no mesmo
  schema e na mesma unidade; o que não combina fica desabilitado, com o motivo escrito.
  [Saiba mais](projetos/compatibilizacao.md)
- **Fica guardado na aba Arquivos.** Cada geração vira uma revisão (R00, R01…) na pasta **Modelo
  federado**, dentro de **Desenvolvimento**, com a lista do que entrou em cada uma. A numeração nunca
  se repete, mesmo se você excluir uma revisão.

---

## Reler os avisos gerais

- **Avisos no menu lateral.** Os comunicados da empresa que abrem em tela cheia agora ficam
  guardados em **Avisos**: clique em um para reler com a formatação e a imagem, mesmo depois
  de ter confirmado. A notificação do sino leva direto ao aviso.
- **Enviar avisos mudou de lugar.** Saiu de Configurações e está na mesma tela **Avisos**, nas
  abas **Agendados** e **Enviados** — para quem já tinha permissão de enviar.

---

## Financeiro: planejador de caixa, caixinhas e a nova Visão geral

**Ver o caixa de hoje e o de amanhã**

- **Visão geral virou torre de controle.** Logo no topo: quanto há no caixa hoje, quanto já está
  reservado nas caixinhas e quanto está livre; o saldo projetado em dois cenários (Provável e
  Conservador) com a reserva mínima marcada; e a lista **Precisa de atenção**, só com o que pede decisão.
  [Saiba mais](financeiro/visao-geral.md)
- **Planejador de caixa.** Simule nova data, prioridade, confiança ou caixinha de uma conta, inclua um
  movimento que ainda não existe e veja o efeito no caixa dia a dia — sem mudar nada. Salve como
  cenário e, quando decidir, aplique ao financeiro: tudo ou nada.
  [Saiba mais](financeiro/planejador.md)
- **Fluxo de caixa dia a dia.** O que entrou e saiu nos últimos dias e o que está previsto, por dia,
  semana ou mês. [Saiba mais](financeiro/fluxo-de-caixa.md)

**Separar o dinheiro que já tem destino**

- **Caixinhas** para salários, pró-labore, impostos, encargos, férias, 13º e reservas. Pagar uma conta
  pela caixinha baixa o caixa e o reservado juntos. [Saiba mais](financeiro/caixinhas.md)
- **Regras de distribuição** dividem cada recebimento entre as caixinhas; a fila **Recebimentos a
  distribuir** mostra o que ainda não foi dividido.

**Contas que se repetem e os sócios**

- **Compromissos recorrentes** (pró-labore, aluguel, folha): os meses futuros já aparecem no
  planejador, e a conta a pagar nasce sozinha perto do vencimento.
  [Saiba mais](financeiro/socios-e-recorrentes.md)
- **Distribuir e adiantar lucros** cria uma conta a pagar por sócio, pelo percentual de cada um — e não
  entra na DRE.
- **Compromissos recorrentes** vencem também por **dia útil** e **no mês seguinte** (a folha de um mês
  vence no 5º dia útil do outro), e o **adiantamento de salário** tem o seu próprio compromisso.
- **Fechar a folha CLT** grava o valor real na conta a pagar do mês, em vez de lançar a folha duas vezes.
  Pagar continua sendo no Financeiro.

**Nas telas de sempre**

- Contas a pagar e a receber ganham **prioridade** (P1 a P4), **confiança** do recebimento e **Marcar
  como confirmada pelo cliente**, também em lote.
- **Aprovações** com menu de contexto, aprovação em lote e motivo da rejeição numa janela própria.
- **Estornar** um lançamento pago por engano (volta a ficar em aberto, levando junto o saldo de uma
  baixa parcial e a distribuição entre caixinhas) e **reabrir** um cancelado, direto no livro caixa.
- **Desfazer uma importação** de planilha não apaga mais o que já foi trabalhado: lote com lançamento
  conciliado, distribuído ou alterado é recusado.
- **Alçada de despesas:** vale o total do parcelamento, editar o valor de uma despesa a manda de volta para
  aprovação, e quem lançou não aprova a própria despesa (só o admin). O antigo "limite de alçada" virou faixas
  em Configurações do financeiro.
- **Conciliação bancária mais segura:** o extrato só casa sozinho na mesma conta, sem empate e sem
  transferência; entra inteiro ou não entra; o saldo do banco é conferido com o do sistema; e desfazer uma
  conciliação devolve o lançamento ao que era antes.
- **Mês fechado trava de verdade:** depois de fechar o mês em Fechamento mensal, os lançamentos dele não
  podem ser criados, alterados (valor, categoria, datas), pagos, estornados, cancelados, importados nem
  excluídos até reabrir. Conta vencida do mês fechado continua pagável num mês aberto. O fechamento guarda o
  saldo de cada conta no último dia, para conferir com o extrato.
- **Plano de contas mais firme:** lançamento só aceita categoria do mesmo tipo (receita × despesa), o tipo de
  uma categoria em uso não muda e a árvore não aceita pai em círculo. Renumerar o código de uma categoria que o
  sistema usa (Folha CLT, ART, receitas) não quebra mais os lançamentos automáticos.
- **Senha de exclusão** só se troca sabendo a atual.
- **Menu do Financeiro novo:** três links diretos (Visão geral, Lançamentos, Contas) e quatro menus que abrem —
  Movimentações, Planejamento, Resultados e Mais. "Contas a pagar" e "A receber" viraram a tela **Contas**, e
  "Importar extrato" passou a se chamar **Importar planilha**.
- **Contas → Pagas e recebidas:** o que já saiu ou entrou no mês, com a conciliação à vista, e **Extrato por conta**
  (Movimentações): saldo corrido de cada conta, conferido com o saldo do banco quando o OFX o informa.
- No livro caixa, escolher uma conta não traz mais os lançamentos **sem conta** (eles têm a própria caixa), e há
  **filtro por tag**.
- **Conciliação** com menu de contexto na transação.
- Os relatórios de resultado ganharam **abas** (DRE, Rentabilidade, DFC, Balanço, Orçamento).
- "Planejamento de pagamentos" agora se chama **Pagamentos em lote**.
- **Regras de preenchimento** (Mais → Regras de preenchimento): "quando a descrição contiver CREA, preencher a categoria ART". Preenchem categoria, centro, contato, forma, projeto e tags na conciliação do extrato, na importação de planilha e ao lançar; a primeira regra da lista que casa vale e nenhuma sobrescreve o que você já escolheu. No menu de um lançamento, **Criar regra a partir deste lançamento**.
- **Indicadores** (Resultados → Indicadores): margem líquida, resultado operacional, dias de caixa,
  inadimplência dos últimos 12 meses, prazo médio de recebimento e de pagamento, ponto de equilíbrio e
  receita por projeto ativo, mais o gráfico de receita × despesa dos últimos 6 meses. No menu de cada
  mês da tabela: **Ver DRE do mês**, **Comparar com** outro mês (mostra a diferença sem sair da tela) e
  **Exportar**.
- **Relatório por dimensão** (Resultados → Relatório por dimensão): receita, despesa e resultado do
  período, agrupados do jeito que você escolher — categoria, centro de custo, contato, projeto ou tag —
  com exportação em Excel.
- **Orçamento anual → Por centro de custo**: nova aba nas Despesas do orçamento mostra previsto ×
  realizado agrupado por centro de custo (o valor planejado continua por categoria).
- Atalho para **Clientes** no menu Mais do Financeiro.
- **DRE por competência** passou a somar o que está **em aberto** junto com o pago, no mês a que pertence (a DRE
  por caixa continua só com o pago). A exportação em Excel segue o regime escolhido.
- **Indicadores** ganharam a escolha **Caixa | Competência** e o período (mês anterior, mês atual, trimestre, 12
  meses); cartões e tabela mostram sempre o mesmo número para o mesmo mês. Inadimplência agora divide pelo
  **faturado** (não só pelo recebido) e o prazo médio conta só contas que tiveram vencimento. No menu de cada mês,
  **Ver lançamentos do mês**.
- **Ponto de equilíbrio** passou a separar **custo fixo** de **custo variável**: em Cadastros → Plano de contas, cada
  despesa diz se é fixa ou variável (as do sistema já vêm marcadas), e o indicador calcula quanto faturar por mês para
  pagar os custos.
- **Prazo do salário conta o sábado.** Na folha CLT, o 5º dia útil do mês seguinte passa a contar o sábado como
  dia útil (domingo e feriado não). Outras contas em "dia útil" continuam de segunda a sexta.
- **Licitação não recebe e-mail de cobrança.** Conta de projeto de licitação fica de fora dos lembretes ao cliente;
  dá para ligar em Configurações → Avisos de vencimento.
- **Extrato por conta** ganhou **Exportar** (Excel). Em **Pagas e recebidas**, pagamento de produção tem
  **Abrir na Produção**.
- **Rateio, duplicar e comprovante na baixa:** ratear um lançamento entre centros de custo e projetos (vale no
  Relatório por dimensão; o saldo de um pagamento parcial e os juros continuam rateados), duplicar um lançamento,
  e — se ligado em Configurações — exigir comprovante para dar baixa. O comprovante escolhido no próprio diálogo de
  baixa já conta.

---

## Nomenclatura: as telas antigas saíram

- **Cartões de crédito** (Movimentações → Cartões de crédito): a compra entra na DRE no dia em que foi feita e o caixa só sai quando a fatura é paga; compra parcelada gera uma parcela por fatura. O **cartão pessoal do sócio** acumula os reembolsos numa fatura com vencimento, que pode ser paga de uma vez ou despesa por despesa. No planejador, cada fatura é uma saída só, no vencimento.
- **Transferir entre contas** (Lançamentos e Extrato por conta): move dinheiro de uma conta para outra sem entrar no resultado; as duas pernas andam juntas — editar, dar baixa, estornar e excluir valem para o par. Cada conta ganhou a **data do saldo inicial** (Cadastros → Contas) e todo lançamento pago ganhou **Corrigir pagamento…**, para trocar conta, forma ou data sem estornar.
- **Avisos do Financeiro** (Configurações → Avisos de vencimento): e-mail de cobrança ao cliente **antes**, **no dia** e **depois** do vencimento (antes e no dia vêm desligados até você ligar) e sino de **contas a pagar vencendo** (3 dias e 1 dia antes, uma notificação por dia). Cada aviso sai **uma vez só** por conta e vencimento — chega de e-mail repetido quando o sistema reinicia.
- **Investimentos** (Movimentações → Investimentos): carteira por ativo (CDB, LCI, Tesouro, fundo). Aporte e resgate movem o caixa sem entrar na DRE; o rendimento entra como receita e o IR como despesa, com sugestão pela tabela regressiva. O valor aplicado fica fora do caixa e entra no **Balanço** numa linha própria; o vencimento aparece no planejador.
- **Baixa com juros, multa e desconto**: ao pagar ou receber, informe juros, multa e desconto separados do título — cada um entra na DRE na sua linha (juros pagos, descontos obtidos…) e a tela mostra quanto sai da conta. **Quitar com desconto** deixou de virar "pagamento parcial". O lançamento ganhou **nº do documento** e **chave da NF** (conferida pelo dígito verificador).
- **Configurações → Disciplinas** e **Configurações → Lista Mestre** deixaram de existir: o endereço antigo (e favoritos) leva para **Disciplinas e nomenclatura**. No índice de Configurações há um cartão só.
- Fases, tipos e formatos de folha estão nas abas da tela nova; o cadastro das disciplinas, na lente **Todas as versões**.
- **Validade e sigla de um item só mudam dentro de uma versão** ("Tirar da vN", "Voltar", "Siglas nesta versão") — não há mais campo solto de "Vale a partir da / Até a".
- As opções **exigir nomenclatura / exigir fase**, que ficavam na Lista Mestre, foram para a página **Versões**.

---

## Nomenclatura: lente "Todas as versões" e Formatos de folha

- Na **lista de versões** de Configurações → Disciplinas e nomenclatura, o primeiro item é **Todas as versões**: o cadastro inteiro, com **Existe em**, as **siglas de todas as versões** (clique para ver o histórico), quantos projetos usam e o interruptor **Arquivadas**.
- Nela dá para **editar o cadastro, subir/descer, arquivar e excluir** (só o que ninguém usa), inclusive **várias de uma vez**, e **renomear uma categoria** inteira.
- **+ Disciplina** pergunta **a partir de qual versão** o item nasce, e já avisa se a sigla é de outro item naquela versão.
- Nova aba **Formatos de folha** (A1, A3…), sem versão.
- **Excluir** só fica disponível para o que nada usa: além de projetos, conta documentos, etapas e registros de outras áreas (propostas, normas, EAP). O número de projetos na coluna **Em uso** abre a lista deles.

---

## Nomenclatura: uma tela só, com lista de versões

- **Configurações → Disciplinas e nomenclatura** é a tela do catálogo. Abre na versão mais nova; troque pela **lista de versões** no topo (as versões vão se acumular com os anos, então não são mais botões lado a lado).
- **Abas** Disciplinas, Fases e Tipos de documento, disciplinas **agrupadas por categoria** e **busca** por nome, sigla ou sinônimo.
- **⋯ ou botão direito** em cada linha: Siglas nesta versão, Adicionar sub-disciplina, Editar cadastro e Tirar da versão.
- **Editar cadastro** (lápis): nome, categoria, ícone e numeração, sem nada de versão. A **Pasta dos arquivos** só muda enquanto nenhum projeto usa a disciplina; depois fica travada, com o motivo.
- Criar e publicar versões agora fica no botão **Versões** do topo.

---

## Nomenclatura: sinônimos à vista e sigla que muda de dono

- No **Catálogo da versão**, os **sinônimos** aparecem na linha (borda tracejada), não só ao passar o mouse.
- **Siglas nesta versão** (ícone de etiqueta) troca a sigla oficial e põe ou tira sinônimos, valendo desta versão em diante.
- Sigla que já é de outro item: o diálogo diz de quem e se é oficial ou sinônimo, e **Tirar de … e adicionar** resolve ali mesmo — as versões anteriores não mudam.
- Mudar a validade de uma disciplina ("Até a vN") **não apaga mais as siglas dela**: se ela voltar, as siglas voltam junto. **Voltar para a versão** mostra quais siglas voltam.

---

## Reunião de 29/09: arquivos para o cliente, status do documento e cronograma

**Arquivos**

- **Status do documento com cor**, e o novo status **Compartilhado**. O sistema anda sozinho com parte do
  fluxo: enviar uma revisão põe **Enviado**; validar a prancha põe **Aprovado**. Trocar o status em
  **Detalhes do documento** já muda a etiqueta da linha na hora.
- **Pastas Compartilhado e Liberado para obra** na aba Arquivos. Marcar um documento com um desses status guarda
  **qual revisão** foi para o cliente: a equipe segue enviando revisões novas e o cliente continua vendo a
  marcada, até alguém marcar de novo. Para tirar, botão direito → **Tirar de…**.
- **Link público com as duas pastas** (um endereço só). Links novos já nascem assim; os que existiam ficam
  como eram. Documento **Obsoleto** ou **Arquivado** deixa de aparecer nos links.
- **← Arquivos** no visualizador volta **à mesma pasta e página** em que você estava, e andar entre pranchas
  não enche o histórico do navegador.
- A **Base Arquitetônica**, as **ARTs** e a **Lixeira** abrem já abertas.
- **Recebidos, Base Arquitetônica e Geral viraram tabela**, como a lista de documentos das disciplinas — com
  enviar, nova versão, histórico de versões, excluir e compartilhar, agora também no botão direito e no **...**.

**Projeto**

- Aba **Resultados**: horas **previstas** no cronograma × **apontadas** no ponto, por disciplina e por tarefa, com
  saldo e % consumido; filtros por disciplina e por pessoa. Quem vê o financeiro vê também o custo em R$.

**Listas**

- O **tamanho da página** (12, 24 ou 48) fica guardado **por lista**: 48 em Projetos não muda Tarefas.

**Planejamento**

- A coluna **Nº** virou **EDT**: o código da linha na EAP (**1, 1.1, 1.1.1…**), que se refaz sozinho ao
  mover linhas. As **predecessoras** agora citam esse código (`1.2TI+2d`).
- **Plano travado depois de aprovar.** Estrutura, durações, dependências e restrições ficam travadas; %, datas
  reais, Data de Status, pessoas e bloqueio seguem livres. Para mudar o plano, **Revisar planejamento** — a
  revisão fecha com uma nova linha de base.
- **Nova linha de base** (o antigo *Replanejar*), com a **lista das versões** e o **Comparar com** no Gantt de
  Controle para ver o desvio contra a BL-00, a BL-01…
- **Largura das colunas** do cronograma ajustável: arraste a borda do cabeçalho; a sua escolha fica guardada.
- A linha de base aparece sempre em **cinza escuro**, fininha, e as linhas de agrupamento ficaram um pouco
  mais escuras.
- No modelo de EAP, definir a **disciplina de um agrupamento** vale para tudo dentro dele; a tela avisa o que
  entra sem disciplina e o que não virou modelo.

> O módulo de Planejamento foi publicado, mas o time só vai **usá-lo depois da validação** em reuniões nesta
> semana — por isso os projetos em andamento seguem como estão.

## Projeto: a aba Extras saiu, o que era útil foi para o lugar certo

- **Riscos na Visão Geral:** **Ver todos**, no painel **Riscos em destaque**, abre a lista inteira.
  Ali quem gerencia o projeto registra, edita e exclui riscos, agora com o **plano de mitigação**
  (antes não havia onde escrevê-lo).
- **Acessos relacionados** virou um painel da Visão Geral.
- **Composição de preço** está na aba **Financeiro** do projeto, visível só para quem vê o
  financeiro.
- **Solicitação de revisão automática:** cada **Enviar** de apontamentos registra a solicitação no
  card da disciplina (botão **Revisões**), que fica **Em aberto** até os apontamentos daquele envio
  serem tratados.
- Saíram o índice de qualidade, a lista de materiais, a linha de base antiga (a do cronograma
  continua no Planejamento) e o checklist, que nenhum projeto usava.

## Menu Arquivos igual à aba Arquivos do projeto

- **Uma tela só:** o item **Arquivos** do menu agora é a mesma tela da aba Arquivos de cada
  projeto, com dois níveis a mais em cima — Todos os projetos → ano → projeto. Dentro do projeto,
  as pastas, a barra, os filtros e as ações são os mesmos (quem pode validar ou enviar na aba pode
  aqui também).
- **.zip só da revisão vigente**, como na aba.
- **Busca em todos os projetos** na raiz (ou no ano aberto).

## Disciplinas: card novo, ordem por urgência e botão direito

- **Card redesenhado:** ícone da disciplina e faixa na cor do status; o status é o próprio botão
  (só oferece as mudanças permitidas); um único aviso de **próximo passo**, com o botão da ação.
- **Sem kanban:** a página ordena por status (Aguardando → Em revisão → Em andamento → Entregue →
  Aprovado) e, dentro de cada um, pelo prazo; os botões do topo filtram por status.
- **Botão direito** no card (ou toque longo) com todas as ações, e no espaço vazio da página para
  adicionar disciplina ou filtrar.
- **Arquivos** no card abre a aba Arquivos já na pasta da disciplina.
- **No celular:** filtros numa linha só (arraste para o lado), busca na largura toda, o "+" em
  ícone ao lado do título, e o card mais enxuto — o trilho mostra só a etapa atual e os atalhos do
  rodapé cabem numa linha.

## Zoom da prancha: lista de zooms prontos e sem travar

- **Escolha o zoom direto:** clique no número da % no visualizador de pranchas (ou de PDF) e
  escolha um zoom pronto — 50%, 100%, 200%… até 2000% — em vez de subir de passo em passo ou girar
  a roda do mouse até lá.
- **Zoom alto sem travar:** acima de uns 500% a tela travava a cada passo de zoom; agora a prancha
  aproxima na hora e o trecho à vista fica nítido logo em seguida.

## Arquivos do projeto em pastas, como no Google Drive

- **Pastas de verdade na lista:** na aba **Arquivos**, cada nível mostra só o que está dentro dele.
  Primeiro as disciplinas (e as áreas: Recebidos, Base Arquitetônica, Geral); dentro da disciplina,
  as fases e os documentos sem fase; dentro da fase, os formatos (PDF, DWG…); dentro do formato,
  as pranchas. O caminho acima da lista volta a qualquer nível.
- **Cada formato no seu lugar:** na pasta PDF a prancha mostra, abre e baixa só o PDF; na pasta
  DWG, só o DWG. Marcar várias e baixar em .zip também respeita o formato da pasta.
- **Baixar a pasta inteira:** o ícone de download ao lado de cada pasta (ou o botão direito nela)
  baixa um .zip com tudo o que está dentro, já organizado em subpastas.
- **Visualizador de pranchas:** a lista de pranchas e o zoom ficam no centro da barra, sobre o meio
  da prancha; os painéis recolhidos mostram o nome em pé e abrem com um clique na faixa.

## Visualizador de pranchas: barra de ícones, lista de pranchas e botão direito

- **Painéis até o topo:** tarefas à esquerda e detalhes à direita vão do topo ao fim da tela; o nome
  do arquivo e as ferramentas ficam só em cima da prancha.
- **Ferramentas só com ícones:** pare o mouse sobre um botão para ver o nome, o atalho e o que ele
  faz. O seletor de marcação virou uma paleta (mão, pino, retângulo, seta, nuvem, medida, rabisco).
- **Lista de pranchas:** o "1/4" abre a lista dos PDFs do projeto com número e título de cada
  prancha, com busca. Por padrão mostra a etapa da prancha aberta; dá para ver o projeto inteiro.
- **Botão direito na prancha:** novo apontamento no ponto clicado, zoom, girar, tela cheia, busca e
  troca de ferramenta. **Na bolinha do apontamento:** responder, editar, assumir, resolver, não
  procede, adiar, classificar, replicar e excluir (agora com confirmação).
- **Dicas nas ações do apontamento:** cada botão do painel de detalhes explica o que faz.
- **Medida corrigida:** com zoom alto, uma medida curta era ignorada sem aviso — agora conta em
  qualquer zoom. E dá para medir clicando no início e no fim, além de arrastar.
- **Tela cheia:** a janela de novo apontamento (e menus e dicas) aparece também em tela cheia.

---

## Visualizador de pranchas com o dobro de área para a planta

- Ao abrir uma prancha, o cabeçalho e as abas do projeto saem de cena (volte por **← Arquivos**) e o
  cabeçalho do documento cabe numa linha só.
- O visualizador ocupa exatamente a altura da janela: a página não rola mais junto com a prancha.
- Os painéis de tarefas e de detalhes começam fechados quando a prancha não tem apontamento (a seta
  da borda mostra quantos há) e abrem sozinhos ao criar o primeiro.
- Numa tela de notebook (1366×768) com o menu minimizado, a área da planta foi de cerca de um terço
  para 71% da tela.

---

## Rabisco com cores, várias medidas por apontamento e menu minimizado com os mesmos itens

- **Rabisco com cor e espessura:** ao desenhar, escolha a cor (vermelho, azul, verde, laranja, preto
  ou a cor da situação do apontamento) e a espessura (fina, média, grossa) na faixa acima da
  prancha — dá para trocar a cada traço. As cores saem iguais na prancha, na miniatura e no PDF
  carimbado.
- **Medida ao vivo:** o valor aparece enquanto você arrasta (antes só aparecia ao soltar).
- **Várias medidas no mesmo apontamento:** cada arraste soma uma medida; **Concluir** (Enter) cria o
  apontamento com todas, e o texto já vem com os valores. Detalhes em
  [Projetos](projetos/projetos.md#zoom-e-rabisco-no-visualizador-de-pranchas).
- **Menu minimizado com os mesmos itens do aberto:** seção aberta num menu fica aberta no outro, com
  os itens à vista; seção fechada continua abrindo a lista ao passar o mouse.
- **Correção:** o menu lateral mostrava duas barras de rolagem.

---

## Rabisco nos apontamentos, zoom até 2000%, normas em pastas e links no chat

- **Rabisco nos apontamentos:** nova marcação **Rabisco** (tecla **6** no modo Apontar) para
  desenhar à mão livre sobre a planta e indicar a solução. Vários traços por apontamento, com
  **Desfazer** (Ctrl+Z), **Descartar** (Esc) e **Concluir** (Enter). O desenho aparece na prancha,
  na miniatura da lista e no PDF carimbado. Detalhes em [Projetos](projetos/projetos.md#zoom-e-rabisco-no-visualizador-de-pranchas).
- **Zoom até 2000%** (antes, 500%) no visualizador de pranchas e no de PDFs. Os botões andam em
  degraus maiores quando o zoom já está alto, e o **Ctrl + roda** aproxima mantendo parado o ponto
  sob o cursor. A parte da planta que está na tela fica nítida mesmo no zoom máximo.
- **Normas Técnicas em pastas por disciplina:** uma pasta para cada disciplina que tem norma,
  mais **Geral** para as sem disciplina. A mesma norma pode estar em mais de uma pasta, e o lápis
  (**Editar**) muda as pastas de uma norma. As normas que já existiam estão em **Geral** até
  alguém marcar as disciplinas. Detalhes em [Normas Técnicas](engenharia/normas-tecnicas.md).
- **Chat:** endereço colado na mensagem (`https://…`, `www.…`) vira **link clicável**, abrindo em
  nova aba.
- **Correção:** no visualizador de PDFs dos Recebidos/Geral/RH, com zoom alto, a parte esquerda
  da página ficava fora do alcance da rolagem.

---

## Padrão de nomenclatura: a versão como tabela, e importar a planilha

Cada versão do padrão de nomes de arquivo ganhou o seu **Catálogo** (Configurações →
Nomenclatura → **Catálogo da vN**): as disciplinas (CARD), as sub-disciplinas (SUB) de cada uma,
as fases e os tipos daquela versão, no formato da planilha da gestão — com o que entrou, saiu ou
mudou de sigla em relação à versão anterior.

- **Importar planilha** (.xlsx ou .csv, com nome, sigla e CARD/SUB): o sistema liga cada linha ao
  cadastro pela sigla ou pelo nome, mostra a prévia (o que entra, o que sai, as siglas que mudam
  e o que precisa de confirmação) e só grava quando você aplica. Dá para desmarcar qualquer item.
- Ajustes avulsos no mesmo lugar: adicionar disciplina ou sub, trocar sigla, tirar da versão.
- No cadastro de disciplina, a **faixa de numeração** (4000–4999) só aparece para quem existe em
  versão numerada por faixa (a v1) — na versão nova o número recomeça em cada sub.

Detalhes em [Montar uma versão do padrão](sistema/configuracoes.md#montar-uma-versão-do-padrão-de-nomenclatura).

---

## Padrão de nomenclatura: validade por versão e siglas que não se perdem

Para montar a versão nova do padrão de nomes de arquivo em **Configurações**:

- **Disciplinas, sub-disciplinas e fases/tipos da Lista Mestre** agora têm **"Vale a partir da /
  Até a"**. Dá para dizer que Cabeamento vale só até a v1 e que Entrada de Energia existe a partir
  da v2 — fora da faixa, o item some de "adicionar disciplina" e da proposta nova.
- Cadastro novo e "Siglas por versão" **abrem na versão mais nova**, e encerrar uma sigla
  pergunta **até qual versão** ela vale.
- **Correção:** salvar uma disciplina ou item pelo lápis (ou ativar/desativar) desfazia as siglas
  definidas por versão. Agora, quando o item tem siglas por versão, a sigla e os sinônimos do lápis
  ficam travados e só mudam pelo diálogo de siglas.
- Quando uma sigla já está em uso na mesma versão, o aviso diz **qual item** a está usando.

Detalhes em [Configurações](sistema/configuracoes.md).

---

## Ponto no celular: escolha a tarefa também

No celular, o cartão de ponto do **Início** e da tela **Ponto** agora deixa dizer **em qual tarefa**
você está trabalhando — o mesmo que já dava para fazer no computador. Continua **opcional**.

- Quando o projeto escolhido tem tarefa sua em aberto, aparece a linha **Tarefa · opcional** logo
  abaixo da atividade atual. Toque nela e escolha na lista (ou "Sem tarefa").
- Jornada parada: a tarefa vai junto quando você inicia ou volta da pausa.
- Jornada rodando: trocar de tarefa fecha o tempo da anterior e começa o da nova na hora, sem
  mudar o total do dia.
- Trocar de projeto pelos atalhos continua sendo um toque só.

---

## Cronograma com a cara do MS Project

A tela do planejamento ganhou o layout que a equipe já conhece: **tabela à esquerda, gráfico à direita**,
nas mesmas linhas.

- **Duas visões:** **Gráfico de Gantt** (planejamento) e **Gantt de Controle** (acompanhamento, com a barra da
  linha de base abaixo da barra prevista e a coluna **Desvio**).
- **Escala em dois níveis** — semana sobre dia, mês sobre semana, ano sobre mês — com **Dias**, **Semanas** e
  **Meses**, fins de semana e feriados sombreados, e o botão **Hoje**.
- **Níveis que recolhem e expandem**, número da linha (o "Id" do Project) e a coluna **Predecessoras** no formato
  `3TI+2d` (TI, II, TT, IT), com as **setas** de cada tipo de vínculo.
- Agrupamentos em **barra preta**, marcos em **losango** e os recursos escritos ao lado das barras.
- **Edição direto na tabela:** nome, duração, % concluído e predecessoras (`3TI+2d`) se editam na própria
  célula — Enter grava e desce, Tab vai para a próxima, Esc desiste. Duração `0` vira marco. Duplo clique na
  linha abre a janela completa.
- **Menu da linha:** botão direito (ou **⋯**) para **inserir tarefa acima**, **recuar** e **avançar** níveis
  (a tarefa vira subtarefa ou sobe um nível, como no Project), atualizar datas reais, gerar o card e excluir.
  Atalhos: Insert, Delete, Alt+Shift+→ e Alt+Shift+←.

---

## Ajustes do cronograma pedidos pelo time

Depois de revisar o novo planejamento, o time decidiu alguns pontos. O que já está no ar:

- **Modelos de EAP importados do MS Project:** em **Gestão → Modelos de EAP** dá para importar um
  cronograma exportado do Project (`Arquivo → Salvar como → XML`) e guardá-lo como modelo da casa. Na
  importação o sistema mostra o que entendeu de cada agrupamento — fase, disciplina ou agrupamento
  comum — e você confirma; o que não bate com o catálogo (`GLP`, `TELECOMUNICAÇÕES`) você escolhe, e a
  escolha fica lembrada para a próxima vez. Num projeto com a **EAP vazia**, o botão **Usar modelo de
  EAP** cria a estrutura inteira em rascunho, já dizendo quantas linhas vai criar e o que fica de fora
  (disciplina que o projeto não tem). Do arquivo vêm árvore, durações, dependências e marcos; datas,
  horas e pessoas continuam sendo do projeto. O projeto ganhou também o campo **Tipo de
  empreendimento**, que vem preenchido quando ele nasce de uma negociação e serve para sugerir o
  modelo. Na importação você informa **quanto do valor da disciplina cabe a cada fase** (Básico 40%,
  Executivo 60%, somando 100%): aplicando o modelo, essas fases são cadastradas nas disciplinas do
  projeto que ainda não têm fase, que é o que faz o marco marcar a fase como Entregue e o pagamento por
  fase funcionar.
- **Cobrança lançada à mão casa com a previsão do cronograma:** ao lançar uma receita do projeto com o
  mesmo valor de uma parcela que o contrato por entrega ainda mostra como previsão, o sistema junta as
  duas — a parcela passa a apontar para a cobrança e a previsão sai do caixa, sem contar duas vezes. A
  tela diz com qual parcela casou; quando não dá para saber (valor diferente, duas parcelas iguais,
  vencimento distante), ela avisa o motivo em vez de escolher por você.
- **Fase de disciplina feita pela equipe própria fica liberada com R$ 0:** aprovar uma fase de
  disciplina sem projetista PJ agora a marca como liberada (sem criar pagamento), e o percentual dela
  passa para as fases que faltam. Antes ela ficava pendente e, se um PJ entrasse depois, aquela fase já
  aprovada voltava a pagar.
- **Custo real do Valor Agregado passa a contar o PJ:** quem recebe por entrega entra pelo **pagamento
  liberado** até a Data de Status, e as horas dessa pessoa saem da conta em R$ (em horas continuam
  contando). Antes o PJ não aparecia no custo real, e o índice de custo parecia melhor do que era em
  projeto tocado por PJ.
- **O Valor Agregado passa a usar o % da Data de Status, não o de hoje:** o sistema guarda o histórico
  do percentual concluído a cada atualização, então reapurar uma semana passada devolve o avanço que
  havia naquela semana. Atualizar os percentuais na segunda "referentes à sexta" continua valendo para a
  sexta, enquanto ela for a Data de Status. Atividade que já tinha avanço antes desta versão não tem
  histórico: nela vale o % atual, e o quadro avisa.
- **Etapa de terceiro marcada na mão:** na seção **Recursos** da linha há o botão **Etapa de
  terceiro**. A linha passa a valer como trabalho de fora da casa (cliente, arquitetura, prefeitura,
  concessionária): segura prazo, mas **não gera card, não cobra hora e custa zero**, e o verificador
  não pede responsável dela. Pode deixar alguém da casa junto para acompanhar. Antes o sistema
  tentava adivinhar isso pela **origem** da linha — e como o editor não tinha esse campo, toda linha
  contava como trabalho da casa.
- **Meio período:** o **%** de uma alocação é da **capacidade da própria pessoa**. Quem trabalha meio
  período fica cheio com 100% — 50% é metade do meio período dela. Matriz, heatmap e Carga planejada
  agora leem do mesmo jeito. Quem tem capacidade diferente de 1 deve conferir as alocações já digitadas.
- **Custo por hora em Recursos** só aparece para quem tem acesso ao financeiro, e só quem gere o
  financeiro o altera. Editar a capacidade ou a cor não apaga a taxa gravada.
- **Aprovar fase no card da disciplina:** a fase entregue mostra o botão **Aprovar** na própria
  disciplina, sem precisar abrir o diálogo Etapas nem a página Aprovações.
- **Heatmap com período à escolha:** 1 semana (por dia), 4 semanas, 12 semanas ou meses.
- **Previsão de recebimento no resultado do projeto e no painel:** o valor que o contrato por entrega
  espera receber agora conta como receita **prevista** no resultado do projeto e no indicador Receita
  prevista do painel inicial, além do fluxo de caixa. Ao faturar, a mesma linha vira cobrança — nada
  é somado duas vezes.
- **Planejamento sem datas para quem só consulta:** CLT, estagiário e projetista PJ continuam vendo a
  estrutura do planejamento (tarefas, pessoas, duração e avanço), mas não veem mais datas, Gantt,
  Cronograma geral nem a exportação. Os prazos deles seguem nos cards de tarefas.
- **Marco concluído entrega a fase:** ao concluir o marco de uma fase, ela passa a **Entregue** e quem
  aprova disciplinas é avisado. Aprovar (e liberar o pagamento) continua sendo um passo à parte;
  reabrir o marco não desfaz a entrega.

---

## Datas reais e Data de Status passam a mover o cronograma

Como no MS Project, o **realizado** agora mexe na **previsão** — a linha de base continua sendo o
combinado, e é contra ela que o atraso aparece.

- **Datas reais:** tarefa concluída fica nas datas em que aconteceu; tarefa iniciada começa no início
  real. Se atrasou, as tarefas que dependem dela **andam junto**.
- **Apurar reprograma:** ao definir a **Data de Status**, o trabalho ainda não feito vai para o dia
  útil seguinte a ela — o "Reprogramar trabalho não concluído para iniciar após" do Project, sem
  precisar pedir. A parte feita de uma tarefa em andamento fica onde está; só o restante anda.
- **Percentual sem data real** segue o Project: mais de 0% conta como iniciada; 100%, como concluída.
- **Atrasada** passou a comparar com o **término da linha de base**, no verificador e no filtro
  Atrasadas.
- A Data de Status não pode mais ser no futuro.

---

## Tarefa do cronograma se cria pela duração, como no MS Project

No editor da tarefa (Planejamento → cronograma do projeto), **início e fim** deram lugar à **duração
em dias úteis**: as datas são calculadas e aparecem ao lado, já contando fins de semana e feriados.
Antes o editor pedia as duas datas e contava os dias corridos entre elas — e a tarefa terminava
**depois** do dia digitado quando o cronograma era recalculado.

- **Salvar já recalcula** o projeto inteiro: não é mais preciso clicar em Reagendar.
- Para prender a tarefa numa data, use **Restrição de data**; ao criar a tarefa, dá para informar
  **Não iniciar antes de**.
- Linha de **agrupamento** não tem duração própria (vem das tarefas dentro dela), e linhas de
  disciplina ou pacote não viram mais atividade ao serem editadas.
- **Gerar EAP das disciplinas** cria cada linha com a duração até o prazo da disciplina (antes ela
  nascia com um dia só).

---

## Planejamento: o cronograma agora calcula as datas, como o MS Project

O cronograma de cada projeto (**Planejamento**) deixou de ser uma lista de datas digitadas: você
diz **quanto dura** cada tarefa e **do que ela depende**, e o sistema calcula o resto.

- **Dias úteis e feriados.** Um calendário só, o da empresa: segunda a sexta, menos os feriados
  cadastrados em Configurações. Férias não movem datas — aparecem como aviso na carga da equipe.
- **Dependências completas.** Os quatro tipos (término → início, início → início, término →
  término e início → término), com **atraso** em dias úteis (negativo = antecipação). Dependência
  circular é recusada.
- **Folga e caminho crítico.** Cada tarefa mostra a folga; as de folga zero formam o **caminho
  crítico**, com borda vermelha no gráfico.
- **Restrições de data** (seis tipos, marcadas com um **alfinete**) e **bloqueio com motivo** — o
  bloqueio não para o relógio, só registra por que a tarefa está parada.
- **Salvar recalcula.** Cada mudança — duração, dependência, restrição, linha nova — recalcula as
  datas do projeto inteiro na hora. O botão **Reagendar** fica para conferir ou depois de um feriado
  novo.
- **Aprovar e linha de base.** Defina o **início do projeto**, corrija os erros do verificador e
  **aprove**: o sistema congela a **linha de base BL-00** (o combinado) e cria os cards no quadro de
  Tarefas de quem está escalado. Mudou o combinado? **Replanejar**, com motivo — cria a BL-01, e as
  anteriores ficam guardadas.
- **Data de Status e Apurar.** Declare até quando o andamento está informado. Toda segunda-feira o
  sistema avisa quem apura cronogramas aprovados parados há mais de 10 dias.
- **Saúde do cronograma.** Uma nota de 0 a 100 (saudável, atenção ou crítico), com a lista dos
  achados do verificador. A nota é **provisória**: os pesos serão calibrados com projetos reais.
- **Equipe e horas.** Cada linha ganha responsáveis e horas previstas, e a **carga planejada** por
  semana aparece em Recursos, com sugestões conferidas para as semanas acima da capacidade.
- **Cronograma geral.** Os projetos lado a lado na mesma linha do tempo, só para leitura.

Detalhes em [Planejamento](projetos/planejamento.md),
[Cronograma: equipe, horas e custo](projetos/cronograma-equipe-e-custo.md) e
[Recursos](projetos/recursos.md).

---

## Heatmap de Recursos soma as horas dos cronogramas aprovados

Em **Recursos → Heatmap**, a ocupação de cada pessoa por mês agora soma a alocação **digitada** com as
**horas das linhas dos cronogramas aprovados** — antes, quem estava carregado só por projeto aprovado
aparecia livre ali e sobrecarregado na aba **Carga planejada**. As horas dos cronogramas entram nas
**próximas 12 semanas** (o que a Carga planejada cobre); nos meses mais distantes o heatmap mostra só a
digitada. Passe o mouse numa célula para ver as duas parcelas. Ver [Recursos](projetos/recursos.md).

---

## Fila "Fases a aprovar" em Aprovações

A página **Aprovações** ganhou a fila **Fases a aprovar**: cada fase de disciplina já entregue e
ainda não aprovada, com o projeto, o prazo e a situação. Quem tem permissão para aprovar disciplinas
aprova dali mesmo — é a mesma aprovação do diálogo **Etapas**, que libera o pagamento da fase. Antes
era preciso abrir a disciplina, uma a uma, para descobrir o que estava esperando. Ver [Etapas e
pagamento por fase](projetos/etapas-e-pagamento-por-fase.md).

---

## Parcelas a faturar, direto em Contas a receber

Na aba **A receber** de **Financeiro → Contas a pagar e receber**, quem gere o financeiro passa a ver o
cartão **Parcelas a faturar**: todas as parcelas de [contrato cobrado por
entrega](financeiro/contrato-por-entrega.md) que ainda são só previsão, com cliente, contrato, marco,
previsão e valor. O **marco concluído** vem no topo, e o botão **Faturar** pergunta o vencimento e
transforma a previsão em conta a receber — sem precisar abrir o Jurídico. O aviso "Marco concluído —
parcela a faturar" agora leva para essa lista.

---

## Duplicar projeto copia o cronograma de verdade

Ao **duplicar um projeto** marcando a **EAP**, a cópia agora leva a estrutura do cronograma inteira:
as tarefas em árvore, o **tipo** de cada linha (marco continua marco), as **durações**, a prioridade, a
fase e os classificadores, e o **tipo e o atraso** de cada dependência. Antes, tudo virava atividade de
um dia e as dependências perdiam o tipo.

- O **cronograma novo nasce em rascunho**, e cada linha tem seu **ID novo**. Se você informar o **início
  do cronograma novo** no diálogo, as datas já saem calculadas a partir dele.
- As **disciplinas** da cópia levam agora o vínculo com o catálogo e a **estrutura de etapas por fase**
  (fase e percentual, sem prazos), para a fase de cada linha continuar aparecendo e editável.
- Não são copiados avanço, datas reais, bloqueios, restrições de data, horas nem pessoas.
- Linhas criadas pelo botão **Nova tarefa** e por **Gerar EAP das disciplinas** também passaram a
  receber o ID permanente da linha.

---

## Receita do projeto: o contrato por entrega manda na cobrança

Na aba **Financeiro** do projeto, o card **Receita / Contrato** não deixa mais **Gerar parcelas**
enquanto o projeto tem um [contrato cobrado por entrega](financeiro/contrato-por-entrega.md) em
vigor — as parcelas e a previsão de recebimento já saem do contrato, e gerar por ali cobraria em
dobro na projeção de caixa. O card explica o motivo. Com contrato **por data** que já tem plano, ele
só **avisa** para conferir antes de gerar.

**Faturar por entrega** também mudou: em vez de cobrar do cliente o valor da disciplina (que é o que se
paga ao projetista — um custo, não uma receita), o botão **Faturar** agora abre uma confirmação com o
**valor da proposta** já preenchido, para você conferir ou digitar o valor combinado. Com contrato por
entrega em vigor, a lista some.

---

## Valor Agregado no cronograma (VP, VA, CR, IDP e IDC)

No cronograma do projeto, o quadro **Valor Agregado** mostra se o projeto está adiantado ou
atrasado, e gastando mais ou menos do que o previsto — como os campos de valor agregado do MS
Project (COTA, COTR, CRTR).

- É apurado na **Data de Status** do projeto e medido contra a **linha de base** mais recente.
  Sem Data de Status ou sem cronograma aprovado, o quadro diz o que falta.
- **Planejado (VP):** quanto a linha de base previa pronto até a Data de Status. **Agregado (VA):**
  o orçamento de cada atividade × o % concluído informado na EAP. **Real (CR):** as horas
  apontadas no ponto no projeto até a Data de Status.
- **IDP** (prazo) = VA ÷ VP e **IDC** (custo) = VA ÷ CR. Verde a partir de 1, amarelo entre 0,90 e
  1, vermelho abaixo de 0,90. Passe o mouse em cada linha para ver a explicação.
- Duas colunas: em **horas**, para quem acompanha o cronograma; em **R$** (horas × custo/hora
  de Recursos), só para quem vê o financeiro.
- Número que depende de dado que falta (atividade sem horas ou sem custo na linha de base,
  alguém que apontou sem custo/hora cadastrado) aparece como "—", com o motivo — nunca como zero.
- Cada vez que a Data de Status é atualizada, a apuração fica guardada: o quadro mostra as
  apurações anteriores, para acompanhar a tendência.
- O real é o que foi **apontado no ponto**: quem não aponta horas (ex.: PJ pago por entrega) não
  entra — o pagamento dele está no financeiro.

---

## Contrato cobrado por entrega e previsão de recebimento no fluxo de caixa

No **Jurídico**, o botão **Pagamento** do contrato de cliente agora tem dois jeitos de cobrar —
um só por contrato:

- **Por data**, como sempre: número de parcelas e 1º vencimento, geradas na assinatura.
- **Por entrega (marcos)**: cada parcela é um **percentual** do valor, ligado a um **marco do
  cronograma** do projeto ("40% na entrega do básico") ou **na assinatura**. O valor de cada uma
  é calculado (a última absorve o centavo) e a soma precisa fechar 100%. Se a proposta tinha
  plano de pagamento, **Trazer da proposta** copia as parcelas.

**Previsão de recebimento.** Com o contrato assinado, cada parcela ainda não faturada aparece no
**Fluxo de caixa → Projeção** como **previsão do cronograma**: a da assinatura na data dela, as
de marco na **data do marco** — só com o cronograma **aprovado**. Se o marco andar, a previsão
anda junto. Previsão que já passou da data sem ser faturada continua na projeção, na primeira
semana, com o aviso de que está atrasada.

- A previsão **não é conta a receber**: não aparece em Contas a receber, no aging, no alerta de
  inadimplência nem no livro caixa, e não pode ser recebida, editada ou excluída por lá.
- **Faturar** (no mesmo diálogo, para quem gere o financeiro) transforma a previsão em conta a
  receber, com o vencimento que você escolher. A partir daí ela é uma cobrança como qualquer outra.
- Quando um **marco é concluído** no cronograma, quem gere o financeiro recebe o aviso "parcela a
  faturar" (dá para desligar em Preferências → Parcelas a faturar).
- Depois de faturar alguma parcela, o plano do contrato trava — ajustes vão pelo financeiro.
- Se o marco de uma parcela for apagado do cronograma, a parcela fica sem data (não vira cobrança
  na hora): o diálogo avisa "Marco apagado — escolha" até alguém ligar outro marco.

A projeção de caixa também passou a contar o que vence **hoje** — antes, por causa do fuso, isso
ficava de fora, e cada semana da projeção começava um dia errado.

---

## Datas reais no cronograma e marco que libera a fase

Na EAP do projeto, o botão de calendário com ✓ na coluna **Ações** abre o **Atualizar tarefa**
(como no MS Project). Ele aparece para quem informa o andamento do cronograma.

- **Atividade:** informe o **início real** e, quando terminar, o **término real**. O término
  conclui a atividade (100%) e ela ganha um ✓ na lista. Apagar o término reabre a atividade; o
  percentual volta a ser o que a coordenação informar.
- **Marco:** uma data só — o dia em que aconteceu. **Reabrir** desfaz a conclusão.
- Data real no futuro não é aceita: real é o que já aconteceu.
- Desbloquear uma linha agora a devolve à situação certa: "em andamento" se ela já começou, "não
  iniciada" se não.

**Fase na linha da EAP.** No editor da linha, escolhida a disciplina, aparece o campo **Fase**
(Básico, Executivo…), com as etapas que a disciplina tem. A coluna Disciplina mostra a sigla.

**Marco da fase.** Quando um marco ligado a uma fase é concluído e a fase está **Entregue**, quem
aprova disciplinas recebe a oferta de **aprovar a fase** — a mesma aprovação do diálogo Etapas, que
libera o pagamento daquela fase. Quem não aprova vê o aviso, e quem aprova recebe uma notificação.
Concluir o marco nunca paga nada sozinho. Se a fase ainda não estiver Entregue, marque-a em Etapas.

---

## Custo previsto no cronograma (para quem vê o financeiro)

Na EAP do projeto, quem tem acesso ao financeiro passa a ver a coluna **Custo**: as horas
previstas de cada pessoa na linha × o **custo/hora** dela, cadastrado em **Recursos**. As linhas
de agrupamento somam as de dentro, e o topo da tela mostra o custo previsto do projeto.

- Linha sem horas, com **perfil** (vaga ainda sem pessoa) ou com alguém **sem custo/hora
  cadastrado** fica sem custo — nunca aparece como R$ 0,00. Passe o mouse para ver o que falta.
  Nesse caso o total do projeto aparece como **incompleto**, dizendo quantas linhas faltam.
- Marco e etapa do cliente (aprovação, análise externa) custam zero.
- Ao **aprovar** ou **replanejar** o cronograma, o custo de cada linha fica guardado na linha de
  base, junto com as datas e as horas. Mudar o custo/hora de alguém depois não altera o que foi
  combinado.
- O **Exportar Excel** da EAP traz a coluna de custo para quem vê o financeiro.
- Quem não vê o financeiro não vê a coluna nem o total.

Para quem recebe por entrega (PJ/freelancer), o que a empresa paga de verdade continua sendo o
pagamento da disciplina (ou da fase). O custo previsto é a estimativa do cronograma.

---

## Pagamento do projetista por fase (Básico, Executivo…)

Disciplina dividida em etapas (botão de camadas no card da disciplina) agora pode pagar **fase
a fase**: "entregou o Básico, libera o pagamento do Básico".

- No diálogo **Etapas**, a fase **Entregue** ganha o botão **Aprovar**, para quem aprova
  disciplinas. Aprovar libera o pagamento daquela fase para os projetistas PJ/freelancer — CLT
  e estagiário não recebem por entrega, como sempre.
- O valor de cada fase é o **percentual dela sobre o valor da disciplina**. Os percentuais
  precisam somar 100%; se não somarem, a aprovação é recusada com o aviso para ajustar.
- Fase aprovada fica **fixa**: o percentual não muda mais, a fase não pode ser removida, e o
  valor liberado não muda sozinho — nem se o valor da disciplina mudar depois, nem se o
  responsável for trocado. Mudar o valor da disciplina só mexe nas fases que ainda faltam, e
  ele não pode ficar abaixo do que já foi liberado.
- Aprovar a **disciplina inteira**, como hoje, libera de uma vez as fases que faltam. A soma de
  tudo fecha no valor da disciplina, no centavo.
- Na **Produção**, no extrato e no recibo, o pagamento aparece como "Disciplina · SIGLA" (ex.:
  "Elétrica · BS").
- Ajuste manual na Produção (editar, estornar, cancelar) fica na fase ajustada: o valor da
  disciplina anda pela mesma diferença, e as fases seguintes não mudam.
- Disciplina que já teve o pagamento liberado por inteiro continua assim — não dá para passar a
  pagar por fase depois. **Disciplina sem etapas funciona exatamente como antes.**

Quem não vê o financeiro continua vendo só os percentuais das fases, sem valores.

---

## Ponto: escolha em qual tarefa você está trabalhando (opcional)

Ao bater o ponto (ou apontar horas) num projeto, agora dá para dizer **em qual tarefa** você
vai trabalhar. É **opcional** — quem não escolher bate o ponto exatamente como sempre bateu.

- A lista é **curta**: só as suas tarefas em aberto naquele projeto, e — quando a tarefa vem
  do cronograma — só as que estão no período (até uma semana antes ou depois das datas dela).
  Nunca aparecem todas as tarefas do projeto.
- O campo **só aparece** quando você escolhe um projeto e tem alguma tarefa em aberto nele.
  Em reunião ou "sem projeto" não há tarefa a escolher.
- Vale no relógio do cabeçalho e na tela **Ponto**, para quem bate ponto e para quem apenas
  aponta horas. Ao **trocar de alocação**, dá para trocar a tarefa também; ao voltar do
  descanso, ela é mantida.
- Se você corrigir o horário de um dia no espelho, a tarefa escolhida na entrada continua lá.
  Já a tarefa de uma **troca feita no meio do dia** não é guardada quando o dia é editado.
- As horas registradas aparecem, para a coordenação, ao lado das horas previstas na linha
  correspondente do cronograma.

Na EAP do projeto, a coordenação também passa a ver **sugestões de percentual** (com base no
checklist da tarefa e na situação da disciplina). O percentual continua sendo **informado
pela coordenação**: a sugestão só preenche o campo, e nada é gravado até clicar em Salvar. A
tela da EAP agora mostra o percentual **informado** de cada atividade — antes, atividade ligada
a uma disciplina mostrava o percentual automático da situação dela. Linhas de agrupamento
continuam calculadas a partir das atividades dentro delas.

---

## Escalas de trabalho por contratação

Em **RH → Escalas**, a escala padrão agora é definida **por contratação** (CLT e Estágio), e
não mais por perfil — é a mesma regra que o ponto, o banco de horas e a folha já usavam. PJ,
autônomo (RPA) e sócio (pró-labore) não têm jornada controlada e continuam sem escala padrão;
se precisar, personalize por usuário.

- A escala de **estágio** não aceita mais do que **30h por semana** (Lei 11.788), nem na escala
  padrão nem na personalizada de um estagiário. Dentro disso, dá para compensar horas entre os
  dias — um dia mais longo e outro mais curto.
- Na ficha da pessoa e em **Minha conta**, a escala "herdada" mostrada é a da contratação — a
  que realmente vale para o cálculo.

---

## Padrão de nomenclatura por versão e sub-disciplina

O padrão de nome de arquivo agora é **versionado**: a gestão publica uma versão nova
(**Configurações → Nomenclatura**) sem mexer na que já está em uso — cada uma, uma vez
publicada, fica fixa. Um projeto novo recebe automaticamente a versão vigente na data em que
é criado; publicar uma versão nova **não muda** projeto nenhum que já existe. No botão
**Nomenclatura** de cada projeto (aba Arquivos), dá para trocar de versão a qualquer momento
— o sistema mostra antes quantos documentos ficariam marcados como "fora do padrão" (nenhum
arquivo é renomeado, é só o alerta) e pede confirmação.

Disciplinas ganharam **sub-disciplina**: uma etiqueta de documento dentro de um card — por
exemplo, Água Fria e Água Quente dentro de Hidrossanitário — sem projetista, prazo ou
pagamento próprios, reconhecida só pelo nome do arquivo no envio. Cadastre em
**Configurações → Disciplinas**. A lista de documentos ganhou filtro e coluna de
sub-disciplina, a Lista Mestre passou a ordenar por ela, e o zip de download organiza os
arquivos numa pasta por sub.

O editor visual do padrão passou a aceitar **texto fixo** no nome (como "SENA"), além dos
blocos de sempre.

Veja a seção "Padrão de nomenclatura do projeto" em [Projetos](projetos/projetos.md).

---

## Desligamento de colaborador

A ficha da pessoa (**RH → Pessoas**) ganhou o botão **Desligar**. O RH informa o motivo, o
último dia do vínculo e o último dia com login. O ponto e a apuração param na data de saída, o
login cai no dia seguinte à data escolhida, e o histórico fica guardado. Dá para cancelar enquanto
as datas não chegam. Veja [Funcionários → Desligamento](rh-ponto/funcionarios.md#desligamento).

Junto veio uma correção: usuário **desativado** não consegue mais entrar de novo com a senha
antiga. Antes, desativar só derrubava as sessões abertas.

---

## Botão direito e ações em lote nas listas

O menu do **botão direito** (no celular, **tocar e segurar**) chegou às principais listas do
sistema: diretório de **Arquivos**, **Aprovações**, **Clientes**, **Usuários**, **Lançamentos** e
**Contas a pagar/receber**, **Campanhas**, **Parceiros**, **Certidões**, **Acessos**, **Catálogo de
disciplinas**, a planilha do **Orçamento**, o **funil** do Comercial e a **Agenda**. Tudo o que
está no menu continua também no botão **⋯** da linha ou do cartão.

- **Ações em lote.** Marque várias linhas na caixa de seleção e clique com o botão direito em uma
  delas (ou use a barra que aparece na parte de baixo da tela): a ação vale para **todas as
  marcadas**. O sistema mostra quantas deram certo e, se alguma falhar, qual e por quê. O limite é
  de **100 itens por vez**, e ações que apagam pedem confirmação com a contagem ("Excluir 7
  lançamentos?").
- **A seleção acompanha os filtros.** O que você marcou continua marcado quando troca de filtro ou
  de página, e o botão **Selecionados (N)** mostra só as linhas marcadas — útil para juntar itens
  de filtros diferentes. A seleção some ao concluir a ação, ao clicar em **Limpar** e ao recarregar
  a página.
- **Botão direito fora da seleção.** Numa linha que não está marcada, o menu vale só para ela e
  a seleção passa a ser só ela (como no explorador de arquivos do Windows).
- **Ação que não serve para vários** (editar, abrir detalhes) aparece **esmaecida, com o motivo
  escrito** — nunca some sem explicação.
- **Funil e Agenda.** No **funil** do Comercial o menu do cartão tem *Abrir*, *Mover para* (os
  destinos que o funil não permite ficam esmaecidos, com o motivo), *Reabrir* e *Copiar nome*. Na
  **Agenda**, clicar com o botão direito num dia oferece *Novo compromisso neste dia*, e cada
  compromisso ganhou *Editar*, *Duplicar* e *Excluir* — que agora pede confirmação.
- **No celular**, arrastar um cartão do funil pela alça agora arrasta o cartão em vez de rolar a
  página.

Detalhes em [Comercial](clientes-comercial/comercial.md), [Agenda](projetos/agenda.md),
[Lançamentos](financeiro/lancamentos.md) e nas demais páginas de cada tela.

## Botão direito nas tarefas e nos documentos

Nas **tarefas** e na tabela de **documentos** da aba Arquivos do projeto, o botão direito do
mouse agora abre um menu com as ações do item, sem você precisar procurar o botão certo. No
celular, é só **tocar e segurar**.

- **Tarefas:** abrir, mover para outra coluna (sem arrastar), copiar o título e arquivar.
  Na área vazia de uma coluna, **Nova tarefa em [coluna]** já cria a tarefa naquele status.
- **Documentos:** visualizar em nova aba, comparar revisões, baixar, copiar link ou nome,
  histórico, validar, solicitar ajuste, renomear e excluir. Quando o documento tem PDF e DWG,
  baixar e copiar link mostram cada arquivo.

Tudo o que está no menu continua também no botão **⋯** do cartão ou da linha, que funciona
pelo teclado. Fora desses itens — títulos, filtros, textos — o botão direito segue abrindo o
menu normal do navegador, então copiar, colar e abrir em nova aba continuam como sempre. Ao
entrar em **Tarefas** pela primeira vez, um pequeno guia aponta o novo menu.

Detalhes em [Tarefas](projetos/tarefas.md) e em [Projetos](projetos/projetos.md).

---

## Proposta montada no sistema, com texto padrão e parcelas calculadas

**Nova proposta** agora monta a proposta a partir de um **modelo** — com o texto de cada seção
(escopo por disciplina, o que não está incluso, competências, alterações) já pronto e editável.
O **plano de pagamento** é informado em percentual: o sistema calcula o valor de cada parcela, escreve o
valor **por extenso** e avisa enquanto a soma não fecha 100%. A **UF da obra** escolhe a versão certa de
cada cláusula, para uma norma de outro estado nunca aparecer na proposta.

O documento sai com o timbre, o e-mail e os dados bancários de **Configurações → Empresa** (preencha
uma vez), tem link para o cliente e PDF paginado. A **Pré-visualização** mostra o que impede de enviar. A
gestão mantém os modelos e as cláusulas em **Comercial → Modelos de proposta**.

O editor antigo continua na aba **Propostas** como **Proposta simples**, e **Registrar proposta enviada
(PDF)** segue para propostas feitas fora do sistema.

Também nesta versão: no visualizador do Estúdio de Documentos, **Ctrl + roda do mouse** dá zoom só no desenho
(sem ampliar a página inteira), e o modelo em branco de folhas grandes (como o Carimbo A0) deixou de abrir vazio.

---

## Arquivos em pastas: disciplina → fase → formato

O painel da esquerda da aba **Arquivos** virou uma árvore de pastas. Abra uma disciplina e
aparecem as **fases**; abra uma fase e aparecem as pastas por **formato** (PDF, DWG, IFC…),
mais a pasta **Outros** para o que não é formato conhecido. Pasta vazia não existe: a árvore é
montada a partir dos arquivos que estão lá, e cada pasta mostra quantos documentos tem.

Na prática, clicar numa pasta é filtrar a lista da direita — o mesmo filtro de antes, agora
navegável. Documento sem fase preenchida fica numa pasta **Sem fase**, o que também serve de
lembrete do que falta classificar.

O **link público** que o cliente recebe ganhou as mesmas pastas, e ele pode baixar em .zip o
que quiser: um formato, uma fase, a disciplina inteira ou o projeto todo. O zip vem organizado
igual à tela (`Disciplina/Fase/FORMATO/arquivo`).

## Lista Mestre gerada sozinha, a partir dos arquivos aprovados

A aba **Lista Mestre** saiu. Ninguém precisa mais cadastrar folha por folha: na aba
**Arquivos**, o botão **Gerar Lista Mestre** monta a lista da disciplina com os documentos
que já foram **validados**, com número, título, fase, tipo, folha, revisão e formatos
(PDF, DWG…). A lista é salva na própria disciplina como um documento do tipo Lista Mestre —
um **PDF** com timbrado para entregar e uma **planilha** para trabalhar, os dois na mesma
revisão. Gerar de novo não cria arquivo repetido: entra como a próxima revisão da mesma
Lista Mestre, inclusive por cima da que foi enviada à mão antes.

Antes de gerar, uma prévia mostra o que vai entrar, e dá para baixar sem salvar. Documento
sem título sai com o campo vazio — completar o título na lista de documentos e gerar de novo
resolve.

O **padrão de nomenclatura** do projeto e as **siglas próprias** dele, que moravam naquela
aba, agora ficam no botão **Nomenclatura**, ao lado de "Enviar documentos". Quem não tem
permissão de Configurações continua vendo qual padrão está valendo, só não edita.

## Editor visual do padrão de nomenclatura, e ele agora aparece na Lista Mestre

Cada projeto pode ter seu próprio padrão de nome de arquivo — isso já existia, mas o
formulário morava escondido dentro do diálogo "Siglas deste projeto". Agora ele é uma
seção visível fora do diálogo (hoje no botão **Nomenclatura** da aba Arquivos, veja a
novidade acima), com uma etiqueta que já mostra se o projeto
usa o padrão global ou um próprio, sem precisar abrir nada. E editar o padrão deixou de
exigir regex: o **editor visual** monta o nome por blocos (Projeto, Disciplina, Fase,
Número, Tipo, Revisão) — escolha os blocos, a ordem, o separador e o que é opcional, e uma
prévia mostra como o nome ficaria. A mesma tela existe em **Configurações → Lista Mestre**
para o padrão global da empresa.

## Reconhecimento automático do nome do arquivo, tamanho do papel e selo Backup

Ao enviar um arquivo na aba **Arquivos**, o sistema agora lê o **nome do arquivo** e
identifica sozinho fase, tipo de documento e número da prancha (respeitando siglas
alternativas, ex.: `DE`/`DTC` para Detalhe, `PE`/`EXE` para Executivo) — quando a leitura
tem certeza alta, os campos já chegam preenchidos e editáveis; quando não tem certeza, o
sistema mostra um aviso ou uma sugestão com botão, nunca decide por você. Também dá para
enviar um arquivo como **nova versão** de um documento já existente mesmo que o nome tenha
mudado — o caso do backup automático do AltoQi, que carimba a data no nome a cada gravação.

Depois que um PDF é enviado, o **tamanho do papel** (A0 a A4) é lido sozinho da 1ª página —
sem precisar informar nada. A tabela de Documentos ganhou colunas de **Tipo** e **Papel**
(além do Nº e da Fase que já existiam), filtros para as duas, e um filtro por **Categoria de
extensão**. E o pedido mais antigo sobre isso foi resolvido: arquivo de **backup do modelo**
(pacote B, ou qualquer extensão de backup de software) ganhou o selo **Backup** na tabela e
pode ser encontrado pelo filtro **Pacote → Backup** — antes ele aparecia junto dos demais,
sem nenhum sinal de que era um backup. Veja [Projetos → Colunas e filtros da tabela de
arquivos](projetos/projetos.md).

## Histórico de cada documento

Na aba **Arquivos** do projeto, o painel de detalhes de cada documento ganhou a seção
**Histórico**: quem enviou, validou, renomeou ou mudou fase, status, título e descrição —
com o valor anterior e o novo. Para administradores, coordenadores e administrativo, o
histórico também mostra **quem baixou e quem visualizou** cada arquivo, inclusive clientes
pelo link público. Veja [Projetos → Histórico de cada documento](projetos/projetos.md).

Também na tela de Documentos: a coluna **Revisão** passou a mostrar **R00** para a emissão
original (a primeira revisão é a R01), a fase é lida do nome do arquivo no envio e ganhou
coluna própria, e o DWG tem botões separados para baixar e visualizar.

## Anotações no chat

No **Chat** agora dá para criar um espaço de **Anotações** só seu, sem outros membros, para
guardar anotações, links e referências úteis aos projetos. Clique no **+** ao lado de
**Anotações** na lista de conversas. Pode ter mais de um, renomear e excluir — o que
for excluído fica 30 dias na **Lixeira** e pode ser restaurado. Dá para usar tudo que uma conversa já tem:
anexos, áudio, fixar, buscar e encaminhar.

As anotações são visíveis só para você e para os administradores do sistema, e o **Termo de
Uso** foi atualizado para dizer isso — por isso ele será pedido de novo no próximo acesso.
Veja [Chat](comunicacao/chat.md).

---

## Taxa de ART entra no custo do projeto

A taxa informada na ART agora vai sozinha para o Financeiro e aparece na **margem do
projeto**. No cadastro da ART, escolha **quem paga a taxa**: a empresa (vai para contas a
pagar), a empresa com reembolso do cliente (também gera o valor a receber) ou o cliente
direto (não gera lançamento). Não é mais preciso lançar a taxa à mão — e não lance, para não
contar duas vezes. Veja [Projetos](projetos/projetos.md).

ARTs cadastradas antes desta versão só entram no financeiro quando forem editadas e salvas.

---

## Folha CLT direto do PDF do contador, e holerite assinado no sistema

A **Folha CLT** não precisa mais ser digitada rubrica por rubrica. Em **Folha CLT**, abra a
folha do mês e clique em **Importar PDF**: o sistema lê o arquivo que o contador já envia e
monta os holerites de todo mundo.

- **Confere os números antes de gravar.** Se a soma das rubricas não bater com o total
  impresso no PDF, nada é importado — nem pela metade.
- **Rubrica ou matrícula nova** não trava o mês: a tela mostra o que falta cadastrar, você
  resolve ali mesmo e reenvia o mesmo arquivo.
- **Ignorar funcionário** — para quem aparece no PDF mas não usa o sistema (ex.: pró-labore
  de sócio). A matrícula fica de fora dos próximos imports, e dá para desfazer.

**Todo colaborador CLT assina o próprio holerite.** Depois que o RH fecha a folha, o sistema
pede a assinatura no próximo acesso, mostrando proventos, descontos e líquido. O RH vê quem
já assinou e pode mandar um lembrete. A assinatura não atrasa o pagamento.

**13º salário tem folha própria.** Na hora de criar a folha, escolha o tipo **13º salário**:
a de dezembro e a de 13º de dezembro ficam lado a lado. Se alguém tentar importar o PDF de
13º na folha do mês (ou o contrário), o sistema recusa e diz em qual folha importar.

**PDFs com timbrado.** O holerite e o recibo de pagamento de projetista agora saem com logo,
razão social, CNPJ e endereço da empresa no topo. Os dados ficam em
**Configurações → Empresa**.

Detalhes em [Folha CLT](rh-ponto/folha-clt.md) e [Configurações](sistema/configuracoes.md).

---

## Acessos e Credenciais — o cofre da empresa

Chegou uma tela nova em **Gestão → Acessos**: o lugar único para as contas que a
empresa usa para trabalhar — portais de Corpo de Bombeiros e CREA de cada estado,
prefeituras, TQS, AltoQi, Autodesk, plataformas de cliente.

Não é uma planilha de senhas. Duas coisas mudam:

- **A senha fica cifrada** e nunca aparece numa listagem. Ela só é mostrada quando alguém
  autorizado clica para revelar, some sozinha depois de 30 segundos, e o clique fica
  registrado no histórico daquele acesso.
- **Ver o cadastro e ver a senha são permissões separadas.** Dá para alguém saber que a
  conta do CREA-SP existe, quem é o responsável e quando vence, sem poder ler a senha.

Também entrou:

- **Atenção necessária** — licenças perto de vencer, contas bloqueadas e credenciais sem
  revisão há muito tempo, no alto da tela.
- **Aviso automático** de licença vencendo (90, 30 e 7 dias) e de credencial sem revisão,
  para o responsável e para quem tem o acesso compartilhado. Dá para desligar em
  **Minha conta → Preferências → Notificações**.
- **Marcar como revisada** — confirma que você conferiu que o portal ainda funciona e o
  usuário está certo. Não troca a senha.
- **Acessos relacionados** dentro do projeto, na aba **Mais**.

Um acesso recém-cadastrado nasce visível só para administradores: use **Compartilhar**
para liberar para pessoas, perfis ou setores.

Detalhes em [Acessos e Credenciais](gestao/acessos.md).

---

## Campos de valor padronizados (atenção: muda o jeito de digitar)

Todos os campos de dinheiro do sistema passaram a funcionar igual, **como a maquininha de
cartão**: o valor cresce dos centavos para os reais e já aparece formatado enquanto você
digita. O campo mostra **R$**, alinha o número à direita e abre o teclado numérico no
celular.

**O que muda na prática:** antes, digitar `1400` num campo de valor dava R$ 1.400,00. Agora
`1400` dá **R$ 14,00** — para R$ 1.400,00 digite `140000`. Sempre inclua os centavos.

Ponto e vírgula não precisam mais ser digitados (as teclas são ignoradas), e apagar desloca
o número de volta: `1.500,50` → `150,05`. Para recomeçar um valor, selecione tudo
(`Ctrl+A`) e digite de novo. → [Guia de Início Rápido](quick-start.md)

---

## Campos de percentual padronizados

Os campos de porcentagem também ficaram iguais em todo o sistema: **%** fixo no campo,
número alinhado à direita e teclado numérico no celular.

Diferente dos campos de valor, aqui **não** há a regra dos centavos: digite o número
direto — `25` é 25%, `7,5` é 7,5%. O campo se arruma ao sair dele (`25,` vira `25`).
Cada campo aceita só as casas decimais que o dado permite, e margem esperada e reajuste
passam a aceitar percentual negativo (prejuízo previsto, deflação). →
[Guia de Início Rápido](quick-start.md)

---

## Visão Geral de Projetos

A ficha de projeto agora abre com uma **Visão Geral** mais compacta: prazo, progresso,
entregas, pendências, riscos, cronograma e atividade recente ficam reunidos para uma leitura
rápida. O trabalho detalhado de cada disciplina — kanban, arquivos, revisões, validações,
tarefas e responsáveis — passou para a nova aba **Disciplinas**. →
[Projetos](projetos/projetos.md)

A Visão Geral também pode ser organizada por cada pessoa: em tela ampla, **Personalizar
painel** permite mover e redimensionar os blocos. A configuração é individual e fica salva
somente para o projeto aberto. Para trocar dois blocos, mantenha um sobre o outro até aparecer
**Solte para trocar**. → [Projetos](projetos/projetos.md)

Administradores, coordenadores e equipe administrativa agora têm o bloco **Horas registradas no
projeto**, com jornadas e apontamentos da equipe nos últimos 7 dias. →
[Projetos](projetos/projetos.md)

O bloco **Resultado financeiro** passou a mostrar sua composição confirmada em cards largos,
incluindo pagamentos, serviços, custos extras e rateio de horas. →
[Projetos](projetos/projetos.md)

---

## Comercial — reforma do CRM

O Comercial foi reorganizado em um fluxo claro de **prospecção → negociação → proposta → projeto**.
Agora é possível registrar interações e próximos passos, retomar empresas com histórico, consultar a
Empresa 360, acompanhar **Meu Dia**, analisar conversão por canal e baixar o recorte atual em CSV.
O botão **Nova entrada** também atende indicações, demandas espontâneas e clientes recorrentes:
registra o canal e o indicador corretos, separa demandas diferentes da mesma empresa e permite abrir
uma negociação imediatamente quando já existe um pedido concreto.
O novo botão **Guia de uso** explica o fluxo completo, com as telas e os botões de cada etapa. Os
lembretes comerciais também podem ser desligados individualmente em **Preferências**. →
[Comercial](clientes-comercial/comercial.md)

## v1.1.0 — 07/07/2026

Grande atualização que reúne meses de trabalho. Destaques por área:

### ⏱️ Ponto v2 — registro de jornada reformulado
Nova experiência de ponto: **batidas**, **escalas de trabalho**, **espelho do ponto**,
**ajustes** e **alertas/lembretes** de batida. Mais claro para o colaborador e para quem
acompanha as horas. → [Ponto](rh-ponto/ponto.md)

### 📁 Documentos do cliente
Repositório de documentos **ancorado na proposta** e **herdado pelo projeto**. O cliente
pode **enviar arquivos pelo link público da proposta**, e há uma aba **Documentos** na ficha
do cliente e no **portal do cliente**.

### 📐 Pranchas / Lista Mestre
Novo **visualizador de PDF** com **apontamentos** que viram **tarefas** e seguem para
**revisão**. O projeto ganhou **explorer de arquivos** e **histórico**. → [Projetos](projetos/projetos.md)

### 💬 Chat mais completo
**Múltiplos anexos** (dá para **colar** imagem direto), **lightbox** para ampliar,
**catálogo de emojis** por categoria, **indicador de mensagens não lidas** e vários
ajustes visuais. → [Chat](comunicacao/chat.md)

### 🗂️ Disciplinas configuráveis
O administrador agora **configura o catálogo de disciplinas** — criar, **reordenar** e
governar categorias. Incluídos o tipo **"Aprovação"** e a categoria **"Recebidos"**.

### 🔐 Acesso e login
Botão para **exibir a senha** (no login e na troca), **sessão de 16 horas** com renovação
automática e a **animação da marca** ao entrar.

### 📤 Uploads
**Validação parcial de entregas** — arquivo por arquivo, sem travar o envio inteiro por
causa de um item.

---

*As versões anteriores (base de produção) não têm notas publicadas aqui — esta página
passa a registrar as novidades a partir da v1.1.0.*
