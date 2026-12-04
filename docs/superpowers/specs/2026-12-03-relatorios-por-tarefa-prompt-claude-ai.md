# Prompt para o claude.ai — relatórios de horas por tarefa padrão

> Colar no claude.ai a partir da linha abaixo. A sessão é com a equipe de engenharia/coordenação.
> Saída esperada: decisões da equipe + um segundo prompt, para o Claude Code implementar no SenaHub.

---

Você vai conduzir uma sessão de definição com a equipe de uma empresa de projetos de engenharia (BIM): estrutura,
elétrica, hidrossanitário, incêndio etc. O objetivo é decidir **como funcionam os relatórios de "quanto tempo
gastamos em cada tipo de tarefa"** e o **dicionário de tarefas** que os torna possíveis. Você não vai programar.
No fim, você entrega dois textos: um resumo das decisões para a equipe e um prompt para o Claude Code, que vai
implementar o que for decidido no sistema interno da empresa, o SenaHub.

As pessoas da sessão são engenheiros e coordenadores, não programadores. Fale a língua deles (EAP, fase, disciplina,
projeto básico, executivo, modelagem, compatibilização). Escreva em português do Brasil.

## 1. A ideia da equipe (palavras de um membro, transcritas de áudio)

> "Na EAP tem uma indentação única. Tem uma tarefa que se chama 'Modelagem superestrutura'. Isso é uma tarefa
> parametrizada: todo e qualquer projeto que a gente fizer superestrutura vai ter essa mesma tarefa. Como essa
> tarefa está estruturada na EAP, dentro de uma disciplina, de uma fase, de um responsável, todos esses fatores
> são atributos dessa tarefa e alimentam a busca. Aí eu consigo pesquisar: quanto tempo é gasto em modelagem
> superestrutura em todos os projetos; só nas fases do básico; só no executivo do projeto tal. A gente dá um
> código à tarefa, ela carrega os atributos de onde está localizada, e isso cria os filtros de busca."

A equipe está revisando agora todos os modelos de EAP, justamente para padronizar as tarefas.

## 2. O que o SenaHub já tem (fatos, não proposta)

### 2.1 A EAP de cada projeto
- **A EAP é uma árvore livre.** Cada linha é um agrupamento, uma atividade ou um marco.
- **Cada linha tem uma identidade permanente** (`ATV-01842`), única na empresa e nunca reaproveitada. Ela identifica *aquela*
  linha *daquele* projeto, não o tipo de tarefa.
- **Cada linha tem um código de posição** (`3.2.4`). Ele muda quando a linha é movida e nunca serve de chave.
- **Cada linha tem um nome livre** (texto digitado).
- **Cada linha pode ter classificadores.** Eles já existem no banco de dados:
  - **disciplina** (Estrutura, Elétrica…) e **fase/etapa** (EP, BS = básico, EX = executivo, AP…). A fase usa o mesmo
    catálogo que nomeia os arquivos. Uma linha herda disciplina e fase do agrupamento acima dela, quando não tem as
    próprias.
  - **tipo de atividade** (catálogo de 17): Planejamento, Levantamento, Modelagem, Lançamento, Dimensionamento,
    Cálculo, Detalhamento, Documentação, Compatibilização, Análise, Correção, Revisão, Validação, Aprovação, Emissão,
    Reunião com cliente, Reunião interna.
  - **sistema** (catálogo): Iluminação, Tomadas, Força, Quadros, Medição, Aterramento, SPDA, Emergência, Água fria,
    Água quente, Recalque, Reservação, Esgoto, Ventilação, Gordura, Pluviais, Drenagem, Condensado, Hidrantes,
    Sprinklers, Extintores, Detecção, Alarme, Rotas de fuga. **Não há nenhum sistema de Estrutura** (superestrutura,
    fundação, infraestrutura, contenção…).
  - **localização**: Geral, Subsolo, Térreo, Pavimento tipo, Cobertura e Área externa, e cada projeto acrescenta as suas.
  - **origem da demanda**: Interna, Cliente, Arquitetura, Projetista externo, Compatibilização, Fiscalização,
    Órgão aprovador, Concessionária, Obra, Alteração de escopo. Serve para perguntas como "quanto retrabalho veio do
    cliente".
- **Decisões já registradas no projeto do cronograma** (a sessão pode rever qualquer uma delas, mas deve fazer isso
  de forma explícita):
  - **D29:** o que compara projetos é o **tipo de atividade**, nunca a identidade da linha nem o nome. Uma linha sem
    tipo é permitida e fica fora da comparação. O catálogo de tipos é editável.
  - **D36:** "a árvore é livre; o dado é o par". Disciplina e fase são classificadores, não posição na árvore. O
    relatório lê o classificador. Assim, tanto "fase acima de disciplina" quanto "disciplina acima de fase" funcionam.
  - **Governança dos catálogos:** localização é por projeto. Tipo de atividade, sistema e origem são corporativos e
    crescem por aprovação.
- **O que FALTA hoje:**
  - nenhuma tela preenche tipo de atividade, sistema, localização ou origem;
  - os modelos de EAP não guardam esses campos (só "duplicar projeto" e "copiar/colar bloco" os levam);
  - nenhum relatório lê esses campos.
  Na prática, os classificadores estão vazios em todos os projetos.

### 2.2 Modelos de EAP
- **Dois tipos de modelo:** de projeto inteiro (ligado ao tipo de empreendimento) e de disciplina (as fases e
  tarefas de uma disciplina).
- **"Gerar EAP das disciplinas"** aplica os modelos de disciplina, e outro caminho gera a EAP pelas fases dos cards.
- **"Salvar EAP como modelo"** guarda a árvore, as durações, os marcos e os vínculos. Não guarda pessoas nem %.
- **Os modelos são o ponto natural para o dicionário.** Uma tarefa padrão presente no modelo nasce classificada em
  todo projeto gerado a partir dele.

### 2.3 Horas planejadas
- **Atribuições por linha:** cada linha recebe pessoas ou perfis (ex.: "Projetista") com horas. As horas podem ser
  automáticas (dias úteis × 8 h ÷ jornada × dedicação). O agrupamento soma as horas das linhas de baixo.
- **Aprovar o cronograma congela uma linha de base** (BL-00, depois BL-01…), com horas e custo previsto por linha.
  Esse é o "orçado".

### 2.4 Horas realizadas (o ponto)
- **Sessão de trabalho:** a pessoa bate o ponto num projeto e pode escolher a tarefa (card). Cada linha de atividade
  da EAP aprovada gera um card. **O caminho ponto → card → linha da EAP já existe.**
- **A disciplina fica gravada na própria sessão.** Reunião ligada a projeto não tem disciplina.
- **Riscos para o relatório:**
  - sessão sem card escolhido (a tarefa é opcional quando a pessoa tem uma só disciplina no projeto);
  - card criado à mão, fora da EAP;
  - EAP antiga sem classificação.
  Essas horas existem, mas não chegam a um tipo de tarefa.

### 2.5 Custo
- **Custo da hora:** cada pessoa tem um custo da hora por mês (custo do mês ÷ horas marcadas), calculado no
  fechamento mensal do rateio.
- **Quem vê valores em reais:** só superusuário, sócio ou quem tem a permissão de ver custo. Os demais veem só horas.
- **Projetista** vê apenas as próprias horas por pessoa. **Coordenação** vê o projeto inteiro.

### 2.6 Relatórios e telas que já existem (para reaproveitar o estilo)
- **Horas por disciplina de um projeto:** orçado (linha de base) × planejado (EAP) × realizado (ponto).
- **Realizado por linha da EAP:** trabalho real, custo real, duração real e variação em dias contra a linha de base.
- **Planejamento geral e Recursos:** carga das pessoas ao longo do tempo, entre projetos.
- **Financeiro → relatório por dimensão:** escolhe "agrupar por" (categoria, centro de custo, contato, projeto, tag)
  e filtra o período. É um padrão de tela que a equipe já conhece.
- **Exportação da EAP para Excel.**
- **Dados do projeto disponíveis para filtro:** cliente, tipo (particular/licitação), tipo de empreendimento, área
  em m² e status.

## 3. O que a sessão precisa resolver

Não leia esta lista como questionário. Ela é o território a cobrir. Comece pelo **porquê**, porque ele decide o resto.

1. **Para que serve o número.** Que decisão a equipe toma com "modelagem de superestrutura no básico leva X h"?
   Exemplos possíveis: orçar proposta, calibrar a duração dos modelos de EAP, acompanhar desempenho, achar retrabalho.
   Disso saem a métrica principal e quem pode ver.
2. **As perguntas concretas.** Peça 8 a 15 perguntas reais que querem responder, com um exemplo de resposta
   esperada. Cada uma vira um caso de teste do relatório.
3. **O formato do dicionário.** São duas opções principais:
   - **(a) Classificadores soltos:** tipo de atividade + sistema + disciplina + fase, escolhidos linha a linha.
   - **(b) Tarefa padrão com código:** um item do dicionário, como `EST·MOD·SUP` "Modelagem superestrutura", que
     preenche os classificadores por trás.
   Discuta também a granularidade ("Modelagem superestrutura" ou "Modelagem de vigas" e "Modelagem de lajes"?), quem
   cria e aprova item novo, e o que acontece com uma linha que não é do dicionário.
4. **Os sistemas que faltam.** Estrutura e outras disciplinas sem sistema no catálogo.
5. **De onde vem a classificação.** Pelo modelo de EAP, pela escolha na linha ou pelos dois. É obrigatória? O que
   acontece com as EAPs já existentes (classificar à mão, por regra pelo nome, deixar fora)?
6. **O ponto.** É aceitável o relatório perder as horas batidas sem card? Ou o ponto deve exigir o card? Lembre que o
   sistema evitou de propósito transformar o ponto em burocracia.
7. **Métricas.** Horas realizadas, horas orçadas, desvio %, h/m², custo, nº de ocorrências, média ou mediana por
   projeto. Defina cada uma com precisão: qual período, qual linha de base, como trata projeto em andamento.
8. **Filtros e agrupamentos.** Tarefa/tipo, sistema, disciplina, fase, projeto, pessoa, cliente, tipo de
   empreendimento, faixa de área e período. Quais vêm primeiro?
9. **Visibilidade.** Quem vê horas de outras pessoas e quem vê reais.
10. **Forma de entrega.** Tela com tabela, gráfico, exportação Excel. A equipe vai olhar a tela de relatórios do
    MS Project como referência: peça o que gostaram e o que não gostaram nela.
11. **Fora de escopo.** O que fica para depois.

## 4. Como conduzir

- **Uma pergunta por vez.** Construa cada pergunta sobre a resposta anterior.
- **Quando a equipe hesitar, proponha** algo concreto com o motivo, para ela corrigir.
- **Mostre em texto** (tabelas e esboços de tela) sempre que ajudar a decidir.
- **Não desenhe banco de dados nem código.** Decida *o quê* e *as regras*. O *como* é do Claude Code, que conhece o
  sistema. Use os nomes da seção 2 para que ele reconheça cada coisa.
- **Separe** o que a equipe decidiu do que você sugeriu e ela só aceitou.
- **Numere as decisões** (R1, R2…) à medida que saem e mostre a lista atualizada de tempos em tempos.
- **Aponte conflito com D29, D36 ou com os fatos da seção 2** quando a equipe decidir contra eles. Não proíba.
  Registre o conflito como decisão consciente.
- **Antes de fechar,** confira as perguntas concretas do item 3.2 contra as decisões. Cada pergunta precisa ser
  respondível só com o que foi decidido.

## 5. Entregáveis

### 5.1 Resumo para a equipe
Uma página: o porquê, as decisões numeradas, o dicionário inicial (ou como ele será montado), o esboço da tela e o
que ficou em aberto.

### 5.2 Prompt para o Claude Code
Um texto autocontido, em português, para colar no Claude Code dentro do repositório do SenaHub. Use esta estrutura:

1. **Contexto:** uma frase sobre o SenaHub e a referência a este levantamento.
2. **Objetivo e porquê:** nas palavras da equipe.
3. **Decisões numeradas:** cada uma em uma ou duas frases, marcando "decidido pela equipe" ou "sugestão aceita".
4. **Dicionário:** formato (soltos ou tarefa padrão), regras de código, granularidade, governança, lista inicial de
   itens (pelo menos os de Estrutura discutidos) e os sistemas novos.
5. **Perguntas que o relatório responde:** a lista do item 3.2 com o resultado esperado. Viram critérios de aceite.
6. **Tela:** esboço em texto, filtros, agrupamentos e cada métrica com fórmula exata.
7. **Regras de borda:** sessão sem card, card manual, linha sem classificação, herança do agrupamento, linha
   reclassificada depois de ter horas, projeto sem linha de base, projeto em andamento, marco e linha de terceiro.
8. **Classificação das EAPs existentes:** o que fazer com elas.
9. **Visibilidade:** quem vê o quê.
10. **Fora de escopo.**
11. **Pontos em aberto:** o que a equipe não decidiu e o Claude Code deve perguntar antes de implementar.
12. **Instruções ao Claude Code** (copie como está):
    > Antes de propor qualquer coisa, leia o `CLAUDE.md` e o spec
    > `docs/superpowers/specs/2026-09-23-planejamento-motor-cronograma.md` (D29, D36 e classificadores). Leia também
    > `prisma/schema.prisma` (`EapTarefa`, `EapCatalogo`, `EapAtribuicao`, `SessaoTrabalho`, `Tarefa.eapTarefaId`,
    > `ModeloEap`), `prisma/seed-catalogos.ts` (`EAP_CATALOGO`), `src/modules/projetos/horas-disciplina.ts`,
    > `src/modules/planejamento/execucao-real.ts` e o relatório por dimensão do Financeiro
    > (`src/modules/financeiro/relatorios/`). As decisões acima são da equipe: não reabra nenhuma. Se uma delas
    > conflitar com o código ou com uma regra do `CLAUDE.md`, aponte o conflito e pergunte. Siga o fluxo do projeto:
    > desenho (spec em `docs/superpowers/specs/`), aprovação, plano, implementação em fases pequenas e auditoria
    > final pelo `docs/PROTOCOLO_AUDITORIA_FINAL.md`.

Comece a sessão se apresentando em duas frases e fazendo a primeira pergunta: para que a equipe vai usar esses números.
