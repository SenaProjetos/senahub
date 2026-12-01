---
titulo: Recursos (capacidade × carga da equipe)
descricao: Tela de leitura da capacidade e da carga de cada pessoa, calculada das EAPs dos projetos, com filtros e sobrecarga em vermelho.
resumo: Veja quanto cada pessoa tem de carga nas EAPs aprovadas contra a capacidade dela, semana a semana, e quem está acima da capacidade. A tela só lê — a carga muda na EAP do projeto.
tags: [recursos, carga, carga planejada, sobrecarga, equipe, capacidade, heatmap, filtros, por pessoa, planejador de equipe]
palavras-chave: [recursos, férias, ausência, aviso de impacto, carga semanal, carga real, carga planejada, capacidade, sobrecarga, heatmap, equipe, demanda sem pessoa, perfil, sem cronograma, disciplina, só sobrecarregados]
sinonimos: [capacity, planejamento de recursos, histograma de recursos, superalocação, carga da equipe, planejador de equipe, team planner, pool de recursos]
---

# Recursos (capacidade × carga da equipe)

## Objetivo

Enxergar, num lugar só, a **capacidade** e a **carga** de cada pessoa — a **planejada** (as horas
das atividades nas EAPs dos projetos com cronograma aprovado) e a **real** (as horas do ponto) — e
achar quem está **acima da capacidade**.

A tela é **somente leitura**. Quem atribui pessoas e horas é a **EAP do projeto**; aqui só se vê o resultado.

## Quando utilizar

- Para equilibrar a carga do time antes que vire atraso.
- Para achar **semanas acima da capacidade** e saber em qual projeto mexer.

## Como acessar

- Menu → **Gestão** → **Recursos** (`/recursos`). Exige `recursos:ver`.
- Nos perfis padrão, disponível ao Coordenador e ao Administrativo.

## Abas: Visão geral, Por pessoa e Parceiros externos

Logo abaixo do título, **Visão geral** é a tela de sempre (matriz, heatmap, carga real e planejada, descritas abaixo),
**Por pessoa** é a linha do tempo de cada pessoa (veja [Por pessoa](#por-pessoa)) e **Parceiros externos** é o cadastro
de quem executa a etapa de terceiro (veja [Parceiros externos](#parceiros-externos)).

## Filtros

Acima das visões da Visão geral ficam os filtros, que valem para as quatro:

- **Pessoa:** busca pelo nome (sem diferenciar acento ou maiúscula).
- **Projeto:** quem tem carga naquele projeto (inclusive em cronograma ainda em rascunho).
- **Disciplina:** quem tem atividade atribuída naquela disciplina nas EAPs aprovadas.
- **Só sobrecarregados:** esconde quem está dentro da capacidade. Na Matriz, no Heatmap e na Carga
  planejada vale a **janela de análise** (alguma semana dela acima da capacidade); na Carga real vale
  qualquer uma das 12 semanas exibidas.
- **Janela:** o período de análise (padrão: de hoje a 90 dias).

Na **Carga real**, Projeto e Disciplina escolhem **quem** aparece (pelo que está planejado); as horas
registradas de cada pessoa não são filtradas, porque o ponto não separa por projeto aqui.

## As quatro visões

| Visão | O que mostra |
| --- | --- |
| **Matriz** | Linhas = pessoas, com a carga calculada em cada projeto, o total contra a capacidade e o quanto está ocupado **hoje** |
| **Heatmap** | A ocupação por período (o pior dia de cada coluna), pintada conforme a intensidade em relação à capacidade. Escolha o **período**: **1 semana** (um dia por coluna), **4 semanas**, **12 semanas** (uma semana por coluna, a partir da semana de hoje) ou **Meses** (o padrão, quatro meses a partir do atual). Só entram as **horas dos cronogramas aprovados**, nas próximas 12 semanas; depois disso não há dado. O ícone de **calendário riscado** marca a coluna em que a pessoa tem **férias ou abono** aprovados (feriado não conta: é de todo mundo); em **vermelho**, há carga num desses dias |
| **Carga real** | Nas últimas 12 semanas, `horas registradas / horas disponíveis` por semana, usando escala, fator de capacidade, feriados, férias e abonos aprovados |
| **Carga planejada** | As **horas previstas nas linhas dos cronogramas aprovados**, por pessoa e semana, contra a capacidade — veja abaixo |

## A matriz

Cada pessoa mostra o aviso **ausente** (férias ou abono hoje), a **capacidade** (multiplicador; 1,00 =
jornada cheia, 0,50 = meio período) e a **carga por projeto**, em chips. O **%** é sempre **da
capacidade da própria pessoa**: 100% é tudo o que ela dedica a projetos, então quem trabalha meio
período fica cheio com 100% (e 50% é metade do meio período dela).

- **Chip azul, marcado calc:** carga calculada das **horas das linhas** de um projeto com cronograma
  aprovado. Para mudar, edite a EAP do projeto.
- **Chip tracejado, marcado rasc:** o que uma EAP em **rascunho** já prevê. Aparece à parte e **não
  soma** na carga até o cronograma ser aprovado.

### Projeto sem cronograma aprovado

Quem está num projeto ativo **sem cronograma aprovado** (como membro, responsável de disciplina ou
com atividade aberta) ganha o selo **sem cronograma**, com um link para a EAP do projeto. O selo é só
um **aviso**: não soma horas e não pinta sobrecarga — essa carga ainda não existe em lugar nenhum. Ele
aparece nas quatro visões. Aprove o cronograma do projeto para a carga entrar.

### Pessoa desligada

Quem foi **desativado** em Configurações → Usuários sai da Matriz, do Heatmap e da Carga real. Se a
pessoa ainda tem horas em alguma atividade de uma EAP, ela continua na **Carga planejada**, na tela
**Por pessoa** e no **Planejamento geral** com a marca **Desligado**. Essa atividade precisa ir para
outra pessoa: troque na EAP do projeto ou na barra da tela Por pessoa. A pessoa desligada não aparece
como opção para receber tarefa. Se a pessoa for reativada, ela volta com a mesma capacidade e o mesmo
custo.

### Sobrecarga

A barra de cada pessoa mostra a carga contra a capacidade (100%) e o quanto está ocupado **hoje**.
Pessoa **acima da capacidade** fica destacada; **acima da capacidade na janela** avisa quando alguma
semana da janela passa do que ela tem disponível. Férias e abono reduzem a capacidade dos dias deles;
**feriado** reduz a de todo mundo.

## Aviso de férias ou ausência que afeta alocação

Quando o RH **aprova** férias ou um abono — ou lança férias direto, ou uma nova data de férias entra em
vigor — e a pessoa está **alocada** em algum projeto nesse período, quem pode gerir Recursos recebe um
aviso no sino com os projetos e o quanto de cada um. O link do aviso abre o **Heatmap** já com a
**janela** da ausência.

- Só vale o pedaço **de hoje em diante**: férias lançadas no passado, para acertar o ponto, não avisam.
- Abono aparece como **"ausência"**, sem o motivo.
- **Nada é alterado automaticamente**.
- Para deixar de receber: **Preferências → Notificações → Ausência que afeta alocação**.
- Esse aviso ainda considera também alocações antigas digitadas à mão, que a tela não mostra mais.

## Carga planejada

Soma, por pessoa e semana, as **horas previstas** das atividades dos projetos **aprovados**, contra a
capacidade **disponível** (jornada, feriados, férias, abonos). A célula mostra `planejadas/disponíveis`,
pintada conforme a intensidade.

- **Semanas acima da capacidade** viram uma lista no topo, com o quanto excede, a maior parcela (a
  atividade e o projeto que mais pesam) e o motivo de a capacidade estar menor (feriado, férias…).
- **Ver sugestões** calcula, para a semana escolhida:
  - **Atrasar** uma atividade em alguns dias úteis, quando isso **não muda o término do projeto**;
  - **Passar** a atividade inteira para outra pessoa livre.
  Cada sugestão vem **verificada** (o sistema refaz o cálculo para saber se **resolve** ou só
  **alivia**). As sugestões são **só leitura**: o link **Abrir a EAP** leva ao projeto, onde quem
  tem permissão de planejamento faz a mudança. Quando nenhuma correção cabe sem mexer no prazo ou
  sobrecarregar outra pessoa, a decisão é da coordenação.
- **Demanda ainda sem pessoa (perfis):** horas atribuídas a um **perfil** ("Projetista" numa linha da
  Elétrica). Ninguém está escalado, então **não entra na carga de ninguém**.

Ver [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md).

## Por pessoa

Inspirada no **Planejador de Equipe** do MS Project: **uma faixa por pessoa** com tudo o que ela faz em **todos os
cronogramas**, dia a dia (`/recursos/por-pessoa`). Clicar numa barra abre o painel dela (a tarefa, **Abrir o
cronograma** e, para quem monta cronograma, mudar o início e trocar a pessoa).

- **Barras:** código do projeto + nome da tarefa, na **cor do projeto** (automática, ou a escolhida em **Editar
  projeto**). Passe o mouse para ver o nome completo, as datas e as horas da pessoa. Tarefas que se sobrepõem ficam
  **empilhadas** na faixa. Cronograma em **rascunho** aparece em **cinza tracejado**, com "(rascunho)".
- **Dia acima da jornada:** fica **hachurado em vermelho**. A etiqueta ao lado do nome ("Conflito em 26/11" ou "5 dias de
  conflito, desde 30/11 · com 269993 (rascunho)") abre a lista dos dias, com as horas de cada tarefa e de cada projeto. A
  conta soma aprovados **e** rascunhos, com a mesma régua do aviso do cronograma.
- **Tarefas sem ninguém:** a faixa do fim, recolhível, com as tarefas sem pessoa (não entram na carga). Respeita os
  filtros.
- **Filtros:** disciplina, cronograma e pessoa. **Dias** (3 semanas) ou **Semanas** (12 semanas); as setas andam uma
  semana (em dias) ou quatro (em semanas); **Hoje** volta para a semana atual.
- **Dedicação:** para quem monta a EAP (`planejamento:gerir`), o botão **Dedicação** da faixa mostra e edita a dedicação
  da pessoa em cada disciplina dos projetos da janela — o mesmo valor do painel da disciplina no cronograma. O padrão do
  cadastro não muda.
- O aviso de conflito do cronograma tem **Ver na tela por pessoa**, que abre esta tela só com a pessoa, na semana do
  conflito.
- **Parceiros externos:** cada parceiro tem uma faixa própria, depois das pessoas, com o selo **"Só prazos · sem horas e
  sem alerta"** e as etapas de terceiro com o nome dele. Não entra na carga nem acusa conflito. Os ativos aparecem mesmo
  sem tarefa na janela. O filtro de pessoa os tira. A etapa de terceiro **sem nome** (Externo sem parceiro) continua fora
  desta tela.

### Arrastar uma barra

Para quem monta cronograma (`planejamento:gerir`), nos projetos que a pessoa enxerga. Toda mudança pede confirmação e
passa pelas mesmas regras da EAP (e o **Ctrl+Z** do cronograma desfaz).

- **Para o lado: muda o início.** Vale no **rascunho** ou com a **revisão aberta**. Num cronograma **aprovado** sem revisão
  a barra não se move e a tela diz para abrir **Revisar planejamento** (a revisão fecha com nova linha de base e motivo).
  Tarefa que **já começou** não muda: a data vem do início real.
- O novo início vira a data fixada "não iniciar antes de", como digitar o início na tabela. As **predecessoras** são
  respeitadas: se uma termina depois, a tarefa começa quando ela terminar (a tela avisa o dia de fato). As **seguintes**
  pelo vínculo andam junto. Quando alguma seguinte tem **data fixada**, a confirmação pergunta **"Mover também as
  seguintes?"**: sim leva essas datas os mesmos dias úteis; **Só esta tarefa** deixa onde estão.
- **Para a faixa de outra pessoa: troca a pessoa.** Livre também no aprovado, sem revisão e sem mudar a linha de base. As
  horas automáticas são recalculadas pela jornada e pela dedicação de quem entra; horas digitadas vão junto.
- **Da faixa "Tarefas sem ninguém" para uma pessoa: atribui** a tarefa, com as horas preenchidas pela duração.
- **Sem permissão** no projeto (outro projeto, ou sem `planejamento:gerir`): a barra não se move e a tela diz "Sem
  permissão neste projeto".
- Quem **não coordena** o projeto (Gerência, administrativo) e muda uma data ou uma pessoa: a **coordenação** do projeto
  recebe uma notificação. Quem fez não recebe. Desliga em **Preferências → Mudança no cronograma por outra pessoa**.
- **Pausar uma atividade.** Clique na barra e, no painel, use **Pausar a partir de [dia]…**: o dia clicado vira o começo da
  pausa e você informa **Continua em** (a data da retomada). A atividade vira dois pedaços, com um vão tracejado. Livre
  **também no aprovado**, sem revisão e sem mexer na linha de base; vale também no parceiro externo. Arrastar o **segundo
  pedaço** muda a data de retomada; no painel dele há **Mudar retomada…** e **Tirar**. As horas da atividade
  não mudam e os **dias de pausa não contam hora** na carga nem nos conflitos. Mesmas regras e frases de
  [Dividir uma atividade com pausa](planejamento.md#dividir-uma-atividade-com-pausa). Quem não coordena o projeto faz a
  coordenação receber um aviso.
- Sem mouse (teclado ou toque): o painel da barra faz o mesmo — **Início** + **Mover**, e **Trocar … por** + **Trocar**.
- Na faixa de um **parceiro externo** só muda o início (mesmas regras). O parceiro se troca na EAP, e arrastar a barra
  para a faixa de uma pessoa (ou de uma pessoa para a faixa do parceiro) é recusado com o motivo.

## Parceiros externos

Cadastro simples de quem executa a **etapa de terceiro** fora da casa (por exemplo, a equipe de climatização), em
**Recursos → Parceiros externos** (`/recursos/parceiros`). Uma lista só, para todos os projetos.

- **Novo parceiro:** nome e disciplina (opcional). O nome não se repete, nem com maiúsculas diferentes.
- Na EAP, a linha marcada como **Etapa de terceiro** ganha a escolha do parceiro (Pessoas e horas da linha). A coluna
  Recursos passa a dizer **terceiro: Eqp. Climatização**, e o Planejamento geral **Externo: Eqp. Climatização**. Externo
  **sem nome** continua valendo.
- Continua **sem horas, sem card e sem alerta de carga**. O que a casa controla é o prazo.
- **Arquivar** tira o parceiro das escolhas da EAP. As tarefas que já o têm seguem com o nome. **Excluir** só vale para
  parceiro que não está em nenhuma tarefa.
- Duplicar o projeto e colar um bloco de linhas levam o parceiro junto, salvo o arquivado.

## Cadastro do recurso

- **Adicionar recurso** (só quem gere Recursos) transforma um usuário em recurso, com **capacidade**
  (multiplicador), **cor** e **custo por hora**. **Editar** altera esses dados.
- O **custo por hora** alimenta o **custo previsto** do cronograma e o
  [Valor Agregado](valor-agregado.md) em R$. Ele é dado do **financeiro**: só aparece em Recursos para quem
  tem acesso ao financeiro, e só quem **gere o financeiro** o altera. Quem não o vê edita capacidade e cor
  normalmente, sem apagar a taxa que já está gravada.
- **Usuários sem recurso** (ainda não mapeados) são oferecidos no **Adicionar recurso**.
- As **habilidades** das pessoas ficam no RH (ficha da pessoa), não mais nesta tela.

## Permissões

| Ação | Permissão |
| --- | --- |
| Ver as visões, os filtros e pedir **sugestões** | `recursos:ver` |
| Arrastar barras na tela Por pessoa (início e pessoa) | `planejamento:gerir` + ver o projeto |
| Adicionar e editar o recurso (capacidade, cor) | `recursos:gerir` |
| Ver os parceiros externos | `recursos:ver` |
| Cadastrar, editar, arquivar e excluir parceiro externo | `recursos:gerir` |
| Escolher o parceiro da etapa de terceiro | `planejamento:gerir`, na EAP do projeto |
| Custo por hora | `financeiro:ver` para ver, `financeiro:gerir` para editar |
| Mudar a carga (atribuir pessoas e horas, atrasar, passar) | `planejamento:gerir`, na EAP do projeto |

## Funcionalidades relacionadas

- [Planejamento](planejamento.md) · [Cronograma: equipe, horas e custo](cronograma-equipe-e-custo.md) ·
  [Projetos](projetos.md) · [RH — Produtividade](../rh-ponto/README.md)

## FAQ

**O que é a carga real?** Ela compara, por pessoa e semana, as horas realmente registradas no ponto com
a capacidade que estava disponível. Uma semana sem horas também aparece; férias, abonos e feriados
reduzem a capacidade exibida.

**E a carga planejada?** É a mesma comparação, mas com as **horas previstas no cronograma** no lugar
das horas registradas — o que **vai** acontecer, e não o que já aconteceu.

**Onde aloco uma pessoa num projeto?** Na **EAP** do projeto: atribua a pessoa e as horas à atividade. A
tela de Recursos só mostra o resultado.

**Uma pessoa aparece livre, mas sei que ela está num projeto.** Veja se ela tem o selo **sem cronograma**:
o projeto ainda não tem cronograma aprovado, então a carga dele não entra. Aprove o cronograma.

**Para onde foram as alocações que eu digitava?** Continuam gravadas, mas esta tela não as mostra nem
as soma. A carga agora vem só das EAPs.
